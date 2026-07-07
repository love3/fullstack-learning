# Terraform — Zero to Hero

## What It Is & Why Use It

**Terraform** (by HashiCorp) is an **Infrastructure as Code (IaC)** tool. You describe your desired cloud/infrastructure in declarative configuration files (HCL), and Terraform figures out the API calls to create, update, or destroy resources to match that state.

### Why use it
- **Declarative** — describe the *desired end state*, not the steps.
- **Provider-agnostic** — one workflow for AWS, GCP, Azure, Kubernetes, Cloudflare, GitHub, and hundreds more.
- **Version-controlled infra** — infrastructure changes reviewed like code (PRs, history).
- **Plan before apply** — preview exactly what will change.
- **Reproducible** — spin up identical environments (dev/staging/prod).
- **Dependency-aware** — builds a graph and orders operations automatically.

### IaC concepts
- **Declarative vs imperative**: Terraform is declarative — you say "I want 3 servers," not "create a server, then another." It reconciles current → desired.
- **Idempotent**: applying the same config repeatedly yields the same result; no changes if already matching.
- **Immutable infrastructure**: prefer replacing resources over mutating them in place.

### Where it fits in a fullstack app
Terraform provisions the *foundation*: VPCs, Kubernetes clusters, databases (RDS), object storage (S3), load balancers, DNS, IAM roles, and secrets stores. Your CI/CD then deploys application code onto that infrastructure.

---

## Installation / Quick Start

### macOS
```bash
brew tap hashicorp/tap
brew install hashicorp/tap/terraform
terraform -version
```

### Linux
```bash
wget -O- https://apt.releases.hashicorp.com/gpg | \
  sudo gpg --dearmor -o /usr/share/keyrings/hashicorp-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/hashicorp-archive-keyring.gpg] \
  https://apt.releases.hashicorp.com $(lsb_release -cs) main" | \
  sudo tee /etc/apt/sources.list.d/hashicorp.list
sudo apt update && sudo apt install terraform
terraform -version
```

### The core workflow
```bash
terraform init        # download providers, set up backend
terraform fmt         # format .tf files
terraform validate    # check syntax/config
terraform plan        # preview changes (dry run)
terraform apply       # create/update infrastructure
terraform destroy     # tear it all down
```

---

## HCL: The Language

HashiCorp Configuration Language — declarative, block-based.

```hcl
# Block type "resource", type "aws_instance", local name "web"
resource "aws_instance" "web" {
  ami           = "ami-0abcdef1234567890"
  instance_type = "t3.micro"

  tags = {
    Name        = "web-server"
    Environment = "production"
  }
}
```

### Block anatomy
```
<BLOCK TYPE> "<LABEL 1>" "<LABEL 2>" {
  <ARGUMENT> = <EXPRESSION>
  <NESTED BLOCK> { ... }
}
```

### Data types & expressions
```hcl
# Types: string, number, bool, list, set, map, object, tuple
variable "port"     { default = 8080 }              # number
variable "enabled"  { default = true }              # bool
variable "zones"    { default = ["a", "b", "c"] }   # list
variable "tags"     { default = { env = "prod" } }  # map

# Expressions
locals {
  name        = "${var.project}-${var.env}"          # interpolation
  is_prod     = var.env == "production"              # comparison
  replica_cnt = local.is_prod ? 3 : 1                # ternary
  upper_name  = upper(local.name)                    # function
  all_zones   = [for z in var.zones : "us-east-1${z}"]  # for expression
}
```

---

## Core Concepts

### 1. Providers
Plugins that talk to a platform's API.

```hcl
terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"        # allow 5.x, not 6.0
    }
  }
}

provider "aws" {
  region = var.region
  # Credentials from env vars (AWS_ACCESS_KEY_ID/SECRET) or profiles — never hardcode
}

# Multiple provider configs with aliases
provider "aws" {
  alias  = "us_west"
  region = "us-west-2"
}
```

### 2. Resources & Data Sources
- **Resource** — something Terraform creates/manages.
- **Data source** — read-only lookup of existing infrastructure.

```hcl
# Data source: look up an existing VPC
data "aws_vpc" "default" {
  default = true
}

# Resource: create a subnet in that VPC
resource "aws_subnet" "app" {
  vpc_id     = data.aws_vpc.default.id
  cidr_block = "172.31.100.0/24"
  tags       = { Name = "app-subnet" }
}
```

### 3. Variables & Outputs
```hcl
# variables.tf
variable "region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "instance_count" {
  type    = number
  default = 2
  validation {
    condition     = var.instance_count > 0 && var.instance_count <= 10
    error_message = "instance_count must be between 1 and 10."
  }
}

variable "db_password" {
  type      = string
  sensitive = true          # hidden from CLI output
}

# outputs.tf
output "web_public_ip" {
  description = "Public IP of the web server"
  value       = aws_instance.web.public_ip
}

output "db_endpoint" {
  value     = aws_db_instance.main.endpoint
  sensitive = true
}
```

Providing variable values:
```bash
terraform apply -var="region=us-west-2"
terraform apply -var-file="prod.tfvars"
# terraform.tfvars / *.auto.tfvars are auto-loaded
export TF_VAR_db_password="..."     # via environment
```

```hcl
# prod.tfvars
region         = "us-west-2"
instance_count = 5
```

### 4. State
Terraform records what it manages in a **state file** (`terraform.tfstate`) — a mapping between config and real-world resources.

- State tracks resource IDs, metadata, and dependencies.
- **Never edit state by hand.** Never commit it to Git (it can contain secrets).
- Use **remote state** for teams (shared, locked, encrypted).

```hcl
# Remote backend (S3 + DynamoDB lock)
terraform {
  backend "s3" {
    bucket         = "mycompany-tfstate"
    key            = "prod/network/terraform.tfstate"
    region         = "us-east-1"
    dynamodb_table = "terraform-locks"    # state locking (prevents concurrent applies)
    encrypt        = true
  }
}
```

State commands:
```bash
terraform state list                    # list managed resources
terraform state show aws_instance.web   # inspect one
terraform state mv A B                  # rename/move in state
terraform state rm aws_instance.web     # stop managing (doesn't destroy)
terraform import aws_instance.web i-123  # bring existing resource under management
terraform refresh                       # sync state with real world
```

### 5. Meta-arguments

```hcl
# count — create N copies
resource "aws_instance" "web" {
  count         = var.instance_count
  ami           = var.ami
  instance_type = "t3.micro"
  tags = { Name = "web-${count.index}" }
}

# for_each — create per key (more stable than count for maps/sets)
resource "aws_iam_user" "team" {
  for_each = toset(["alice", "bob", "carol"])
  name     = each.key
}

# depends_on — explicit ordering when implicit deps aren't enough
resource "aws_instance" "app" {
  depends_on = [aws_db_instance.main]
}

# lifecycle
resource "aws_instance" "web" {
  lifecycle {
    create_before_destroy = true   # avoid downtime on replacement
    prevent_destroy       = true   # guard critical resources
    ignore_changes        = [tags["LastModified"]]
  }
}
```

### 6. Modules
Reusable, encapsulated groups of resources. A module is just a directory of `.tf` files.

```
modules/
  vpc/
    main.tf
    variables.tf
    outputs.tf
environments/
  prod/
    main.tf        # calls the module
```

```hcl
# modules/vpc/variables.tf
variable "cidr_block" { type = string }
variable "name"       { type = string }

# modules/vpc/main.tf
resource "aws_vpc" "this" {
  cidr_block = var.cidr_block
  tags       = { Name = var.name }
}

# modules/vpc/outputs.tf
output "vpc_id" { value = aws_vpc.this.id }
```

```hcl
# environments/prod/main.tf — using the module
module "network" {
  source     = "../../modules/vpc"
  name       = "prod-vpc"
  cidr_block = "10.0.0.0/16"
}

# Public registry module
module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 20.0"
  cluster_name = "prod"
  # ...
}

output "vpc_id" {
  value = module.network.vpc_id     # access module outputs
}
```

---

## Plan & Apply Deep Dive

```bash
terraform plan -out=tfplan          # save a plan
terraform apply tfplan              # apply exactly that plan
terraform apply -auto-approve       # skip confirmation (CI use)
terraform apply -target=aws_instance.web   # apply one resource (use sparingly)
terraform plan -destroy             # preview a destroy
```

Plan symbols:
- `+` create
- `-` destroy
- `~` update in place
- `-/+` replace (destroy then create)
- `<=` read (data source)

Always review the plan — especially `-/+` (replacements can cause downtime/data loss).

---

## Workspaces & Environments

```bash
terraform workspace new staging
terraform workspace select prod
terraform workspace list
```

```hcl
resource "aws_instance" "web" {
  instance_type = terraform.workspace == "prod" ? "t3.large" : "t3.micro"
}
```

> Workspaces share the same backend/config. For strongly-isolated environments, prefer separate state files/directories per environment over workspaces.

---

## Best Practices

1. **Remote state with locking** (S3+DynamoDB, Terraform Cloud, GCS) — never local state for teams.
2. **Never commit state or `*.tfvars` with secrets** to Git.
3. **Pin provider and module versions** (`~>`), commit a lockfile (`.terraform.lock.hcl`).
4. **Modularize** for reuse; keep modules focused and composable.
5. **Separate state per environment** to limit blast radius.
6. **Always `plan` before `apply`**, and review carefully in PRs (`terraform plan` in CI).
7. **Mark sensitive variables/outputs** `sensitive = true`.
8. **Use `terraform fmt` and `validate`** in CI; add `tflint`/`checkov` for policy/security.
9. **Inject credentials via env/CI secrets/OIDC**, never hardcode.
10. **Use `create_before_destroy`** for zero-downtime replacements; `prevent_destroy` for critical data stores.
11. **Keep changes small** — big blast radius = big risk.

### `.gitignore` for Terraform
```gitignore
.terraform/
*.tfstate
*.tfstate.*
*.tfvars           # if they contain secrets
crash.log
```

---

## Common Pitfalls

- **Committing state** → secrets leaked, merge conflicts, corruption. Use remote state.
- **No state locking** → concurrent applies corrupt state.
- **Manual (out-of-band) changes** → drift; state no longer matches reality. Re-import or `plan` to detect.
- **`count` index shifts** → removing a middle element re-creates subsequent resources. Prefer `for_each` with stable keys.
- **Hardcoded secrets** in `.tf` → committed to history. Use variables + secret stores.
- **Not pinning versions** → provider upgrades break plans unexpectedly.
- **Giant monolithic state** → slow, risky. Split by layer/service.
- **Ignoring `-/+` replacements** → accidental destroy of stateful resources.
- **Using `-target` routinely** → hides real config drift; use only for emergencies.

---

## Cheat Sheet

```bash
# Workflow
terraform init [-upgrade]      terraform fmt [-recursive]
terraform validate             terraform plan [-out=f] [-var-file=x]
terraform apply [f] [-auto-approve]   terraform destroy
terraform output [name]        terraform console   # interactive expressions

# State
terraform state list / show / mv / rm
terraform import <addr> <id>   terraform refresh
terraform force-unlock <id>    # release a stuck lock (careful)

# Workspaces
terraform workspace new/select/list/delete <name>
```

```hcl
# HCL quick reference
variable "x" { type = string  default = "y" }
locals    { name = "${var.a}-${var.b}" }
output "z" { value = resource.type.name.attr }
data "type" "name" { ... }               # read existing
resource "type" "name" { ... }           # manage
module "m" { source = "./mod"  var = val }
count = 3   /   for_each = toset([...])   /   each.key / count.index
# Functions: length(), lookup(), merge(), coalesce(), file(), jsonencode(), cidrsubnet()
```

---

## Interview Questions

**1. What is Infrastructure as Code and why use Terraform?**
IaC means defining infrastructure in machine-readable config files instead of manual clicks. Terraform provides a declarative, provider-agnostic workflow with plan/apply, dependency resolution, and versioned, reproducible, reviewable infrastructure — reducing drift and human error.

**2. Declarative vs imperative IaC?**
Declarative (Terraform) describes the desired end state and lets the tool determine the steps to reach it. Imperative (scripts) specifies the exact commands in order. Declarative is idempotent and self-reconciling; imperative requires you to handle current-state logic manually.

**3. What is the Terraform state file and why is it critical?**
State (`terraform.tfstate`) maps your configuration to real-world resource IDs and stores metadata/dependencies. Terraform uses it to know what exists and compute diffs. Without it, Terraform can't track or update resources. It's sensitive (may hold secrets) and must never be committed or hand-edited.

**4. Why use remote state and locking?**
For teams, remote state (S3, GCS, Terraform Cloud) provides a shared, encrypted source of truth. State locking (e.g., DynamoDB) prevents concurrent `apply` operations from corrupting state through race conditions.

**5. Resource vs data source?**
A resource is something Terraform creates and manages (its lifecycle is owned by Terraform). A data source is a read-only query for information about existing infrastructure (created elsewhere) to reference in your config.

**6. count vs for_each?**
`count` creates N indexed copies (`[0]`, `[1]`...). `for_each` creates one instance per key in a map/set, keyed by identity. `for_each` is safer for collections because adding/removing an item doesn't shift indices and force recreation of unrelated resources.

**7. What does `terraform plan` do?**
It performs a dry run: refreshes state, compares desired config against current state, and shows exactly what will be created (+), destroyed (-), updated in place (~), or replaced (-/+) — without making changes. It's the safety review step before `apply`.

**8. What are modules and why use them?**
Modules are reusable, encapsulated collections of resources with defined inputs (variables) and outputs. They promote DRY, consistency, and composability — e.g., a `vpc` module reused across environments — and can be shared via registries.

**9. How do you handle secrets in Terraform?**
Never hardcode them. Mark variables/outputs `sensitive = true`, inject via environment variables (`TF_VAR_*`), CI secret stores, or a secrets manager (Vault, AWS Secrets Manager). Use remote encrypted state and avoid committing `.tfvars` with secrets. Note secrets may still land in state, so protect state access.

**10. What is drift and how do you detect/handle it?**
Drift is when real infrastructure diverges from state due to out-of-band manual changes. `terraform plan` detects it by comparing state/config to reality. Handle by reverting the manual change, updating config to match, or importing the change into state.

**11. How do you achieve zero-downtime resource replacement?**
Use the `create_before_destroy` lifecycle rule so Terraform provisions the new resource before destroying the old one, avoiding a gap. Combine with health checks and load balancer draining where applicable.

**12. What is `terraform import` for?**
It brings existing, manually-created infrastructure under Terraform management by mapping a real resource ID into state, so future changes are tracked. You still must write matching configuration for it.

**13. How do you manage multiple environments (dev/staging/prod)?**
Common approaches: separate directories with their own state and `*.tfvars` per environment (strong isolation, recommended), or workspaces (shared config, separate state) for lighter separation. Reuse shared modules across all environments.

**14. What are provider version constraints and why pin them?**
`required_providers` with constraints like `~> 5.0` restricts which provider versions Terraform uses. Pinning (plus the `.terraform.lock.hcl` lockfile) ensures reproducible plans and prevents surprise breaking changes from automatic upgrades.

**15. What's the difference between `terraform taint`/replace and destroy?**
`terraform apply -replace=addr` (formerly `taint`) forces recreation of a specific resource on the next apply while leaving everything else intact. `destroy` tears down all managed infrastructure. Use replace to recycle a single unhealthy resource.
