# Security

> Application security fundamentals every fullstack engineer must know:
> authentication vs authorization, session/token models, OWASP Top 10, transport
> security, secrets, and the browser attack surface (CORS/CSRF/XSS).

> ⚠️ This document contains **no real secrets, keys, or credentials** — only
> placeholders and concepts.

---

## Table of contents
1. [Authentication vs authorization](#1-authentication-vs-authorization)
2. [Sessions vs JWT](#2-sessions-vs-jwt)
3. [OAuth2 & OpenID Connect](#3-oauth2--openid-connect-oidc)
4. [OWASP Top 10](#4-owasp-top-10-with-mitigations)
5. [Injection: SQLi, XSS, CSRF](#5-injection-sqli-xss-csrf)
6. [CORS](#6-cors)
7. [TLS](#7-tls)
8. [Secrets management](#8-secrets-management)
9. [Rate limiting & abuse prevention](#9-rate-limiting--abuse-prevention)
10. [Security checklist](#10-security-checklist)
11. [Interview questions](#11-interview-questions)

---

## 1. Authentication vs authorization

```
Authentication (AuthN): WHO are you?      -> verify identity (login)
Authorization  (AuthZ): WHAT can you do?  -> verify permissions (access control)
```

```mermaid
flowchart LR
    U[User] -->|credentials| AuthN[Authentication]
    AuthN -->|identity established| AuthZ[Authorization]
    AuthZ -->|allowed?| R[Resource]
```

- **AuthN first, AuthZ second.** You must know who someone is before deciding
  what they can access.
- **HTTP mapping:** failed AuthN → **401 Unauthorized**; failed AuthZ →
  **403 Forbidden**.

### Authorization models
| Model | Idea |
|-------|------|
| **RBAC** | permissions via roles (admin, editor, viewer) |
| **ABAC** | policies over attributes (dept, time, resource owner) |
| **ReBAC** | relationship-based (owner/member of resource) — e.g. Google Zanzibar |
| **ACL** | explicit per-resource allow lists |

Enforce authorization **server-side on every request** — never trust the client.
Apply **least privilege**: grant the minimum access needed.

---

## 2. Sessions vs JWT

### Server-side sessions (stateful)
```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    participant St as Session store
    B->>S: login (credentials)
    S->>St: create session, store server-side
    S-->>B: Set-Cookie: sid=... (HttpOnly, Secure)
    B->>S: request + cookie
    S->>St: lookup session
```
Session id in an **HttpOnly, Secure, SameSite** cookie; state lives server-side
(Redis/DB). Easy to revoke (delete the session). Needs a shared store to scale
horizontally.

### JWT (stateless tokens)
A signed token carrying claims; server verifies the signature without a lookup.

```
header.payload.signature  (base64url)
{ "alg": "RS256" } . { "sub":"user123","exp":..,"roles":["user"] } . <signature>
```

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    B->>S: login
    S-->>B: access token (short-lived) + refresh token
    B->>S: request + Bearer access token
    S->>S: verify signature + exp (no DB lookup)
```

| | Sessions | JWT |
|---|----------|-----|
| State | server-side | stateless (self-contained) |
| Revocation | easy (delete) | hard (valid until expiry) |
| Scaling | needs shared store | no store needed |
| Size | small cookie | larger token |
| Best for | traditional web apps | APIs, microservices, SPAs/mobile |

### JWT best practices
- **Short-lived access tokens** (minutes) + **refresh tokens** (rotated, revocable).
- Use strong algs (RS256/ES256); **never accept `alg: none`**; validate `iss`,
  `aud`, `exp`.
- Don't put secrets/PII in the payload — it's only base64, not encrypted.
- Store carefully in the browser: prefer **HttpOnly cookies** over
  `localStorage` (which is XSS-readable). Keep a revocation/denylist for logout.

---

## 3. OAuth2 & OpenID Connect (OIDC)

**OAuth2** = *authorization* framework (delegated access via tokens).
**OIDC** = *authentication* layer on top of OAuth2 (adds an `id_token` proving
who the user is). "Log in with Google" = OIDC.

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client app
    participant A as Authorization server (IdP)
    participant R as Resource server (API)
    U->>C: click "Login with Google"
    C->>A: redirect (Authorization Code + PKCE)
    U->>A: authenticate + consent
    A-->>C: authorization code
    C->>A: exchange code (+ client secret / PKCE) for tokens
    A-->>C: access_token (+ id_token for OIDC)
    C->>R: API call with access_token
    R-->>C: protected resource
```

### Roles & grants
- **Roles:** Resource Owner (user), Client (app), Authorization Server (IdP),
  Resource Server (API).
- **Authorization Code + PKCE** — the standard, secure flow for web/mobile/SPA.
- **Client Credentials** — machine-to-machine (no user).
- Avoid the deprecated **Implicit** and **Password** grants.
- **Scopes** limit what a token can access; **tokens** are Bearer credentials —
  protect them like passwords.

---

## 4. OWASP Top 10 (with mitigations)

The OWASP Top 10 (2021) is the canonical list of web app risks.

| # | Risk | Mitigation |
|---|------|-----------|
| **A01** | Broken Access Control | enforce authz server-side, deny by default, object-level checks (prevent IDOR) |
| **A02** | Cryptographic Failures | TLS everywhere, strong algorithms, hash passwords (bcrypt/argon2), don't roll your own crypto |
| **A03** | Injection (SQL/NoSQL/cmd) | parameterized queries, ORMs, input validation, escape output |
| **A04** | Insecure Design | threat modeling, secure defaults, defense in depth |
| **A05** | Security Misconfiguration | harden configs, disable debug in prod, patch, minimal surface |
| **A06** | Vulnerable/Outdated Components | dependency scanning (SCA), patch cadence, SBOM |
| **A07** | Identification & Auth Failures | MFA, strong password policy, rate-limit login, secure session/token handling |
| **A08** | Software & Data Integrity Failures | verify updates/signatures, secure CI/CD, guard deserialization |
| **A09** | Logging & Monitoring Failures | log security events, alerting, no sensitive data in logs |
| **A10** | Server-Side Request Forgery (SSRF) | validate/allowlist outbound URLs, block internal metadata endpoints |

**Cross-cutting principles:** defense in depth, least privilege, secure by
default, fail securely, validate input / encode output, don't trust the client.

---

## 5. Injection: SQLi, XSS, CSRF

### SQL Injection
Untrusted input concatenated into SQL lets attackers alter queries.

```python
# VULNERABLE — never do this
cursor.execute(f"SELECT * FROM users WHERE email = '{email}'")
#   email = "' OR '1'='1"  -> returns all users

# SAFE — parameterized query (driver escapes/binds)
cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
```
Mitigate: **parameterized queries / prepared statements**, ORMs, least-privilege
DB accounts, input validation. Same idea for NoSQL and OS-command injection.

### XSS — Cross-Site Scripting
Attacker injects script that runs in another user's browser.

```
Stored:   malicious script saved (e.g. in a comment) and served to victims
Reflected: script echoed from the request (e.g. search term) into the page
DOM-based: client JS writes untrusted data into the DOM unsafely
```

```js
// VULNERABLE
element.innerHTML = userInput;              // executes injected <script>/onerror

// SAFE
element.textContent = userInput;            // treated as text, not HTML
```
Mitigate: **output encoding/escaping** by context, `textContent` over
`innerHTML`, framework auto-escaping (React escapes by default; beware
`dangerouslySetInnerHTML`), sanitize rich HTML (DOMPurify), and a strong
**Content-Security-Policy** (CSP) as defense in depth. Set cookies `HttpOnly`.

### CSRF — Cross-Site Request Forgery
A malicious site tricks the victim's browser into sending an authenticated
request (cookies auto-attach) to your site.

```mermaid
sequenceDiagram
    participant V as Victim (logged into bank)
    participant M as Malicious site
    participant Bk as Bank
    V->>M: visits evil page
    M->>Bk: auto-submits form to /transfer (victim's cookie rides along)
    Bk-->>V: transfer executed (if unprotected)
```
Mitigate: **SameSite cookies** (`Lax`/`Strict`), **anti-CSRF tokens**
(synchronizer/double-submit), check `Origin`/`Referer`, and require re-auth for
sensitive actions. Note: **token-in-header** APIs (JWT in `Authorization`) are
largely immune because the header isn't sent automatically cross-site — the risk
is with cookie-based auth.

---

## 6. CORS

**Cross-Origin Resource Sharing** is a browser mechanism that relaxes the
Same-Origin Policy, letting a server opt in to which origins may read its
responses via JS. **CORS is not a server-side protection** — it protects users'
browsers, not your API.

```mermaid
sequenceDiagram
    participant B as Browser (origin A)
    participant S as Server (origin B)
    B->>S: OPTIONS /api (preflight): Origin, Access-Control-Request-Method
    S-->>B: Access-Control-Allow-Origin: https://app.example.com ...
    B->>S: actual request (if allowed)
```

```http
Access-Control-Allow-Origin: https://app.example.com   # avoid "*" with credentials
Access-Control-Allow-Methods: GET, POST, PUT, DELETE
Access-Control-Allow-Headers: Content-Type, Authorization
Access-Control-Allow-Credentials: true
Access-Control-Max-Age: 600
```
- **Preflight** (`OPTIONS`) is sent for non-simple requests to check permission.
- Never reflect arbitrary origins with `Allow-Credentials: true` (opens data
  theft). Allowlist explicit origins.
- Still enforce authn/authz server-side — CORS only governs browser JS access.

---

## 7. TLS

**TLS** (Transport Layer Security) encrypts data in transit, providing
confidentiality, integrity, and server authentication (via certificates).

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    C->>S: ClientHello (cipher suites)
    S-->>C: ServerHello + certificate (public key)
    C->>C: verify cert chain (CA)
    C->>S: key exchange (ECDHE)
    Note over C,S: derive shared session key -> encrypted channel
```
- Use **TLS 1.2+ (prefer 1.3)**; disable old SSL/TLS versions and weak ciphers.
- Get certs from a trusted CA (e.g. Let's Encrypt); automate renewal.
- Enable **HSTS** (`Strict-Transport-Security`) to force HTTPS.
- Terminate TLS at the LB/gateway; consider **mTLS** for service-to-service auth.
- **Forward secrecy** (ECDHE) so past traffic stays safe if a key leaks.

---

## 8. Secrets management

Never hardcode or commit secrets. Manage their full lifecycle.

```mermaid
flowchart LR
    Vault[Secrets manager<br/>Vault / cloud KMS / K8s Secrets] --> App[App at runtime]
    Vault -. rotate .-> Vault
```

- **Where:** HashiCorp Vault, AWS/GCP/Azure Secrets Manager, Kubernetes Secrets
  (encrypted at rest). Inject via env vars or mounted files at runtime.
- **Never** in source code, images, logs, or client bundles.
- **Rotate** regularly and on suspected compromise; support zero-downtime rotation.
- **Encrypt** secrets at rest and in transit; audit access.
- **Least privilege:** each service reads only the secrets it needs.
- Passwords: store as **salted hashes** (bcrypt/argon2/scrypt) — never plaintext
  or reversible encryption.
- Scan repos for accidentally committed secrets (git-secrets, trufflehog) and
  rotate anything leaked.

---

## 9. Rate limiting & abuse prevention

Protects against brute force, credential stuffing, scraping, and DoS. See
[API rate limiting](./api-design.md#9-rate-limiting) for algorithms.

- **Throttle** per IP / user / API key (token/leaky bucket, sliding window).
- **Lock/backoff** on repeated failed logins; add **CAPTCHA** for suspicious
  traffic.
- **WAF** to filter known attack patterns; DDoS protection at the edge/CDN.
- Return **429** with `Retry-After`; log and alert on anomalies.
- **Account enumeration:** keep login/reset responses uniform (don't reveal
  whether an email exists) and use constant-time comparisons.

---

## 10. Security checklist

```
[ ] TLS everywhere (1.2+/1.3), HSTS, redirect HTTP->HTTPS
[ ] AuthN: MFA, hashed passwords (argon2/bcrypt), secure session/token handling
[ ] AuthZ: server-side, deny-by-default, object-level (no IDOR), least privilege
[ ] Parameterized queries / ORM (no string-built SQL)
[ ] Output encoding + CSP; HttpOnly/Secure/SameSite cookies
[ ] CSRF protection for cookie-based auth
[ ] CORS allowlist (no "*" with credentials)
[ ] Secrets in a manager, rotated, never committed; scan repos
[ ] Validate all input; strict schemas; size limits
[ ] Rate limiting + WAF + DDoS protection
[ ] Dependency scanning (SCA), patching, SBOM
[ ] Security logging/monitoring/alerting (no sensitive data in logs)
[ ] Disable debug/verbose errors in prod; minimal attack surface
[ ] Guard deserialization and SSRF (allowlist outbound, block metadata IPs)
```

---

## 11. Interview questions

**Q1. Authentication vs authorization, and their HTTP codes?**
AuthN verifies identity (who you are); AuthZ verifies permissions (what you can
do). AuthN happens first. Failed AuthN → 401 Unauthorized; failed AuthZ → 403
Forbidden.

**Q2. Sessions vs JWT — trade-offs?**
Sessions are stateful (server store), easy to revoke, need a shared store to
scale. JWTs are stateless/self-contained, scale without lookups, but are hard to
revoke before expiry and are larger. Sessions suit traditional web apps; JWTs
suit APIs/microservices/SPAs. Use short-lived access + rotating refresh tokens.

**Q3. Where should a browser store a JWT?**
Prefer an HttpOnly, Secure, SameSite cookie so JS (and thus XSS) can't read it.
`localStorage` is XSS-readable and risky. With cookies, add CSRF protection.

**Q4. OAuth2 vs OIDC?**
OAuth2 is an authorization framework for delegated access via tokens; OIDC adds
an authentication layer (id_token) on top to prove who the user is. "Login with
Google" is OIDC. Use Authorization Code + PKCE.

**Q5. How do you prevent SQL injection?**
Parameterized queries/prepared statements (or an ORM) so input is bound, never
concatenated into SQL; plus input validation and least-privilege DB accounts.

**Q6. Explain XSS types and defenses.**
Stored, reflected, and DOM-based. Defenses: context-aware output encoding, use
textContent over innerHTML, framework auto-escaping, HTML sanitization for rich
input, a strong CSP, and HttpOnly cookies so stolen scripts can't read them.

**Q7. What is CSRF and how do you stop it?**
A malicious site triggers authenticated requests using the victim's cookies.
Stop it with SameSite cookies, anti-CSRF tokens (synchronizer/double-submit),
Origin/Referer checks, and re-auth for sensitive actions. Header-based token auth
is largely immune since headers aren't auto-sent cross-site.

**Q8. Is CORS a security feature for my API?**
No — CORS is a browser mechanism that controls which origins JS may read
responses from; it protects users, not your server. You still must enforce
authn/authz server-side. Don't combine `*` with credentials.

**Q9. Name several OWASP Top 10 risks and mitigations.**
Broken access control (server-side authz, object-level checks), injection
(parameterized queries), cryptographic failures (TLS, strong hashing), security
misconfiguration (hardening, no debug in prod), vulnerable components (SCA/
patching), SSRF (outbound allowlisting).

**Q10. How should passwords be stored?**
As salted, slow one-way hashes using argon2/bcrypt/scrypt — never plaintext or
reversible encryption. Add per-user salts (built into these algorithms) and tune
work factors; consider a pepper stored separately.

**Q11. How do you manage secrets safely?**
Store in a secrets manager (Vault/cloud KMS/K8s Secrets), inject at runtime,
never commit to code/images/logs, encrypt at rest, rotate regularly and on
compromise, apply least privilege, and scan repos for leaks.

**Q12. What is SSRF and how do you mitigate it?**
Server-Side Request Forgery: an attacker makes your server issue requests to
unintended targets (e.g. internal services or cloud metadata endpoints).
Mitigate by allowlisting outbound destinations, blocking private/link-local IP
ranges and metadata IPs, and validating/normalizing URLs.
