"""
Monitor Service
Background task that probes registered endpoints, records metrics,
runs anomaly detection, and broadcasts results via WebSocket.
"""

import asyncio
import httpx
import time
import logging
from datetime import datetime, timezone

from app.core.database import AsyncSessionLocal
from app.core.config import settings
from app.models.models import MonitoredEndpoint, MetricRecord, Alert, EndpointStatus, AlertSeverity
from app.ml.anomaly_detector import detector
from app.services.websocket_manager import WebSocketManager
from sqlalchemy import select, func

logger = logging.getLogger(__name__)


class MonitorService:
    def __init__(self, ws_manager: WebSocketManager):
        self.ws_manager = ws_manager
        self._running = False

    async def start(self):
        self._running = True
        logger.info("MonitorService started")
        while self._running:
            try:
                await self._run_checks()
            except Exception as e:
                logger.error(f"Monitor cycle error: {e}")
            await asyncio.sleep(settings.MONITOR_INTERVAL_SECONDS)

    async def _run_checks(self):
        async with AsyncSessionLocal() as db:
            result = await db.execute(
                select(MonitoredEndpoint).where(MonitoredEndpoint.is_active == True)
            )
            endpoints = result.scalars().all()

        tasks = [self._check_endpoint(ep) for ep in endpoints]
        await asyncio.gather(*tasks, return_exceptions=True)

    async def _check_endpoint(self, endpoint: MonitoredEndpoint):
        start = time.monotonic()
        status_code = None
        is_success = False
        error_msg = None

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.request(endpoint.method, endpoint.url)
                status_code = response.status_code
                is_success = 200 <= status_code < 400
        except httpx.TimeoutException:
            error_msg = "Request timed out"
        except httpx.ConnectError:
            error_msg = "Connection refused"
        except Exception as e:
            error_msg = str(e)

        response_time_ms = (time.monotonic() - start) * 1000

        # Run anomaly detection
        anomaly_result = detector.record_and_predict(
            endpoint_id=endpoint.id,
            response_time_ms=response_time_ms,
            is_success=is_success,
            status_code=status_code,
        )

        # Determine endpoint status
        if not is_success:
            status = EndpointStatus.DOWN
        elif response_time_ms > settings.RESPONSE_TIME_CRITICAL_MS or anomaly_result.normalized_score > 0.8:
            status = EndpointStatus.DEGRADED
        else:
            status = EndpointStatus.HEALTHY

        async with AsyncSessionLocal() as db:
            # Save metric
            metric = MetricRecord(
                endpoint_id=endpoint.id,
                response_time_ms=round(response_time_ms, 2),
                status_code=status_code,
                is_success=is_success,
                error_message=error_msg,
                is_anomaly=anomaly_result.is_anomaly,
                anomaly_score=anomaly_result.normalized_score,
            )
            db.add(metric)

            # Update endpoint status
            await db.execute(
                MonitoredEndpoint.__table__.update()
                .where(MonitoredEndpoint.id == endpoint.id)
                .values(status=status.value)
            )

            # Raise alert if anomaly or threshold breach
            if anomaly_result.is_anomaly or not is_success:
                severity = AlertSeverity.CRITICAL if not is_success else AlertSeverity.WARNING
                factors_str = "; ".join(anomaly_result.contributing_factors) or "ML anomaly detected"
                alert = Alert(
                    endpoint_id=endpoint.id,
                    severity=severity.value,
                    message=f"Anomaly on {endpoint.name}: {factors_str}",
                    metric_type="response_time_ms" if is_success else "availability",
                    metric_value=response_time_ms,
                )
                db.add(alert)

            await db.commit()

        # Broadcast via WebSocket
        await self.ws_manager.broadcast({
            "type": "metric_update",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "endpoint": {
                "id": endpoint.id,
                "name": endpoint.name,
                "url": endpoint.url,
                "status": status.value,
            },
            "metric": {
                "response_time_ms": round(response_time_ms, 2),
                "status_code": status_code,
                "is_success": is_success,
                "error_message": error_msg,
            },
            "anomaly": {
                "is_anomaly": anomaly_result.is_anomaly,
                "score": anomaly_result.normalized_score,
                "factors": anomaly_result.contributing_factors,
                "confidence": anomaly_result.confidence,
            },
        })

        logger.info(
            f"[{endpoint.name}] {response_time_ms:.0f}ms | "
            f"{'✅' if is_success else '❌'} | "
            f"anomaly={'🔴' if anomaly_result.is_anomaly else '🟢'} "
            f"({anomaly_result.normalized_score:.2f})"
        )
