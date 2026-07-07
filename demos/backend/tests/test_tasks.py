"""API + service integration tests using an in-memory SQLite database."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.database import Base, get_db
from app.main import app

# StaticPool keeps a single shared connection so the in-memory schema persists
# across sessions within the test process.
engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
    future=True,
)
TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


def _override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def _setup_db():
    Base.metadata.create_all(bind=engine)
    app.dependency_overrides[get_db] = _override_get_db
    yield
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


client = TestClient(app)
API = "/api/v1/tasks"


def test_create_and_get_task():
    resp = client.post(API, json={"title": "Write tests"})
    assert resp.status_code == 201
    task = resp.json()
    assert task["title"] == "Write tests"
    assert task["status"] == "todo"

    resp = client.get(f"{API}/{task['id']}")
    assert resp.status_code == 200
    assert resp.json()["id"] == task["id"]


def test_list_and_filter():
    client.post(API, json={"title": "A", "status": "todo"})
    client.post(API, json={"title": "B", "status": "done"})
    assert len(client.get(API).json()) == 2
    done = client.get(API, params={"status": "done"}).json()
    assert len(done) == 1 and done[0]["title"] == "B"


def test_update_task():
    tid = client.post(API, json={"title": "old"}).json()["id"]
    resp = client.patch(f"{API}/{tid}", json={"title": "new", "status": "in_progress"})
    assert resp.status_code == 200
    assert resp.json()["title"] == "new"
    assert resp.json()["status"] == "in_progress"


def test_delete_task():
    tid = client.post(API, json={"title": "temp"}).json()["id"]
    assert client.delete(f"{API}/{tid}").status_code == 204
    assert client.get(f"{API}/{tid}").status_code == 404


def test_validation_error():
    assert client.post(API, json={"title": ""}).status_code == 422


def test_missing_task_404():
    assert client.get(f"{API}/999999").status_code == 404
