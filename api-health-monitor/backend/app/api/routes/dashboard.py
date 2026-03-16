"""
Dashboard Summary Route - Single endpoint for the frontend overview
"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from datetime import datetime, timedelta, timezone

from app.core.database import get_db
from app.models.models import MonitoredEndpoint, MetricRecord, Alert

router = APIRouter()


@router.get("/overview")
async def get_dashboard_overview(db: AsyncSession = Depends(get_db)):
    """Returns all data needed for the main dashboard in one call."""
    now = datetime.now(timezone.utc)
    one_hour_ago = now - timedelta(hours=1)

    # Endpoint counts
    ep_result = await db.execute(select(MonitoredEndpoint))
    endpoints = ep_result.scalars().all()

    healthy = sum(1 for ep in endpoints if ep.status == "healthy")
    degraded = sum(1 for ep in endpoints if ep.status == "degraded")
    down = sum(1 for ep in endpoints if ep.status == "down")

    # Recent metrics (last hour)
    metric_result = await db.execute(
        select(MetricRecord).where(MetricRecord.recorded_at >= one_hour_ago)
    )
    recent_metrics = metric_result.scalars().all()

    total_checks = len(recent_metrics)
    success_checks = sum(1 for m in recent_metrics if m.is_success)
    anomaly_count = sum(1 for m in recent_metrics if m.is_anomaly)
    avg_response_ms = (
        sum(m.response_time_ms for m in recent_metrics) / total_checks
        if total_checks > 0 else 0
    )

    # Active alerts
    alert_result = await db.execute(
        select(Alert)
        .where(Alert.is_resolved == False)
        .order_by(desc(Alert.created_at))
        .limit(10)
    )
    active_alerts = alert_result.scalars().all()

    # Recent 50 metrics for sparkline chart
    sparkline_result = await db.execute(
        select(MetricRecord)
        .order_by(desc(MetricRecord.recorded_at))
        .limit(50)
    )
    sparkline_data = sparkline_result.scalars().all()

    return {
        "summary": {
            "total_endpoints": len(endpoints),
            "healthy": healthy,
            "degraded": degraded,
            "down": down,
            "uptime_percent": round((success_checks / total_checks * 100) if total_checks else 100, 2),
            "avg_response_ms": round(avg_response_ms, 2),
            "total_checks_last_hour": total_checks,
            "anomalies_last_hour": anomaly_count,
            "active_alerts": len(active_alerts),
        },
        "endpoints": [
            {
                "id": ep.id,
                "name": ep.name,
                "url": ep.url,
                "status": ep.status,
                "is_active": ep.is_active,
            }
            for ep in endpoints
        ],
        "active_alerts": [
            {
                "id": a.id,
                "endpoint_id": a.endpoint_id,
                "severity": a.severity,
                "message": a.message,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in active_alerts
        ],
        "sparkline": [
            {
                "response_time_ms": m.response_time_ms,
                "is_anomaly": m.is_anomaly,
                "recorded_at": m.recorded_at.isoformat() if m.recorded_at else None,
            }
            for m in reversed(sparkline_data)
        ],
    }
