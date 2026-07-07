# General Fullstack Interview Q&A

Broad, cross-cutting questions that test whether you understand how the whole
stack fits together: the request lifecycle, application architecture, how the
frontend/backend/database interact, deployment, and testing strategy.

---

## Table of Contents

1. [The Request Lifecycle](#the-request-lifecycle)
2. [Architecture & Layering](#architecture--layering)
3. [How the Pieces Fit Together](#how-the-pieces-fit-together)
4. [Deployment & Environments](#deployment--environments)
5. [Testing Strategy](#testing-strategy)
6. [Cross-Cutting Concerns](#cross-cutting-concerns)

---

## The Request Lifecycle

### Q1 (Junior). Walk me through what happens when a user types a URL and presses Enter.

**Answer.**

1. **URL parsing** — the browser splits the URL into scheme, host, port, path,
   query string, and fragment.
2. **DNS resolution** — the hostname is resolved to an IP address. The browser
   checks its cache, then the OS cache, then a recursive resolver, which walks
   root → TLD → authoritative name servers.
3. **TCP connection** — a TCP handshake (SYN, SYN-ACK, ACK) is performed with
   the server IP on the target port (usually 443).
4. **TLS handshake** — for HTTPS, keys are negotiated, the server certificate is
   validated against a trusted CA, and an encrypted channel is established.
5. **HTTP request** — the browser sends an HTTP request (method, path, headers,
   optionally a body).
6. **Server processing** — a load balancer/reverse proxy routes the request to an
   app server, which runs middleware, business logic, and possibly queries a
   database or cache before building a response.
7. **HTTP response** — status code, headers, and body (HTML/JSON/etc.) are
   returned.
8. **Rendering** — the browser parses HTML into the DOM, CSS into the CSSOM,
   builds the render tree, does layout and paint, and executes JavaScript, which
   may trigger further requests (APIs, images, fonts).

**Follow-up tip:** mention caching layers at every step (DNS, CDN, browser
cache, HTTP caching headers, application cache) — interviewers love that.

---

### Q2 (Mid). What is the difference between server-side rendering (SSR), client-side rendering (CSR), and static site generation (SSG)?

**Answer.**

| Strategy | When HTML is produced | Pros | Cons |
|----------|----------------------|------|------|
| **CSR** | In the browser at runtime | Rich interactivity, cheap hosting, less server load | Slow first paint, poor SEO without extra work, large JS bundles |
| **SSR** | On the server per request | Fast first paint, good SEO, personalized content | Higher server cost, TTFB depends on server, complexity |
| **SSG** | At build time | Fastest, cacheable on CDN, secure | Stale until rebuilt, not for highly dynamic/personalized data |

Modern frameworks (Next.js, Nuxt, Remix) blend these: static shells with
hydration, incremental static regeneration, and streaming SSR. **Hydration** is
the process of attaching JS event handlers to server-rendered HTML.

---

### Q3 (Mid). What happens on the server side between receiving a request and returning a response?

**Answer.** A typical pipeline:

```
Request → Reverse proxy / LB → Web server → Middleware chain
   → Routing → Controller/Handler → Service (business logic)
   → Data access (ORM/queries) → DB/cache/external APIs
   → Serialize response → Middleware (compression, headers) → Client
```

Middleware commonly handles: TLS termination, logging, request ID injection,
authentication/authorization, body parsing, rate limiting, CORS, and error
handling. Keeping these as composable layers keeps controllers thin.

---

## Architecture & Layering

### Q4 (Junior). Explain the MVC pattern.

**Answer.** **Model-View-Controller** separates concerns:

- **Model** — data and business rules (entities, validation, persistence).
- **View** — presentation (HTML templates, JSON serializers).
- **Controller** — receives input, coordinates the model, selects the view.

The goal is separation of concerns so each part can change independently and be
tested in isolation. Variants: **MVVM** (common in Vue/Angular, with a
ViewModel binding), **MVP**, and layered/hexagonal architectures.

---

### Q5 (Mid). Describe a layered (n-tier) architecture and why you'd use it.

**Answer.** Common layers:

1. **Presentation** — UI / API controllers.
2. **Application/Service** — orchestration, use cases, transactions.
3. **Domain** — core business entities and logic.
4. **Infrastructure/Data** — persistence, external integrations.

**Rules:** dependencies point inward/downward; upper layers don't leak into
lower ones. Benefits: testability, replaceable infrastructure, clear ownership.
Downside: extra indirection and boilerplate for simple apps.

---

### Q6 (Senior). Monolith vs. microservices — how do you choose?

**Answer.**

| Factor | Monolith | Microservices |
|--------|----------|---------------|
| Team size | Small/medium | Many independent teams |
| Deployment | Single unit | Independent per service |
| Complexity | Lower operational | High (network, observability, data consistency) |
| Scaling | Whole app | Per-service |
| Data | Shared DB | DB per service |

**Recommendation:** start with a well-structured **modular monolith**. Extract
services only when you have clear scaling or team-autonomy pressure. Premature
microservices create distributed-systems pain (latency, partial failure,
eventual consistency, distributed transactions) without the payoff.

---

### Q7 (Senior). What is separation of concerns and why does it matter in a fullstack app?

**Answer.** Each module should have a single, well-defined responsibility.
In practice: keep validation out of controllers, keep SQL out of the UI, keep
business rules out of templates. Benefits are testability, parallel development,
reduced blast radius of changes, and easier onboarding. The counter-force is
over-abstraction — apply it where change is likely, not everywhere.

---

## How the Pieces Fit Together

### Q8 (Junior). How does the frontend communicate with the backend?

**Answer.** Most commonly over **HTTP(S)** using a JSON API (REST or GraphQL).
The frontend issues requests via `fetch`/`axios`; the backend authenticates,
processes, and returns data. Other channels:

- **WebSockets** — full-duplex, real-time (chat, live dashboards).
- **Server-Sent Events (SSE)** — server→client streaming.
- **gRPC** — efficient binary RPC, often service-to-service.

Contracts are documented with OpenAPI/Swagger or GraphQL schemas so both sides
can develop independently.

---

### Q9 (Mid). Where should validation live — frontend, backend, or database?

**Answer.** **All three, for different reasons:**

- **Frontend** — fast UX feedback; never trusted for security.
- **Backend** — the authoritative gate; always validate and sanitize input here.
- **Database** — constraints (NOT NULL, UNIQUE, FK, CHECK) as a last line of
  defense and to protect data integrity across multiple writers.

Rule of thumb: *"Validate on the client for UX, validate on the server for
safety, constrain in the database for integrity."*

---

### Q10 (Mid). How do you keep frontend and backend in sync as an API evolves?

**Answer.**

- Define a **contract first** (OpenAPI/GraphQL schema) and generate types/clients.
- **Version** APIs (`/v1/`, media-type versioning) and avoid breaking changes.
- Use **backward-compatible** changes: add fields, don't remove/rename; make new
  fields optional.
- **Consumer-driven contract tests** (e.g., Pact) catch breakages in CI.
- Communicate deprecations with headers and timelines.

---

### Q11 (Senior). Where do you put business logic — frontend or backend?

**Answer.** **Authoritative business logic belongs on the backend.** The client
can be bypassed (curl, devtools), so any rule that affects security, money,
data integrity, or authorization must be enforced server-side. The frontend may
duplicate *some* logic for responsiveness (inline validation, optimistic UI),
but it's a convenience, not the source of truth. Shared logic (e.g., validation
schemas) can live in a shared package to avoid drift.

---

## Deployment & Environments

### Q12 (Junior). What are the typical environments in a software project?

**Answer.** **Local → Development → Staging/QA → Production.** Sometimes a
`preview`/ephemeral environment per pull request. Staging should mirror
production as closely as possible (data shape, config, infra) so testing is
meaningful. Configuration differs per environment via environment variables and
secrets managers — never hard-code secrets.

---

### Q13 (Mid). How do you deploy a fullstack app with zero downtime?

**Answer.** Techniques:

- **Rolling deploys** — replace instances gradually behind a load balancer.
- **Blue-green** — run two identical environments; switch traffic atomically.
- **Canary** — route a small % of traffic to the new version, watch metrics.
- **Health checks & readiness probes** so the LB only sends traffic to ready
  instances.
- **Backward-compatible DB migrations** (expand/contract pattern) so old and new
  code can run simultaneously.

---

### Q14 (Mid). Explain the expand/contract (parallel change) pattern for database migrations.

**Answer.** To rename a column without downtime:

1. **Expand** — add the new column; write to both old and new.
2. **Migrate** — backfill existing rows; deploy code reading the new column.
3. **Contract** — stop writing the old column; drop it in a later release.

Each step is independently deployable and reversible, so the schema is always
compatible with the currently running code.

---

### Q15 (Senior). What does a good CI/CD pipeline for a fullstack app look like?

**Answer.**

```
Commit → Lint & type-check → Unit tests → Build (FE bundle + BE image)
   → Integration tests → Security scan (SAST/deps) → Push artifact
   → Deploy to staging → E2E/smoke tests → Manual/auto approval
   → Canary to prod → Monitor → Full rollout (or rollback)
```

Principles: fast feedback (fail early on cheap checks), reproducible builds,
immutable artifacts, automated rollback, and the same artifact promoted across
environments (build once, deploy many).

---

## Testing Strategy

### Q16 (Junior). Explain the testing pyramid.

**Answer.**

```
        /\        E2E (few, slow, high-confidence)
       /  \
      /----\      Integration (some)
     /      \
    /--------\    Unit tests (many, fast, cheap)
```

- **Unit** — a single function/component in isolation; fast, deterministic.
- **Integration** — multiple units together (e.g., service + real DB).
- **E2E** — the whole system through the UI/API (Playwright, Cypress).

Favor many cheap unit tests, fewer expensive E2E tests. The "testing trophy"
(Kent C. Dodds) argues for weighting integration tests more heavily for web
apps.

---

### Q17 (Mid). What's the difference between mocks, stubs, and fakes?

**Answer.**

- **Stub** — returns canned answers to calls (no assertions).
- **Mock** — a stub that also verifies interactions (was it called, how?).
- **Fake** — a working but simplified implementation (e.g., in-memory DB).
- **Spy** — wraps a real object to record calls.

Prefer real dependencies or fakes when practical; over-mocking couples tests to
implementation details and reduces confidence.

---

### Q18 (Mid). How do you test a fullstack feature end to end?

**Answer.** Layered approach:

1. **Unit** — pure logic (formatters, reducers, domain rules).
2. **API/integration** — hit the backend against a test DB, assert responses.
3. **Component** — render frontend components with mocked network.
4. **E2E** — drive a real browser against a running stack (seeded data).
5. **Contract tests** — ensure FE and BE agree on the API shape.

Run fast layers on every commit; run E2E on merge/nightly to keep CI quick.

---

### Q19 (Senior). What is flaky test and how do you deal with flakiness?

**Answer.** A **flaky** test passes/fails non-deterministically for the same
code. Common causes: timing/race conditions, reliance on wall-clock or network,
shared mutable state, test-order dependence, animations. Fixes:

- Wait on **conditions**, not fixed sleeps.
- Isolate state; reset DB/fixtures between tests.
- Control time/randomness (inject clocks, seed RNG).
- Mock unreliable externals.
- Quarantine and track flaky tests; fix rather than blindly retry.

---

### Q20 (Senior). What is your approach to test coverage — is 100% the goal?

**Answer.** Coverage measures which lines execute, not whether behavior is
correct. High coverage of trivial code is low value; **critical paths, edge
cases, and error handling** matter most. I target meaningful coverage
(often 70–85%) on business logic, use mutation testing to gauge test quality,
and treat coverage as a guardrail (prevent regressions) rather than a target to
game.

---

## Cross-Cutting Concerns

### Q21 (Mid). How do you handle errors across the stack?

**Answer.**

- **Backend** — distinguish expected (4xx, validation) from unexpected (5xx);
  return structured errors (code, message, request ID); log with context; never
  leak stack traces to clients.
- **Frontend** — show user-friendly messages, retry transient failures with
  backoff, use error boundaries to contain UI crashes.
- **Observability** — correlate with a request/trace ID propagated end-to-end.

---

### Q22 (Mid). How do you handle configuration and secrets?

**Answer.** Follow the **12-factor** approach: config in the environment, not in
code. Store secrets in a manager (Vault, AWS Secrets Manager, KMS-encrypted
params), inject at runtime, rotate regularly, and never commit them. Keep a
`.env.example` documenting required variables (without values).

---

### Q23 (Senior). How do you approach performance across the stack?

**Answer.** Measure first, then optimize the bottleneck:

- **Frontend** — bundle size, code splitting, caching, image optimization,
  minimizing render-blocking resources (Core Web Vitals).
- **Network** — CDN, HTTP caching, compression, HTTP/2/3, fewer round trips.
- **Backend** — profiling hot paths, connection pooling, async I/O, pagination.
- **Database** — indexes, query plans, avoiding N+1, caching.

Set budgets and SLOs; use APM/tracing to find where time actually goes rather
than guessing.

---

### Q24 (Senior). How would you design an app to be observable?

**Answer.** The three pillars plus more:

- **Logs** — structured (JSON), leveled, with correlation IDs.
- **Metrics** — RED (Rate, Errors, Duration) and USE (Utilization, Saturation,
  Errors); business KPIs.
- **Traces** — distributed tracing (OpenTelemetry) across services.
- **Alerts** — on SLOs/symptoms, not every cause; actionable, with runbooks.

Instrument from day one; you can't debug production you can't see.

---

### Q25 (Senior). A page is slow to load. Walk me through your debugging process end to end.

**Answer.**

1. **Reproduce & measure** — DevTools/Lighthouse; is it TTFB (server) or
   rendering (client)?
2. **Split network vs. render** — waterfall shows slow API vs. large assets vs.
   long JS tasks.
3. **If backend** — check APM traces for slow endpoints, then DB slow-query
   logs, N+1 queries, missing indexes, cache misses.
4. **If frontend** — bundle size, render-blocking resources, unoptimized images,
   excessive re-renders, main-thread blocking.
5. **Verify with data** — fix the biggest contributor, re-measure, and add a
   regression guard (performance budget/alert).

The theme: **measure, isolate the layer, fix the dominant cost, verify.**
