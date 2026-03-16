"""
AI-Powered API Health Monitor
FastAPI Backend - Main Application Entry Point
Author: Paryul Jain
"""

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import asyncio
import logging

from app.api.routes import metrics, alerts, endpoints, dashboard
from app.core.config import settings
from app.core.database import engine, Base
from app.services.monitor_service import MonitorService
from app.services.websocket_manager import WebSocketManager

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Global instances
ws_manager = WebSocketManager()
monitor_service = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown lifecycle manager."""
    global monitor_service

    # Create DB tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("✅ Database tables created")

    # Seed demo endpoints
    from app.services.seed_service import seed_demo_data
    await seed_demo_data()
    logger.info("✅ Demo data seeded")

    # Start background monitoring
    monitor_service = MonitorService(ws_manager)
    monitor_task = asyncio.create_task(monitor_service.start())
    logger.info("✅ Background monitoring started")

    yield

    # Shutdown
    monitor_task.cancel()
    logger.info("🛑 Monitoring stopped")


app = FastAPI(
    title="AI-Powered API Health Monitor",
    description="Real-time API monitoring with ML-based anomaly detection",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(metrics.router, prefix="/api/v1/metrics", tags=["Metrics"])
app.include_router(alerts.router, prefix="/api/v1/alerts", tags=["Alerts"])
app.include_router(endpoints.router, prefix="/api/v1/endpoints", tags=["Endpoints"])
app.include_router(dashboard.router, prefix="/api/v1/dashboard", tags=["Dashboard"])


@app.websocket("/ws/metrics")
async def websocket_metrics(websocket: WebSocket):
    """WebSocket endpoint for real-time metric streaming."""
    await ws_manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)


@app.get("/health")
async def health_check():
    return {"status": "healthy", "version": "1.0.0"}


@app.get("/")
async def root():
    return {
        "message": "AI-Powered API Health Monitor",
        "docs": "/docs",
        "websocket": "/ws/metrics",
    }
