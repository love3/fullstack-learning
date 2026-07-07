# Nginx — Zero to Hero

## What It Is & Why Use It

**Nginx** (pronounced "engine-x") is a high-performance web server, reverse proxy, load balancer, and HTTP cache. Its event-driven, asynchronous architecture handles tens of thousands of concurrent connections with low memory — the opposite of the thread-per-connection model.

### Why use it
- **Reverse proxy** — sit in front of app servers (gunicorn, Node, uvicorn), terminating TLS and forwarding requests.
- **Load balancing** — distribute traffic across multiple backend instances.
- **Static file serving** — serve HTML/CSS/JS/images extremely fast.
- **TLS termination** — offload HTTPS from application servers.
- **Caching & compression** — reduce backend load and bandwidth.
- **Security gateway** — rate limiting, request filtering, header hardening.

### Where it fits in a fullstack app
```
Internet ──HTTPS──▶ Nginx ──┬──▶ /            → static frontend (SPA build)
                            ├──▶ /api/         → backend (gunicorn/uvicorn/node)
                            └──▶ /ws/          → websocket upgrade
```
Nginx is the front door: it terminates TLS, serves the built frontend, and proxies `/api` to your backend — often the single entry point users hit.

---

## Installation / Quick Start

### macOS
```bash
brew install nginx
brew services start nginx        # starts on http://localhost:8080
nginx -v
```

### Linux (Debian/Ubuntu)
```bash
sudo apt-get update && sudo apt-get install -y nginx
sudo systemctl enable --now nginx
curl http://localhost               # should return the welcome page
```

### Managing nginx
```bash
sudo nginx -t                    # test config syntax (ALWAYS before reload)
sudo systemctl reload nginx      # apply config without dropping connections
sudo systemctl restart nginx     # full restart
sudo nginx -s reload             # signal reload
sudo nginx -s stop               # stop
```

Config locations:
- Main config: `/etc/nginx/nginx.conf`
- Site configs: `/etc/nginx/conf.d/*.conf` or `/etc/nginx/sites-available/` (+ symlinks in `sites-enabled/`)
- Logs: `/var/log/nginx/access.log`, `/var/log/nginx/error.log`

---

## Configuration Basics

Config is a hierarchy of **directives** (simple `key value;`) and **blocks/contexts** (`{ }`).

```nginx
# /etc/nginx/nginx.conf (simplified)
user  nginx;
worker_processes  auto;              # one per CPU core

events {
    worker_connections  1024;        # max connections per worker
}

http {
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;

    sendfile        on;              # efficient static file transfer
    keepalive_timeout  65;
    gzip on;

    # Log format
    log_format main '$remote_addr - $request "$status" $body_bytes_sent';
    access_log /var/log/nginx/access.log main;

    include /etc/nginx/conf.d/*.conf;   # load site configs

    server {
        listen 80;
        server_name example.com;

        location / {
            root  /usr/share/nginx/html;
            index index.html;
        }
    }
}
```

**Context hierarchy:** `main` → `events`, `http` → `server` (virtual host) → `location` (URL path matching).

---

## Serving Static Files

```nginx
server {
    listen 80;
    server_name example.com;
    root /var/www/mysite;
    index index.html;

    # SPA fallback: serve index.html for client-side routes
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache static assets aggressively
    location ~* \.(js|css|png|jpg|jpeg|gif|svg|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        access_log off;
    }
}
```

### `location` matching precedence
| Modifier | Meaning | Priority |
| --- | --- | --- |
| `= /path` | Exact match | Highest |
| `^~ /path` | Prefix, stop regex search | High |
| `~ regex` | Case-sensitive regex | Medium |
| `~* regex` | Case-insensitive regex | Medium |
| `/path` | Prefix match | Lowest |

`try_files $uri $uri/ /index.html;` — try the exact file, then a directory, then fall back to `index.html` (essential for SPAs).

---

## Reverse Proxy

Forward requests to a backend application server.

```nginx
server {
    listen 80;
    server_name api.example.com;

    location /api/ {
        proxy_pass http://127.0.0.1:8000/;   # trailing slash strips /api/
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_connect_timeout 5s;
        proxy_read_timeout    60s;
    }
}
```

**Why the headers matter:** `proxy_pass` hides the client from the backend. Forwarding `Host`, `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto` lets the app know the original client IP, hostname, and protocol (critical for logging, redirects, and security).

**Trailing slash gotcha:**
- `proxy_pass http://backend/;` with `location /api/` → `/api/users` becomes `/users`.
- `proxy_pass http://backend;` (no slash) → passes the full `/api/users`.

### WebSockets
```nginx
location /ws/ {
    proxy_pass http://127.0.0.1:8000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade    $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 3600s;      # keep long-lived connections open
}
```

---

## Load Balancing

Distribute traffic across multiple backend instances via an `upstream` block.

```nginx
upstream backend {
    # Load-balancing method (default is round-robin)
    least_conn;                    # send to server with fewest active connections

    server 10.0.0.1:8000 weight=3;    # gets 3x traffic
    server 10.0.0.2:8000;
    server 10.0.0.3:8000 backup;      # only used if others are down
    server 10.0.0.4:8000 max_fails=3 fail_timeout=30s;

    keepalive 32;                  # reuse upstream connections
}

server {
    listen 80;
    location / {
        proxy_pass http://backend;
        proxy_set_header Host $host;
    }
}
```

### Load-balancing methods
| Method | Behavior |
| --- | --- |
| round-robin (default) | Rotate evenly |
| `least_conn` | Fewest active connections |
| `ip_hash` | Sticky by client IP (session affinity) |
| `hash $key` | Custom key hashing |
| `random` | Random, optionally with two-choice |

**Health checks:** open-source Nginx uses passive checks (`max_fails`/`fail_timeout`) — it marks a server down after N failures. Active health checks are a Plus (commercial) feature.

---

## TLS / HTTPS

```nginx
server {
    listen 443 ssl http2;
    server_name example.com;

    ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;

    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_ciphers         HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_cache   shared:SSL:10m;
    ssl_session_timeout 1d;

    # HSTS: force HTTPS for a year
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    location / {
        proxy_pass http://backend;
    }
}

# Redirect all HTTP to HTTPS
server {
    listen 80;
    server_name example.com;
    return 301 https://$host$request_uri;
}
```

Get free certificates with Certbot (Let's Encrypt):
```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d example.com -d www.example.com
sudo certbot renew --dry-run       # auto-renewal is set up via systemd timer
```

---

## Caching

### Proxy cache (cache backend responses)
```nginx
# In http context
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=api_cache:10m
                 max_size=1g inactive=60m use_temp_path=off;

server {
    location /api/ {
        proxy_cache api_cache;
        proxy_cache_valid 200 302 10m;    # cache successful responses 10 min
        proxy_cache_valid 404 1m;
        proxy_cache_key "$scheme$request_method$host$request_uri";
        proxy_cache_use_stale error timeout updating;   # serve stale on backend error
        add_header X-Cache-Status $upstream_cache_status;  # HIT/MISS/EXPIRED
        proxy_pass http://backend;
    }
}
```

### Compression
```nginx
gzip on;
gzip_comp_level 5;
gzip_min_length 256;
gzip_types text/plain text/css application/json application/javascript
           text/xml application/xml image/svg+xml;
gzip_vary on;
# Brotli (with module): brotli on; brotli_types ...;
```

---

## Security & Rate Limiting

```nginx
# Rate limiting: define a zone in http context
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;
limit_conn_zone $binary_remote_addr zone=conn_limit:10m;

server {
    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    server_tokens off;              # hide nginx version

    location /api/ {
        limit_req zone=api_limit burst=20 nodelay;   # allow bursts
        limit_conn conn_limit 10;                      # max 10 conns per IP
        proxy_pass http://backend;
    }

    # Block a path
    location /admin { deny all; return 403; }

    # Allow only specific IPs
    location /internal {
        allow 10.0.0.0/8;
        deny  all;
    }

    # Limit body size (uploads)
    client_max_body_size 20m;
}
```

---

## Full Fullstack Example

```nginx
upstream api_backend {
    least_conn;
    server 127.0.0.1:8000;
    server 127.0.0.1:8001;
    keepalive 32;
}

server {
    listen 443 ssl http2;
    server_name app.example.com;

    ssl_certificate     /etc/letsencrypt/live/app.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.example.com/privkey.pem;

    root /var/www/frontend/dist;
    index index.html;
    client_max_body_size 10m;
    gzip on;
    gzip_types text/css application/javascript application/json;

    # Frontend SPA
    location / {
        try_files $uri $uri/ /index.html;
    }

    # API proxy
    location /api/ {
        limit_req zone=api_limit burst=20 nodelay;
        proxy_pass http://api_backend/;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Cached static assets
    location ~* \.(js|css|png|jpg|svg|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Health check endpoint
    location = /healthz { return 200 "ok\n"; add_header Content-Type text/plain; }
}

server {
    listen 80;
    server_name app.example.com;
    return 301 https://$host$request_uri;
}
```

---

## Best Practices

1. **Always `nginx -t` before reload** — catch syntax errors before they break production.
2. **`reload` not `restart`** for config changes — zero dropped connections.
3. **Terminate TLS at Nginx**, use TLS 1.2/1.3 only, enable HSTS.
4. **Forward `X-Forwarded-*` headers** so apps see real client info.
5. **Cache static assets** with long `expires` + immutable; use content-hashed filenames.
6. **Enable gzip/brotli** for text responses.
7. **Set `client_max_body_size`** appropriately for uploads.
8. **Rate limit** public endpoints to mitigate abuse/DoS.
9. **Hide version** (`server_tokens off`) and add security headers.
10. **Tune `worker_processes auto`** and `worker_connections` for your hardware.
11. **Use `upstream keepalive`** to reuse backend connections.

---

## Common Pitfalls

- **`proxy_pass` trailing-slash confusion** → wrong paths forwarded to backend.
- **Missing forwarded headers** → app sees Nginx's IP, wrong redirects (http vs https loops).
- **Forgetting `try_files ... /index.html`** → SPA routes 404 on refresh.
- **`restart` instead of `reload`** → brief downtime.
- **Editing config but not reloading** → changes don't apply.
- **502 Bad Gateway** → backend down/unreachable, or wrong `proxy_pass` address/port.
- **413 Request Entity Too Large** → `client_max_body_size` too small.
- **WebSocket failures** → missing `Upgrade`/`Connection` headers and HTTP/1.1.
- **Overlapping `location` blocks** → wrong match precedence; know the modifiers.

---

## Cheat Sheet

```nginx
# Directives
listen 443 ssl http2;              server_name example.com;
root /var/www;                     index index.html;
try_files $uri $uri/ /index.html;  return 301 https://$host$request_uri;
proxy_pass http://backend;         rewrite ^/old/(.*)$ /new/$1 permanent;
add_header X-Foo "bar" always;     client_max_body_size 20m;

# Useful variables
$host $request_uri $remote_addr $scheme $http_user_agent
$proxy_add_x_forwarded_for $upstream_cache_status $request_method
```

```bash
# Commands
sudo nginx -t                    # test config
sudo systemctl reload nginx      # apply config
sudo nginx -s reload             # signal reload
tail -f /var/log/nginx/error.log # watch errors
tail -f /var/log/nginx/access.log
```

---

## Interview Questions

**1. Why is Nginx so performant compared to older servers?**
Nginx uses an asynchronous, event-driven architecture with a small number of worker processes handling thousands of connections each via an event loop (epoll/kqueue). This avoids the memory and context-switching overhead of the thread/process-per-connection model used by servers like Apache (prefork).

**2. What is a reverse proxy and why use one?**
A reverse proxy sits in front of backend servers and forwards client requests to them. Benefits: TLS termination, load balancing, caching, compression, security filtering, hiding backend topology, and serving static content — offloading concerns from application servers.

**3. Forward proxy vs reverse proxy?**
A forward proxy acts on behalf of clients (hiding clients from servers, e.g. corporate egress). A reverse proxy acts on behalf of servers (hiding servers from clients, e.g. Nginx in front of your API). Nginx is typically a reverse proxy.

**4. Explain `location` matching precedence.**
Nginx evaluates: exact `=` first, then longest `^~` prefix (stops regex), then regex `~`/`~*` in file order, then the longest plain prefix. Understanding this prevents requests matching the wrong block.

**5. What headers should you forward when proxying and why?**
`Host` (original hostname), `X-Real-IP` and `X-Forwarded-For` (real client IP through proxies), and `X-Forwarded-Proto` (original http/https). Without them the backend sees Nginx's IP and may generate incorrect redirects or logs.

**6. How does Nginx load-balance and what methods exist?**
Via an `upstream` block. Methods: round-robin (default), `least_conn` (fewest active connections), `ip_hash` (session stickiness by IP), and generic `hash`. Weights and backup servers add control; passive health checks mark failing servers down.

**7. What causes a 502 Bad Gateway and how do you debug it?**
Nginx couldn't get a valid response from the upstream — backend is down, crashed, overloaded, wrong `proxy_pass` address/port, or a timeout. Check `error.log`, verify the backend is listening (`ss -tulpn`), and confirm connectivity/timeouts.

**8. How do you configure zero-downtime config changes?**
Validate with `nginx -t`, then `nginx -s reload` (or `systemctl reload`). Nginx starts new workers with the new config and gracefully drains old ones, so in-flight requests aren't dropped.

**9. How do you serve a single-page application?**
Set `root` to the build directory and use `try_files $uri $uri/ /index.html;` so unknown client-side routes fall back to `index.html`, letting the frontend router handle them instead of returning 404.

**10. How does Nginx caching work?**
`proxy_cache_path` defines a cache zone; `proxy_cache` + `proxy_cache_valid` enable caching of upstream responses keyed by `proxy_cache_key`. `proxy_cache_use_stale` can serve stale content when the backend errors, reducing load and improving resilience.

**11. How do you secure Nginx?**
Terminate TLS with modern protocols/ciphers, enable HSTS, add security headers (X-Frame-Options, X-Content-Type-Options), hide the version (`server_tokens off`), rate-limit (`limit_req`), restrict access by IP, limit body size, and keep Nginx patched.

**12. What is TLS termination and why do it at Nginx?**
Decrypting HTTPS at the proxy so backends receive plain HTTP. It centralizes certificate management, offloads crypto from app servers, and lets Nginx inspect/route/cache requests. The internal network should still be trusted or re-encrypted.

**13. How do you handle WebSockets through Nginx?**
Use HTTP/1.1 and pass the `Upgrade` and `Connection: upgrade` headers in the WebSocket `location`, and raise `proxy_read_timeout` so long-lived connections aren't closed prematurely.

**14. Difference between `reload` and `restart`?**
`reload` re-reads config gracefully without dropping connections (spawns new workers, drains old). `restart` fully stops and starts Nginx, briefly interrupting service. Prefer `reload` for config changes.

**15. How do you rate-limit requests?**
Define a `limit_req_zone` keyed on `$binary_remote_addr` with a `rate`, then apply `limit_req zone=... burst=N [nodelay]` in a location. `burst` allows short spikes; `nodelay` serves burst requests immediately rather than queuing them.
