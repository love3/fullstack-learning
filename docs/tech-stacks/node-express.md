# Node.js + Express — Zero to Hero

## What It Is & Why Use It

**Node.js** is a JavaScript runtime built on Chrome's V8 engine that runs JS on the server. It uses an **event-driven, non-blocking I/O** model, making it excellent for I/O-bound, high-concurrency workloads (APIs, real-time apps).

**Express** is the most popular, minimal, unopinionated web framework for Node.js. It provides routing, middleware, and request/response helpers on top of Node's `http` module.

Why the combo:
- **Single language** across frontend and backend (JavaScript/TypeScript).
- **Huge ecosystem** (npm) — packages for virtually everything.
- **Non-blocking** — one process handles many concurrent connections via the event loop.
- **Great for**: REST/GraphQL APIs, BFF (backend-for-frontend), real-time (WebSockets), microservices.

### When to Use Express

| Choose Node/Express when... | Consider alternatives when... |
|-----------------------------|-------------------------------|
| I/O-bound APIs, real-time apps | CPU-heavy workloads (Go, Rust, workers) |
| You want JS/TS everywhere | Team is Python/Java-centric |
| Minimal, flexible framework | You want opinionated structure (NestJS) |
| Rapid prototyping, microservices | Heavy typing/DI needs (NestJS) |

### Where It Fits

```
[ React/Vue SPA ] ── HTTP/JSON/WebSocket ──▶ [ Nginx ] ──▶ [ Node/Express (PM2 cluster) ]
                                                                     │
                                                                     ├── ORM/driver ──▶ PostgreSQL/MySQL/MongoDB
                                                                     ├── Redis (cache/sessions/queues)
                                                                     └── external APIs
```

---

## Installation / Quick Start

### macOS

```bash
# Install Node via nvm (recommended)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
# restart shell, then:
nvm install --lts
nvm use --lts
node -v && npm -v

# or via Homebrew
brew install node
```

### Linux

```bash
# nvm (recommended, per-user, no sudo)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc
nvm install --lts

# or NodeSource (system-wide)
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### Project Setup

```bash
mkdir myapi && cd myapi
npm init -y                       # creates package.json
npm install express
npm install --save-dev nodemon    # auto-restart in dev
```

### Hello World

```javascript
// index.js  (CommonJS)
const express = require("express");
const app = express();
const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
  res.json({ message: "Hello, World!" });
});

app.listen(PORT, () => console.log(`Listening on http://localhost:${PORT}`));
```

Using ES Modules (`"type": "module"` in package.json):

```javascript
// index.mjs
import express from "express";
const app = express();
app.get("/", (req, res) => res.json({ message: "Hello, World!" }));
app.listen(3000, () => console.log("up"));
```

```json
// package.json scripts
{
  "scripts": {
    "start": "node index.js",
    "dev": "nodemon index.js"
  }
}
```

```bash
npm run dev
```

---

## Node.js Fundamentals (Progressive)

### The Event Loop & Non-Blocking I/O

Node runs JS on a **single main thread** with an **event loop**. I/O operations (file, network, DB) are delegated to the OS / libuv threadpool and their callbacks are queued when done — so the main thread never blocks waiting on I/O.

```javascript
console.log("1");
setTimeout(() => console.log("3 (timer)"), 0);
Promise.resolve().then(() => console.log("2 (microtask)"));
console.log("1.5");
// Output: 1, 1.5, 2 (microtask), 3 (timer)
// Microtasks (promises) run before macrotasks (timers) after each tick.
```

### Async patterns

```javascript
// 1. Callbacks (old style)
const fs = require("fs");
fs.readFile("f.txt", "utf8", (err, data) => {
  if (err) return console.error(err);
  console.log(data);
});

// 2. Promises
const fsp = require("fs/promises");
fsp.readFile("f.txt", "utf8").then(console.log).catch(console.error);

// 3. async/await (preferred)
async function read() {
  try {
    const data = await fsp.readFile("f.txt", "utf8");
    console.log(data);
  } catch (err) {
    console.error(err);
  }
}
```

**CPU-bound work** blocks the event loop. Offload it to `worker_threads` or a separate service.

---

## Express Core Concepts

### 1. Routing

```javascript
const express = require("express");
const app = express();

app.get("/users", (req, res) => res.json([{ id: 1 }]));
app.post("/users", (req, res) => res.status(201).json({ created: true }));
app.put("/users/:id", (req, res) => res.json({ id: req.params.id }));
app.delete("/users/:id", (req, res) => res.status(204).end());

// Route parameters, query strings
app.get("/users/:id", (req, res) => {
  const { id } = req.params;              // path param
  const { verbose } = req.query;          // ?verbose=true
  res.json({ id, verbose });
});

// Chained route handlers for the same path
app.route("/books")
  .get((req, res) => res.send("list"))
  .post((req, res) => res.send("create"));
```

### 2. Express Router (modular routes)

```javascript
// routes/users.js
const router = require("express").Router();

router.get("/", (req, res) => res.json([{ id: 1 }]));
router.get("/:id", (req, res) => res.json({ id: req.params.id }));

module.exports = router;
```

```javascript
// index.js
const usersRouter = require("./routes/users");
app.use("/api/users", usersRouter);   // mounts under /api/users
```

### 3. Request & Response

```javascript
app.use(express.json());                       // parse JSON bodies
app.use(express.urlencoded({ extended: true }));// parse form bodies

app.post("/echo", (req, res) => {
  const body = req.body;                        // parsed JSON
  const auth = req.headers["authorization"];    // headers
  const cookie = req.cookies;                   // needs cookie-parser
  res
    .status(200)
    .set("X-Custom", "1")                       // set header
    .cookie("session", "abc", { httpOnly: true, secure: true, sameSite: "lax" })
    .json({ received: body, auth });
});

// Common response methods
res.send("text or buffer");
res.json({ ok: true });
res.status(404).json({ error: "not found" });
res.redirect("/login");
res.sendFile("/abs/path/file.pdf");
res.download("/abs/path/report.csv");
```

### 4. Middleware

Middleware are functions `(req, res, next)` that run in order for each request. They can modify req/res, end the response, or call `next()` to pass control.

```javascript
// Application-level middleware (runs for all routes)
app.use((req, res, next) => {
  req.requestTime = Date.now();
  console.log(`${req.method} ${req.url}`);
  next();                                   // pass to next middleware/route
});

// Route-specific middleware
function requireAuth(req, res, next) {
  if (!req.headers.authorization) return res.status(401).json({ error: "no token" });
  next();
}
app.get("/secret", requireAuth, (req, res) => res.json({ secret: 42 }));

// Third-party middleware
const morgan = require("morgan");       // logging
const helmet = require("helmet");       // security headers
const cors = require("cors");
app.use(helmet());
app.use(cors({ origin: "https://myfrontend.com", credentials: true }));
app.use(morgan("combined"));
```

Middleware execution order matters — declare body parsers and security middleware **before** routes.

### 5. Error Handling

Express recognizes **error-handling middleware** by its **four** arguments `(err, req, res, next)`.

```javascript
// Async wrapper to forward rejections to Express
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

app.get("/thing/:id", asyncHandler(async (req, res) => {
  const thing = await db.find(req.params.id);
  if (!thing) {
    const err = new Error("Not found");
    err.status = 404;
    throw err;                            // forwarded to error handler
  }
  res.json(thing);
}));

// 404 handler (after all routes)
app.use((req, res) => res.status(404).json({ error: "route not found" }));

// Centralized error handler (MUST be last, 4 args)
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ error: err.message || "server error" });
});
```

> In Express 5, async route errors are forwarded automatically; in Express 4 you need `try/catch` or a wrapper like `asyncHandler`.

### 6. Validation

```bash
npm install express-validator      # or: joi, zod
```

Using **express-validator**:

```javascript
const { body, validationResult } = require("express-validator");

app.post("/users",
  body("email").isEmail(),
  body("name").isLength({ min: 1, max: 50 }),
  body("age").optional().isInt({ min: 0, max: 150 }),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    res.status(201).json(req.body);
  }
);
```

Using **Zod** (great with TypeScript):

```javascript
const { z } = require("zod");
const UserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(50),
  age: z.number().int().min(0).max(150).optional(),
});

app.post("/users2", (req, res) => {
  const result = UserSchema.safeParse(req.body);
  if (!result.success) return res.status(400).json({ errors: result.error.issues });
  res.status(201).json(result.data);
});
```

---

## Authentication

### JWT-based (stateless APIs)

```bash
npm install jsonwebtoken bcrypt
```

```javascript
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const SECRET = process.env.JWT_SECRET;   // load from env, never hardcode

// Register: hash the password
app.post("/register", asyncHandler(async (req, res) => {
  const hash = await bcrypt.hash(req.body.password, 12);
  // store {email, hash} in DB...
  res.status(201).json({ ok: true });
}));

// Login: verify & issue token
app.post("/login", asyncHandler(async (req, res) => {
  const user = await findUser(req.body.email);
  if (!user || !(await bcrypt.compare(req.body.password, user.hash)))
    return res.status(401).json({ error: "invalid credentials" });
  const token = jwt.sign({ sub: user.id }, SECRET, { expiresIn: "1h" });
  res.json({ token });
}));

// Auth middleware
function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "no token" });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: "invalid token" });
  }
}

app.get("/profile", auth, (req, res) => res.json({ userId: req.user.sub }));
```

### Session-based

```bash
npm install express-session connect-redis redis
```

```javascript
const session = require("express-session");
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: true, sameSite: "lax", maxAge: 3600000 },
  // store: new RedisStore({ client: redisClient })  // for production
}));
```

---

## Database Access

### PostgreSQL with `pg`

```bash
npm install pg
```

```javascript
const { Pool } = require("pg");
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });

async function getUser(id) {
  const { rows } = await pool.query(
    "SELECT id, email FROM users WHERE id = $1", [id]   // parameterized — no SQL injection
  );
  return rows[0];
}
```

### MongoDB with Mongoose

```bash
npm install mongoose
```

```javascript
const mongoose = require("mongoose");
await mongoose.connect(process.env.MONGO_URL);

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, index: true },
  name: String,
  createdAt: { type: Date, default: Date.now },
});
const User = mongoose.model("User", userSchema);

await User.create({ email: "a@x.com", name: "Alice" });
const users = await User.find({ name: /^A/ }).limit(10);
```

### Prisma (modern TypeScript ORM)

```bash
npm install prisma --save-dev && npx prisma init
npm install @prisma/client
```

```prisma
// schema.prisma
model User {
  id    Int    @id @default(autoincrement())
  email String @unique
  name  String
}
```

```javascript
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const user = await prisma.user.create({ data: { email: "a@x.com", name: "Alice" } });
const all = await prisma.user.findMany({ where: { name: { startsWith: "A" } } });
```

```bash
npx prisma migrate dev --name init   # create & apply migration
```

---

## Async & Concurrency

- Node handles concurrency via the event loop; use `async/await` for readable async code.
- Run parallel independent I/O with `Promise.all`:

```javascript
const [user, orders] = await Promise.all([getUser(1), getOrders(1)]);
```

- **Scale across CPU cores** with the cluster module or PM2 (Node is single-threaded per process):

```javascript
const cluster = require("cluster");
const os = require("os");
if (cluster.isPrimary) {
  os.cpus().forEach(() => cluster.fork());
} else {
  require("./index.js");   // each worker runs the server
}
```

- Offload CPU-bound tasks to `worker_threads` or a queue (BullMQ + Redis).

---

## Testing

```bash
npm install --save-dev jest supertest
```

```javascript
// app.js — export the app without listening
const express = require("express");
const app = express();
app.use(express.json());
app.get("/health", (req, res) => res.json({ status: "ok" }));
module.exports = app;
```

```javascript
// app.test.js
const request = require("supertest");
const app = require("./app");

describe("GET /health", () => {
  it("returns ok", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});

describe("POST /users", () => {
  it("validates input", async () => {
    const res = await request(app).post("/users").send({ name: "" });
    expect(res.status).toBe(400);
  });
});
```

```bash
npx jest --coverage
```

Modern alternative: **Vitest** (Vite-native, fast) or Node's built-in `node:test`.

---

## Recommended Project Structure

```
myapi/
├── src/
│   ├── app.js              # express app (no listen) — testable
│   ├── server.js           # imports app, starts listening
│   ├── config/             # env, db config
│   ├── routes/             # express Routers
│   ├── controllers/        # request handlers (business logic entry)
│   ├── services/           # business logic
│   ├── models/             # ORM models / schemas
│   ├── middleware/         # auth, errorHandler, validators
│   └── utils/
├── tests/
├── .env                    # never commit
├── .env.example
├── package.json
└── Dockerfile
```

Separate `app.js` (configured Express app) from `server.js` (starts the listener) so tests can import the app without opening a port.

---

## Deployment

### Environment config

```bash
npm install dotenv
```

```javascript
require("dotenv").config();       // loads .env into process.env (dev only)
const port = process.env.PORT || 3000;
```

### Process manager (PM2)

```bash
npm install -g pm2
pm2 start src/server.js -i max --name myapi   # cluster mode across all cores
pm2 logs myapi
pm2 restart myapi
pm2 startup && pm2 save            # auto-start on reboot
```

### Dockerfile

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev              # reproducible, prod-only deps
COPY . .
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "src/server.js"]
```

Put Nginx/ALB in front for TLS, gzip, and load balancing. Set `NODE_ENV=production` (enables optimizations and disables verbose errors).

---

## Best Practices

- Always parameterize SQL queries (`$1`, `?`) — never string-concatenate user input.
- Use `helmet` for security headers, `cors` with an explicit allow-list, and rate limiting (`express-rate-limit`).
- Validate & sanitize all input (express-validator / Zod / Joi).
- Centralize error handling; wrap async handlers to forward errors to `next`.
- Load secrets from environment variables; never commit `.env`.
- Set `NODE_ENV=production`; use a process manager (PM2) or orchestrator (Kubernetes) for clustering & restarts.
- Log structured JSON (pino/winston); don't `console.log` in hot paths.
- Handle graceful shutdown (`SIGTERM`) to drain connections and close DB pools.
- Keep the event loop free — offload CPU work to workers/queues.
- Use `npm ci` (not `npm install`) in CI/prod for reproducible builds; commit `package-lock.json`.

## Common Pitfalls

- Blocking the event loop with synchronous/CPU-heavy code (e.g., `JSON.parse` on huge payloads, sync crypto, big loops).
- Forgetting `express.json()` → `req.body` is `undefined`.
- Unhandled promise rejections crashing the process (Express 4 doesn't auto-catch async errors).
- Middleware ordering mistakes (error handler must be last; body parser before routes).
- Callback hell — prefer async/await.
- Storing sessions/state in-process (breaks with multiple workers — use Redis).
- Leaking connections by not using pools or not releasing clients.
- Trusting `X-Forwarded-*` without `app.set("trust proxy", ...)` behind a proxy.

---

## Cheat Sheet

```bash
# Setup
npm init -y
npm install express
npm install --save-dev nodemon jest supertest

# Run
node index.js
npx nodemon index.js
NODE_ENV=production node src/server.js

# Deps
npm ci                    # clean, reproducible install (uses lockfile)
npm outdated              # check for updates
npm audit fix             # fix known vulns

# PM2
pm2 start server.js -i max
pm2 monit
```

```javascript
const app = express();
app.use(express.json());                 // body parser
app.use(cors()); app.use(helmet());      // security
app.get("/x/:id", (req, res) => res.json({ id: req.params.id }));
app.use((err, req, res, next) => res.status(500).json({ error: err.message })); // error handler LAST
app.listen(3000);
```

---

## Interview Questions

**1. What is the Node.js event loop?**
A single-threaded loop that processes callbacks/tasks. I/O is delegated to libuv/OS and their callbacks are queued. It processes phases (timers, pending callbacks, poll, check, close) and runs microtasks (promises, `process.nextTick`) between phases, enabling non-blocking concurrency on one thread.

**2. Is Node.js single-threaded? How does it scale across cores?**
The JS execution is single-threaded, but libuv uses a threadpool for some I/O and there are background threads. To use multiple CPU cores you run multiple processes via the `cluster` module, PM2 cluster mode, or container replicas behind a load balancer.

**3. What is middleware in Express and how is order significant?**
Middleware are functions `(req, res, next)` executed sequentially per request; they can modify req/res, end the response, or call `next()`. Order matters: body parsers and security middleware must run before route handlers, and the error handler (4-arg) must be registered last.

**4. How does error handling work in Express?**
Express identifies error-handling middleware by its four parameters `(err, req, res, next)`. Errors are passed via `next(err)` (or thrown in Express 5 / async wrappers). A centralized error handler placed last formats the response. A separate final `app.use` handles 404s.

**5. Callbacks vs Promises vs async/await?**
Callbacks are the original async pattern but lead to "callback hell." Promises represent eventual values and chain via `.then/.catch`. `async/await` is syntactic sugar over promises for synchronous-looking, readable async code with `try/catch` error handling. Prefer async/await.

**6. How do you prevent blocking the event loop?**
Avoid synchronous/CPU-heavy operations on the main thread (sync fs, heavy loops, large synchronous JSON/crypto). Offload CPU work to `worker_threads`, child processes, or a job queue (BullMQ), and use async APIs for I/O.

**7. What's the difference between `process.nextTick` and `setImmediate`?**
`process.nextTick` callbacks run before the event loop continues (after the current operation, before other microtasks resolution nuances), so they can starve the loop if overused. `setImmediate` runs on the check phase, after I/O events of the current loop iteration.

**8. How do you handle authentication in Express?**
Two common approaches: stateless JWTs (sign a token at login, verify it in middleware via the `Authorization: Bearer` header) or server sessions (session ID in a signed cookie, data stored in Redis/DB via express-session). Passwords are hashed with bcrypt/argon2.

**9. How do you prevent SQL injection and other common attacks?**
Use parameterized queries/ORMs (never concatenate user input into SQL). Use `helmet` for security headers, validate/sanitize input, set CORS allow-lists, apply rate limiting, use HTTPS, store secrets in env vars, and set secure/httpOnly cookies to mitigate XSS/CSRF.

**10. What is the difference between `npm install` and `npm ci`?**
`npm install` may update `package-lock.json` and resolves versions per `package.json` ranges. `npm ci` installs exactly what's in the lockfile (deleting `node_modules` first), is faster and reproducible, and fails if lockfile and package.json are out of sync — ideal for CI/production.

**11. How do you manage configuration and secrets?**
Store config in environment variables (12-factor). Use `dotenv` to load `.env` in development, and inject env vars via the platform/orchestrator in production. Never commit secrets; provide a `.env.example` for documentation.

**12. What is connection pooling and why does it matter?**
A pool maintains a set of reusable DB connections, avoiding the cost of opening/closing a connection per request and preventing exhausting DB limits. Libraries like `pg.Pool` and Mongoose manage pools; always reuse the pool rather than creating connections per request.

**13. How do you gracefully shut down a Node server?**
Listen for `SIGTERM`/`SIGINT`, stop accepting new connections (`server.close()`), let in-flight requests finish, close DB pools and other resources, then exit. This avoids dropped requests during deploys/restarts.

**14. CommonJS vs ES Modules?**
CommonJS uses `require`/`module.exports`, loads synchronously, and is the historical Node default. ES Modules use `import`/`export`, support static analysis and top-level `await`, and are enabled via `"type": "module"` or `.mjs`. Modern code trends toward ESM.

**15. When would you choose Express over NestJS or Fastify?**
Express: minimal, flexible, huge ecosystem, great for small/medium apps and full control. Fastify: faster, schema-based validation, similar minimalism. NestJS: opinionated, TypeScript-first, DI and modules — better for large, structured enterprise apps. Choose based on team, scale, and need for structure vs. flexibility.
