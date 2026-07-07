# Fullstack Learning

A comprehensive, zero-to-hero learning resource for fullstack engineering interview
preparation — covering tech stacks, data structures & algorithms, frontend/backend
architecture, curated interview Q&A, and runnable demo projects.

> **Live demos:** once GitHub Pages is enabled, the demo frontends are published at
> `https://love3.github.io/fullstack-learning/` (React + Vue). The Python backend runs
> locally via Docker Compose — see [`demos/`](./demos).

## Repository layout

```
fullstack-learning/
├── interview-qa/            # Curated interview questions & answers
│   ├── general-fullstack.md
│   ├── frontend.md
│   ├── backend.md
│   ├── databases.md
│   ├── devops.md
│   ├── system-design.md
│   └── behavioral.md
├── docs/
│   ├── tech-stacks/         # Zero-to-hero guides per technology
│   ├── dsa/                 # Data structures & algorithms
│   └── architecture/        # Frontend & backend architecture
└── demos/                   # Runnable fullstack demo (Python backend + React & Vue frontends)
```

## How to use this repo

1. **Learn the fundamentals** — start with [`docs/dsa`](./docs/dsa) and
   [`docs/architecture`](./docs/architecture).
2. **Master the stack** — work through [`docs/tech-stacks`](./docs/tech-stacks).
3. **Practice interviews** — drill the [`interview-qa`](./interview-qa) sets.
4. **Build & showcase** — run the [`demos`](./demos) locally and study how the
   architecture concepts are applied in real code.

## Tech stacks covered

Flask · FastAPI · Vue · React · TypeScript · Node/Express · Docker · Kubernetes ·
Redis · MongoDB · MySQL · PostgreSQL · Jenkins · CI/CD · Git · Linux · Nginx ·
Kafka/RabbitMQ · GraphQL · Elasticsearch · Spark / Databricks (Big Data) ·
Testing · Observability · Terraform · Cloud (AWS)

## Table of contents

- [Interview Q&A](./interview-qa/README.md)
- [Tech Stacks](./docs/tech-stacks/README.md)
- [Data Structures & Algorithms](./docs/dsa/README.md)
- [Architecture](./docs/architecture/README.md)
- [Demos](./demos/README.md)

## Running the demos

See [`demos/README.md`](./demos/README.md). In short:

```bash
cd demos
docker compose up --build      # backend on :8000, React on :5173, Vue on :5174
```

Works on both **macOS** and **Linux**.

---

_Generated as an interview-prep study resource. Contributions and corrections welcome._
