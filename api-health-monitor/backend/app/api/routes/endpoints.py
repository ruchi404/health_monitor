"""
Monitored Endpoints CRUD Routes
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, HttpUrl
from typing import Optional

from app.core.database import get_db
from app.models.models import MonitoredEndpoint

router = APIRouter()


class EndpointCreate(BaseModel):
    name: str
    url: str
    method: str = "GET"
    description: Optional[str] = None


class EndpointUpdate(BaseModel):
    name: Optional[str] = None
    url: Optional[str] = None
    method: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


@router.get("/")
async def list_endpoints(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(MonitoredEndpoint))
    endpoints = result.scalars().all()
    return [_serialize(ep) for ep in endpoints]


@router.post("/", status_code=201)
async def create_endpoint(data: EndpointCreate, db: AsyncSession = Depends(get_db)):
    ep = MonitoredEndpoint(**data.model_dump())
    db.add(ep)
    await db.commit()
    await db.refresh(ep)
    return _serialize(ep)


@router.get("/{endpoint_id}")
async def get_endpoint(endpoint_id: int, db: AsyncSession = Depends(get_db)):
    ep = await db.get(MonitoredEndpoint, endpoint_id)
    if not ep:
        raise HTTPException(status_code=404, detail="Endpoint not found")
    return _serialize(ep)


@router.patch("/{endpoint_id}")
async def update_endpoint(endpoint_id: int, data: EndpointUpdate, db: AsyncSession = Depends(get_db)):
    ep = await db.get(MonitoredEndpoint, endpoint_id)
    if not ep:
        raise HTTPException(status_code=404, detail="Endpoint not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(ep, field, value)
    await db.commit()
    await db.refresh(ep)
    return _serialize(ep)


@router.delete("/{endpoint_id}")
async def delete_endpoint(endpoint_id: int, db: AsyncSession = Depends(get_db)):
    ep = await db.get(MonitoredEndpoint, endpoint_id)
    if not ep:
        raise HTTPException(status_code=404, detail="Endpoint not found")
    await db.delete(ep)
    await db.commit()
    return {"message": "Endpoint deleted"}


def _serialize(ep: MonitoredEndpoint) -> dict:
    return {
        "id": ep.id,
        "name": ep.name,
        "url": ep.url,
        "method": ep.method,
        "description": ep.description,
        "is_active": ep.is_active,
        "status": ep.status,
        "created_at": ep.created_at.isoformat() if ep.created_at else None,
    }
