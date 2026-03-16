"""
Seed Service - Populates demo endpoint data on first run
"""

from app.core.database import AsyncSessionLocal
from app.models.models import MonitoredEndpoint
from sqlalchemy import select
import logging

logger = logging.getLogger(__name__)

DEMO_ENDPOINTS = [
    {
        "name": "JSONPlaceholder - Posts",
        "url": "https://jsonplaceholder.typicode.com/posts/1",
        "method": "GET",
        "description": "Demo REST API endpoint - Posts resource",
    },
    {
        "name": "JSONPlaceholder - Users",
        "url": "https://jsonplaceholder.typicode.com/users",
        "method": "GET",
        "description": "Demo REST API endpoint - Users list",
    },
    {
        "name": "GitHub API Status",
        "url": "https://api.github.com",
        "method": "GET",
        "description": "GitHub REST API root - uptime check",
    },
    {
        "name": "HTTPBin - Delay (Fast)",
        "url": "https://httpbin.org/delay/1",
        "method": "GET",
        "description": "Simulated 1s response delay endpoint",
    },
    {
        "name": "HTTPBin - Status 200",
        "url": "https://httpbin.org/status/200",
        "method": "GET",
        "description": "Always returns 200 OK",
    },
]


async def seed_demo_data():
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(MonitoredEndpoint))
        existing = result.scalars().all()

        if existing:
            logger.info(f"Skipping seed — {len(existing)} endpoints already exist")
            return

        for ep_data in DEMO_ENDPOINTS:
            endpoint = MonitoredEndpoint(**ep_data)
            db.add(endpoint)

        await db.commit()
        logger.info(f"✅ Seeded {len(DEMO_ENDPOINTS)} demo endpoints")
