"""Application entrypoint — assembles the FastAPI app (the "framework" edge).

Wires middleware, routers, lifecycle hooks, and health/seed endpoints. This is
the thin outer layer of the layered architecture:

    HTTP ->  API routes  ->  Service  ->  Repository  ->  Database
             (controllers)   (business)   (data access)   (SQLAlchemy)
"""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import tasks
from app.core.config import settings
from app.db.database import SessionLocal, init_db
from app.models.task import Task, TaskStatus


def _seed_if_empty() -> None:
    """Populate a few sample tasks on first run so the demo isn't empty."""
    db = SessionLocal()
    try:
        if db.query(Task).count() == 0:
            db.add_all(
                [
                    Task(
                        title="Read the architecture docs",
                        description="Study docs/architecture/backend-architecture.md",
                        status=TaskStatus.TODO,
                    ),
                    Task(
                        title="Run the demo with docker compose",
                        description="cd demos && docker compose up --build",
                        status=TaskStatus.IN_PROGRESS,
                    ),
                    Task(
                        title="Star the repo",
                        description="If this helped your interview prep!",
                        status=TaskStatus.DONE,
                    ),
                ]
            )
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    _seed_if_empty()
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Layered-architecture demo API backing the React & Vue frontends.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(tasks.router, prefix=settings.api_v1_prefix)


@app.get("/health", tags=["meta"])
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/", tags=["meta"])
def root() -> dict[str, str]:
    return {"name": settings.app_name, "docs": "/docs", "health": "/health"}
