# Backend Interview Q&A

Covers REST vs GraphQL, HTTP, authentication (JWT/OAuth/sessions), Python
(Flask/FastAPI), concurrency, caching, message queues, API design, error
handling, and security (OWASP). Grouped by sub-topic with difficulty tags.

---

## Table of Contents

1. [HTTP Fundamentals](#http-fundamentals)
2. [REST vs GraphQL & API Design](#rest-vs-graphql--api-design)
3. [Authentication & Authorization](#authentication--authorization)
4. [Python: Flask & FastAPI](#python-flask--fastapi)
5. [Concurrency](#concurrency)
6. [Caching](#caching)
7. [Message Queues](#message-queues)
8. [Error Handling](#error-handling)
9. [Security (OWASP)](#security-owasp)

---

## HTTP Fundamentals

### Q1 (Junior). What are the common HTTP methods and their semantics?

**Answer.**

| Method | Purpose | Safe | Idempotent |
|--------|---------|------|------------|
| GET | Read a resource | Yes | Yes |
| POST | Create / non-idempotent action | No | No |
| PUT | Replace a resource | No | Yes |
| PATCH | Partial update | No | Not necessarily |
| DELETE | Remove a resource | No | Yes |
| HEAD | GET without body | Yes | Yes |
| OPTIONS | Capabilities / CORS preflight | Yes | Yes |

**Safe** = no server state change. **Idempotent** = repeating gives the same
result. These properties matter for retries and caching.

---

### Q2 (Junior). Explain common HTTP status code categories.

**Answer.**

- **1xx** informational.
- **2xx** success — `200 OK`, `201 Created`, `204 No Content`.
- **3xx** redirection — `301` permanent, `302/307` temporary, `304 Not Modified`.
- **4xx** client error — `400` bad request, `401` unauthenticated,
  `403` forbidden, `404` not found, `409` conflict, `422` unprocessable,
  `429` too many requests.
- **5xx** server error — `500` internal, `502` bad gateway, `503` unavailable,
  `504` gateway timeout.

Key distinction: **401** = who are you (not authenticated); **403** = you're
known but not allowed.

---

### Q3 (Mid). What's the difference between HTTP/1.1, HTTP/2, and HTTP/3?

**Answer.**

- **HTTP/1.1** — text protocol; one request per connection at a time;
  head-of-line blocking; needs multiple connections for parallelism.
- **HTTP/2** — binary framing, **multiplexing** many streams over one TCP
  connection, header compression (HPACK), server push. Still suffers TCP-level
  head-of-line blocking.
- **HTTP/3** — runs over **QUIC (UDP)**, eliminating TCP head-of-line blocking,
  with faster (0-RTT) connection setup and better mobile performance.

---

### Q4 (Mid). Explain HTTP caching headers.

**Answer.**

- **`Cache-Control`** — `max-age`, `no-cache` (revalidate), `no-store`,
  `public`/`private`, `immutable`.
- **`ETag`** + `If-None-Match` — validator; server returns `304` if unchanged.
- **`Last-Modified`** + `If-Modified-Since` — time-based validator.
- **`Vary`** — cache key varies by given headers (e.g., `Accept-Encoding`).

Strong caching (`max-age`) avoids requests entirely; validation caching avoids
re-downloading unchanged bodies.

---

### Q5 (Mid). What is CORS and how does it work?

**Answer.** Cross-Origin Resource Sharing relaxes the browser's Same-Origin
Policy. The browser adds an `Origin` header; the server must respond with
`Access-Control-Allow-Origin` (and related headers) to permit the request. For
"non-simple" requests (custom headers, methods like PUT/DELETE), the browser
sends a **preflight** `OPTIONS` request first. CORS is enforced by the
**browser**, not the server — it doesn't protect the API itself (use auth for
that).

---

## REST vs GraphQL & API Design

### Q6 (Junior). What makes an API RESTful?

**Answer.** REST constraints: **client-server**, **stateless** (each request
self-contained), **cacheable**, **uniform interface** (resources identified by
URIs, manipulated via representations, standard methods), **layered system**,
and optionally HATEOAS. In practice: resource-oriented URLs (`/users/123/orders`),
correct HTTP methods/status codes, and no server-side session dependence.

---

### Q7 (Mid). REST vs GraphQL — trade-offs?

**Answer.**

| | REST | GraphQL |
|-|------|---------|
| Data fetching | Fixed endpoints | Client specifies exact fields |
| Over/under-fetching | Common | Avoided |
| Round trips | Often multiple | Single query for nested data |
| Caching | Easy (HTTP) | Harder (POST, needs client cache) |
| Versioning | URL/media type | Schema evolution + deprecation |
| Complexity | Simpler | Schema, resolvers, N+1 risk |

Use **REST** for simple, cacheable, resource-centric APIs; **GraphQL** for
diverse clients needing flexible, aggregated data. GraphQL needs care around N+1
(use DataLoader batching) and query cost limiting.

---

### Q8 (Mid). How do you design a good REST API?

**Answer.**

- **Nouns, not verbs**: `/orders`, not `/getOrders`.
- Plural collections; nest for relationships (`/users/1/orders`).
- Use methods/status codes correctly.
- **Filtering/sorting/pagination** via query params (`?status=open&page=2`).
- **Versioning** (`/v1/`).
- Consistent error format and field naming (snake_case or camelCase — pick one).
- Idempotency keys for safe retries on POST.
- Document with OpenAPI.

---

### Q9 (Mid). How do you implement pagination and what are the trade-offs?

**Answer.**

- **Offset/limit** (`?limit=20&offset=40`) — simple, allows jumping to a page,
  but slow on large offsets and can skip/duplicate rows when data changes.
- **Cursor/keyset** (`?after=<opaque_cursor>`) — uses a stable sort key
  (e.g., `WHERE id > last_id ORDER BY id LIMIT 20`); efficient and stable for
  infinite scroll, but no random page access.

Prefer cursor-based for large, frequently-changing datasets.

---

### Q10 (Senior). How do you version an API without breaking clients?

**Answer.** Prefer **additive, backward-compatible** changes (new optional
fields/endpoints). When breaking changes are unavoidable: URL versioning
(`/v2/`), header/media-type versioning, or field-level deprecation with sunset
headers and clear timelines. Support old and new in parallel during migration,
monitor usage, and communicate deprecations. Consumer-driven contract tests
catch accidental breakage in CI.

---

### Q11 (Senior). What is idempotency and how do you make POST idempotent?

**Answer.** An idempotent operation produces the same result no matter how many
times it's applied — critical for safe retries after timeouts. POST isn't
naturally idempotent (double-charging risk). Solution: the client sends an
**`Idempotency-Key`** header; the server stores the key with the result and, on
a repeat, returns the stored response instead of re-executing. Stripe's API is
the canonical example.

---

## Authentication & Authorization

### Q12 (Junior). What's the difference between authentication and authorization?

**Answer.** **Authentication** verifies *who* you are (login, credentials,
tokens). **Authorization** determines *what* you're allowed to do (roles,
permissions, policies). AuthN comes first; AuthZ decides access afterward.

---

### Q13 (Mid). Sessions vs. JWTs — compare them.

**Answer.**

| | Server sessions | JWT (stateless) |
|-|-----------------|-----------------|
| State | Stored server-side (memory/Redis) | Self-contained in token |
| Revocation | Easy (delete session) | Hard (need blocklist/short TTL) |
| Scaling | Needs shared session store | No server lookup |
| Size | Small cookie (session ID) | Larger token each request |
| Best for | Traditional web apps | APIs, microservices, mobile |

Sessions give easy revocation and central control; JWTs scale statelessly but
make invalidation harder — mitigate with short-lived access tokens + refresh
tokens.

---

### Q14 (Mid). Explain the structure of a JWT.

**Answer.** Three base64url parts separated by dots:
`header.payload.signature`.

- **Header** — algorithm and type (`{"alg":"HS256","typ":"JWT"}`).
- **Payload** — claims (`sub`, `exp`, `iat`, custom fields). **Not encrypted** —
  don't put secrets here; it's only base64-encoded.
- **Signature** — HMAC/RSA over header+payload with a secret/private key,
  guaranteeing integrity.

The server verifies the signature to trust the claims without a DB lookup.
Always validate `exp`, `iss`, `aud`, and reject `alg: none`.

---

### Q15 (Senior). Explain the OAuth 2.0 Authorization Code flow (with PKCE).

**Answer.** For delegated authorization (log in with Google, etc.):

```
1. App redirects user to the Authorization Server with client_id, scope,
   redirect_uri, and a PKCE code_challenge.
2. User authenticates and consents.
3. Auth server redirects back with a short-lived authorization code.
4. App exchanges the code (+ code_verifier for PKCE) at the token endpoint
   for an access token (and optionally refresh token).
5. App calls the resource server with the access token.
```

**PKCE** (Proof Key for Code Exchange) prevents code-interception attacks and is
required for public clients (SPAs, mobile). OAuth is for **authorization**;
**OpenID Connect** layers an identity token on top for authentication.

---

### Q16 (Senior). How do refresh tokens work and how do you store tokens securely?

**Answer.** A short-lived **access token** (minutes) limits exposure; a
long-lived **refresh token** obtains new access tokens without re-login. Best
practices: store refresh tokens in **HttpOnly, Secure, SameSite** cookies (not
localStorage, which is XSS-readable), rotate refresh tokens on use, detect reuse
(revoke the family if an old token reappears), and keep a server-side blocklist
or short access-token TTL for revocation. For SPAs, the BFF (backend-for-
frontend) pattern keeps tokens off the browser entirely.

---

## Python: Flask & FastAPI

### Q17 (Junior). What is WSGI and how does it relate to Flask?

**Answer.** WSGI (Web Server Gateway Interface) is the standard synchronous
interface between Python web servers (Gunicorn, uWSGI) and applications (Flask,
Django). Flask is a WSGI app; a production WSGI server runs multiple
workers/threads to handle concurrency, since the built-in dev server is
single-threaded and not for production.

---

### Q18 (Mid). Flask vs. FastAPI — when would you choose each?

**Answer.**

| | Flask | FastAPI |
|-|-------|---------|
| Model | Sync (WSGI) | Async (ASGI) |
| Validation | Manual / extensions | Built-in via Pydantic |
| Docs | Add-on | Auto OpenAPI/Swagger |
| Performance | Good | Higher for I/O-bound async |
| Maturity/ecosystem | Very mature | Newer, growing fast |

Choose **FastAPI** for new async APIs needing validation + auto docs; **Flask**
for simple apps, existing sync codebases, or maximum ecosystem flexibility.

---

### Q19 (Mid). How does FastAPI use Pydantic and dependency injection?

**Answer.** FastAPI uses **Pydantic models** for request/response schemas —
automatic parsing, validation, serialization, and OpenAPI generation from type
hints:

```python
class UserIn(BaseModel):
    email: EmailStr
    age: int

@app.post("/users")
async def create(user: UserIn):  # validated automatically
    ...
```

**Dependencies** (`Depends`) inject shared logic (DB sessions, auth, pagination)
declaratively and are cached per request, keeping handlers thin and testable.

---

### Q20 (Senior). Explain sync vs. async endpoints in FastAPI and common pitfalls.

**Answer.** `async def` endpoints run on the event loop and should use
non-blocking I/O (async DB drivers, `httpx`). A blocking call (sync DB driver,
`time.sleep`, CPU-heavy work) inside `async def` **stalls the whole event
loop**. FastAPI runs plain `def` endpoints in a threadpool, so sync code is safe
there. Pitfall: mixing a blocking library into `async def`. Offload CPU-bound
work to a process pool or task queue (Celery).

---

## Concurrency

### Q21 (Junior). What is the Python GIL and why does it matter?

**Answer.** The Global Interpreter Lock allows only one thread to execute Python
bytecode at a time in CPython. Consequences: threads don't give true parallelism
for **CPU-bound** work, but they help **I/O-bound** work (the GIL is released
during I/O). For CPU parallelism use `multiprocessing` or native extensions;
for I/O concurrency use threads or `asyncio`. (Python 3.13 introduces an optional
free-threaded, no-GIL build.)

---

### Q22 (Mid). Threads vs. processes vs. async — how do you choose?

**Answer.**

- **Threads** — I/O-bound, shared memory; limited by GIL for CPU work; watch for
  race conditions.
- **Processes** — CPU-bound parallelism; isolated memory; higher overhead and
  IPC cost.
- **Async (event loop)** — massive I/O concurrency (thousands of connections)
  with low overhead; requires non-blocking libraries.

Rule: **I/O-bound → async or threads; CPU-bound → processes.**

---

### Q23 (Mid). What are race conditions and how do you prevent them?

**Answer.** A race condition occurs when the result depends on the timing of
concurrent access to shared mutable state. Prevention: locks/mutexes, atomic
operations, immutable data, message passing instead of shared state, database
transactions with appropriate isolation, and optimistic/pessimistic locking.
Also beware deadlocks (acquire locks in a consistent order, use timeouts).

---

### Q24 (Senior). How do you scale a backend to handle more concurrent requests?

**Answer.** Layered approach:

- **Vertical** — more CPU/RAM (limited).
- **Horizontal** — more stateless instances behind a load balancer.
- **Async I/O** and connection pooling to use each instance efficiently.
- **Offload** slow work to background queues (Celery/RQ).
- **Cache** hot reads (Redis, CDN).
- **Database** — read replicas, indexing, partitioning.
- **Backpressure** — rate limiting, timeouts, circuit breakers to fail fast
  under overload.

---

## Caching

### Q25 (Junior). Why and where do you cache?

**Answer.** Caching stores expensive-to-compute or frequently-read data closer
to the consumer to reduce latency and load. Layers: browser cache, CDN, reverse
proxy, application/in-memory cache, distributed cache (Redis/Memcached), and DB
query/result caches. Trade-off: **staleness** — caches must be invalidated or
expired to stay correct.

---

### Q26 (Mid). Compare cache strategies: cache-aside, write-through, write-behind.

**Answer.**

- **Cache-aside (lazy)** — app checks cache; on miss, loads from DB and
  populates cache. Simple, resilient; first request is slow, risk of stale data.
- **Write-through** — writes go to cache and DB synchronously. Cache always
  fresh; higher write latency.
- **Write-behind (write-back)** — write to cache, flush to DB asynchronously.
  Fast writes; risk of data loss if cache fails before flush.

Cache-aside is the most common default.

---

### Q27 (Senior). Explain cache invalidation strategies and the thundering herd problem.

**Answer.** Invalidation options: **TTL/expiry**, **event-based** (invalidate on
write), and **versioned keys**. The **thundering herd** (cache stampede) happens
when a popular key expires and many requests simultaneously hit the DB to
rebuild it. Mitigations: **locking/single-flight** (one request rebuilds, others
wait), **stale-while-revalidate** (serve stale, refresh in background),
**early/probabilistic expiration** (jittered TTLs), and request coalescing.

---

### Q28 (Senior). What eviction policies do caches use?

**Answer.** When memory is full: **LRU** (least recently used — common default),
**LFU** (least frequently used), **FIFO**, **TTL-based**, and random. Redis
supports `allkeys-lru`, `allkeys-lfu`, `volatile-ttl`, etc. Choose based on
access patterns — LRU for recency-biased workloads, LFU for frequency-biased.

---

## Message Queues

### Q29 (Junior). What problems do message queues solve?

**Answer.** They **decouple** producers from consumers and enable
**asynchronous** processing: smoothing traffic spikes (buffering), offloading
slow work (email, image processing), retries/durability, and fan-out to multiple
consumers. Result: better responsiveness and resilience — the API returns
quickly while work happens in the background.

---

### Q30 (Mid). Compare message delivery guarantees.

**Answer.**

- **At-most-once** — may lose messages, never duplicates (fire-and-forget).
- **At-least-once** — never lost, may duplicate → **consumers must be
  idempotent**.
- **Exactly-once** — no loss, no duplicates; hard/expensive, often approximated
  via idempotency + dedup.

Most systems use at-least-once with idempotent consumers as the practical
sweet spot.

---

### Q31 (Mid). Kafka vs. RabbitMQ — when to use each?

**Answer.**

- **RabbitMQ** — traditional message broker; smart broker/dumb consumer;
  flexible routing (exchanges), per-message ack, good for task queues and RPC.
- **Kafka** — distributed, partitioned, append-only log; high-throughput event
  streaming; messages retained and replayable; consumers track their own
  offsets. Great for event sourcing, analytics pipelines, and fan-out.

Rule: **task/work queue → RabbitMQ; high-volume event stream/log → Kafka.**

---

### Q32 (Senior). What is a dead-letter queue and why use it?

**Answer.** A **dead-letter queue (DLQ)** receives messages that can't be
processed after N retries (poison messages) or that expire. It prevents a bad
message from blocking the queue or looping forever, preserves it for inspection/
reprocessing, and lets you alert on failures. Pair with exponential backoff and
a max-retry limit.

---

## Error Handling

### Q33 (Mid). How should an API handle and return errors?

**Answer.** Use correct HTTP status codes and a **consistent structured body**:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Email is invalid",
    "details": [{ "field": "email", "issue": "format" }],
    "request_id": "abc-123"
  }
}
```

Distinguish client (4xx) from server (5xx) errors, never leak stack traces or
internals, log with a correlation ID, and make messages actionable. Standards
like RFC 7807 (`application/problem+json`) formalize this.

---

### Q34 (Senior). What are retries, backoff, and circuit breakers?

**Answer.** For transient failures calling dependencies:

- **Retry** with **exponential backoff + jitter** to avoid synchronized retry
  storms.
- Retry only **idempotent/safe** operations; cap attempts.
- **Circuit breaker** — after repeated failures, "open" the circuit to fail fast
  and stop hammering a struggling dependency; periodically "half-open" to test
  recovery.
- Combine with **timeouts** and **bulkheads** (isolating resource pools) for
  resilience.

---

### Q35 (Senior). How do you make background jobs resilient?

**Answer.** Persist jobs durably (queue/DB), make handlers **idempotent** (safe
re-runs), use retries with backoff and a max attempts + DLQ, set visibility
timeouts so stuck jobs are re-queued, add monitoring/alerting on failures and
lag, and ensure graceful shutdown (finish or requeue in-flight jobs). Store job
status so clients can poll results.

---

## Security (OWASP)

### Q36 (Junior). What is SQL injection and how do you prevent it?

**Answer.** SQL injection happens when untrusted input is concatenated into
queries, letting attackers alter the SQL (`'; DROP TABLE users; --`). Prevention:
**parameterized queries / prepared statements** (the primary defense), ORMs that
parameterize, least-privilege DB accounts, input validation, and never building
SQL by string concatenation.

```python
cur.execute("SELECT * FROM users WHERE email = %s", (email,))  # safe
```

---

### Q37 (Mid). Explain XSS and how to prevent it.

**Answer.** Cross-Site Scripting injects malicious scripts that run in victims'
browsers. Types: **stored**, **reflected**, **DOM-based**. Prevention:
**context-aware output encoding/escaping**, treat all user input as untrusted,
use frameworks that auto-escape (React escapes by default — beware
`dangerouslySetInnerHTML`), sanitize HTML (DOMPurify), set a **Content Security
Policy**, and mark cookies `HttpOnly` so scripts can't steal them.

---

### Q38 (Mid). Explain CSRF and its mitigations.

**Answer.** Cross-Site Request Forgery tricks an authenticated user's browser
into making unwanted state-changing requests (the browser auto-sends cookies).
Mitigations: **anti-CSRF tokens** (synchronizer token per session/form),
**SameSite cookies** (`Lax`/`Strict`), checking `Origin`/`Referer`, and
requiring custom headers for APIs. Token-based auth in headers (not cookies) is
naturally less CSRF-prone.

---

### Q39 (Mid). How should you store passwords?

**Answer.** Never plaintext or fast hashes (MD5/SHA). Use a **slow, salted,
adaptive hash** designed for passwords: **bcrypt**, **scrypt**, or **Argon2**
(preferred). Each password gets a unique random salt (built into these
algorithms) to defeat rainbow tables; the work factor is tuned to be
deliberately slow. Add MFA and rate-limit login attempts.

---

### Q40 (Senior). Walk through the OWASP Top 10 categories.

**Answer.** (2021 edition)

1. **Broken Access Control** — enforce authZ server-side; deny by default.
2. **Cryptographic Failures** — encrypt in transit/at rest; strong algorithms.
3. **Injection** — parameterize (SQL, NoSQL, OS commands).
4. **Insecure Design** — threat model; secure-by-design.
5. **Security Misconfiguration** — harden defaults, disable debug in prod.
6. **Vulnerable/Outdated Components** — patch and scan dependencies.
7. **Identification & Auth Failures** — MFA, secure session/token handling.
8. **Software & Data Integrity Failures** — verify updates/CI supply chain.
9. **Security Logging & Monitoring Failures** — log and alert on security events.
10. **SSRF** — validate/allowlist outbound URLs; block internal metadata IPs.

---

### Q41 (Senior). What is rate limiting and how do you implement it?

**Answer.** Rate limiting caps requests per client/time window to prevent abuse,
brute force, and overload. Algorithms:

- **Fixed window** — simple counter per window; boundary bursts possible.
- **Sliding window** — smooths boundary effects.
- **Token bucket** — allows bursts up to bucket size, refills at a steady rate
  (most common).
- **Leaky bucket** — smooths output at a constant rate.

Implement centrally (Redis with atomic ops / Lua) so limits are shared across
instances; return `429` with a `Retry-After` header.

---

### Q42 (Senior). How do you secure secrets and sensitive configuration?

**Answer.** Keep secrets out of code and version control. Use environment
variables injected at runtime and a **secrets manager** (Vault, AWS Secrets
Manager, KMS-encrypted parameters). Rotate regularly, scope least-privilege
access, encrypt at rest and in transit, audit access, and scan repos for leaked
credentials (git hooks / CI). Provide a `.env.example` documenting required keys
without values.

---

### Q43 (Senior). How do you defend against DDoS and abusive traffic?

**Answer.** Layered defense: CDN/WAF (Cloudflare, AWS Shield) to absorb and
filter, rate limiting and IP reputation, autoscaling to absorb spikes,
connection/timeout limits, bot detection/CAPTCHA on sensitive endpoints, caching
to reduce origin load, and graceful degradation (shed non-critical features
under load). Have an incident runbook and monitoring to detect anomalies early.
