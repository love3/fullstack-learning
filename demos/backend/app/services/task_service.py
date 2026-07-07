"""Service layer — business logic and use-cases.

Controllers (API routes) call the service; the service enforces rules and
orchestrates the repository. This is where domain logic lives, kept free of
HTTP and persistence concerns.
"""
from __future__ import annotations

from app.models.task import Task, TaskStatus
from app.repositories.task_repository import TaskRepository
from app.schemas.task import TaskCreate, TaskUpdate


class TaskNotFoundError(Exception):
    """Raised when a task does not exist. Translated to HTTP 404 at the edge."""

    def __init__(self, task_id: int) -> None:
        super().__init__(f"Task {task_id} not found")
        self.task_id = task_id


class TaskService:
    def __init__(self, repository: TaskRepository) -> None:
        self._repo = repository

    def list_tasks(self, status: TaskStatus | None = None) -> list[Task]:
        return self._repo.list(status=status)

    def get_task(self, task_id: int) -> Task:
        task = self._repo.get(task_id)
        if task is None:
            raise TaskNotFoundError(task_id)
        return task

    def create_task(self, payload: TaskCreate) -> Task:
        task = Task(
            title=payload.title.strip(),
            description=payload.description,
            status=payload.status,
        )
        return self._repo.add(task)

    def update_task(self, task_id: int, payload: TaskUpdate) -> Task:
        task = self.get_task(task_id)
        data = payload.model_dump(exclude_unset=True)
        if "title" in data and data["title"] is not None:
            data["title"] = data["title"].strip()
        for field, value in data.items():
            setattr(task, field, value)
        return self._repo.update(task)

    def delete_task(self, task_id: int) -> None:
        task = self.get_task(task_id)
        self._repo.delete(task)
