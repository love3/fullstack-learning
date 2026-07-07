# API Design

> How to design HTTP APIs that are predictable, evolvable, and pleasant to
> consume — plus when to reach for GraphQL or gRPC instead of REST.

---

## Table of contents
1. [Principles](#1-principles)
2. [REST & the Richardson Maturity Model](#2-rest--the-richardson-maturity-model)
3. [Resource modeling](#3-resource-modeling)
4. [HTTP methods & status codes](#4-http-methods--status-codes)
5. [Error format](#5-error-format)
6. [Versioning](#6-versioning)
7. [Pagination, filtering, sorting](#7-pagination-filtering-sorting)
8. [Idempotency](#8-idempotency)
9. [Rate limiting](#9-rate-limiting)
10. [OpenAPI / documentation](#10-openapi--documentation)
11. [REST vs GraphQL vs gRPC](#11-rest-vs-graphql-vs-grpc)
12. [Interview questions](#12-interview-questions)

---

## 1. Principles

- **Consistency** beats cleverness — same conventions everywhere.
- **Model resources (nouns), not actions (verbs).**
- **Use HTTP semantics** (methods, status codes, headers) instead of inventing your own.
- **Be evolvable** — add fields without breaking clients; version when you can't.
- **Least surprise** — predictable URLs, errors, and pagination.
- **Secure by default** — authn/authz, TLS, input validation, rate limits.

---

## 2. REST & the Richardson Maturity Model

REST (REpresentational State Transfer) is an architectural style. The
**Richardson Maturity Model** grades how "RESTful" an API is:

```mermaid
flowchart TD
    L0["Level 0: Single endpoint, RPC over HTTP (POST /api)"] --> L1
    L1["Level 1: Resources (/tasks, /users)"] --> L2
    L2["Level 2: HTTP verbs + status codes (GET/POST/PUT/DELETE)"] --> L3
    L3["Level 3: Hypermedia (HATEOAS - responses link to next actions)"]
```

| Level | Characteristic | Reality |
|-------|----------------|---------|
| 0 | Tunnels RPC through one URL | legacy SOAP-ish |
| 1 | Distinct resource URLs | many "REST" APIs |
| 2 | Proper verbs + status codes | **most good APIs live here** |
| 3 | Hypermedia controls (HATEOAS) | rare; useful for discoverability |

Aim for **Level 2** in practice; add hypermedia (Level 3) only if clients
benefit from runtime link discovery.

---

## 3. Resource modeling

**Nouns, plural, hierarchical.**

```
GET    /tasks                 # collection
POST   /tasks                 # create
GET    /tasks/{id}            # single resource
PUT    /tasks/{id}            # full replace
PATCH  /tasks/{id}            # partial update
DELETE /tasks/{id}            # remove
GET    /users/{id}/tasks      # sub-resource (tasks of a user)
```

### Actions that aren't CRUD
Model as a sub-resource or a controller-style verb when a pure REST verb doesn't
fit:
```
POST /tasks/{id}/complete      # state transition (pragmatic)
POST /tasks/{id}:archive       # Google AIP custom-method style
```

### Guidelines
- Use **nouns**, not verbs, for resource paths (`/tasks`, not `/getTasks`).
- **Plural** collection names for consistency.
- Keep nesting shallow (max ~2 levels); deep nesting couples clients to hierarchy.
- IDs should be opaque and stable (prefer UUID/ULID over auto-increment leaks).
- Represent relationships by ID or embedded object; allow expansion via query
  (`?expand=assignee`).

---

## 4. HTTP methods & status codes

### Method semantics
| Method | Safe? | Idempotent? | Body | Use |
|--------|-------|-------------|------|-----|
| GET | ✅ | ✅ | no | read |
| HEAD | ✅ | ✅ | no | headers only |
| POST | ❌ | ❌ | yes | create / non-idempotent action |
| PUT | ❌ | ✅ | yes | full replace / upsert |
| PATCH | ❌ | ❌* | yes | partial update |
| DELETE | ❌ | ✅ | maybe | remove |

*PATCH can be made idempotent with careful semantics/If-Match.
**Safe** = no server state change. **Idempotent** = repeating gives the same result.

### Status codes cheat sheet
```
2xx Success
  200 OK              generic success (GET/PUT/PATCH)
  201 Created         resource created (+ Location header)
  202 Accepted        async accepted, not yet done
  204 No Content      success, empty body (DELETE)

3xx Redirection
  301 Moved / 304 Not Modified (conditional GET / caching)

4xx Client error
  400 Bad Request        malformed syntax
  401 Unauthorized       not authenticated
  403 Forbidden          authenticated but not allowed
  404 Not Found          resource missing
  405 Method Not Allowed
  409 Conflict           version conflict / duplicate
  422 Unprocessable      semantic validation failed
  429 Too Many Requests  rate limited (+ Retry-After)

5xx Server error
  500 Internal Server Error   unexpected bug
  502 Bad Gateway / 503 Service Unavailable / 504 Gateway Timeout
```

**401 vs 403:** 401 = *who are you?* (authenticate). 403 = *I know you, you
still can't.* **400 vs 422:** 400 = malformed request; 422 = well-formed but
fails business/validation rules.

---

## 5. Error format

Pick **one** envelope and use it everywhere. [RFC 9457 Problem Details](https://www.rfc-editor.org/rfc/rfc9457)
is a good standard:

```json
{
  "type": "https://api.example.com/errors/validation",
  "title": "Validation failed",
  "status": 422,
  "detail": "title must not be empty",
  "instance": "/tasks",
  "errors": [
    { "field": "title", "message": "must not be empty" }
  ],
  "traceId": "b7f3c1a2"
}
```

Guidelines:
- Machine-readable **code** + human-readable **message**.
- Include a **traceId/correlation id** for support and log correlation.
- Never leak stack traces, SQL, or internal hostnames to clients.
- Field-level errors as an array for form validation.

---

## 6. Versioning

You version when a change would **break existing clients** (removing/renaming a
field, changing types/semantics). Additive changes don't need a new version.

```mermaid
flowchart LR
    C1[Old client] --> V1[/v1/tasks]
    C2[New client] --> V2[/v2/tasks]
    V1 --> S[Service supports both<br/>during deprecation window]
    V2 --> S
```

| Strategy | Example | Notes |
|----------|---------|-------|
| **URI path** | `/v1/tasks` | most visible, easy to route/cache |
| **Header** | `Accept: application/vnd.example.v2+json` | clean URLs, harder to test |
| **Query param** | `/tasks?version=2` | simple but easy to misuse |

**Recommendation:** URI path versioning for public APIs (clarity), plus a clear
**deprecation policy** (announce, `Deprecation`/`Sunset` headers, dual-run,
remove). Strive to keep changes additive so you rarely bump the version.

---

## 7. Pagination, filtering, sorting

### Pagination styles
```mermaid
flowchart TD
    A[Offset/limit<br/>?offset=40&limit=20] -->|simple, but slow & unstable on writes| DB1[(DB)]
    B[Cursor/keyset<br/>?after=eyJpZCI6MTAwfQ&limit=20] -->|stable, fast at scale| DB2[(DB)]
```

| Style | Pros | Cons |
|-------|------|------|
| **Offset/limit** | trivial, jump to page N | slow deep pages, items shift on insert |
| **Cursor/keyset** | stable, efficient at scale | no random page access |

```jsonc
// Cursor-based response envelope
{
  "data": [ /* items */ ],
  "page": {
    "next": "eyJpZCI6MTIzfQ==",   // opaque cursor
    "hasMore": true,
    "limit": 20
  }
}
```

### Filtering & sorting
```
GET /tasks?status=active&assignee=42&sort=-createdAt&fields=id,title
```
- Whitelist filterable/sortable fields (avoid arbitrary DB exposure & injection).
- `-createdAt` = descending; support multiple sort keys.
- **Sparse fieldsets** (`fields=`) let clients trim payloads.
- Ensure indexed columns back filters/sorts (see [DB indexing](./database-architecture.md#indexing-strategy)).

---

## 8. Idempotency

**Idempotency** = repeating a request produces the same result without side
effects. GET/PUT/DELETE are naturally idempotent; **POST is not** — which is a
problem when a client retries after a network timeout.

### Idempotency keys (Stripe-style)
Client sends a unique key; server stores the first result and replays it for
duplicates.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    participant K as Idempotency store
    C->>S: POST /payments  Idempotency-Key: abc-123
    S->>K: seen "abc-123"?
    alt first time
        K-->>S: no
        S->>S: process, store (key -> response)
        S-->>C: 201 Created
    else retry
        K-->>S: yes -> cached response
        S-->>C: 201 (same body, no double charge)
    end
```

```http
POST /payments HTTP/1.1
Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000
Content-Type: application/json
```

Store keys with a TTL; scope them to (user, endpoint, key). This is essential
for payments and any at-least-once retry path (also see
[background jobs](./backend-architecture.md#10-background-jobs)).

---

## 9. Rate limiting

Protect the API from abuse and ensure fair use. See also
[security](./security.md#rate-limiting) and [scalability](./scalability-performance.md).

| Algorithm | Behavior |
|-----------|----------|
| **Fixed window** | N req per calendar window; simple but bursty at edges. |
| **Sliding window** | smooths window edges. |
| **Token bucket** | tokens refill at a rate; allows bursts up to bucket size. |
| **Leaky bucket** | constant drain rate; smooths output. |

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 30
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1717000000
```

```python
# Token bucket sketch (Redis-backed in production)
def allow(key, capacity=100, refill_per_sec=10) -> bool:
    now = time.time()
    tokens, last = store.get(key, (capacity, now))
    tokens = min(capacity, tokens + (now - last) * refill_per_sec)
    if tokens < 1:
        store.set(key, (tokens, now)); return False
    store.set(key, (tokens - 1, now)); return True
```

Rate-limit per API key/user/IP; return `429` + `Retry-After`; document limits.

---

## 10. OpenAPI / documentation

Describe the API in a **machine-readable contract** (OpenAPI/Swagger). Benefits:
generated docs, client SDKs, server stubs, request validation, and contract tests.

```yaml
openapi: 3.1.0
info: { title: Task API, version: 1.0.0 }
paths:
  /tasks:
    post:
      summary: Create a task
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: '#/components/schemas/CreateTask' }
      responses:
        '201':
          description: Created
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Task' }
        '422': { description: Validation error }
components:
  schemas:
    CreateTask:
      type: object
      required: [title]
      properties: { title: { type: string, minLength: 1 } }
    Task:
      type: object
      properties:
        id: { type: string, format: uuid }
        title: { type: string }
        done: { type: boolean }
```

**Design-first** (write the spec, generate stubs) vs **code-first** (annotate
code, generate the spec). Either way, treat the spec as the source of truth and
keep it in version control.

---

## 11. REST vs GraphQL vs gRPC

```mermaid
flowchart TD
    REST[REST/JSON<br/>resources over HTTP] 
    GQL[GraphQL<br/>single endpoint, client-shaped queries]
    GRPC[gRPC<br/>binary Protobuf over HTTP/2]
```

| Dimension | REST | GraphQL | gRPC |
|-----------|------|---------|------|
| Transport | HTTP/1.1+ | HTTP (single POST) | HTTP/2 |
| Payload | JSON | JSON | Protobuf (binary) |
| Shape | server-defined | client-selected | contract (.proto) |
| Over/under-fetch | common | solved | solved |
| Caching | easy (HTTP) | harder (POST) | app-level |
| Streaming | SSE/websockets | subscriptions | native bi-di streams |
| Browser-friendly | ✅ | ✅ | needs grpc-web proxy |
| Best for | public/CRUD APIs | flexible aggregation, many clients | internal service-to-service, low latency |

### When to choose which
- **REST**: public APIs, CRUD, caching-friendly, ubiquitous tooling. Default choice.
- **GraphQL**: many client types with varying data needs; avoids
  over/under-fetching; aggregates multiple backends. Watch N+1 queries
  (use DataLoader) and query-cost limits.
- **gRPC**: internal microservice calls needing low latency, strong contracts,
  and streaming. Not natively browser-callable (needs grpc-web).

You can mix them: REST/GraphQL at the edge, gRPC between services.

---

## 12. Interview questions

**Q1. What does "RESTful" actually mean, per the maturity model?**
Levels 0–3: RPC-over-HTTP, resources, proper verbs+status codes, then
hypermedia (HATEOAS). Most solid APIs sit at Level 2; hypermedia is optional.

**Q2. Difference between 401 and 403? 400 and 422?**
401 = not authenticated (who are you); 403 = authenticated but not authorized.
400 = malformed/syntactically invalid request; 422 = well-formed but fails
validation/business rules.

**Q3. When must you version an API, and how?**
When a change breaks existing clients (remove/rename fields, change types or
semantics). Additive changes don't need versioning. Prefer URI path versioning
for public APIs plus a deprecation policy (Deprecation/Sunset headers, dual-run).

**Q4. Offset vs cursor pagination — trade-offs?**
Offset is simple and supports jumping to page N but is slow on deep pages and
unstable when items are inserted/deleted. Cursor/keyset is stable and efficient
at scale but doesn't allow random page access.

**Q5. How do you make POST idempotent, and why?**
Use an idempotency key: client sends a unique key; the server stores the first
response keyed by it and replays it for retries, preventing duplicate side
effects (e.g. double charge). Essential for at-least-once retry paths.

**Q6. Design an error response format.**
A single envelope (e.g. RFC 9457 Problem Details) with a machine code, human
message, status, field-level errors, and a traceId; never leak stack traces or
SQL.

**Q7. Compare token bucket and leaky bucket rate limiting.**
Token bucket refills tokens at a rate and allows bursts up to capacity; leaky
bucket drains at a constant rate, smoothing output and disallowing bursts. Both
cap sustained throughput.

**Q8. REST vs GraphQL vs gRPC — pick one for X.**
Public CRUD API → REST (cache-friendly, ubiquitous). Many clients with varied
data needs / aggregation → GraphQL. Low-latency internal service calls with
strong contracts/streaming → gRPC. They can coexist.

**Q9. Why is OpenAPI useful beyond docs?**
It's a machine-readable contract enabling generated SDKs/stubs, request
validation, mock servers, and contract testing — reducing drift between client
and server.

**Q10. How would you model a non-CRUD action like "complete task"?**
As a state-transition sub-resource: `POST /tasks/{id}/complete` (or a custom
method). Keep it idempotent (completing twice is a no-op/409) and return the
updated resource.

**Q11. Which HTTP methods are idempotent and safe, and why does it matter?**
Safe: GET, HEAD (no state change). Idempotent: GET, HEAD, PUT, DELETE. It
matters for safe retries, caching, and prefetching — clients/proxies can repeat
idempotent requests without harm.

**Q12. How do you prevent clients from over-fetching in REST?**
Support sparse fieldsets (`?fields=`), expansion params (`?expand=`), sensible
default projections, and pagination — or offer GraphQL if flexible shaping is a
core requirement.
