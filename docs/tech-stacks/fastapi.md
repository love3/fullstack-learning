# FastAPI — Zero to Hero

## What It Is & Why Use It

**FastAPI** is a modern, high-performance Python web framework for building APIs, built on:
- **Starlette** (ASGI framework) for the async web toolkit,
- **Pydantic** for data validation and serialization using Python type hints.

Key selling points:
- **Async-first**: Built on ASGI, handles high concurrency for I/O-bound workloads.
- **Type-driven**: Uses Python type hints to validate, serialize, and document automatically.
- **Automatic docs**: Generates OpenAPI (Swagger UI at `/docs`, ReDoc at `/redoc`) for free.
- **Fast**: Among the fastest Python frameworks (comparable to Node/Go for I/O-bound work).
- **Editor support**: Full autocompletion and type checking.

### When to Use FastAPI

| Choose FastAPI when... | Consider alternatives when... |
|------------------------|-------------------------------|
| Building JSON/REST APIs, microservices | Building server-rendered HTML apps (Django/Flask) |
| You need async I/O & high concurrency | Team prefers sync/simple (Flask) |
| You want auto OpenAPI docs & validation | You need a full admin/ORM suite (Django) |
| Serving ML models with typed inputs | Legacy WSGI-only infra |

### Where It Fits in a Fullstack App

```
[ SPA / Mobile ]  ── HTTP/JSON ──▶  [ Uvicorn/Gunicorn (ASGI) ]
                                            │
                                            ▼
                                     [ FastAPI app ]
                                       ├── SQLAlchemy (async) ──▶ PostgreSQL
                                       ├── Redis (cache/queue)
                                       └── background tasks / Celery
```

FastAPI is the **async backend/API layer**, ideal for high-throughput microservices and ML inference endpoints.

---

## Installation / Quick Start

### macOS & Linux

```bash
python3 --version                  # need 3.8+ (3.10+ recommended)
mkdir myapi && cd myapi
python3 -m venv venv
source venv/bin/activate

pip install --upgrade pip
pip install "fastapi[standard]"    # includes uvicorn, etc.
# or minimal:
pip install fastapi uvicorn
```

### Hello World

```python
# main.py
from fastapi import FastAPI

app = FastAPI(title="My API", version="1.0.0")

@app.get("/")
async def root():
    return {"message": "Hello, World!"}
```

```bash
# Run with the CLI (dev mode: auto-reload)
fastapi dev main.py                # newer FastAPI CLI
# or classic:
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Open:
- `http://127.0.0.1:8000/docs`  → Swagger UI
- `http://127.0.0.1:8000/redoc` → ReDoc
- `http://127.0.0.1:8000/openapi.json` → raw OpenAPI schema

---

## Core Concepts (Progressive)

### 1. Path Operations & Parameters

```python
from fastapi import FastAPI
app = FastAPI()

# Path parameter (typed & validated automatically)
@app.get("/items/{item_id}")
async def read_item(item_id: int):     # non-int -> 422 automatically
    return {"item_id": item_id}

# Query parameters (function args not in path)
@app.get("/search")
async def search(q: str | None = None, limit: int = 10, offset: int = 0):
    return {"q": q, "limit": limit, "offset": offset}

# Path + query combined
@app.get("/users/{user_id}/posts")
async def user_posts(user_id: int, published: bool = True):
    return {"user_id": user_id, "published": published}
```

HTTP method decorators: `@app.get/post/put/patch/delete/options/head`.

### 2. Request Body with Pydantic

```python
from pydantic import BaseModel, EmailStr, Field
from fastapi import FastAPI

app = FastAPI()

class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    email: EmailStr
    age: int | None = Field(default=None, ge=0, le=150)

class UserOut(BaseModel):
    id: int
    name: str
    email: EmailStr

@app.post("/users", response_model=UserOut, status_code=201)
async def create_user(user: UserCreate):
    # user is validated & parsed. response_model filters output fields.
    return {"id": 1, **user.model_dump()}
```

- Request body auto-parsed from JSON and validated → 422 with details on failure.
- `response_model` controls & validates the output (hides extra fields like passwords).

### 3. Validation Details (Query, Path, Body metadata)

```python
from fastapi import Query, Path, Body
from typing import Annotated

@app.get("/products")
async def products(
    q: Annotated[str, Query(min_length=3, max_length=50, pattern="^[a-z]+$")] = "abc",
    page: Annotated[int, Query(ge=1)] = 1,
):
    return {"q": q, "page": page}

@app.get("/products/{pid}")
async def product(pid: Annotated[int, Path(gt=0)]):
    return {"pid": pid}
```

Pydantic validators for cross-field logic:

```python
from pydantic import BaseModel, model_validator

class SignUp(BaseModel):
    password: str
    password_confirm: str

    @model_validator(mode="after")
    def passwords_match(self):
        if self.password != self.password_confirm:
            raise ValueError("passwords do not match")
        return self
```

### 4. Response Handling

```python
from fastapi import FastAPI, status
from fastapi.responses import JSONResponse, PlainTextResponse, RedirectResponse

@app.get("/custom", status_code=status.HTTP_202_ACCEPTED)
async def custom():
    return {"queued": True}

@app.get("/text", response_class=PlainTextResponse)
async def text():
    return "plain text"

@app.get("/go")
async def go():
    return RedirectResponse(url="/docs")

@app.get("/manual")
async def manual():
    return JSONResponse(content={"x": 1}, status_code=200, headers={"X-Custom": "1"})
```

### 5. Dependency Injection

FastAPI's most powerful feature. Dependencies are reusable functions that provide values (DB sessions, current user, pagination) and run automatically.

```python
from fastapi import Depends
from typing import Annotated

# A dependency
def pagination(skip: int = 0, limit: int = 20):
    return {"skip": skip, "limit": limit}

@app.get("/items")
async def list_items(pg: Annotated[dict, Depends(pagination)]):
    return pg

# Sub-dependencies & yield (setup/teardown)
def get_db():
    db = SessionLocal()
    try:
        yield db            # value injected
    finally:
        db.close()          # runs after response

@app.get("/db-items")
async def db_items(db=Depends(get_db)):
    return db.query(...)
```

Dependencies can be class-based, nested, cached per-request, and applied globally or per-router.

### 6. Async & Concurrency

```python
import asyncio
import httpx

@app.get("/async-fetch")
async def async_fetch():
    async with httpx.AsyncClient() as client:
        r = await client.get("https://httpbin.org/get")
    return r.json()

# CPU-bound or blocking sync libs: use a normal 'def' (runs in a threadpool)
@app.get("/sync")
def sync_endpoint():
    result = blocking_library_call()   # FastAPI runs this in a threadpool
    return result
```

**Rule of thumb**: use `async def` for `await`-able I/O (async DB drivers, httpx). Use plain `def` for blocking libraries — FastAPI offloads them to a threadpool so they don't block the event loop. Never call blocking code directly inside an `async def`.

### 7. Background Tasks

```python
from fastapi import BackgroundTasks

def send_email(to: str, msg: str):
    ...  # slow I/O

@app.post("/notify")
async def notify(email: str, bg: BackgroundTasks):
    bg.add_task(send_email, email, "Welcome!")
    return {"status": "queued"}   # returns immediately; task runs after response
```

For heavy/distributed jobs, use **Celery** or **ARQ** with Redis/RabbitMQ.

### 8. Routers (structuring larger apps)

```python
# routers/users.py
from fastapi import APIRouter
router = APIRouter(prefix="/users", tags=["users"])

@router.get("/")
async def list_users():
    return [{"id": 1}]

@router.get("/{uid}")
async def get_user(uid: int):
    return {"id": uid}
```

```python
# main.py
from fastapi import FastAPI
from routers import users
app = FastAPI()
app.include_router(users.router)
```

---

## Middleware

```python
import time
from fastapi import Request

@app.middleware("http")
async def add_process_time(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    response.headers["X-Process-Time"] = str(time.perf_counter() - start)
    return response
```

### CORS

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://myfrontend.com"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

### Lifespan (startup/shutdown)

```python
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    # startup: open pools, connect redis, etc.
    app.state.pool = await create_pool()
    yield
    # shutdown: cleanup
    await app.state.pool.close()

app = FastAPI(lifespan=lifespan)
```

---

## Authentication

### OAuth2 password flow + JWT

```bash
pip install "python-jose[cryptography]" "passlib[bcrypt]" python-multipart
```

```python
from datetime import datetime, timedelta, timezone
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import jwt, JWTError
from passlib.context import CryptContext
from typing import Annotated

SECRET_KEY = "REPLACE_WITH_ENV_SECRET"   # load from env in real apps
ALGORITHM = "HS256"

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")
app = FastAPI()

def verify_password(plain, hashed): return pwd_context.verify(plain, hashed)
def hash_password(pw): return pwd_context.hash(pw)

def create_access_token(sub: str, expires_minutes=30):
    exp = datetime.now(timezone.utc) + timedelta(minutes=expires_minutes)
    return jwt.encode({"sub": sub, "exp": exp}, SECRET_KEY, algorithm=ALGORITHM)

@app.post("/token")
async def login(form: Annotated[OAuth2PasswordRequestForm, Depends()]):
    # verify user & password against DB...
    token = create_access_token(sub=form.username)
    return {"access_token": token, "token_type": "bearer"}

async def get_current_user(token: Annotated[str, Depends(oauth2_scheme)]):
    creds_exc = HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid credentials")
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
        if username is None:
            raise creds_exc
    except JWTError:
        raise creds_exc
    return {"username": username}

@app.get("/me")
async def me(user: Annotated[dict, Depends(get_current_user)]):
    return user
```

The Swagger UI shows an **Authorize** button automatically for OAuth2 schemes.

---

## Database Access

### SQLAlchemy (sync) with dependency-injected session

```bash
pip install sqlalchemy psycopg2-binary
```

```python
from sqlalchemy import create_engine, Column, Integer, String
from sqlalchemy.orm import declarative_base, sessionmaker, Session

engine = create_engine("postgresql://user:pass@localhost/mydb")
SessionLocal = sessionmaker(bind=engine, autoflush=False)
Base = declarative_base()

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    email = Column(String, unique=True, index=True)
    name = Column(String)

Base.metadata.create_all(engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.post("/users2")
def create_user(user: UserCreate, db: Session = Depends(get_db)):
    obj = User(email=user.email, name=user.name)
    db.add(obj); db.commit(); db.refresh(obj)
    return {"id": obj.id, "email": obj.email}
```

### Async SQLAlchemy 2.0

```bash
pip install "sqlalchemy[asyncio]" asyncpg
```

```python
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy import select

engine = create_async_engine("postgresql+asyncpg://user:pass@localhost/mydb")
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)

async def get_async_db():
    async with AsyncSessionLocal() as session:
        yield session

@app.get("/users3/{uid}")
async def get_user(uid: int, db: AsyncSession = Depends(get_async_db)):
    result = await db.execute(select(User).where(User.id == uid))
    user = result.scalar_one_or_none()
    return {"id": user.id, "email": user.email} if user else {"error": "not found"}
```

Use **Alembic** for migrations: `alembic init`, `alembic revision --autogenerate -m "msg"`, `alembic upgrade head`.

---

## Error Handling

```python
from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError

@app.get("/items/{item_id}")
async def get_item(item_id: int):
    if item_id > 1000:
        raise HTTPException(status_code=404, detail="Item not found",
                            headers={"X-Error": "not-found"})
    return {"item_id": item_id}

# Custom exception + handler
class OutOfStock(Exception):
    def __init__(self, sku): self.sku = sku

@app.exception_handler(OutOfStock)
async def out_of_stock_handler(request: Request, exc: OutOfStock):
    return JSONResponse(status_code=409, content={"error": f"{exc.sku} out of stock"})

# Override default validation error format
@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content={"errors": exc.errors()})
```

---

## Testing

```bash
pip install pytest httpx
```

```python
# test_main.py
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_root():
    r = client.get("/")
    assert r.status_code == 200
    assert r.json() == {"message": "Hello, World!"}

def test_create_user():
    r = client.post("/users", json={"name": "Bob", "email": "b@x.com"})
    assert r.status_code == 201
    assert r.json()["email"] == "b@x.com"

def test_validation_error():
    r = client.post("/users", json={"name": ""})   # missing email
    assert r.status_code == 422
```

Async tests use `httpx.AsyncClient` with `ASGITransport`:

```python
import pytest, httpx
from httpx import ASGITransport
from main import app

@pytest.mark.asyncio
async def test_async_root():
    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as ac:
        r = await ac.get("/")
    assert r.status_code == 200
```

### Overriding dependencies in tests

```python
def override_get_db():
    # yield a test DB session
    ...
app.dependency_overrides[get_db] = override_get_db
```

---

## Recommended Project Structure

```
myapi/
├── app/
│   ├── main.py            # FastAPI() + include_router + middleware
│   ├── config.py          # pydantic-settings for env config
│   ├── database.py        # engine, SessionLocal, get_db
│   ├── models/            # SQLAlchemy models
│   ├── schemas/           # Pydantic models (request/response)
│   ├── routers/           # APIRouter modules
│   ├── crud/              # DB access functions
│   ├── dependencies.py    # shared Depends (auth, pagination)
│   └── core/security.py   # hashing, JWT
├── alembic/               # migrations
├── tests/
├── requirements.txt
└── Dockerfile
```

### Config with pydantic-settings

```python
# config.py
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str
    secret_key: str
    debug: bool = False
    class Config:
        env_file = ".env"

settings = Settings()   # reads env vars / .env
```

---

## Deployment

```bash
pip install "uvicorn[standard]" gunicorn
```

```bash
# Uvicorn directly (single process, dev/simple)
uvicorn app.main:app --host 0.0.0.0 --port 8000

# Production: Gunicorn managing Uvicorn workers
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker -b 0.0.0.0:8000
```

### Dockerfile

```dockerfile
FROM python:3.12-slim
WORKDIR /code
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY ./app ./app
CMD ["gunicorn", "app.main:app", "-w", "4", \
     "-k", "uvicorn.workers.UvicornWorker", "-b", "0.0.0.0:8000"]
```

Put Nginx/ALB in front for TLS, buffering, and load balancing. Worker count rule of thumb: `2 * CPU_cores + 1`.

---

## Best Practices

- Separate **request schemas** (`UserCreate`) from **response schemas** (`UserOut`) — never leak internal fields like `password_hash`.
- Always use `response_model` to control output shape and validation.
- Use **dependency injection** for DB sessions, auth, and shared logic (great for testing via `dependency_overrides`).
- Load config/secrets via `pydantic-settings` from environment variables.
- Use `async def` only when you truly `await`; use plain `def` for blocking libraries so they run in the threadpool.
- Use async DB drivers (asyncpg) if you go fully async — don't mix blocking DB calls in async routes.
- Add global exception handlers for consistent error responses.
- Version your API (`/api/v1`) and use `tags` for organized docs.
- Add health-check endpoints (`/healthz`) for orchestrators.

## Common Pitfalls

- Calling blocking code (e.g., `requests`, sync DB) directly in `async def` → blocks the event loop and kills concurrency.
- Forgetting `response_model` and leaking sensitive fields.
- Not using `--reload` only in dev (it's slow/unsafe in prod).
- Mutable default parameter values.
- Doing heavy CPU work in the event loop (use processes / a task queue).
- Reusing a single DB session across requests (use per-request sessions via `Depends`).
- Hardcoding secrets in code.

---

## Cheat Sheet

```bash
pip install "fastapi[standard]"
fastapi dev main.py                # dev server, auto-reload
uvicorn main:app --reload
gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker -b 0.0.0.0:8000

# Docs at /docs (Swagger), /redoc, /openapi.json

# Alembic migrations
alembic init alembic
alembic revision --autogenerate -m "msg"
alembic upgrade head
```

```python
from fastapi import FastAPI, Depends, HTTPException, Query, Path, Body, status
from pydantic import BaseModel, Field, EmailStr

@app.get("/x/{id}")           # path op
async def h(id: int, q: str = Query(default=None)): ...
class In(BaseModel): name: str
@app.post("/y", response_model=Out, status_code=201)
async def create(body: In, dep=Depends(get_thing)): ...
raise HTTPException(404, "not found")
```

---

## Interview Questions

**1. What is FastAPI and what is it built on?**
FastAPI is a modern async Python API framework built on **Starlette** (ASGI web toolkit) and **Pydantic** (validation/serialization via type hints). It offers automatic validation, serialization, and OpenAPI documentation.

**2. WSGI vs ASGI — where does FastAPI fit?**
WSGI is the synchronous Python web interface (Flask/Django-sync). ASGI is the asynchronous successor supporting async/await, WebSockets, and long-lived connections. FastAPI is an ASGI framework, run by ASGI servers like Uvicorn.

**3. When should you use `async def` vs `def` for a path operation?**
Use `async def` when the handler `await`s non-blocking I/O (async DB drivers, httpx). Use plain `def` when calling blocking/sync libraries — FastAPI runs those in a threadpool to avoid blocking the event loop. Never call blocking code directly inside `async def`.

**4. How does FastAPI perform validation?**
Through Pydantic models and type hints. Request bodies, query/path params are parsed and validated against declared types and constraints; invalid input returns a structured 422 response automatically.

**5. What is `response_model` and why use it?**
It declares the schema used to filter, validate, and serialize the response. It prevents leaking internal fields (e.g., password hashes), documents the response in OpenAPI, and enforces the output contract.

**6. Explain FastAPI's dependency injection system.**
Dependencies are callables declared via `Depends()`. FastAPI resolves them per request, injects their return values, caches them within a request, supports sub-dependencies, and allows `yield` for setup/teardown (e.g., DB sessions). They can be overridden in tests via `app.dependency_overrides`.

**7. How does FastAPI generate documentation?**
It builds an OpenAPI schema from your type hints, Pydantic models, and route metadata, serving interactive Swagger UI at `/docs` and ReDoc at `/redoc`, plus raw JSON at `/openapi.json`.

**8. How do you handle authentication in FastAPI?**
Commonly OAuth2 password flow issuing JWTs. Use `OAuth2PasswordBearer` as a dependency to extract the bearer token, decode/verify the JWT, and return the current user. Security schemes integrate into Swagger's Authorize button.

**9. How do background tasks work, and when do you need Celery instead?**
`BackgroundTasks` runs lightweight work after returning the response, within the same process. For heavy, long-running, retryable, or distributed jobs, use a dedicated task queue like Celery or ARQ backed by Redis/RabbitMQ.

**10. How do you manage database sessions?**
Provide a per-request session via a `yield` dependency (`get_db`) that creates and closes the session. This ensures each request gets an isolated session and proper cleanup, and enables easy test overrides.

**11. What is the `lifespan` handler used for?**
It manages application startup and shutdown logic (opening/closing connection pools, Redis clients, ML model loading) using an async context manager passed to `FastAPI(lifespan=...)`.

**12. How do you deploy FastAPI in production?**
Run Uvicorn workers managed by Gunicorn (`-k uvicorn.workers.UvicornWorker`), behind Nginx/ALB for TLS and load balancing, containerized via Docker. Worker count ≈ `2*CPU + 1`. Never use `--reload` in production.

**13. How do you test FastAPI endpoints?**
Use `TestClient` (based on httpx/requests) for sync tests, or `httpx.AsyncClient` with `ASGITransport` for async. Override dependencies with `app.dependency_overrides` to inject test DBs/mocks.

**14. What are common performance pitfalls?**
Blocking the event loop with sync I/O in async routes, doing CPU-bound work inline, sharing DB sessions across requests, and not using connection pooling. Offload CPU work to processes/queues and use async drivers end-to-end.

**15. How does FastAPI compare to Flask?**
FastAPI is async/ASGI, type-hint-driven with built-in validation and auto OpenAPI docs, and faster for I/O-bound concurrency. Flask is sync/WSGI, minimal, with validation/docs added via extensions. Choose FastAPI for modern high-concurrency typed APIs; Flask for simple sync apps or when the ecosystem/experience fits.
