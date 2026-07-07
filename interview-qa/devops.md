# DevOps Interview Q&A

Covers Docker, Kubernetes, CI/CD, Jenkins, Git, Linux, networking,
observability, and Infrastructure as Code (IaC). Grouped by sub-topic with
difficulty tags.

---

## Table of Contents

1. [Docker & Containers](#docker--containers)
2. [Kubernetes](#kubernetes)
3. [CI/CD & Jenkins](#cicd--jenkins)
4. [Git](#git)
5. [Linux](#linux)
6. [Networking](#networking)
7. [Observability](#observability)
8. [Infrastructure as Code](#infrastructure-as-code)

---

## Docker & Containers

### Q1 (Junior). What is a container and how does it differ from a VM?

**Answer.** A container packages an app with its dependencies and runs as an
isolated process sharing the host **kernel**, using Linux namespaces (isolation)
and cgroups (resource limits). A VM virtualizes hardware and runs a full guest
**OS** via a hypervisor.

| | Container | VM |
|-|-----------|----|
| Isolation | Process (shared kernel) | Full OS (hardware virt) |
| Size | MBs | GBs |
| Startup | Seconds/ms | Minutes |
| Overhead | Low | Higher |

Containers give portability and density; VMs give stronger isolation.

---

### Q2 (Junior). What's the difference between an image and a container?

**Answer.** An **image** is an immutable, layered template (built from a
Dockerfile) containing the filesystem and metadata. A **container** is a running
(or stopped) instance of an image with a writable layer on top. Analogy: image =
class, container = object. Many containers can run from one image.

---

### Q3 (Mid). Explain Docker layers and build caching.

**Answer.** Each Dockerfile instruction creates a read-only **layer**; layers
are cached and reused if the instruction and its inputs are unchanged. To
maximize caching, **order from least- to most-frequently-changing**: install
dependencies before copying source code, so code changes don't invalidate the
dependency layer.

```dockerfile
COPY package.json package-lock.json ./
RUN npm ci            # cached unless deps change
COPY . .              # changes often, doesn't bust the deps layer
```

---

### Q4 (Mid). What is a multi-stage build and why use it?

**Answer.** Multi-stage builds use multiple `FROM` stages so build tools stay
out of the final image — you compile in a heavy build stage and copy only the
artifacts into a small runtime image. Result: smaller, more secure images (fewer
packages = smaller attack surface).

```dockerfile
FROM node:20 AS build
WORKDIR /app
COPY . . && RUN npm ci && npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
```

---

### Q5 (Senior). How do you make Docker images small and secure?

**Answer.** Use minimal base images (alpine, distroless, slim), multi-stage
builds, combine `RUN` steps and clean caches, add a `.dockerignore`, pin
versions, and remove build tools. Security: run as a **non-root user**, use
read-only filesystems where possible, scan images (Trivy/Grype), don't bake
secrets into layers (use build secrets/runtime env), and keep base images
patched. Prefer specific tags/digests over `latest`.

---

### Q6 (Mid). How do containers persist data and communicate?

**Answer.** Containers are ephemeral; the writable layer is lost on removal. Use
**volumes** (Docker-managed, preferred) or **bind mounts** (host paths) for
persistence. Networking: Docker provides bridge networks where containers reach
each other by service/container name via built-in DNS. **Docker Compose** wires
up multi-container apps (services, networks, volumes) declaratively for local
dev.

---

## Kubernetes

### Q7 (Junior). What problem does Kubernetes solve?

**Answer.** Kubernetes orchestrates containers at scale: scheduling across
nodes, self-healing (restart failed pods), horizontal autoscaling, service
discovery and load balancing, rolling updates/rollbacks, config/secret
management, and declarative desired-state management. You declare *what* you
want; the control loop continuously reconciles reality toward it.

---

### Q8 (Junior). What is a Pod?

**Answer.** A Pod is the smallest deployable unit — one or more tightly-coupled
containers that share a network namespace (same IP/port space) and can share
storage volumes. Usually one main container per Pod, sometimes with **sidecars**
(logging, proxy). Pods are ephemeral and typically managed by higher-level
controllers (Deployments), not created directly.

---

### Q9 (Mid). Explain Deployment, ReplicaSet, and Service.

**Answer.**

- **ReplicaSet** — ensures a specified number of identical Pod replicas run.
- **Deployment** — manages ReplicaSets to provide declarative rolling updates,
  rollbacks, and scaling (what you usually create).
- **Service** — a stable network endpoint (virtual IP + DNS) that load-balances
  across a dynamic set of Pods selected by labels. Types: `ClusterIP` (internal),
  `NodePort`, `LoadBalancer`, and `ExternalName`. **Ingress** routes external
  HTTP(S) to Services with host/path rules.

---

### Q10 (Mid). What are liveness, readiness, and startup probes?

**Answer.**

- **Liveness** — is the app alive? Failure → kubelet restarts the container.
- **Readiness** — is it ready to serve? Failure → removed from Service endpoints
  (no traffic) but not restarted.
- **Startup** — for slow-starting apps; disables the other probes until the app
  has started, preventing premature restarts.

Correct probes are essential for zero-downtime rollouts and self-healing.

---

### Q11 (Mid). How do ConfigMaps and Secrets work?

**Answer.** **ConfigMaps** hold non-sensitive configuration; **Secrets** hold
sensitive data (base64-encoded, not encrypted by default). Both can be injected
as environment variables or mounted as files. Best practices: enable
**encryption at rest** (etcd), restrict RBAC access, and consider external
secret managers (Vault, sealed-secrets, External Secrets Operator) rather than
storing raw secrets in Git.

---

### Q12 (Senior). How does Kubernetes autoscaling work?

**Answer.**

- **HPA (Horizontal Pod Autoscaler)** — scales Pod replicas based on CPU/memory
  or custom/external metrics.
- **VPA (Vertical Pod Autoscaler)** — adjusts Pod resource requests/limits.
- **Cluster Autoscaler** — adds/removes nodes when Pods can't be scheduled or
  nodes are underutilized.

Set proper **requests/limits** so the scheduler and autoscalers make good
decisions. Combine HPA + Cluster Autoscaler for full elasticity.

---

### Q13 (Senior). Explain Kubernetes deployment strategies.

**Answer.**

- **Rolling update** (default) — gradually replace old Pods with new, controlled
  by `maxSurge`/`maxUnavailable`. Zero downtime.
- **Recreate** — kill all old, then start new (downtime; for incompatible
  versions).
- **Blue-green** — run two full versions, switch Service/Ingress traffic.
- **Canary** — route a small % to the new version, watch metrics, then ramp
  (often via Ingress weights or a service mesh like Istio/Argo Rollouts).

---

### Q14 (Senior). What is a StatefulSet and how does it differ from a Deployment?

**Answer.** A **StatefulSet** manages stateful apps needing stable identity:
stable network names (`pod-0`, `pod-1`), stable persistent storage (per-Pod
PVCs), and ordered, graceful deployment/scaling. Use it for databases,
Kafka/Zookeeper, and clustered apps. Deployments are for stateless,
interchangeable Pods where identity and ordering don't matter.

---

## CI/CD & Jenkins

### Q15 (Junior). What is CI/CD?

**Answer.** **Continuous Integration** — developers merge small changes
frequently; each merge triggers automated build + tests to catch problems early.
**Continuous Delivery** — every passing build is automatically prepared for
release (deployable at the click of a button). **Continuous Deployment** — goes
further and auto-deploys every passing change to production. The goal is fast,
reliable, low-risk releases.

---

### Q16 (Mid). What does a good CI/CD pipeline include?

**Answer.** Stages: checkout → install/cache deps → lint & type-check → unit
tests → build artifact/image → integration tests → security scans (SAST, deps,
image) → publish artifact → deploy to staging → E2E/smoke tests → approval →
deploy to prod (canary/rolling) → post-deploy monitoring. Principles: fast
feedback, fail early, **build once/deploy many** (promote the same immutable
artifact), and automated rollback.

---

### Q17 (Mid). Explain a Jenkins pipeline and Jenkinsfile.

**Answer.** Jenkins is an automation server; a **declarative pipeline** is
defined as code in a `Jenkinsfile` checked into the repo.

```groovy
pipeline {
  agent any
  stages {
    stage('Build') { steps { sh 'make build' } }
    stage('Test')  { steps { sh 'make test' } }
    stage('Deploy'){ steps { sh 'make deploy' } }
  }
  post { failure { mail to: 'team@example.com', subject: 'Build failed' } }
}
```

Pipeline-as-code gives versioning, review, and reproducibility. **Agents** run
stages (often on ephemeral containers/nodes); credentials are managed via the
credentials store, never hard-coded.

---

### Q18 (Senior). How do you secure a CI/CD pipeline?

**Answer.** Store secrets in a secrets manager/credentials store (never in
scripts/logs), use least-privilege service accounts and short-lived/OIDC tokens,
run builds in isolated/ephemeral agents, pin and verify dependencies and base
images, scan for vulnerabilities (SAST/DAST/SCA) and IaC misconfig, sign
artifacts (provenance/SBOM, Sigstore), enforce branch protections and required
reviews, and audit pipeline changes. Protect the supply chain — CI often has
powerful production access.

---

### Q19 (Senior). What are deployment rollback strategies?

**Answer.** Keep releases reversible: immutable versioned artifacts, so you can
redeploy the previous image; **blue-green** (switch traffic back instantly);
**canary** (halt and revert before full rollout); Kubernetes
`kubectl rollout undo`. Databases need care — use **backward-compatible
migrations** (expand/contract) so rolling back code doesn't break the schema.
Automate rollback triggered by failing health checks/SLO alerts.

---

## Git

### Q20 (Junior). Explain the difference between `git merge` and `git rebase`.

**Answer.**

- **Merge** — combines branches with a merge commit, preserving true history
  (non-linear). Safe for shared branches.
- **Rebase** — replays your commits on top of another branch, producing a
  **linear** history. Cleaner log, but **rewrites commits** — never rebase
  commits already pushed/shared (it breaks others' history).

Common workflow: rebase local feature work to stay current, merge (often
squash) into the shared branch.

---

### Q21 (Mid). What's the difference between `git reset`, `git revert`, and `git checkout`?

**Answer.**

- **`git reset`** — moves the branch pointer; `--soft` (keep staged), `--mixed`
  (keep working dir), `--hard` (discard). Rewrites history — avoid on shared
  branches.
- **`git revert`** — creates a new commit that undoes a previous one; safe for
  shared history.
- **`git checkout` / `git switch` / `git restore`** — switch branches or restore
  files in the working tree.

Rule: **revert** public history, **reset** local history.

---

### Q22 (Mid). Describe common Git branching strategies.

**Answer.**

- **GitFlow** — long-lived `main`/`develop` + feature/release/hotfix branches;
  structured but heavy; suits scheduled releases.
- **GitHub Flow** — `main` + short-lived feature branches merged via PR;
  simple, continuous deployment friendly.
- **Trunk-based development** — everyone commits to trunk with very short-lived
  branches and feature flags; enables true CI and fast releases at scale.

Modern teams favor trunk-based/GitHub Flow for velocity.

---

### Q23 (Senior). How do you resolve a merge conflict and what is `git cherry-pick` / `bisect`?

**Answer.** A **conflict** occurs when two branches change the same lines; Git
marks them (`<<<<<<<`), you edit to the desired result, then `git add` and
commit/continue. **`git cherry-pick`** applies a specific commit from one branch
onto another (e.g., backporting a fix). **`git bisect`** performs a binary
search through history to find the commit that introduced a bug — mark
good/bad commits and Git narrows it down automatically.

---

## Linux

### Q24 (Junior). How do you inspect processes and resource usage on Linux?

**Answer.** `ps aux` / `ps -ef` (snapshot of processes), `top`/`htop` (live CPU/
memory), `free -h` (memory), `df -h` (disk usage), `du -sh` (directory size),
`iostat`/`vmstat` (I/O and system stats), `kill`/`kill -9` (signals), and
`nice`/`renice` (priority). `systemctl`/`journalctl` manage and inspect
services and logs.

---

### Q25 (Mid). Explain Linux file permissions.

**Answer.** Each file has permissions for **owner/group/other**: read (4),
write (2), execute (1). `chmod 755` → owner rwx, group/other r-x. `chown`
changes ownership; `chgrp` the group. Special bits: **setuid/setgid** (run as
file owner/group) and the **sticky bit** (e.g., `/tmp` — only owners can delete
their files). `ls -l` shows them as `-rwxr-xr-x`.

---

### Q26 (Mid). How do you find and process text on the command line?

**Answer.** `grep` (search patterns), `find` (locate files), `awk` (field
processing), `sed` (stream editing), `sort`/`uniq`/`wc`, and pipes to combine
them:

```bash
# top 10 IPs in an access log
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head
```

`xargs` feeds output as arguments; `tail -f` follows logs live.

---

### Q27 (Senior). A Linux server is running slow — how do you diagnose it?

**Answer.** Systematically (USE method):

1. **Load/CPU** — `uptime`, `top` — is load high? CPU-bound or waiting?
2. **Memory** — `free -h`, check for swapping (`vmstat`, `si/so`) and OOM kills
   (`dmesg`).
3. **Disk I/O** — `iostat -x`, high `%util`/await = disk bottleneck; `df`/`du`
   for full disks.
4. **Network** — `ss -s`, `iftop`, check connections/retransmits.
5. **Processes** — identify the top consumer; inspect with `strace`/`perf`.
6. **Logs** — `journalctl`, app logs for errors.

Find the saturated resource, then the responsible process.

---

## Networking

### Q28 (Junior). Explain the difference between TCP and UDP.

**Answer.** **TCP** is connection-oriented and reliable: handshake, ordered
delivery, retransmission, flow/congestion control — used for HTTP, SSH, email.
**UDP** is connectionless and best-effort: no guarantees, low overhead, faster —
used for DNS, streaming, gaming, VoIP, and QUIC/HTTP3. Choose TCP for
correctness, UDP for latency-sensitive tolerant-of-loss traffic.

---

### Q29 (Junior). What happens during DNS resolution?

**Answer.** A name is resolved to an IP by querying, in order: browser cache →
OS cache → configured recursive resolver. The resolver, if uncached, walks the
hierarchy: **root** servers → **TLD** (`.com`) servers → **authoritative** name
server for the domain, which returns the record. Results are cached per **TTL**.
Record types: `A`/`AAAA` (IPv4/IPv6), `CNAME` (alias), `MX` (mail), `TXT`.

---

### Q30 (Mid). What is a load balancer and what algorithms does it use?

**Answer.** A load balancer distributes traffic across backends for scalability
and availability, with health checks to route around failures. **L4** balances
on TCP/UDP (IP/port); **L7** on HTTP (path/host/headers, enabling routing and
TLS termination). Algorithms: round-robin, weighted, least-connections, IP hash
(sticky sessions), and least-response-time. It also enables zero-downtime
deploys by draining connections.

---

### Q31 (Senior). Explain how HTTPS/TLS establishes a secure connection.

**Answer.** After TCP connects, the TLS handshake: client sends `ClientHello`
(supported ciphers, TLS version); server responds with its **certificate** and
chosen cipher. The client validates the cert chain against trusted CAs (and
hostname). They perform a key exchange (ECDHE for forward secrecy) to derive a
shared **symmetric** session key, which encrypts subsequent traffic. TLS 1.3
streamlines this to one round trip (0-RTT for resumption). Result:
confidentiality, integrity, and server authentication.

---

## Observability

### Q32 (Junior). What are the three pillars of observability?

**Answer.** **Logs** (discrete, timestamped events — ideally structured/JSON),
**Metrics** (aggregatable numeric time series — counters, gauges, histograms),
and **Traces** (the path of a request across services with timing). Together
they let you detect, diagnose, and understand system behavior. Observability =
being able to answer *why* from external outputs, beyond simple monitoring.

---

### Q33 (Mid). What's the difference between monitoring and observability, and what are SLIs/SLOs/SLAs?

**Answer.** **Monitoring** watches predefined metrics/alerts (known failure
modes); **observability** lets you explore and explain novel/unknown issues from
telemetry. Reliability terms:

- **SLI** — a measured indicator (e.g., % of requests < 300ms).
- **SLO** — the target for an SLI (e.g., 99.9% success/month).
- **SLA** — a contractual commitment with consequences.
- **Error budget** — allowed unreliability (1 − SLO); governs release pace.

---

### Q34 (Senior). How do you design effective alerts?

**Answer.** Alert on **symptoms that affect users** (SLO burn, elevated errors/
latency) rather than every cause, to avoid noise and fatigue. Make alerts
**actionable** with clear severity and linked **runbooks**. Use multi-window
burn-rate alerting on error budgets, page only for urgent user-facing issues,
and route the rest to dashboards/tickets. Regularly review and prune noisy or
non-actionable alerts.

---

## Infrastructure as Code

### Q35 (Junior). What is Infrastructure as Code and why use it?

**Answer.** IaC manages infrastructure through machine-readable definition files
(version-controlled) instead of manual clicks. Benefits: reproducibility,
versioning/audit, code review, automation, consistency across environments, and
disaster recovery. Tools: **Terraform**/OpenTofu, Pulumi, CloudFormation
(provisioning); Ansible, Chef, Puppet (configuration management).

---

### Q36 (Mid). What is the difference between declarative and imperative IaC, and idempotency?

**Answer.** **Declarative** (Terraform, CloudFormation) — you describe the
desired end state; the tool figures out the changes. **Imperative** (scripts,
partly Ansible) — you specify the steps to execute. **Idempotency** means
applying the same config repeatedly yields the same result without unintended
changes — essential so re-runs are safe. Declarative tools are naturally
idempotent via state reconciliation.

---

### Q37 (Senior). How does Terraform state work and how do you manage it safely?

**Answer.** Terraform records real-world resource mappings in a **state file**.
It compares desired config vs. state vs. actual to compute a plan. Best
practices: store state **remotely** (S3 + DynamoDB lock, Terraform Cloud) not
locally, enable **state locking** to prevent concurrent corruption, never edit
state by hand, isolate state per environment (workspaces/separate backends),
treat state as **sensitive** (it can contain secrets — encrypt it), and use
`plan` reviews before `apply`. Modules promote reuse; remote backends enable
team collaboration.

---

### Q38 (Senior). What is GitOps?

**Answer.** GitOps uses Git as the single source of truth for declarative
infrastructure and app config. An agent (Argo CD, Flux) continuously reconciles
the cluster to match the Git repo; changes happen via pull requests, giving
review, audit, and easy rollback (revert the commit). Benefits: consistency,
drift detection/correction, and a clear deployment history. It's the CD half of
CI/CD applied declaratively to Kubernetes/infrastructure.
