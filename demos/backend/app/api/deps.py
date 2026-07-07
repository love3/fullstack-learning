"""Dependency wiring (composition root for a request).

FastAPI resolves these providers per-request, injecting a DB session into the
repository, and the repository into the service. This is dependency injection
via FastAPI's `Depends`.
"""
from __future__ import annotations

from fastapi import Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.repositories.task_repository import TaskRepository
from app.services.task_service import TaskService


def get_task_repository(db: Session = Depends(get_db)) -> TaskRepository:
    return TaskRepository(db)


def get_task_service(
    repo: TaskRepository = Depends(get_task_repository),
) -> TaskService:
    return TaskService(repo)
