"""
Metrics API Routes
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from typing import Optional
from datetime import datetime, timedelta, timezone

from app.core.database import get_db
from app.models.models import MetricRecord, MonitoredEndpoint
from app.ml.anomaly_detector import detector

router = APIRouter()


@router.get("/")
async def get_metrics(
    endpoint_id: Optional[int] = None,
    limit: int = Query(default=100, le=500),
    db: AsyncSession = Depends(get_db),
):
    """Get recent metric records, optionally filtered by endpoint."""
    query = select(MetricRecord).order_by(desc(MetricRecord.recorded_at)).limit(limit)
    if endpoint_id:
        query = query.where(MetricRecord.endpoint_id == endpoint_id)
    result = await db.execute(query)
    metrics = result.scalars().all()
    return [_serialize_metric(m) for m in metrics]


@router.get("/summary")
async def get_metrics_summary(db: AsyncSession = Depends(get_db)):
    """Aggregate summary statistics per endpoint."""
    cutoff = datetime.now(timezone.utc) - timedelta(hours=1)

    result = await db.execute(
        select(
            MetricRecord.endpoint_id,
            func.count(MetricRecord.id).label("total_requests"),
            func.avg(MetricRecord.response_time_ms).label("avg_response_ms"),
            func.min(MetricRecord.response_time_ms).label("min_response_ms"),
            func.max(MetricRecord.response_time_ms).label("max_response_ms"),
            func.sum(func.cast(MetricRecord.is_success == False, func.Integer)).label("error_count"),
            func.sum(func.cast(MetricRecord.is_anomaly == True, func.Integer)).label("anomaly_count"),
        )
        .where(MetricRecord.recorded_at >= cutoff)
        .group_by(MetricRecord.endpoint_id)
    )
    rows = result.all()

    summaries = []
    for row in rows:
        ep_result = await db.execute(
            select(MonitoredEndpoint).where(MonitoredEndpoint.id == row.endpoint_id)
        )
        ep = ep_result.scalar_one_or_none()
        error_rate = (row.error_count / row.total_requests) if row.total_requests else 0
        ml_stats = detector.get_stats(row.endpoint_id)
        summaries.append({
            "endpoint_id": row.endpoint_id,
            "endpoint_name": ep.name if ep else "Unknown",
            "endpoint_status": ep.status if ep else "unknown",
            "total_requests": row.total_requests,
            "avg_response_ms": round(row.avg_response_ms or 0, 2),
            "min_response_ms": round(row.min_response_ms or 0, 2),
            "max_response_ms": round(row.max_response_ms or 0, 2),
            "error_rate": round(error_rate, 4),
            "anomaly_count": row.anomaly_count or 0,
            "ml_model_trained": ml_stats["is_trained"],
            "ml_samples_collected": ml_stats["samples_collected"],
        })

    return summaries


@router.get("/anomalies")
async def get_anomalies(
    limit: int = Query(default=50, le=200),
    db: AsyncSession = Depends(get_db),
):
    """Return only anomalous metric records."""
    result = await db.execute(
        select(MetricRecord)
        .where(MetricRecord.is_anomaly == True)
        .order_by(desc(MetricRecord.recorded_at))
        .limit(limit)
    )
    return [_serialize_metric(m) for m in result.scalars().all()]


def _serialize_metric(m: MetricRecord) -> dict:
    return {
        "id": m.id,
        "endpoint_id": m.endpoint_id,
        "response_time_ms": m.response_time_ms,
        "status_code": m.status_code,
        "is_success": m.is_success,
        "error_message": m.error_message,
        "is_anomaly": m.is_anomaly,
        "anomaly_score": m.anomaly_score,
        "recorded_at": m.recorded_at.isoformat() if m.recorded_at else None,
    }
