# Demos

A single fullstack **Task Manager** application, built to showcase the
frontend & backend architecture concepts from
[`docs/architecture`](../docs/architecture). The same app is implemented twice
on the frontend — once in **React** and once in **Vue** — both talking to a
shared **Python (FastAPI)** backend.

## What it demonstrates (maps to the architecture docs)

The whole stack is a concrete example of **layered / clean architecture**:

```
┌─────────────────────────────────────────────────────────────────┐
│  Frontend (React or Vue)                                          │
│                                                                   │
│   Components  ──►  State (hook / Pinia store)  ──►  Service  ──►  API client
│   (presentation)   (UI state + actions)          (use-cases)    (HTTP / offline)
└─────────────────────────────────────────────────────────────────┘
                                │  REST / JSON
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│  Backend (FastAPI)                                                │
│                                                                   │
│   API routes  ──►  Service layer  ──►  Repository  ──►  Database  │
│   (controllers)    (business logic)    (data access)    (SQLAlchemy / SQLite)
└─────────────────────────────────────────────────────────────────┘
```

- **Separation of concerns**: HTTP, business logic, and persistence are isolated
  layers on both sides.
- **Dependency injection**: FastAPI wires `DB → Repository → Service` per request
  (`app/api/deps.py`).
- **DTOs vs entities**: Pydantic schemas (`schemas/`) are separate from the ORM
  model (`models/`).
- **Repository pattern on the frontend too**: the API client exposes a repository
  interface with a real-backend implementation *and* a `localStorage` fallback.

## Layout

```
demos/
├── backend/            # FastAPI app (layered architecture) + tests + Dockerfile
│   └── app/{api,services,repositories,models,schemas,db,core}
├── frontend-react/     # React 18 + Vite + TS  (components → hook → service → api)
├── frontend-vue/       # Vue 3 + Pinia + Vite + TS (components → store → service → api)
├── landing.html        # Landing page published at the Pages site root
└── docker-compose.yml  # Runs all three together
```

## Run everything with Docker (recommended — macOS & Linux)

```bash
cd demos
docker compose up --build        # or: docker-compose up --build  (older installs)
```

Then open:

| Service        | URL                          |
| -------------- | ---------------------------- |
| React demo     | http://localhost:5173        |
| Vue demo       | http://localhost:5174        |
| Backend API    | http://localhost:8000        |
| API docs (Swagger) | http://localhost:8000/docs |

Stop with `Ctrl+C`, and `docker compose down -v` to remove the data volume.

## Run each piece manually

### Backend (Python 3.11+)

```bash
cd demos/backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload        # http://localhost:8000/docs
pytest -q                            # run the test suite
```

### React frontend (Node 18+)

```bash
cd demos/frontend-react
npm install
npm run dev                          # http://localhost:5173
```

### Vue frontend (Node 18+)

```bash
cd demos/frontend-vue
npm install
npm run dev                          # http://localhost:5174
```

Set `VITE_API_BASE` (see `.env.example`) if your backend is not on
`http://localhost:8000`.

## Hosted version (GitHub Pages)

The frontends are published to GitHub Pages by
[`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml).
Because Pages only serves **static** files, the hosted build automatically runs
in **offline demo mode** (data persists in the browser's `localStorage`). Run the
stack locally with Docker to exercise the real Python backend.

To enable Pages: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## API reference

| Method | Path                     | Description              |
| ------ | ------------------------ | ------------------------ |
| GET    | `/api/v1/tasks`          | List tasks (`?status=`)  |
| POST   | `/api/v1/tasks`          | Create a task            |
| GET    | `/api/v1/tasks/{id}`     | Get one task             |
| PATCH  | `/api/v1/tasks/{id}`     | Partially update a task  |
| DELETE | `/api/v1/tasks/{id}`     | Delete a task            |
| GET    | `/health`                | Health check             |
