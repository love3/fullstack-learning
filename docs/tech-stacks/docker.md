# Docker — Zero to Hero

## What It Is & Why Use It

**Docker** is a platform for building, shipping, and running applications inside **containers** — lightweight, isolated, portable units that package your app together with all its dependencies (libraries, runtime, system tools, config).

### The problem Docker solves
- *"It works on my machine"* — containers bundle the exact environment so behavior is identical across dev, CI, staging, and production.
- **Dependency conflicts** — each container has its own isolated filesystem and dependency tree.
- **Slow provisioning** — containers start in milliseconds vs. minutes for VMs.

### Containers vs. Virtual Machines
| Aspect | Container | Virtual Machine |
| --- | --- | --- |
| Isolation | Process-level (shared kernel) | Full OS (own kernel) |
| Size | MBs | GBs |
| Startup | Milliseconds | Seconds–minutes |
| Overhead | Minimal | Heavy (hypervisor) |
| Portability | Very high | Moderate |

Containers share the host OS kernel and use Linux primitives (**namespaces** for isolation, **cgroups** for resource limits, **union filesystems** for layered images).

### Where it fits in a fullstack app
- Package the **frontend** (built static assets served by Nginx), **backend API** (Flask/FastAPI/Node), **database** (Postgres/MySQL), **cache** (Redis), and **message broker** (Kafka/RabbitMQ) each as containers.
- Compose them locally with `docker compose`.
- Ship the same images to Kubernetes/ECS in production.

---

## Installation / Quick Start

### macOS
```bash
# Docker Desktop (includes Docker Engine, CLI, Compose)
brew install --cask docker
# Launch Docker Desktop app once to start the daemon, then:
docker version
docker run hello-world
```

### Linux (Ubuntu/Debian)
```bash
# Install using the official convenience script
curl -fsSL https://get.docker.com | sh

# Run docker without sudo (log out/in after)
sudo usermod -aG docker "$USER"

# Enable + start the daemon
sudo systemctl enable --now docker

# Verify
docker version
docker run hello-world
```

### First commands
```bash
docker run -it --rm ubuntu:22.04 bash   # interactive throwaway container
docker ps                               # running containers
docker ps -a                            # all containers (incl. stopped)
docker images                           # local images
```

---

## Core Concepts

### 1. Images and Containers
- An **image** is a read-only template (a stack of filesystem layers + metadata).
- A **container** is a running (or stopped) instance of an image with a thin writable layer on top.

```bash
docker pull nginx:1.27          # download image from a registry
docker run -d --name web -p 8080:80 nginx:1.27   # start a container
docker exec -it web sh          # get a shell inside it
docker logs -f web              # stream logs
docker stop web && docker rm web
docker rmi nginx:1.27           # remove image
```

Image naming: `registry/repository:tag` — e.g. `docker.io/library/nginx:1.27`, `ghcr.io/acme/api:v1.2.3`.

### 2. The Dockerfile
A **Dockerfile** is a recipe describing how to build an image.

```dockerfile
# syntax=docker/dockerfile:1
FROM python:3.12-slim

# Set working directory
WORKDIR /app

# System deps (kept minimal)
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Install Python deps first (better layer caching)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source
COPY . .

# Non-root user for security
RUN useradd --create-home appuser
USER appuser

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD curl -f http://localhost:8000/health || exit 1
CMD ["gunicorn", "-b", "0.0.0.0:8000", "app:app"]
```

Build and run:
```bash
docker build -t myapp:1.0 .
docker run -d -p 8000:8000 myapp:1.0
```

### Common Dockerfile instructions
| Instruction | Purpose |
| --- | --- |
| `FROM` | Base image |
| `WORKDIR` | Set/create working directory |
| `COPY` / `ADD` | Copy files in (`ADD` also handles URLs/tar) |
| `RUN` | Execute a command at **build** time (creates a layer) |
| `CMD` | Default command at **run** time (overridable) |
| `ENTRYPOINT` | Fixed executable; args from CMD appended |
| `ENV` | Environment variables |
| `ARG` | Build-time variables |
| `EXPOSE` | Document a port (does not publish) |
| `VOLUME` | Declare a mount point |
| `USER` | Set the runtime user |
| `HEALTHCHECK` | Container health command |

**CMD vs ENTRYPOINT:**
```dockerfile
ENTRYPOINT ["python", "app.py"]   # always runs python app.py
CMD ["--port", "8000"]            # default args, overridable at run
# docker run myimg --port 9000  ->  python app.py --port 9000
```

### 3. Image Layers & Build Cache
Each instruction creates a **layer**. Layers are cached; if a layer and everything above it is unchanged, Docker reuses the cache.

**Golden rule:** put the least-frequently-changing instructions first. Copy dependency manifests and install *before* copying source code so that code changes don't bust the dependency cache.

```dockerfile
COPY package.json package-lock.json ./
RUN npm ci            # cached unless deps change
COPY . .              # changes often, but doesn't re-run npm ci
```

Inspect layers:
```bash
docker history myapp:1.0
docker image inspect myapp:1.0
```

### 4. Multi-stage Builds
Compile in a heavy build stage, ship only the artifacts in a tiny runtime stage.

```dockerfile
# syntax=docker/dockerfile:1

# ---- Build stage ----
FROM node:20 AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build       # produces /app/dist

# ---- Runtime stage ----
FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

Go example (statically linked, distroless runtime):
```dockerfile
FROM golang:1.22 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /bin/server ./cmd/server

FROM gcr.io/distroless/static-debian12
COPY --from=build /bin/server /server
USER nonroot:nonroot
ENTRYPOINT ["/server"]
```

### 5. Volumes & Data Persistence
Containers are ephemeral — their writable layer disappears on `rm`. Use **volumes** or **bind mounts** for persistent data.

```bash
# Named volume (managed by Docker, best for databases)
docker volume create pgdata
docker run -d --name pg -v pgdata:/var/lib/postgresql/data postgres:16

# Bind mount (map a host directory, great for dev live-reload)
docker run -d -v "$(pwd)":/app -w /app node:20 npm run dev

# tmpfs (in-memory, cleared on stop)
docker run --tmpfs /tmp busybox

docker volume ls
docker volume inspect pgdata
docker volume rm pgdata
```

| Type | Managed by Docker | Use case |
| --- | --- | --- |
| Named volume | Yes | Databases, persistent app data |
| Bind mount | No (host path) | Local development, config injection |
| tmpfs | Memory only | Secrets, scratch space |

### 6. Networking
```bash
docker network ls
# Types: bridge (default), host, none, overlay (swarm/multi-host)

# Create a user-defined bridge for DNS-based service discovery
docker network create appnet
docker run -d --name db --network appnet postgres:16
docker run -d --name api --network appnet myapi   # can reach "db" by name
```

- **bridge** (default): isolated network; use user-defined bridges to get container name DNS resolution.
- **host**: share the host network stack (no isolation, best perf).
- **none**: no networking.
- **overlay**: multi-host networking (Swarm/K8s-style).

Port publishing: `-p HOST:CONTAINER` (e.g. `-p 8080:80`). Without `-p`, ports are only reachable inside the Docker network.

### 7. Docker Compose
Define multi-container apps declaratively.

```yaml
# docker-compose.yml
services:
  api:
    build: ./api
    ports:
      - "8000:8000"
    environment:
      DATABASE_URL: postgres://app:app@db:5432/app
      REDIS_URL: redis://cache:6379/0
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped

  db:
    image: postgres:16
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app
      POSTGRES_DB: app
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 5s
      timeout: 3s
      retries: 5

  cache:
    image: redis:7-alpine

  web:
    build: ./frontend
    ports:
      - "3000:80"
    depends_on:
      - api

volumes:
  pgdata:
```

```bash
docker compose up -d          # start all services
docker compose ps             # status
docker compose logs -f api    # follow logs
docker compose exec db psql -U app
docker compose build          # rebuild images
docker compose down           # stop + remove containers/networks
docker compose down -v        # also remove volumes
```

### 8. Registries
```bash
docker login ghcr.io                # authenticate (uses token from env)
docker tag myapp:1.0 ghcr.io/acme/myapp:1.0
docker push ghcr.io/acme/myapp:1.0
docker pull ghcr.io/acme/myapp:1.0
```

Multi-arch builds with Buildx:
```bash
docker buildx create --use
docker buildx build --platform linux/amd64,linux/arm64 -t acme/myapp:1.0 --push .
```

---

## Best Practices

1. **Use small base images** — `alpine`, `-slim`, or `distroless` reduce size and attack surface.
2. **Multi-stage builds** — never ship compilers/build tools to production.
3. **Order layers by change frequency** — deps before source for cache efficiency.
4. **One process per container** — keep containers focused; use an init (`--init` or `tini`) if you need reaping.
5. **Run as non-root** — add a `USER` directive.
6. **Pin versions** — `python:3.12.4-slim` not `python:latest`.
7. **Use `.dockerignore`** — exclude `.git`, `node_modules`, secrets, build artifacts.
8. **Set `HEALTHCHECK`** so orchestrators know real readiness.
9. **Combine `RUN` commands** and clean up in the same layer (`apt-get ... && rm -rf /var/lib/apt/lists/*`).
10. **Never bake secrets into images** — use runtime env vars, mounted secrets, or build secrets (`--mount=type=secret`).

```gitignore
# .dockerignore
.git
node_modules
*.log
.env
dist
__pycache__
```

BuildKit secret mount (secret not stored in image layers):
```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci
```
```bash
docker build --secret id=npmrc,src=$HOME/.npmrc -t app .
```

---

## Security

- **Scan images** for CVEs: `docker scout cves myapp:1.0` or `trivy image myapp:1.0`.
- **Drop capabilities**: `docker run --cap-drop ALL --cap-add NET_BIND_SERVICE ...`.
- **Read-only root filesystem**: `docker run --read-only --tmpfs /tmp ...`.
- **No new privileges**: `docker run --security-opt no-new-privileges ...`.
- **Resource limits**: `docker run --memory 512m --cpus 1.5 ...` to prevent noisy-neighbor DoS.
- **Use trusted, minimal base images** and verify digests (`image@sha256:...`).
- **Rootless mode** — run the Docker daemon as a non-root user.
- Never mount the Docker socket (`/var/run/docker.sock`) into untrusted containers — it grants root on the host.

---

## Common Pitfalls

- **Cache invalidation from `COPY . .` too early** — busts dependency cache on every code change.
- **Data loss** — forgetting a volume for databases; data vanishes on `docker rm`.
- **Latest tag drift** — `:latest` changes under you; pin versions.
- **Huge images** — installing dev tools/leaving apt caches. Use multi-stage + cleanup.
- **PID 1 signal handling** — apps as PID 1 may ignore SIGTERM; use `exec` form and an init.
- **Localhost confusion** — inside a container, `localhost` is the container, not the host. Use service names (Compose) or `host.docker.internal` (Desktop).
- **Building on the wrong architecture** — Apple Silicon builds arm64 by default; use buildx for amd64 targets.

---

## Cheat Sheet

```bash
# Images
docker build -t name:tag .        docker images         docker rmi name:tag
docker pull img                   docker push img        docker history img
docker tag src dst                docker save/load       docker image prune

# Containers
docker run -d --name c -p 80:80 img    docker ps -a
docker exec -it c sh              docker logs -f c
docker stop c / start c / restart c    docker rm -f c
docker inspect c                  docker stats
docker cp c:/path ./local         docker top c

# System
docker system df                  docker system prune -a
docker volume ls / prune          docker network ls / prune

# Compose
docker compose up -d / down [-v]  docker compose logs -f
docker compose build              docker compose exec svc sh
docker compose ps                 docker compose restart svc
```

---

## Interview Questions

**1. What's the difference between an image and a container?**
An image is an immutable, read-only template built from layers. A container is a running (or stopped) instance of an image with an added thin writable layer. Many containers can run from one image.

**2. How do containers differ from virtual machines?**
Containers virtualize the OS: they share the host kernel and isolate via namespaces/cgroups, making them lightweight (MBs, ms startup). VMs virtualize hardware via a hypervisor, each running a full guest OS (GBs, slower). Containers offer less isolation but far more density and portability.

**3. Explain image layers and the build cache.**
Each Dockerfile instruction produces a layer. Layers are content-addressed and cached. On rebuild, Docker reuses cached layers until it hits a changed instruction; everything after that is rebuilt. Ordering instructions least-changing-first maximizes cache hits.

**4. CMD vs ENTRYPOINT?**
`ENTRYPOINT` defines the executable that always runs; `CMD` provides default arguments (or a default command) that can be overridden at `docker run`. Combine `ENTRYPOINT` (fixed binary) with `CMD` (default flags) for flexible images.

**5. What is a multi-stage build and why use it?**
It uses multiple `FROM` stages in one Dockerfile — a build stage with toolchains and a lean runtime stage that copies only the final artifacts (`COPY --from=build`). This dramatically shrinks image size and attack surface.

**6. How do you persist data in Docker?**
Use named volumes (Docker-managed, ideal for DBs), bind mounts (map host paths, good for dev), or tmpfs (in-memory). The container's writable layer is ephemeral and lost on removal.

**7. How do containers communicate?**
On a user-defined bridge network, containers reach each other by name via Docker's embedded DNS. Publish ports with `-p host:container` to expose services to the host. Compose puts all services on one network automatically.

**8. What does COPY vs ADD do?**
`COPY` copies local files/directories into the image. `ADD` does the same but also auto-extracts local tar archives and can fetch URLs. Prefer `COPY` unless you specifically need `ADD`'s extras.

**9. How do you reduce image size?**
Use slim/alpine/distroless bases, multi-stage builds, combine and clean up `RUN` layers, use `.dockerignore`, avoid installing unnecessary packages, and prune caches.

**10. How do you keep secrets out of images?**
Never `COPY` or `ENV` secrets into the image (they persist in layers/history). Inject at runtime via env vars, orchestrator secrets, or use BuildKit `--mount=type=secret` for build-time secrets that aren't cached in layers.

**11. What is the difference between `docker stop` and `docker kill`?**
`stop` sends SIGTERM (graceful) then SIGKILL after a grace period (default 10s). `kill` sends SIGKILL (or a specified signal) immediately with no grace period.

**12. What are namespaces and cgroups?**
Namespaces (pid, net, mnt, uts, ipc, user) provide isolation — each container sees its own process tree, network, mounts, etc. Cgroups (control groups) limit and account for resources (CPU, memory, I/O). Together they are the kernel foundation of containers.

**13. Why run containers as non-root?**
If an attacker escapes the app, running as root inside the container increases the risk of host compromise (especially with mounted sockets/volumes). A non-root `USER` limits blast radius.

**14. What is a `.dockerignore` and why does it matter?**
It excludes files from the build context sent to the daemon. This speeds builds, shrinks context, prevents cache busting, and avoids leaking secrets/`.git` into images.

**15. How would you dockerize a fullstack app for local dev?**
Write Dockerfiles per service, then a `docker-compose.yml` wiring API + DB + cache + frontend, using named volumes for DB data, bind mounts for hot-reload in dev, environment variables for config, `depends_on` with healthchecks for startup ordering, and a shared network for service discovery.
