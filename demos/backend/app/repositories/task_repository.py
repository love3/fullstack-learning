"""Repository layer — encapsulates ALL data-access logic for Tasks.

The service layer talks to this class instead of the ORM directly. Swapping
SQLite for Postgres, or SQLAlchemy for another ORM, only touches this file.
"""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.task import Task, TaskStatus


class TaskRepository:
    def __init__(self, db: Session) -> None:
        self._db = db

    def list(self, status: TaskStatus | None = None) -> list[Task]:
        stmt = select(Task).order_by(Task.created_at.desc())
        if status is not None:
            stmt = stmt.where(Task.status == status)
        return list(self._db.scalars(stmt).all())

    def get(self, task_id: int) -> Task | None:
        return self._db.get(Task, task_id)

    def add(self, task: Task) -> Task:
        self._db.add(task)
        self._db.commit()
        self._db.refresh(task)
        return task

    def update(self, task: Task) -> Task:
        self._db.commit()
        self._db.refresh(task)
        return task

    def delete(self, task: Task) -> None:
        self._db.delete(task)
        self._db.commit()
