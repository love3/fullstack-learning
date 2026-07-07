"""Application configuration.

Centralizes all settings so the rest of the app never reads environment
variables directly. This is the "configuration" concern of the architecture.
"""
from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed, validated settings loaded from environment variables / .env."""

    model_config = SettingsConfigDict(env_file=".env", env_prefix="APP_", extra="ignore")

    app_name: str = "Task Manager API"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./tasks.db"

    # Comma-separated list of allowed CORS origins (the two demo frontends).
    cors_origins: str = (
        "http://localhost:5173,http://localhost:5174,"
        "http://127.0.0.1:5173,http://127.0.0.1:5174"
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
