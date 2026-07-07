"""Database engine and session management (infrastructure layer).

The rest of the app depends on the `get_db` dependency rather than on a
concrete engine, which keeps persistence details isolated and swappable.
"""
from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings

# `check_same_thread` is only needed for SQLite; harmless for the demo.
_connect_args = (
    {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
)

engine = create_engine(settings.database_url, connect_args=_connect_args, future=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


class Base(DeclarativeBase):
    """Declarative base class for all ORM models."""


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a scoped DB session and always closes it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create tables. In production you'd use Alembic migrations instead."""
    # Import models so they are registered on the metadata before create_all.
    from app.models import task  # noqa: F401

    Base.metadata.create_all(bind=engine)
