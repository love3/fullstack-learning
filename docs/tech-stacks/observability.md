# Observability — Zero to Hero

## What It Is & Why Use It

**Observability** is the ability to understand a system's internal state from its external outputs — to answer *"why is it behaving this way?"* without shipping new code. It's how you operate distributed, production systems with confidence.

### Monitoring vs Observability
- **Monitoring** watches *known* failure modes ("is CPU > 80%?", "is the service up?"). It answers questions you thought to ask in advance.
- **Observability** lets you explore *unknown* problems ("why are checkouts slow for users in Europe on mobile?"). It's about being able to ask arbitrary new questions of your telemetry.

### Why it matters
- **Faster incident resolution** — reduce MTTR (mean time to recovery).
- **Proactive** — catch degradation before users do.
- **Understand distributed systems** — trace a request across dozens of microservices.
- **Data-driven reliability** — SLIs/SLOs make reliability measurable and negotiable.

### Where it fits in a fullstack app
Every layer emits telemetry: the frontend (RUM, errors), the API (logs, request metrics, traces), the database (query metrics), infrastructure (CPU/memory), and message queues (lag). Observability tooling collects, correlates, and surfaces all of it so you can debug end to end.

---

## The Three Pillars

```
┌─────────────┐   ┌─────────────┐   ┌─────────────┐
│    LOGS     │   │   METRICS   │   │   TRACES    │
│  discrete   │   │  numeric    │   │  request    │
│  events     │   │  aggregates │   │  journeys   │
│ "what       │   │ "how much / │   │ "where did  │
│  happened"  │   │  how many"  │   │  time go"   │
└─────────────┘   └─────────────┘   └─────────────┘
```

### 1. Logs — discrete, timestamped events
Detailed records of individual events. Best for *what happened* and root-cause debugging.

**Structured logging** (JSON) is far superior to plain text — it's queryable, filterable, and machine-parseable.

```python
# Python structured logging (structlog / JSON)
import logging, json_log_formatter

logger = logging.getLogger("app")
logger.info("payment_processed", extra={
    "user_id": "u_123",
    "amount": 49.99,
    "currency": "USD",
    "trace_id": "abc-123",       # correlate with traces!
    "duration_ms": 142,
})
```
```json
{"timestamp":"2024-01-10T12:00:00Z","level":"INFO","event":"payment_processed",
 "user_id":"u_123","amount":49.99,"trace_id":"abc-123","duration_ms":142}
```

**Log levels:** DEBUG < INFO < WARN < ERROR < FATAL. Log at appropriate levels; avoid noisy DEBUG in prod.

**Stack:** apps → collector (Fluent Bit / Vector / Filebeat) → store (Loki / Elasticsearch / CloudWatch) → query (Grafana / Kibana).

### 2. Metrics — numeric measurements over time
Cheap, aggregatable time-series data. Best for *how much/how many*, dashboards, and alerting.

**The four metric types (Prometheus):**
| Type | Description | Example |
| --- | --- | --- |
| **Counter** | Monotonically increasing | `http_requests_total` |
| **Gauge** | Goes up and down | `memory_usage_bytes`, `queue_depth` |
| **Histogram** | Buckets of observations + sum/count | `request_duration_seconds` |
| **Summary** | Client-side quantiles | `request_latency` percentiles |

**The RED method** (for services): **R**ate (requests/sec), **E**rrors (failed/sec), **D**uration (latency distribution).
**The USE method** (for resources): **U**tilization, **S**aturation, **E**rrors.

### 3. Traces — the journey of a request across services
A **trace** follows a single request end-to-end; it's a tree of **spans**, each representing an operation with a start/end time.

```
Trace: GET /checkout (320ms)
├─ span: api-gateway         [0ms ────────────────── 320ms]
│  ├─ span: auth-service       [10ms ── 40ms]
│  ├─ span: cart-service       [45ms ──── 90ms]
│  └─ span: payment-service    [95ms ─────────── 300ms]  ← the bottleneck!
│     └─ span: db.query        [100ms ──── 280ms]  ← slow query
```

Each span carries a `trace_id` (shared across the request) and `span_id`, plus tags/attributes (service, HTTP status, DB statement). This reveals *where time went* in distributed systems.

**OpenTelemetry (OTel)** is the vendor-neutral standard for generating and exporting all three signals.

```python
# OpenTelemetry tracing (Python)
from opentelemetry import trace
tracer = trace.get_tracer(__name__)

with tracer.start_as_current_span("process_order") as span:
    span.set_attribute("order.id", order_id)
    span.set_attribute("user.id", user_id)
    result = charge_card(order)     # child spans auto-created via instrumentation
```

---

## Prometheus

**Prometheus** is the de facto open-source metrics system. It **pulls** (scrapes) metrics from targets over HTTP, stores them as time series, and provides the **PromQL** query language.

### How it works
```
   ┌────────────┐  scrape /metrics   ┌──────────────┐
   │  App with  │◀───────────────────│  Prometheus  │───▶ TSDB (local storage)
   │  exporter  │   (pull, ~15s)     │   server     │
   └────────────┘                    └──────┬───────┘
                                            │ evaluates alert rules
                                            ▼
                                     ┌──────────────┐
                                     │ Alertmanager │──▶ Slack/PagerDuty/email
                                     └──────────────┘
```

### Instrumenting an app
```python
# Python app exposing /metrics
from prometheus_client import Counter, Histogram, start_http_server
import time

REQUESTS = Counter("http_requests_total", "Total HTTP requests", ["method", "endpoint", "status"])
LATENCY  = Histogram("http_request_duration_seconds", "Request latency", ["endpoint"])

def handle_request(method, endpoint):
    start = time.time()
    status = 200
    # ... handle ...
    REQUESTS.labels(method, endpoint, status).inc()
    LATENCY.labels(endpoint).observe(time.time() - start)

start_http_server(8000)   # exposes http://localhost:8000/metrics
```

### Configuration
```yaml
# prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

scrape_configs:
  - job_name: 'api'
    static_configs:
      - targets: ['api:8000']
  - job_name: 'node'
    static_configs:
      - targets: ['node-exporter:9100']

rule_files:
  - 'alert_rules.yml'

alerting:
  alertmanagers:
    - static_configs:
        - targets: ['alertmanager:9093']
```

### PromQL examples
```promql
# Request rate over 5 minutes (per second)
rate(http_requests_total[5m])

# Error rate (percentage)
sum(rate(http_requests_total{status=~"5.."}[5m]))
  / sum(rate(http_requests_total[5m]))

# 95th percentile latency
histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))

# CPU usage per instance
100 - (avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)

# Memory available %
node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes * 100

# Requests grouped by endpoint
sum(rate(http_requests_total[5m])) by (endpoint)
```

---

## Grafana

**Grafana** is the visualization layer — dashboards that query Prometheus (and Loki, Tempo, Elasticsearch, etc.).

- **Data sources**: Prometheus (metrics), Loki (logs), Tempo/Jaeger (traces) — unify all three in one place.
- **Dashboards**: panels (graphs, gauges, tables, heatmaps) built from queries.
- **Variables**: template dashboards (e.g., `$service`, `$env` dropdowns).
- **Alerting**: Grafana can also define and route alerts.

```json
// A Grafana panel target (Prometheus query)
{
  "title": "p95 Latency",
  "targets": [{
    "expr": "histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))",
    "legendFormat": "p95"
  }]
}
```

The common open-source stack: **Prometheus** (metrics) + **Loki** (logs) + **Tempo/Jaeger** (traces) + **Grafana** (visualize) + **OpenTelemetry** (instrument) + **Alertmanager** (alerts). Commercial equivalents: Datadog, New Relic, Honeycomb, Grafana Cloud.

---

## Alerting

Alerts turn telemetry into action. Good alerts are **actionable, symptom-based, and low-noise**.

```yaml
# alert_rules.yml (Prometheus)
groups:
  - name: api_alerts
    rules:
      - alert: HighErrorRate
        expr: |
          sum(rate(http_requests_total{status=~"5.."}[5m]))
            / sum(rate(http_requests_total[5m])) > 0.05
        for: 5m                 # must persist 5m to avoid flapping
        labels:
          severity: critical
        annotations:
          summary: "High 5xx error rate ({{ $value | humanizePercentage }})"
          runbook: "https://wiki/runbooks/high-error-rate"

      - alert: HighLatencyP95
        expr: histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le)) > 1
        for: 10m
        labels: { severity: warning }
        annotations:
          summary: "p95 latency > 1s"

      - alert: InstanceDown
        expr: up == 0
        for: 1m
        labels: { severity: critical }
        annotations:
          summary: "Instance {{ $labels.instance }} is down"
```

### Alerting best practices
- **Alert on symptoms, not causes** — "error rate high" (user-facing) over "CPU 90%" (may be harmless).
- **Use `for:`** to avoid flapping on transient spikes.
- **Every alert needs a runbook** and a clear owner.
- **Reduce noise** — alert fatigue leads to ignored alerts. Page only on urgent, actionable issues; send the rest to dashboards/tickets.
- **Tier severity** — page (critical) vs ticket (warning).

---

## SLI / SLO / SLA

The framework for quantifying and managing reliability (from Google SRE).

| Term | Definition | Example |
| --- | --- | --- |
| **SLI** (Indicator) | A measured metric of service health | "% of requests served < 300ms" |
| **SLO** (Objective) | Target for an SLI | "99.9% of requests < 300ms over 30 days" |
| **SLA** (Agreement) | Contractual promise to customers (with penalties) | "99.9% uptime or credits" |

### Error budget
An SLO of 99.9% means **0.1% is your error budget** — the allowed unreliability.
- **30-day 99.9%** ≈ 43 minutes of downtime budget/month.
- Budget remaining? Ship features fast.
- Budget exhausted? Freeze risky changes, focus on reliability.

This turns reliability into a **data-driven negotiation** between velocity and stability.

```promql
# Availability SLI: fraction of successful requests
sum(rate(http_requests_total{status!~"5.."}[30d]))
  / sum(rate(http_requests_total[30d]))
# Compare to SLO target (e.g., 0.999)
```

**Good SLIs are user-centric**: availability, latency, correctness, freshness — things users actually feel. Avoid making internal metrics (CPU) into SLOs.

---

## Putting It Together: Correlation

The real power is **correlating the three pillars**:
1. An **alert** fires (metric: error rate spiked).
2. Open a **dashboard** to see scope (which service, when, how bad).
3. Jump to **traces** to find the slow/failing span (which downstream call).
4. Drill into **logs** for that `trace_id` to see the exact error.

The glue is **consistent context propagation** — a shared `trace_id` in logs, metrics exemplars, and spans lets you pivot seamlessly across all three.

---

## Best Practices

1. **Instrument all three pillars** and correlate them via trace/request IDs.
2. **Use structured (JSON) logs** — queryable, not free text.
3. **Adopt OpenTelemetry** — vendor-neutral, future-proof instrumentation.
4. **Follow RED/USE methods** for consistent, meaningful metrics.
5. **Define SLOs on user-centric SLIs**; manage with error budgets.
6. **Alert on symptoms**, use `for:` windows, attach runbooks, minimize noise.
7. **Set sensible retention/cardinality** — high-cardinality labels blow up metric storage.
8. **Sample traces** intelligently (head/tail sampling) to control cost.
9. **Dashboards as code** (Grafana provisioning / Terraform) for reproducibility.
10. **Log context, not secrets** — never log passwords, tokens, PII.
11. **Make telemetry a first-class part of code**, not an afterthought.

---

## Common Pitfalls

- **High-cardinality metric labels** (user_id, request_id as labels) → cardinality explosion, Prometheus OOM. Keep labels bounded.
- **Unstructured logs** → unsearchable, hard to correlate.
- **Alert fatigue** → too many noisy/non-actionable alerts get ignored.
- **Alerting on causes not symptoms** → miss real user impact.
- **Logging secrets/PII** → security and compliance violations.
- **No trace context propagation** → can't follow requests across services.
- **Vanity dashboards** → pretty but not tied to SLOs or decisions.
- **Sampling everything or nothing** → too costly or too blind.
- **Treating monitoring == observability** → only checking known conditions.
- **Ignoring the driver/collector overhead** — telemetry can affect the system it measures.

---

## Cheat Sheet

```promql
# PromQL essentials
rate(counter[5m])                          # per-second rate
sum(rate(x[5m])) by (label)                # aggregate by label
histogram_quantile(0.95, ...bucket...)     # percentiles
increase(counter[1h])                      # total increase over window
up                                         # target health (1/0)
avg / max / min / sum / count              # aggregation operators
x{label="value"} / x{label=~"regex"}       # label filtering
```

| Signal | Question | Tool examples |
| --- | --- | --- |
| Logs | What happened? | Loki, ELK, CloudWatch |
| Metrics | How much / how many? | Prometheus, Datadog |
| Traces | Where did time go? | Tempo, Jaeger, Zipkin |
| Visualize | Show me | Grafana, Kibana |
| Instrument | Emit telemetry | OpenTelemetry |
| Alert | Tell me | Alertmanager, PagerDuty |

| Method | For | Signals |
| --- | --- | --- |
| RED | Services | Rate, Errors, Duration |
| USE | Resources | Utilization, Saturation, Errors |
| Four Golden Signals | Google SRE | Latency, Traffic, Errors, Saturation |

---

## Interview Questions

**1. What is observability and how does it differ from monitoring?**
Monitoring tracks predefined, known conditions (dashboards/alerts for expected failure modes). Observability is the broader capability to understand a system's internal state from its outputs well enough to answer new, unanticipated questions — to debug "unknown unknowns" without deploying new code.

**2. What are the three pillars of observability?**
Logs (discrete timestamped events — what happened), metrics (numeric aggregatable time series — how much/how many), and traces (end-to-end request journeys across services — where time went). Their combined, correlated use gives full-system insight.

**3. When would you use logs vs metrics vs traces?**
Metrics for dashboards, trends, and alerting (cheap, aggregatable). Logs for detailed root-cause investigation of specific events. Traces for understanding latency and failures across distributed services. You typically start at metrics (alert), narrow with traces, then confirm with logs.

**4. What are the Prometheus metric types?**
Counter (monotonically increasing, e.g., total requests), Gauge (up/down, e.g., memory usage), Histogram (bucketed observations enabling percentile calculations, e.g., latency), and Summary (client-computed quantiles).

**5. How does Prometheus collect metrics?**
It uses a pull model: Prometheus periodically scrapes an HTTP `/metrics` endpoint exposed by each target (via client libraries or exporters). It stores the samples in a local time-series database and evaluates alert rules. Push is possible via the Pushgateway for short-lived jobs.

**6. Explain the RED and USE methods.**
RED (for request-driven services) tracks Rate, Errors, and Duration. USE (for resources like CPU/disk) tracks Utilization, Saturation, and Errors. They're prescriptive frameworks ensuring you measure the metrics that actually indicate service/resource health.

**7. What is a distributed trace and a span?**
A trace represents a single request's full path through a system as a tree of spans. Each span is one timed operation (e.g., an HTTP call or DB query) with a start/end, a shared trace_id, its own span_id, a parent reference, and attributes. Traces reveal where latency and errors occur across services.

**8. What is OpenTelemetry?**
A vendor-neutral, open standard and set of SDKs/APIs for generating and exporting logs, metrics, and traces. It decouples instrumentation from any specific backend, so you can switch vendors (Datadog, Grafana, Jaeger) without re-instrumenting code.

**9. Define SLI, SLO, and SLA.**
An SLI is a measured indicator of service quality (e.g., % of requests under 300ms). An SLO is an internal target for that SLI (e.g., 99.9% over 30 days). An SLA is an external, contractual commitment to customers, often with financial penalties if breached.

**10. What is an error budget and how is it used?**
It's the allowed amount of unreliability implied by an SLO (100% − SLO). E.g., a 99.9% SLO gives ~43 min/month of downtime budget. Teams spend it on shipping features; if it's exhausted, they freeze risky changes and prioritize reliability — balancing velocity vs stability with data.

**11. What is metric cardinality and why does it matter?**
Cardinality is the number of unique label combinations for a metric. High-cardinality labels (user IDs, request IDs, unbounded values) create an explosion of time series that can overwhelm Prometheus memory/storage. Keep labels low-cardinality and bounded.

**12. What makes a good alert?**
It's actionable, based on user-facing symptoms (not incidental causes), tuned with a `for:` duration to avoid flapping, tiered by severity, tied to a runbook, and rare enough to avoid alert fatigue. If an alert can't be acted on, it shouldn't page.

**13. How do you reduce alert fatigue?**
Alert only on symptoms that matter to users, use appropriate thresholds and `for:` windows, deduplicate/group related alerts, route non-urgent ones to tickets/dashboards instead of paging, and regularly review and prune noisy alerts.

**14. How do you correlate the three pillars during an incident?**
Propagate a consistent trace/request ID through logs, metrics exemplars, and spans. Start from a metric alert, scope it on dashboards, jump to the offending trace to locate the slow/failing span, then filter logs by that trace_id for the precise error — a seamless pivot enabled by shared context.

**15. What is trace sampling and why is it necessary?**
Capturing every trace is expensive at scale. Sampling keeps a representative subset. Head-based sampling decides at request start (simple, may miss rare errors); tail-based sampling decides after completion (can keep all errors/slow traces but needs buffering). It balances observability coverage against cost.
