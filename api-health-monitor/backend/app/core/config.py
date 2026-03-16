"""
Configuration settings using pydantic-settings
"""

from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # App
    APP_NAME: str = "AI-Powered API Health Monitor"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True

    # Database
    DATABASE_URL: str = "sqlite+aiosqlite:///./health_monitor.db"

    # Monitoring
    MONITOR_INTERVAL_SECONDS: int = 15
    ANOMALY_WINDOW_SIZE: int = 50
    ANOMALY_CONTAMINATION: float = 0.1

    # Alert thresholds
    RESPONSE_TIME_WARNING_MS: int = 1000
    RESPONSE_TIME_CRITICAL_MS: int = 3000
    ERROR_RATE_WARNING: float = 0.05
    ERROR_RATE_CRITICAL: float = 0.15

    class Config:
        env_file = ".env"


settings = Settings()
