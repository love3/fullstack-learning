# Flask — Zero to Hero

## What It Is & Why Use It

**Flask** is a lightweight, "micro" web framework for Python. It is *unopinionated* and *minimal* at its core: it gives you routing, request/response handling, and templating, then lets you add exactly the extensions you need (database, auth, forms, etc.).

- **Micro-framework**: The core is small; you compose functionality via extensions.
- **WSGI-based**: Built on the WSGI (Web Server Gateway Interface) standard via Werkzeug. It is synchronous by default.
- **Jinja2 templating**: Ships with a powerful HTML templating engine.
- **Great for**: REST APIs, small-to-medium web apps, prototypes, microservices, admin dashboards, ML model serving.

### When to Use Flask vs. Alternatives

| Choose Flask when... | Choose something else when... |
|----------------------|-------------------------------|
| You want full control over structure | You want batteries-included (use **Django**) |
| Building small/medium APIs or apps | You need high-throughput async APIs (use **FastAPI**) |
| Serving ML models, simple microservices | You need admin panels + ORM out of the box (Django) |
| Learning web fundamentals | You need built-in data validation & OpenAPI (FastAPI) |

### Where It Fits in a Fullstack App

```
[ Browser / Mobile / SPA ]
        │  HTTP/JSON
        ▼
[ Nginx / Load Balancer ]
        │
        ▼
[ Gunicorn (WSGI server) ]  ← runs multiple Flask worker processes
        │
        ▼
[ Flask App ]  ── ORM (SQLAlchemy) ──▶ [ PostgreSQL / MySQL ]
        │
        ├── cache/session ──▶ [ Redis ]
        └── search ─────────▶ [ Elasticsearch ]
```

Flask is the **backend/API layer**. A React/Vue frontend calls Flask endpoints; Flask talks to databases and other services.

---

## Installation / Quick Start

### macOS & Linux

```bash
# 1. Ensure Python 3.9+ is installed
python3 --version

# 2. Create a project directory and virtual environment
mkdir myflaskapp && cd myflaskapp
python3 -m venv venv

# 3. Activate the venv
source venv/bin/activate          # macOS / Linux (bash/zsh)
# On fish shell:  source venv/bin/activate.fish

# 4. Install Flask
pip install --upgrade pip
pip install Flask

# 5. Freeze dependencies
pip freeze > requirements.txt
```

### Hello World

```python
# app.py
from flask import Flask

app = Flask(__name__)

@app.route("/")
def home():
    return "Hello, World!"

if __name__ == "__main__":
    app.run(debug=True)  # debug=True: auto-reload + interactive debugger
```

```bash
# Run it
python app.py
# or use the Flask CLI (preferred)
export FLASK_APP=app.py
export FLASK_DEBUG=1          # enables reloader + debugger
flask run                     # serves at http://127.0.0.1:5000
flask run --host=0.0.0.0 --port=8000
```

---

## Core Concepts (Progressive)

### 1. Routing

Routes map URLs to Python functions ("view functions").

```python
from flask import Flask

app = Flask(__name__)

@app.route("/about")
def about():
    return "About page"

# Dynamic route with a typed converter
@app.route("/users/<int:user_id>")
def get_user(user_id):
    return f"User ID: {user_id}"     # user_id is an int

# String, path, float, uuid converters
@app.route("/files/<path:subpath>")  # captures slashes too
def serve_file(subpath):
    return f"Path: {subpath}"

# Restrict HTTP methods
@app.route("/submit", methods=["GET", "POST"])
def submit():
    return "Handled GET or POST"
```

**Converters**: `string` (default), `int`, `float`, `path`, `uuid`.

#### `url_for` — build URLs by endpoint name (never hardcode)

```python
from flask import url_for

@app.route("/profile/<username>")
def profile(username):
    return f"Profile of {username}"

# Elsewhere:
url_for("profile", username="alice")   # -> "/profile/alice"
url_for("static", filename="css/main.css")  # -> "/static/css/main.css"
```

### 2. Request & Response

```python
from flask import request, jsonify, make_response

@app.route("/api/echo", methods=["POST"])
def echo():
    # Query params: /api/echo?debug=true
    debug = request.args.get("debug", "false")

    # Form data (application/x-www-form-urlencoded or multipart)
    name = request.form.get("name")

    # JSON body
    data = request.get_json(silent=True)  # None if not JSON / malformed

    # Headers, cookies, method, files
    ua = request.headers.get("User-Agent")
    token = request.cookies.get("session")
    uploaded = request.files.get("avatar")   # werkzeug FileStorage

    return jsonify({"debug": debug, "name": name, "body": data})
```

#### Returning responses

```python
# 1. String -> 200 text/html
@app.route("/a")
def a(): return "hi"

# 2. Tuple: (body, status, headers)
@app.route("/b")
def b(): return "created", 201, {"X-Custom": "1"}

# 3. jsonify -> proper application/json
@app.route("/c")
def c(): return jsonify(ok=True), 200

# 4. make_response for full control (set cookies, etc.)
@app.route("/d")
def d():
    resp = make_response(jsonify(msg="set cookie"))
    resp.set_cookie("session", "abc123", httponly=True, secure=True, samesite="Lax")
    return resp
```

### 3. Templates (Jinja2)

```python
from flask import render_template

@app.route("/hello/<name>")
def hello(name):
    return render_template("hello.html", name=name, items=["a", "b"])
```

```html
<!-- templates/hello.html -->
<!doctype html>
<html>
  <body>
    <h1>Hello {{ name }}!</h1>
    <ul>
      {% for item in items %}
        <li>{{ item }}</li>
      {% endfor %}
    </ul>
    {% if name == "admin" %}<p>Welcome boss</p>{% endif %}
  </body>
</html>
```

Jinja2 auto-escapes HTML (prevents XSS). Use `{{ value | safe }}` only for trusted content. Template inheritance:

```html
<!-- templates/base.html -->
<html><body>{% block content %}{% endblock %}</body></html>

<!-- templates/page.html -->
{% extends "base.html" %}
{% block content %}<p>Page content</p>{% endblock %}
```

### 4. Blueprints (structuring larger apps)

Blueprints let you split an app into modular components.

```python
# users/routes.py
from flask import Blueprint, jsonify

users_bp = Blueprint("users", __name__, url_prefix="/users")

@users_bp.route("/")
def list_users():
    return jsonify([{"id": 1, "name": "Alice"}])

@users_bp.route("/<int:uid>")
def get_user(uid):
    return jsonify({"id": uid})
```

```python
# app.py
from flask import Flask
from users.routes import users_bp

app = Flask(__name__)
app.register_blueprint(users_bp)   # endpoints: users.list_users, users.get_user
```

### 5. Application Factory Pattern

Recommended for testability and configuration flexibility.

```python
# myapp/__init__.py
from flask import Flask

def create_app(config_object="config.DevConfig"):
    app = Flask(__name__)
    app.config.from_object(config_object)

    # Initialize extensions
    from .extensions import db, migrate
    db.init_app(app)
    migrate.init_app(app, db)

    # Register blueprints
    from .users.routes import users_bp
    app.register_blueprint(users_bp)

    return app
```

```python
# config.py
import os

class BaseConfig:
    SECRET_KEY = os.environ.get("SECRET_KEY", "change-me")
    SQLALCHEMY_TRACK_MODIFICATIONS = False

class DevConfig(BaseConfig):
    DEBUG = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///dev.db"

class ProdConfig(BaseConfig):
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = os.environ["DATABASE_URL"]
```

### 6. Application & Request Context

Flask uses **context locals** — special proxies valid during a request.

```python
from flask import current_app, g, request

# g: a per-request scratch namespace (e.g., store the current user)
@app.before_request
def load_user():
    g.user = get_user_from_token(request.headers.get("Authorization"))

@app.route("/me")
def me():
    return {"user": g.user}
```

- **Application context**: `current_app`, `g`.
- **Request context**: `request`, `session`.
- Outside a request (scripts, tests) push manually: `with app.app_context(): ...`.

### 7. Sessions & Cookies

```python
from flask import session

app.secret_key = "REPLACE_WITH_RANDOM_SECRET"   # required to sign the session cookie

@app.route("/login-demo")
def login_demo():
    session["user_id"] = 42       # signed, stored client-side (cookie)
    return "logged in"

@app.route("/whoami")
def whoami():
    return f"user_id={session.get('user_id')}"
```

Flask's default session is a **signed cookie** (tamper-proof but readable). For server-side sessions use `Flask-Session` (Redis-backed).

---

## Validation

Flask has no built-in request validation. Common approaches:

### Marshmallow (schemas)

```bash
pip install marshmallow
```

```python
from marshmallow import Schema, fields, validate, ValidationError
from flask import request, jsonify

class UserSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=1, max=50))
    email = fields.Email(required=True)
    age = fields.Int(validate=validate.Range(min=0, max=150))

user_schema = UserSchema()

@app.route("/api/users", methods=["POST"])
def create_user():
    try:
        data = user_schema.load(request.get_json())  # validates + deserializes
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400
    return jsonify(data), 201
```

### Pydantic (v2) — also popular

```python
from pydantic import BaseModel, EmailStr, ValidationError

class UserIn(BaseModel):
    name: str
    email: EmailStr
    age: int | None = None

@app.route("/api/users2", methods=["POST"])
def create_user2():
    try:
        user = UserIn(**request.get_json())
    except ValidationError as e:
        return {"errors": e.errors()}, 400
    return user.model_dump(), 201
```

---

## Middleware & Hooks

Flask exposes lifecycle hooks rather than classic middleware (though WSGI middleware also works).

```python
@app.before_request
def before():
    # Runs before every view. Return a response to short-circuit.
    print("Incoming:", request.path)

@app.after_request
def after(response):
    # Runs after view (if no unhandled exception). Must return the response.
    response.headers["X-App"] = "flask"
    return response

@app.teardown_request
def teardown(exc):
    # Always runs (cleanup), even on error.
    pass
```

### WSGI middleware example (e.g., proxy fix)

```python
from werkzeug.middleware.proxy_fix import ProxyFix
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)  # trust X-Forwarded-* from 1 proxy
```

### CORS

```bash
pip install flask-cors
```

```python
from flask_cors import CORS
CORS(app, resources={r"/api/*": {"origins": "https://myfrontend.com"}})
```

---

## Authentication

### Session-based login (Flask-Login)

```bash
pip install flask-login werkzeug
```

```python
from flask_login import LoginManager, UserMixin, login_user, logout_user, login_required, current_user
from werkzeug.security import generate_password_hash, check_password_hash

login_manager = LoginManager()
login_manager.init_app(app)

class User(UserMixin):
    def __init__(self, id, pw_hash): self.id, self.pw_hash = id, pw_hash

users = {}  # replace with DB

@login_manager.user_loader
def load_user(user_id):
    return users.get(user_id)

@app.route("/register", methods=["POST"])
def register():
    data = request.get_json()
    users[data["email"]] = User(data["email"], generate_password_hash(data["password"]))
    return {"ok": True}, 201

@app.route("/login", methods=["POST"])
def login():
    data = request.get_json()
    user = users.get(data["email"])
    if user and check_password_hash(user.pw_hash, data["password"]):
        login_user(user)
        return {"ok": True}
    return {"error": "invalid credentials"}, 401

@app.route("/dashboard")
@login_required
def dashboard():
    return {"user": current_user.id}
```

### JWT-based auth (stateless APIs)

```bash
pip install flask-jwt-extended
```

```python
from flask_jwt_extended import (
    JWTManager, create_access_token, jwt_required, get_jwt_identity
)

app.config["JWT_SECRET_KEY"] = "REPLACE_WITH_SECRET"
jwt = JWTManager(app)

@app.route("/token", methods=["POST"])
def issue_token():
    data = request.get_json()
    # ...verify credentials...
    access = create_access_token(identity=data["email"])
    return {"access_token": access}

@app.route("/protected")
@jwt_required()
def protected():
    return {"user": get_jwt_identity()}
```

Client sends `Authorization: Bearer <token>`.

---

## Database Access (SQLAlchemy ORM)

```bash
pip install Flask-SQLAlchemy Flask-Migrate
```

```python
# extensions.py
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
db = SQLAlchemy()
migrate = Migrate()
```

```python
# models.py
from datetime import datetime
from .extensions import db

class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    name = db.Column(db.String(100), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    posts = db.relationship("Post", back_populates="author", cascade="all, delete-orphan")

class Post(db.Model):
    __tablename__ = "posts"
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    author = db.relationship("User", back_populates="posts")
```

### CRUD

```python
# Create
u = User(email="a@x.com", name="Alice")
db.session.add(u)
db.session.commit()

# Read
User.query.get(1)                              # by primary key
User.query.filter_by(email="a@x.com").first()  # simple filter
User.query.filter(User.name.like("A%")).all()  # expression filter
User.query.order_by(User.created_at.desc()).limit(10).all()

# Update
u = User.query.get(1)
u.name = "Alicia"
db.session.commit()

# Delete
db.session.delete(u)
db.session.commit()

# Joins & aggregation
from sqlalchemy import func
db.session.query(User.name, func.count(Post.id)) \
    .join(Post).group_by(User.id).all()
```

### Migrations (Flask-Migrate / Alembic)

```bash
flask db init                       # once, creates migrations/ folder
flask db migrate -m "create users"  # autogenerate migration
flask db upgrade                    # apply to DB
flask db downgrade                  # roll back one revision
```

---

## Async in Flask

Flask (3.x) supports `async def` views, but it is still WSGI (each async view runs in its own event loop per request via a thread). For truly high-concurrency async I/O, prefer **FastAPI**/**Quart**.

```python
import asyncio

@app.route("/async")
async def async_view():
    await asyncio.sleep(1)
    return {"done": True}
```

Install async support: `pip install "flask[async]"`.

---

## Error Handling

```python
from flask import jsonify

class APIError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message, self.status = message, status

@app.errorhandler(APIError)
def handle_api_error(err):
    return jsonify({"error": err.message}), err.status

@app.errorhandler(404)
def not_found(err):
    return jsonify({"error": "not found"}), 404

@app.errorhandler(500)
def server_error(err):
    return jsonify({"error": "internal server error"}), 500

# Raise anywhere:
@app.route("/boom")
def boom():
    raise APIError("Something went wrong", 422)
```

Use `abort(status)` for quick HTTP errors: `from flask import abort; abort(403)`.

---

## Testing

```bash
pip install pytest
```

```python
# conftest.py
import pytest
from myapp import create_app
from myapp.extensions import db

@pytest.fixture
def app():
    app = create_app("config.TestConfig")   # uses in-memory sqlite
    with app.app_context():
        db.create_all()
        yield app
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()
```

```python
# test_users.py
def test_create_user(client):
    resp = client.post("/api/users", json={"name": "Bob", "email": "b@x.com"})
    assert resp.status_code == 201
    assert resp.get_json()["email"] == "b@x.com"

def test_404(client):
    assert client.get("/nope").status_code == 404
```

```bash
pytest -v
```

---

## Recommended Project Structure

```
myflaskapp/
├── myapp/
│   ├── __init__.py          # create_app factory
│   ├── config.py
│   ├── extensions.py        # db, migrate, login_manager, etc.
│   ├── models.py
│   ├── users/
│   │   ├── __init__.py
│   │   ├── routes.py        # users_bp blueprint
│   │   └── schemas.py       # marshmallow/pydantic
│   └── templates/
├── migrations/
├── tests/
│   ├── conftest.py
│   └── test_users.py
├── requirements.txt
├── wsgi.py                  # entrypoint: app = create_app()
└── .env
```

---

## Deployment

**Never use `app.run()` (the dev server) in production.** Use a WSGI server behind a reverse proxy.

```bash
pip install gunicorn
```

```python
# wsgi.py
from myapp import create_app
app = create_app("config.ProdConfig")
```

```bash
# Gunicorn: 4 worker processes, 2 threads each
gunicorn -w 4 --threads 2 -b 0.0.0.0:8000 wsgi:app
```

### Dockerfile

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
ENV FLASK_ENV=production
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:8000", "wsgi:app"]
```

### Nginx reverse proxy (snippet)

```nginx
server {
    listen 80;
    server_name example.com;
    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## Best Practices

- Use the **application factory** + **blueprints** for anything non-trivial.
- Keep secrets in **environment variables** (use `python-dotenv` for local dev). Never commit secrets.
- Always set a strong `SECRET_KEY`; set `SESSION_COOKIE_HTTPONLY`, `SESSION_COOKIE_SECURE`, `SESSION_COOKIE_SAMESITE`.
- Validate all input (Marshmallow/Pydantic). Never trust client data.
- Use SQLAlchemy parameterized queries (avoid raw string SQL) to prevent SQL injection.
- Return consistent JSON error shapes and proper HTTP status codes.
- Use `flask db migrate` — never edit the DB schema by hand in production.
- Add rate limiting (`Flask-Limiter`) and CORS restrictions on public APIs.
- Log with the standard `logging` module; don't `print` in production.

## Common Pitfalls

- Running the dev server (`app.run`) in prod — no concurrency, insecure.
- `debug=True` in production — exposes an interactive debugger = RCE risk.
- Forgetting `db.session.commit()` — changes aren't persisted.
- Circular imports — solved by the extensions pattern (`db = SQLAlchemy()` separate from app).
- Storing large/sensitive data in the signed session cookie (it's readable by the client).
- Blocking I/O in async views without proper setup.
- Mutable default arguments and global mutable state across requests (Flask is multi-worker).

---

## Cheat Sheet

```bash
# Environment
python3 -m venv venv && source venv/bin/activate
pip install Flask Flask-SQLAlchemy Flask-Migrate gunicorn

# Run
export FLASK_APP=app.py FLASK_DEBUG=1
flask run --host=0.0.0.0 --port=8000

# Migrations
flask db init
flask db migrate -m "msg"
flask db upgrade
flask db downgrade

# Shell with app context
flask shell

# List routes
flask routes

# Production
gunicorn -w 4 -b 0.0.0.0:8000 wsgi:app

# Testing
pytest -v
```

```python
# Quick reference
from flask import (Flask, request, jsonify, render_template,
                   redirect, url_for, session, abort, g, current_app)
app = Flask(__name__)
@app.route("/path/<int:id>", methods=["GET", "POST"])
request.args / request.form / request.get_json() / request.files
return jsonify(data), 201, {"X-Header": "v"}
```

---

## Interview Questions

**1. What is Flask and how does it differ from Django?**
Flask is a lightweight WSGI micro-framework: minimal core, add extensions as needed, full structural freedom. Django is a batteries-included framework with a built-in ORM, admin, auth, and conventions. Flask is better for small/flexible APIs and microservices; Django for large apps needing rapid, convention-driven development.

**2. What is WSGI?**
WSGI (Web Server Gateway Interface) is the Python standard interface between web servers and web applications/frameworks. Flask is a WSGI app; Gunicorn/uWSGI are WSGI servers that run it. WSGI is synchronous (one request per worker thread/process at a time).

**3. Explain the application and request contexts.**
Flask pushes an **application context** (exposing `current_app`, `g`) and a **request context** (exposing `request`, `session`) for each request. These are thread-local proxies. Outside a request (scripts/tests) you push them manually via `with app.app_context():` or `with app.test_request_context():`.

**4. What are Blueprints and why use them?**
Blueprints are a way to organize a Flask app into reusable, modular components (grouping routes, templates, static files) with optional URL prefixes. They enable large-app structure and are registered on the app via `app.register_blueprint()`.

**5. What is the application factory pattern and why is it useful?**
A `create_app()` function that constructs and configures the app instance. It enables multiple configurations (dev/test/prod), avoids global state, prevents circular imports (extensions initialized with `init_app`), and makes testing easy (fresh app per test).

**6. How does Flask handle sessions?**
By default, sessions are stored in a **cryptographically signed cookie** (using `SECRET_KEY`). Data is tamper-proof but client-readable. For server-side sessions (larger/sensitive data), use `Flask-Session` backed by Redis/DB.

**7. How do you prevent SQL injection and XSS in Flask?**
SQL injection: use the SQLAlchemy ORM or parameterized queries — never string-format user input into SQL. XSS: Jinja2 auto-escapes template output by default; avoid `| safe` on untrusted data; set proper content types.

**8. What's the difference between `before_request`, `after_request`, and `teardown_request`?**
`before_request` runs before each view (can short-circuit by returning a response). `after_request` runs after the view *if no unhandled exception*, and must return the response object. `teardown_request` always runs (even on error) for cleanup and receives the exception (if any).

**9. How do you handle errors globally?**
Register handlers with `@app.errorhandler(ExceptionOrCode)`. Define custom exception classes and map them to JSON responses with appropriate status codes. Use `abort(code)` for quick HTTP errors.

**10. Is Flask asynchronous? How do you scale it?**
Flask is synchronous WSGI at its core. It supports `async def` views (each runs in an event loop per request), but for true async I/O concurrency use FastAPI/Quart. Scale Flask by running multiple Gunicorn workers/threads, behind a load balancer, plus caching (Redis) and read replicas.

**11. How do JWT and session-based auth differ in Flask?**
Session auth stores server-signed session IDs in cookies (stateful-ish, easy logout, CSRF considerations). JWT auth (Flask-JWT-Extended) is stateless — the signed token carries identity/claims in the `Authorization: Bearer` header, ideal for APIs and multiple services, but revocation requires a blacklist.

**12. Why should you never run `app.run(debug=True)` in production?**
The dev server is single-threaded-ish and not built for production load, and `debug=True` enables the Werkzeug interactive debugger, which allows arbitrary code execution — a critical security vulnerability. Use Gunicorn/uWSGI behind Nginx instead.

**13. How do database migrations work in Flask?**
Via Flask-Migrate (a wrapper over Alembic). `flask db migrate` autogenerates a migration script by diffing models against the DB; `flask db upgrade` applies it; `flask db downgrade` reverts. Migrations are version-controlled and applied consistently across environments.

**14. What is `g` used for?**
`g` is a per-request global namespace to store data during the lifetime of a single request (e.g., the current user, a DB connection). It is reset for each request and is *not* shared across requests.

**15. How do you test a Flask application?**
Use `app.test_client()` to simulate requests without running a server. Combine with pytest fixtures that build the app via the factory with a test config (e.g., in-memory SQLite), set up/tear down the DB, and assert on status codes and JSON bodies.
