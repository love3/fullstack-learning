# CI/CD — Zero to Hero

## What It Is & Why Use It

**CI/CD** is a set of practices that automate the path from code commit to production.

- **CI — Continuous Integration**: developers merge small changes frequently into a shared branch; every change triggers an automated build + test to catch integration problems early.
- **CD — Continuous Delivery**: every change that passes CI is *automatically prepared* for release; deploying to production is a manual button-press.
- **CD — Continuous Deployment**: every change that passes the pipeline is *automatically deployed* to production, no human gate.

### Why it matters
- **Faster feedback** — bugs caught in minutes, not weeks.
- **Smaller, safer releases** — small diffs are easier to review and roll back.
- **Repeatability** — automated, consistent builds eliminate "works on my machine."
- **Confidence** — a green pipeline is a release-ready artifact.

### Where it fits in a fullstack app
CI/CD is the connective tissue between Git, your test suites, container registries, and your runtime (Kubernetes/serverless/VMs). A push to `main` flows through: **lint → test → build → package (Docker image) → deploy to staging → integration tests → promote to production**.

---

## Core Concepts

### The pipeline stages
```
┌────────┐   ┌───────┐   ┌───────┐   ┌────────┐   ┌────────┐   ┌────────┐
│ Source │──▶│ Build │──▶│ Test  │──▶│Package │──▶│ Deploy │──▶│ Verify │
└────────┘   └───────┘   └───────┘   └────────┘   └────────┘   └────────┘
  git push    compile      unit/       docker      staging/     smoke/
              deps         lint/sca     image       prod         health
```

1. **Source** — a trigger (push, PR, tag, schedule) fetches the code.
2. **Build** — compile / install dependencies / bundle.
3. **Test** — unit, integration, lint, static analysis (SAST), coverage gates.
4. **Package** — produce a versioned, immutable artifact (Docker image, jar, tarball).
5. **Deploy** — ship to an environment.
6. **Verify** — smoke tests, health checks, rollback on failure.

### Key principles
- **Build once, promote everywhere** — the *same* artifact moves from staging to prod (never rebuild per environment).
- **Immutable artifacts** — versioned by commit SHA or semver, never mutated.
- **Fail fast** — cheap checks first; stop on first failure.
- **Fast pipelines** — parallelize, cache, keep feedback under ~10 minutes.
- **Everything as code** — pipeline config lives in the repo.

### Environments
| Environment | Purpose |
| --- | --- |
| **Dev / Preview** | Per-branch ephemeral environments |
| **Staging / QA** | Production-like; integration + acceptance tests |
| **Production** | Live users |

Promotion flows through environments with increasing scrutiny and gates (approvals, tests, canary).

---

## GitHub Actions

Workflows live in `.github/workflows/*.yml`. Triggered by events; run in jobs on runners.

### Basic CI workflow
```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node: [18, 20, 22]
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node }}
          cache: npm

      - run: npm ci
      - run: npm run lint
      - run: npm test -- --coverage

      - name: Upload coverage
        uses: actions/upload-artifact@v4
        with:
          name: coverage-${{ matrix.node }}
          path: coverage/
```

### Build & push Docker image, then deploy
```yaml
# .github/workflows/cd.yml
name: CD

on:
  push:
    branches: [main]

concurrency:
  group: deploy-${{ github.ref }}
  cancel-in-progress: true

jobs:
  build-and-push:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write         # push to GHCR
    outputs:
      image: ${{ steps.meta.outputs.tags }}
    steps:
      - uses: actions/checkout@v4

      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}   # provided automatically

      - id: meta
        uses: docker/metadata-action@v5
        with:
          images: ghcr.io/${{ github.repository }}
          tags: |
            type=sha
            type=ref,event=branch

      - uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  deploy-staging:
    needs: build-and-push
    runs-on: ubuntu-latest
    environment: staging       # can require reviewers/secrets scoped to env
    steps:
      - uses: actions/checkout@v4
      - name: Deploy
        run: |
          echo "Deploying ${{ needs.build-and-push.outputs.image }}"
          kubectl set image deploy/api api=${{ needs.build-and-push.outputs.image }}

  deploy-production:
    needs: deploy-staging
    runs-on: ubuntu-latest
    environment: production    # add required reviewers in repo settings for a manual gate
    steps:
      - run: ./scripts/deploy-prod.sh
```

GitHub Actions concepts: **workflow** → **jobs** (parallel by default, ordered via `needs`) → **steps** (sequential). Reusable logic via **composite actions** and **reusable workflows** (`workflow_call`).

---

## GitLab CI

Defined in `.gitlab-ci.yml`. Runs **stages** containing **jobs** on runners.

```yaml
# .gitlab-ci.yml
stages: [build, test, package, deploy]

variables:
  IMAGE: $CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA

default:
  image: node:20
  cache:
    key: ${CI_COMMIT_REF_SLUG}
    paths: [node_modules/]

install:
  stage: build
  script:
    - npm ci
  artifacts:
    paths: [node_modules/]
    expire_in: 1 hour

lint:
  stage: test
  script: npm run lint

unit-test:
  stage: test
  script: npm test -- --coverage
  coverage: '/Lines\s*:\s*(\d+\.\d+)%/'
  artifacts:
    reports:
      junit: reports/junit.xml

build-image:
  stage: package
  image: docker:27
  services: [docker:27-dind]
  script:
    - echo "$CI_REGISTRY_PASSWORD" | docker login -u "$CI_REGISTRY_USER" --password-stdin "$CI_REGISTRY"
    - docker build -t "$IMAGE" .
    - docker push "$IMAGE"
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'

deploy-staging:
  stage: deploy
  environment:
    name: staging
    url: https://staging.example.com
  script: kubectl set image deploy/api api=$IMAGE
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'

deploy-prod:
  stage: deploy
  environment:
    name: production
    url: https://example.com
  script: ./deploy-prod.sh
  when: manual              # manual gate = continuous delivery
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
```

GitLab concepts: **stages** run sequentially; **jobs** within a stage run in parallel. `rules`/`only`/`except` control when jobs run. `artifacts` pass files between stages; `cache` speeds repeated jobs. `environment` tracks deployments and enables rollback.

---

## Deployment Strategies

### Rolling (default)
Gradually replace old instances with new ones. Zero downtime if readiness checks pass. Simple but versions temporarily coexist.

### Blue-Green
Two identical environments: **blue** (current) and **green** (new). Deploy to green, test it, then switch all traffic (load balancer / DNS) from blue to green. Instant rollback = switch back.

```
Users ──▶ LB ──▶ [BLUE  v1]  (live)
                 [GREEN v2]  (staged, tested)
Switch LB ──▶    [GREEN v2]  (live)   ← instant rollback: point back to BLUE
```

Pros: instant cutover & rollback. Cons: needs double the resources.

### Canary
Route a small % of traffic to the new version, watch metrics/errors, then progressively increase.

```
90% ──▶ v1
10% ──▶ v2   → healthy? → 50/50 → 100% v2 (or rollback)
```

Pros: limits blast radius, real-traffic validation. Cons: needs traffic-splitting + good observability. Tools: Argo Rollouts, Flagger, service meshes (Istio/Linkerd).

### Feature flags
Decouple *deploy* from *release*: ship code dark, then toggle features on for cohorts at runtime (LaunchDarkly, Unleash). Enables trunk-based development and instant kill-switches.

---

## GitOps

Declarative CD where **Git is the single source of truth** for infrastructure and app state. An agent (Argo CD, Flux) continuously reconciles the cluster to match the repo.

```
Developer ──push──▶ Git repo (manifests) ◀──watch── Argo CD ──apply──▶ Cluster
                                                       │
                                            detects drift & self-heals
```

Benefits: auditability (Git history), easy rollback (`git revert`), no cluster credentials in CI, drift detection.

---

## Best Practices

1. **Keep pipelines fast** (<10 min) — parallelize, cache dependencies, split test suites.
2. **Build the artifact once**, promote the same one across environments.
3. **Fail fast** — order: format → lint → unit → integration → build → deploy.
4. **Version by commit SHA** for traceability; tag releases with semver.
5. **Automate tests at every layer** — unit, integration, contract, E2E, security (SAST/DAST/dependency scan).
6. **Protect main** — required status checks, reviews, no direct pushes.
7. **Secrets from a secret manager / CI secrets store**, never in the repo.
8. **Ephemeral, reproducible build environments** (containers).
9. **Automated rollback** on failed health checks/smoke tests.
10. **Observability** — pipeline metrics (duration, success rate, MTTR) and deployment tracking.
11. **Idempotent, scripted deploys** — same command every time.

---

## Common Pitfalls

- **Slow pipelines** → developers batch changes, defeating CI. Optimize aggressively.
- **Flaky tests** → erode trust; quarantine and fix them.
- **Rebuilding per environment** → "works in staging, breaks in prod." Promote one artifact.
- **Secrets in logs/repo** → use masked secret stores; avoid `set -x`.
- **No rollback plan** → failed deploys become outages.
- **Snowflake environments** → drift between staging and prod; use IaC.
- **Skipping tests to "go faster"** → ships bugs.
- **Long-lived feature branches** → painful merges; prefer small, frequent integration.
- **Deploying manually alongside the pipeline** → inconsistency; automate everything.

---

## Cheat Sheet

```yaml
# GitHub Actions essentials
on: [push, pull_request]           # triggers
jobs.<id>.needs: [other-job]       # dependencies / ordering
jobs.<id>.strategy.matrix          # parallel variants
${{ secrets.NAME }}                # secret reference
${{ github.sha }} / github.ref     # context vars
uses: actions/checkout@v4          # marketplace action
environment: production            # deployment gate

# GitLab CI essentials
stages: [build, test, deploy]      # ordered stages
rules: / only: / except:           # conditional jobs
artifacts: / cache:                # pass files / speed up
when: manual                       # manual gate
environment: { name, url }         # deployment tracking
$CI_COMMIT_SHA / $CI_REGISTRY      # predefined vars
```

| Concept | GitHub Actions | GitLab CI | Jenkins |
| --- | --- | --- | --- |
| Config file | `.github/workflows/*.yml` | `.gitlab-ci.yml` | `Jenkinsfile` |
| Unit of work | job → steps | job | stage → steps |
| Runner | runner | runner | agent |
| Reuse | reusable workflows/actions | `include`/templates | shared libraries |

---

## Interview Questions

**1. Difference between Continuous Integration, Delivery, and Deployment?**
CI = automatically build and test every merge to catch integration issues. Continuous Delivery = every passing change is automatically made release-ready, with a manual approval to deploy. Continuous Deployment = every passing change deploys to production automatically with no manual gate.

**2. What are the typical stages of a CI/CD pipeline?**
Source (trigger/checkout) → Build (compile/deps) → Test (unit, integration, lint, security) → Package (immutable artifact/image) → Deploy (to an environment) → Verify (smoke/health, rollback on failure).

**3. Why "build once, deploy everywhere"?**
Rebuilding per environment risks differences (dependency drift, non-determinism), so the artifact tested in staging may not match production. Building once and promoting the identical, immutable artifact guarantees you deploy exactly what you tested.

**4. Explain blue-green deployment.**
Maintain two identical environments. The new version deploys to the idle one (green) while the live one (blue) serves traffic. After validating green, you switch the load balancer to it. Rollback is instant — point traffic back to blue.

**5. Explain canary deployment.**
Release the new version to a small subset of traffic/users, monitor error rates and metrics, then progressively increase the percentage if healthy, or roll back if not. It limits blast radius and validates with real traffic.

**6. Blue-green vs canary — when to use which?**
Blue-green gives instant full cutover and rollback but doubles resources and exposes 100% at once. Canary limits risk by gradual exposure and needs traffic splitting + strong observability. Use canary for high-risk changes with good metrics; blue-green when you want simple, fast, all-or-nothing switches.

**7. What is GitOps?**
A CD model where Git is the single source of truth for declarative infra/app state. An agent (Argo CD/Flux) continuously reconciles the live environment to match the repo, providing auditability, drift detection, and easy Git-based rollback.

**8. How do you keep pipelines fast?**
Parallelize independent jobs, cache dependencies/build layers, run cheap fast checks first (fail fast), split/shard test suites, use incremental builds, and only run expensive jobs (E2E) when needed.

**9. How do you manage secrets in CI/CD?**
Use the platform's encrypted secrets store or an external secret manager (Vault), inject them as masked environment variables at runtime, scope them to environments, rotate regularly, and never commit them to the repo or print them in logs.

**10. How do feature flags relate to CI/CD?**
They decouple deployment from release — code ships to production "dark" and features are toggled on at runtime for specific cohorts. This enables trunk-based development, gradual rollouts, A/B testing, and instant kill-switches without redeploying.

**11. What makes a good rollback strategy?**
Immutable versioned artifacts, automated health/smoke checks that trigger rollback, keeping the previous version available (blue-green/rolling history), database migrations that are backward-compatible, and GitOps `git revert` to restore known-good state.

**12. How do you handle database migrations in CI/CD?**
Make migrations backward-compatible (expand-then-contract): deploy schema changes that both old and new code tolerate, run migrations as a separate gated step, avoid destructive changes until all code is upgraded, and be able to roll forward rather than reverse-migrate.

**13. What is the difference between artifacts and cache in CI?**
Artifacts are outputs passed between jobs/stages or published for download (build results, reports). Cache stores dependencies/intermediate files to speed up future runs. Artifacts are about correctness/handover; cache is a performance optimization and should never be relied on for correctness.

**14. How do you test a pipeline itself?**
Lint/validate the config, run it on a branch/PR before merging, use dry-run/plan modes, keep reusable/composite steps small and unit-testable, and use ephemeral preview environments to validate deploy logic end to end.

**15. What metrics indicate CI/CD health (DORA)?**
Deployment frequency, lead time for changes, change failure rate, and mean time to recovery (MTTR). Plus pipeline duration, flakiness rate, and success rate. These reveal delivery speed and stability trade-offs.
