"""
Alerts API Routes
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, update
from typing import Optional
from datetime import datetime, timezone

from app.core.database import get_db
from app.models.models import Alert, MonitoredEndpoint

router = APIRouter()


@router.get("/")
async def get_alerts(
    resolved: Optional[bool] = None,
    limit: int = Query(default=50, le=200),
    db: AsyncSession = Depends(get_db),
):
    query = select(Alert).order_by(desc(Alert.created_at)).limit(limit)
    if resolved is not None:
        query = query.where(Alert.is_resolved == resolved)
    result = await db.execute(query)
    alerts = result.scalars().all()
    return [_serialize_alert(a) for a in alerts]


@router.patch("/{alert_id}/resolve")
async def resolve_alert(alert_id: int, db: AsyncSession = Depends(get_db)):
    await db.execute(
        update(Alert)
        .where(Alert.id == alert_id)
        .values(is_resolved=True, resolved_at=datetime.now(timezone.utc))
    )
    await db.commit()
    return {"message": "Alert resolved", "alert_id": alert_id}


@router.patch("/resolve-all")
async def resolve_all_alerts(db: AsyncSession = Depends(get_db)):
    await db.execute(
        update(Alert)
        .where(Alert.is_resolved == False)
        .values(is_resolved=True, resolved_at=datetime.now(timezone.utc))
    )
    await db.commit()
    return {"message": "All alerts resolved"}


def _serialize_alert(a: Alert) -> dict:
    return {
        "id": a.id,
        "endpoint_id": a.endpoint_id,
        "severity": a.severity,
        "message": a.message,
        "metric_type": a.metric_type,
        "metric_value": a.metric_value,
        "is_resolved": a.is_resolved,
        "created_at": a.created_at.isoformat() if a.created_at else None,
        "resolved_at": a.resolved_at.isoformat() if a.resolved_at else None,
    }
