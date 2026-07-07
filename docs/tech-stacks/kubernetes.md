# Kubernetes — Zero to Hero

## What It Is & Why Use It

**Kubernetes (K8s)** is an open-source **container orchestration** platform. It automates deploying, scaling, healing, networking, and managing containerized applications across a cluster of machines.

### Why use it
- **Self-healing** — restarts crashed containers, reschedules on dead nodes.
- **Declarative** — you describe desired state; K8s continuously reconciles toward it.
- **Scaling** — manual or automatic (HPA) horizontal scaling.
- **Rolling updates & rollbacks** — zero-downtime deploys.
- **Service discovery & load balancing** — stable networking for ephemeral pods.
- **Portability** — runs on any cloud or on-prem.

### Where it fits in a fullstack app
Docker builds images → a registry stores them → Kubernetes runs them at scale. Your API, workers, frontend, and stateful services (with care) run as workloads; Ingress exposes them; ConfigMaps/Secrets inject config; HPA scales under load.

---

## Installation / Quick Start

### macOS
```bash
brew install kubectl            # the CLI
brew install minikube           # local single-node cluster
# or: enable Kubernetes in Docker Desktop settings

minikube start
kubectl get nodes
```

### Linux
```bash
# kubectl
curl -LO "https://dl.k8s.io/release/$(curl -Ls https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl

# kind (Kubernetes in Docker) — great for local/CI
curl -Lo ./kind https://kind.sigs.k8s.io/dl/latest/kind-linux-amd64
sudo install kind /usr/local/bin/kind
kind create cluster --name dev

kubectl cluster-info
kubectl get pods -A
```

---

## Architecture

A cluster = **control plane** + **worker nodes**.

### Control plane components
| Component | Role |
| --- | --- |
| **kube-apiserver** | Front door; all reads/writes go through the REST API |
| **etcd** | Distributed key-value store; the cluster's source of truth |
| **kube-scheduler** | Assigns pods to nodes based on resources/constraints |
| **kube-controller-manager** | Runs reconciliation loops (deployment, node, replicaset controllers) |
| **cloud-controller-manager** | Integrates with cloud provider APIs (LBs, volumes) |

### Node components
| Component | Role |
| --- | --- |
| **kubelet** | Agent on each node; ensures pod containers are running/healthy |
| **kube-proxy** | Maintains network rules for Service routing |
| **container runtime** | Runs containers (containerd, CRI-O) |

**Reconciliation loop:** you submit desired state to the API server → stored in etcd → controllers detect drift → scheduler places pods → kubelet runs them → status reported back. Repeat forever.

---

## Core Concepts

### 1. Pods
The smallest deployable unit — one or more tightly-coupled containers sharing network (same IP) and storage.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: nginx-pod
  labels:
    app: web
spec:
  containers:
    - name: nginx
      image: nginx:1.27
      ports:
        - containerPort: 80
```

```bash
kubectl apply -f pod.yaml
kubectl get pods
kubectl describe pod nginx-pod
kubectl logs nginx-pod
kubectl exec -it nginx-pod -- sh
kubectl delete pod nginx-pod
```

You rarely create bare Pods — you use higher-level controllers like Deployments.

### 2. ReplicaSets & Deployments
A **Deployment** manages a **ReplicaSet**, which keeps N identical pod replicas running. Deployments add rolling updates and rollbacks.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  labels: { app: api }
spec:
  replicas: 3
  selector:
    matchLabels: { app: api }
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    metadata:
      labels: { app: api }
    spec:
      containers:
        - name: api
          image: ghcr.io/acme/api:1.4.2
          ports:
            - containerPort: 8000
          resources:
            requests: { cpu: "100m", memory: "128Mi" }
            limits:   { cpu: "500m", memory: "256Mi" }
```

```bash
kubectl apply -f deployment.yaml
kubectl get deploy,rs,pods
kubectl rollout status deploy/api
kubectl set image deploy/api api=ghcr.io/acme/api:1.4.3   # trigger rolling update
kubectl rollout history deploy/api
kubectl rollout undo deploy/api                            # rollback
kubectl scale deploy/api --replicas=5
```

### 3. Services
Pods are ephemeral with changing IPs. A **Service** gives a stable virtual IP + DNS name and load-balances across matching pods (by label selector).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector:
    app: api
  ports:
    - port: 80          # service port
      targetPort: 8000  # container port
  type: ClusterIP       # default
```

**Service types:**
| Type | Exposure |
| --- | --- |
| `ClusterIP` | Internal only (default) |
| `NodePort` | Opens a port on every node (30000–32767) |
| `LoadBalancer` | Provisions a cloud load balancer |
| `ExternalName` | Maps to an external DNS name (CNAME) |

DNS: a Service `api` in namespace `prod` is reachable at `api.prod.svc.cluster.local` (or just `api` within the same namespace).

### 4. Ingress
A **Service** of type LoadBalancer per app is expensive. **Ingress** provides HTTP(S) routing (host/path-based) through a single entry point, backed by an ingress controller (nginx-ingress, Traefik).

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: app-ingress
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /
spec:
  ingressClassName: nginx
  tls:
    - hosts: ["app.example.com"]
      secretName: app-tls
  rules:
    - host: app.example.com
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: api
                port: { number: 80 }
          - path: /
            pathType: Prefix
            backend:
              service:
                name: frontend
                port: { number: 80 }
```

### 5. ConfigMaps & Secrets
Externalize configuration from images.

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  LOG_LEVEL: "info"
  FEATURE_FLAG: "true"
---
apiVersion: v1
kind: Secret
metadata:
  name: app-secrets
type: Opaque
stringData:              # plaintext here; stored base64-encoded
  DATABASE_PASSWORD: changeme
```

Consume them:
```yaml
spec:
  containers:
    - name: api
      image: ghcr.io/acme/api:1.4.2
      envFrom:
        - configMapRef: { name: app-config }
      env:
        - name: DATABASE_PASSWORD
          valueFrom:
            secretKeyRef: { name: app-secrets, key: DATABASE_PASSWORD }
      volumeMounts:
        - name: config-vol
          mountPath: /etc/config
  volumes:
    - name: config-vol
      configMap: { name: app-config }
```

> Secrets are only base64-encoded by default, not encrypted. Enable **encryption at rest** in etcd and use RBAC, or an external secret manager (Vault, Sealed Secrets, External Secrets Operator).

### 6. Namespaces
Virtual clusters for isolation, quotas, and RBAC scoping.

```bash
kubectl create namespace staging
kubectl apply -f deploy.yaml -n staging
kubectl get pods -n staging
kubectl config set-context --current --namespace=staging   # set default ns
```

```yaml
apiVersion: v1
kind: ResourceQuota
metadata: { name: quota, namespace: staging }
spec:
  hard:
    requests.cpu: "4"
    requests.memory: 8Gi
    pods: "20"
```

### 7. Health Probes
Kubelet uses probes to know pod health.

```yaml
containers:
  - name: api
    image: ghcr.io/acme/api:1.4.2
    livenessProbe:            # restart container if this fails
      httpGet: { path: /healthz, port: 8000 }
      initialDelaySeconds: 10
      periodSeconds: 10
    readinessProbe:           # remove from Service endpoints until ready
      httpGet: { path: /ready, port: 8000 }
      periodSeconds: 5
    startupProbe:             # protect slow-starting apps from liveness
      httpGet: { path: /healthz, port: 8000 }
      failureThreshold: 30
      periodSeconds: 5
```

- **Liveness** — is the app alive? Failure → restart.
- **Readiness** — can it serve traffic? Failure → removed from load balancing.
- **Startup** — gives slow apps time before liveness kicks in.

### 8. Scaling & HPA
```bash
kubectl scale deploy/api --replicas=10           # manual
kubectl autoscale deploy/api --min=2 --max=10 --cpu-percent=70
```

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api-hpa }
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: api
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: 70 }
```

HPA requires the **metrics-server**. Set resource `requests` for utilization-based scaling to work.

### 9. StatefulSets, DaemonSets, Jobs
- **StatefulSet** — stable network IDs & persistent storage per pod (databases, Kafka). Pods named `db-0`, `db-1`...
- **DaemonSet** — one pod per node (log collectors, node agents).
- **Job / CronJob** — run-to-completion tasks / scheduled tasks.

```yaml
apiVersion: batch/v1
kind: CronJob
metadata: { name: nightly-report }
spec:
  schedule: "0 2 * * *"
  jobTemplate:
    spec:
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: report
              image: ghcr.io/acme/report:1.0
```

### 10. Storage: PV & PVC
```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: data }
spec:
  accessModes: ["ReadWriteOnce"]
  storageClassName: standard
  resources:
    requests: { storage: 10Gi }
```

A **PVC** requests storage; a **PV** (often dynamically provisioned via a StorageClass) fulfills it. Mount the PVC as a volume in the pod.

---

## kubectl Essentials

```bash
kubectl get pods -o wide            kubectl get all -n prod
kubectl describe pod <name>         kubectl logs -f <pod> [-c container]
kubectl exec -it <pod> -- sh        kubectl port-forward svc/api 8080:80
kubectl apply -f manifest.yaml      kubectl delete -f manifest.yaml
kubectl get events --sort-by=.lastTimestamp
kubectl top pods / kubectl top nodes      # needs metrics-server
kubectl explain deployment.spec           # inline docs
kubectl config get-contexts / use-context <ctx>
kubectl rollout restart deploy/api        # restart all pods
kubectl label pod <name> tier=frontend
```

Declarative vs imperative: prefer `kubectl apply -f` (declarative, GitOps-friendly) over `kubectl create`/`run` (imperative).

---

## Helm Basics

**Helm** is the package manager for Kubernetes. A **chart** is a templated, versioned bundle of manifests.

```bash
brew install helm            # or: curl ... get_helm.sh | bash
helm repo add bitnami https://charts.bitnami.com/bitnami
helm repo update
helm install my-redis bitnami/redis
helm list
helm upgrade my-redis bitnami/redis --set architecture=standalone
helm rollback my-redis 1
helm uninstall my-redis
```

Chart structure:
```
mychart/
  Chart.yaml          # metadata
  values.yaml         # default config
  templates/
    deployment.yaml   # templated with {{ .Values.* }}
    service.yaml
    _helpers.tpl
```

```yaml
# templates/deployment.yaml (excerpt)
spec:
  replicas: {{ .Values.replicaCount }}
  template:
    spec:
      containers:
        - name: {{ .Chart.Name }}
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
```

```bash
helm install myapp ./mychart -f prod-values.yaml
helm template ./mychart        # render locally without installing
```

---

## Best Practices

1. **Always set resource requests/limits** — enables scheduling and HPA, prevents noisy neighbors.
2. **Define liveness + readiness probes** for reliable rollouts.
3. **Use Deployments, not bare Pods.**
4. **Namespaces per environment/team** with ResourceQuotas and RBAC.
5. **Externalize config** via ConfigMaps/Secrets; keep images environment-agnostic.
6. **Pin image tags/digests**, never `:latest` in prod.
7. **Use `rollingUpdate` with `maxUnavailable: 0`** for zero-downtime.
8. **PodDisruptionBudgets** to protect availability during node drains.
9. **NetworkPolicies** to restrict pod-to-pod traffic (default-deny).
10. **GitOps** (Argo CD / Flux) — cluster state defined in Git.
11. **Least-privilege RBAC** and dedicated ServiceAccounts.
12. **Label everything** consistently (`app`, `version`, `env`).

---

## Common Pitfalls

- **No resource requests** → poor scheduling, HPA can't compute utilization.
- **Missing readiness probe** → traffic sent to not-ready pods during deploys.
- **Liveness too aggressive** → restart loops (`CrashLoopBackOff`).
- **Treating Secrets as encrypted** — they're just base64; enable etcd encryption.
- **Storing state in Deployments** — use StatefulSets + PVCs.
- **`ImagePullBackOff`** — wrong tag/registry auth (create an `imagePullSecret`).
- **DNS assumptions** — use FQDN across namespaces.
- **Ignoring `kubectl get events`** — it explains most scheduling failures.

---

## Cheat Sheet

```bash
# Inspect
kubectl get pods/deploy/svc/ing/cm/secret -n ns
kubectl describe <res> <name>       kubectl logs -f <pod>
kubectl get events --sort-by=.lastTimestamp

# Apply / delete
kubectl apply -f dir/               kubectl delete -f file.yaml
kubectl diff -f file.yaml

# Debug
kubectl exec -it <pod> -- sh        kubectl port-forward svc/x 8080:80
kubectl run tmp --rm -it --image=busybox -- sh
kubectl cp <pod>:/path ./local

# Rollouts / scaling
kubectl rollout status/undo/restart deploy/x
kubectl scale deploy/x --replicas=N
kubectl set image deploy/x c=img:tag

# Context
kubectl config get-contexts / use-context <c>
kubectl config set-context --current --namespace=ns
```

Common pod states: `Pending`, `Running`, `Succeeded`, `Failed`, `CrashLoopBackOff`, `ImagePullBackOff`, `ContainerCreating`, `Terminating`.

---

## Interview Questions

**1. What is a Pod and why not just run containers directly?**
A Pod is the smallest deployable unit — one or more containers sharing the same network namespace (IP/ports) and storage. Kubernetes schedules Pods, not containers, so co-located helpers (sidecars) can communicate over localhost and share volumes.

**2. Deployment vs ReplicaSet vs Pod?**
A Pod runs containers. A ReplicaSet ensures a specified number of identical Pods. A Deployment manages ReplicaSets and adds declarative rolling updates, rollbacks, and versioning. You interact with Deployments; they create ReplicaSets which create Pods.

**3. How do Services find their Pods?**
Via **label selectors**. The Service watches for Pods whose labels match its selector and maintains a set of Endpoints. kube-proxy programs routing rules to load-balance traffic across those Pod IPs.

**4. ClusterIP vs NodePort vs LoadBalancer vs Ingress?**
ClusterIP = internal-only virtual IP. NodePort = opens a static port on every node. LoadBalancer = provisions an external cloud LB. Ingress = L7 HTTP router that consolidates many services behind one entry point with host/path routing and TLS.

**5. Liveness vs readiness vs startup probes?**
Liveness detects a hung app and restarts the container. Readiness gates whether the Pod receives traffic (removed from Service endpoints when failing). Startup protects slow-starting apps by delaying liveness until startup succeeds.

**6. How does the HPA work?**
The HorizontalPodAutoscaler queries metrics (via metrics-server) and adjusts a Deployment's replica count to keep a target metric (e.g., 70% CPU) satisfied, within min/max bounds. Requires resource requests to compute utilization.

**7. Explain the Kubernetes control loop / reconciliation.**
You declare desired state via the API server (stored in etcd). Controllers continuously compare desired vs actual state and take actions (create/delete Pods) to converge. The scheduler places Pods; kubelets run them and report status. This loop runs forever.

**8. ConfigMap vs Secret?**
Both externalize configuration. ConfigMaps hold non-sensitive data (plaintext). Secrets hold sensitive data, base64-encoded and treated specially (mounted as tmpfs, RBAC-restricted, can be encrypted at rest). Neither is encrypted by default without extra config.

**9. What is etcd and why does it matter?**
etcd is the distributed, consistent key-value store that holds all cluster state — the single source of truth. Losing etcd means losing cluster state, so it must be backed up and run with quorum (odd number of members).

**10. How do rolling updates achieve zero downtime?**
The Deployment creates new-version Pods gradually (`maxSurge`) while terminating old ones only after new ones pass readiness probes and within `maxUnavailable` limits. If new Pods fail, you `rollout undo` to revert.

**11. What is a StatefulSet and when do you use it?**
For stateful workloads needing stable identities and per-Pod persistent storage (databases, Kafka, Zookeeper). Pods get ordered, stable names (`db-0`) and their own PVCs that survive rescheduling.

**12. What causes CrashLoopBackOff and how do you debug it?**
The container keeps exiting/failing (bad command, missing config, failing liveness, OOMKilled). Debug with `kubectl logs [--previous]`, `kubectl describe pod` (events, exit codes), check probes and resource limits.

**13. How do namespaces help?**
They partition a cluster into virtual clusters for multi-tenancy — scoping names, RBAC, ResourceQuotas, and network policies per team/environment.

**14. What is Helm and why use it?**
Helm is the package manager for K8s. Charts are templated, versioned manifest bundles with configurable `values.yaml`, enabling reusable, parameterized, upgradable/rollback-able deployments.

**15. How do you secure a cluster?**
Least-privilege RBAC, dedicated ServiceAccounts, NetworkPolicies (default-deny), encrypt Secrets at rest, use PodSecurity standards (non-root, drop caps, read-only fs), image scanning, restrict API access, and audit logging.
