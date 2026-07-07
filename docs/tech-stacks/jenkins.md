# Jenkins — Zero to Hero

## What It Is & Why Use It

**Jenkins** is an open-source **automation server** — the veteran of CI/CD. It runs pipelines that build, test, package, and deploy software automatically on events (code push, schedule, manual trigger).

### Why use it
- **Mature & extensible** — 1,800+ plugins for virtually any tool.
- **Self-hosted control** — run on your own infra (important in restricted networks).
- **Pipeline as code** — `Jenkinsfile` versioned alongside your repo.
- **Distributed builds** — a controller orchestrates many agents.

### Where it fits in a fullstack app
Jenkins is the engine that turns a Git push into tested artifacts and deployed environments: lint → unit tests → build Docker image → push to registry → deploy to K8s/staging → run integration tests → promote to prod.

---

## Installation / Quick Start

### macOS
```bash
brew install jenkins-lts
brew services start jenkins-lts
# Open http://localhost:8080 and unlock with:
cat ~/.jenkins/secrets/initialAdminPassword
```

### Linux (with Docker — recommended)
```bash
docker run -d --name jenkins \
  -p 8080:8080 -p 50000:50000 \
  -v jenkins_home:/var/jenkins_home \
  -v /var/run/docker.sock:/var/run/docker.sock \
  jenkins/jenkins:lts-jdk17

# Get the initial admin password
docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```

### Linux (native, Debian/Ubuntu)
```bash
sudo apt-get update && sudo apt-get install -y fontconfig openjdk-17-jre
curl -fsSL https://pkg.jenkins.io/debian-stable/jenkins.io-2023.key \
  | sudo tee /usr/share/keyrings/jenkins-keyring.asc > /dev/null
echo "deb [signed-by=/usr/share/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" \
  | sudo tee /etc/apt/sources.list.d/jenkins.list > /dev/null
sudo apt-get update && sudo apt-get install -y jenkins
sudo systemctl enable --now jenkins
```

Then: unlock → install suggested plugins → create admin user.

---

## Core Concepts

### Architecture: Controller + Agents
- **Controller (master)** — schedules builds, serves the UI, stores config. Should *not* run heavy builds itself.
- **Agents (nodes)** — execute the actual work. Connect via SSH, JNLP, or dynamically (Docker/Kubernetes plugin spins up ephemeral agents per build).

```groovy
pipeline {
  agent {
    label 'linux && docker'   // run on agents with these labels
  }
  stages { /* ... */ }
}
```

### Jobs / Pipelines
- **Freestyle jobs** — legacy, UI-configured. Avoid for anything nontrivial.
- **Pipeline jobs** — defined in a `Jenkinsfile` (code). Preferred.
- **Multibranch pipeline** — auto-discovers branches/PRs with a `Jenkinsfile` and creates a pipeline per branch.

---

## Declarative Pipelines

The modern, structured syntax. Lives in a `Jenkinsfile` at repo root.

```groovy
pipeline {
  agent any

  options {
    timeout(time: 30, unit: 'MINUTES')
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20'))
    timestamps()
  }

  environment {
    APP_NAME  = 'myapp'
    IMAGE     = "ghcr.io/acme/myapp"
    REGISTRY_CREDS = credentials('ghcr-credentials')  // sets USR/PSW vars
  }

  parameters {
    choice(name: 'ENVIRONMENT', choices: ['staging', 'production'], description: 'Deploy target')
    booleanParam(name: 'RUN_E2E', defaultValue: true, description: 'Run E2E tests')
  }

  triggers {
    pollSCM('H/5 * * * *')      // poll every ~5 min
    // cron('H 2 * * *')        // nightly
  }

  stages {
    stage('Checkout') {
      steps { checkout scm }
    }

    stage('Install & Lint') {
      steps {
        sh 'npm ci'
        sh 'npm run lint'
      }
    }

    stage('Test') {
      steps { sh 'npm test -- --ci' }
      post {
        always { junit 'reports/**/*.xml' }   // publish test results
      }
    }

    stage('Build image') {
      steps {
        sh "docker build -t ${IMAGE}:${GIT_COMMIT} ."
      }
    }

    stage('Push image') {
      when { branch 'main' }
      steps {
        sh '''
          echo "$REGISTRY_CREDS_PSW" | docker login ghcr.io -u "$REGISTRY_CREDS_USR" --password-stdin
          docker push ${IMAGE}:${GIT_COMMIT}
        '''
      }
    }

    stage('Deploy') {
      when { expression { params.ENVIRONMENT == 'production' } }
      steps {
        sh "kubectl set image deploy/${APP_NAME} ${APP_NAME}=${IMAGE}:${GIT_COMMIT}"
      }
    }

    stage('E2E') {
      when { expression { params.RUN_E2E } }
      steps { sh 'npm run e2e' }
    }
  }

  post {
    success { echo "Build ${env.BUILD_NUMBER} succeeded" }
    failure { echo 'Build failed — notify the team' }
    always  { cleanWs() }        // clean workspace
  }
}
```

### Key declarative sections
| Directive | Purpose |
| --- | --- |
| `agent` | Where the pipeline/stage runs |
| `environment` | Env vars (supports `credentials()`) |
| `parameters` | User-provided build inputs |
| `options` | Pipeline behavior (timeout, retention) |
| `triggers` | Automatic build triggers |
| `stages` / `stage` | Ordered units of work |
| `steps` | Commands within a stage |
| `when` | Conditional stage execution |
| `post` | Actions on build/stage outcome |

### Parallel stages
```groovy
stage('Quality') {
  parallel {
    stage('Unit')  { steps { sh 'npm test' } }
    stage('Lint')  { steps { sh 'npm run lint' } }
    stage('Types') { steps { sh 'npm run typecheck' } }
  }
}
```

### Matrix builds
```groovy
stage('Cross-version') {
  matrix {
    axes {
      axis { name 'NODE'; values '18', '20', '22' }
    }
    stages {
      stage('Test') {
        steps { sh "nvm use ${NODE} && npm test" }
      }
    }
  }
}
```

### Docker agents
```groovy
pipeline {
  agent {
    docker {
      image 'node:20'
      args '-v $HOME/.npm:/root/.npm'
    }
  }
  stages {
    stage('Build') { steps { sh 'npm ci && npm run build' } }
  }
}
```

---

## Scripted Pipelines

The original Groovy-based syntax — more flexible, more verbose. Use when declarative is too rigid.

```groovy
node('linux') {
  def image
  try {
    stage('Checkout') {
      checkout scm
    }
    stage('Build') {
      image = docker.build("ghcr.io/acme/myapp:${env.BUILD_NUMBER}")
    }
    stage('Test') {
      image.inside {
        sh 'npm test'
      }
    }
    stage('Push') {
      if (env.BRANCH_NAME == 'main') {
        docker.withRegistry('https://ghcr.io', 'ghcr-credentials') {
          image.push()
          image.push('latest')
        }
      }
    }
  } catch (err) {
    currentBuild.result = 'FAILURE'
    throw err
  } finally {
    cleanWs()
  }
}
```

**Declarative vs Scripted:** declarative is preferred — structured, validated, readable, with built-in `post`/`when`. Scripted offers full Groovy programmability for complex logic. You can drop into scripted inside declarative via a `script { }` block.

```groovy
steps {
  script {
    def branches = ['a', 'b', 'c']
    branches.each { b -> echo "Processing ${b}" }
  }
}
```

---

## Credentials Management

Never hardcode secrets. Store them in Jenkins **Credentials** (Manage Jenkins → Credentials) and reference by ID.

```groovy
// Username/password → creates VAR_USR and VAR_PSW
environment {
  DOCKER = credentials('docker-hub')
}

// Secret text, SSH keys, files via withCredentials
steps {
  withCredentials([
    string(credentialsId: 'api-token', variable: 'API_TOKEN'),
    usernamePassword(credentialsId: 'db', usernameVariable: 'DB_USER', passwordVariable: 'DB_PASS'),
    sshUserPrivateKey(credentialsId: 'deploy-key', keyFileVariable: 'SSH_KEY'),
    file(credentialsId: 'kubeconfig', variable: 'KUBECONFIG')
  ]) {
    sh 'deploy.sh'   // secrets available as env vars, masked in logs
  }
}
```

Credential types: Secret text, Username/password, SSH key, Secret file, Certificate. Jenkins masks credential values in console output automatically.

---

## Plugins

Plugins extend Jenkins. Manage via **Manage Jenkins → Plugins**.

Essential plugins:
- **Pipeline** (workflow-aggregator) — pipeline support.
- **Git / GitHub / GitLab** — SCM integration + webhooks.
- **Docker Pipeline** — build/run in Docker.
- **Kubernetes** — dynamic agents on K8s.
- **Credentials Binding** — inject secrets.
- **JUnit / HTML Publisher** — test/report visualization.
- **Blue Ocean** — modern pipeline UI.
- **Slack Notification** — alerts.

```groovy
// Slack notification example
post {
  failure {
    slackSend channel: '#ci', color: 'danger',
              message: "FAILED: ${env.JOB_NAME} #${env.BUILD_NUMBER}"
  }
}
```

---

## Shared Libraries

Reuse pipeline code across many repos. A shared library is a Git repo with a defined structure.

```
(root)
├── vars/
│   └── buildApp.groovy       # global function: buildApp()
├── src/
│   └── org/acme/Utils.groovy # classes
└── resources/
    └── templates/config.json
```

```groovy
// vars/buildApp.groovy
def call(Map config) {
  pipeline {
    agent any
    stages {
      stage('Build') {
        steps { sh "docker build -t ${config.image} ." }
      }
      stage('Test')  { steps { sh config.testCmd ?: 'make test' } }
    }
  }
}
```

Configure in Manage Jenkins → System → Global Pipeline Libraries, then use in any `Jenkinsfile`:
```groovy
@Library('my-shared-lib@main') _
buildApp(image: 'ghcr.io/acme/svc:1.0', testCmd: 'npm test')
```

---

## Best Practices

1. **Pipeline as code** — commit `Jenkinsfile`; avoid freestyle jobs.
2. **Don't build on the controller** — use agents; keep the controller lean and secure.
3. **Ephemeral agents** (Docker/K8s) for clean, reproducible builds.
4. **Store secrets in Credentials**, never in the Jenkinsfile or logs.
5. **Fail fast** — order cheap checks (lint, unit) before expensive ones (E2E, deploy).
6. **Set timeouts and `buildDiscarder`** to avoid stuck builds and disk bloat.
7. **Parallelize** independent stages.
8. **Use shared libraries** to DRY common logic.
9. **Publish artifacts and test reports** (`junit`, `archiveArtifacts`).
10. **Back up `$JENKINS_HOME`** and manage config as code (JCasC plugin).
11. **Idempotent deploy steps** and clean workspace (`cleanWs()`).

---

## Common Pitfalls

- **Running everything on the controller** → resource contention and security risk.
- **Secrets in `sh` echoed to logs** → use `--password-stdin`/`withCredentials`, avoid `set -x`.
- **Long-lived mutable agents** accumulate state → flaky builds.
- **No timeout** → a hung test blocks executors forever.
- **Groovy on the controller (CPS quirks)** — non-serializable objects in declarative; wrap in `@NonCPS` or use `sh`.
- **Not pinning plugin/agent tool versions** → surprise breakage.
- **Ignoring workspace cleanup** → disk fills up.

---

## Cheat Sheet

```groovy
// Common steps
sh 'command'                        bat 'windows-cmd'
echo 'message'                      checkout scm
stash / unstash 'name'              archiveArtifacts 'build/**'
junit 'reports/*.xml'               readFile / writeFile
withEnv(['FOO=bar']) { ... }        retry(3) { sh '...' }
timeout(time: 5, unit: 'MINUTES') { ... }
input message: 'Deploy to prod?'    // manual gate
error 'fail the build'              build job: 'other-job'

// Useful env vars
env.BUILD_NUMBER   env.JOB_NAME    env.WORKSPACE
env.GIT_COMMIT     env.BRANCH_NAME env.BUILD_URL
```

```bash
# Jenkins CLI
java -jar jenkins-cli.jar -s http://localhost:8080 list-jobs
java -jar jenkins-cli.jar -s http://localhost:8080 build my-job -f -v
```

---

## Interview Questions

**1. What is Jenkins and what problem does it solve?**
Jenkins is an open-source automation server for CI/CD. It automates building, testing, and deploying code on triggers (commits, schedules), catching integration issues early and enabling reliable, repeatable releases.

**2. Declarative vs scripted pipeline?**
Declarative uses a structured `pipeline { }` DSL — validated, readable, with built-in `when`/`post`/`options`. Scripted is imperative Groovy (`node { }`) offering full programmability but more verbosity and fewer guardrails. Declarative is recommended; drop into `script { }` for complex logic.

**3. What is a Jenkinsfile?**
A text file (committed to the repo) defining the pipeline as code. It versions the build/test/deploy process alongside the application, enabling review, history, and reproducibility.

**4. Explain the controller/agent architecture.**
The controller schedules jobs, serves the UI, and stores configuration. Agents execute the actual build work on separate machines. This distributes load, isolates environments, and keeps the controller secure and responsive.

**5. How do you manage secrets in Jenkins?**
Store them in the Credentials store (secret text, username/password, SSH keys, files) and reference by ID via `credentials()` or `withCredentials`. Jenkins injects them as masked env vars, so they never appear in logs or the Jenkinsfile.

**6. What is a multibranch pipeline?**
A project type that scans a repository, automatically creating and running a pipeline for each branch/PR that contains a `Jenkinsfile`. Branches are added/removed automatically.

**7. How do you run stages in parallel?**
Use a `parallel` block containing multiple nested stages, or `matrix` for combinatorial builds across axes (e.g., multiple language versions/OSes).

**8. What are shared libraries?**
Reusable Groovy code stored in a separate repo (`vars/`, `src/`, `resources/`) that pipelines import via `@Library`. They DRY up common steps across many repositories.

**9. How would you achieve zero-downtime deploys with Jenkins?**
Jenkins orchestrates the deploy — e.g., build/push an image, then trigger a rolling update (`kubectl set image`) or a blue-green/canary strategy, gating promotion behind health checks and an `input` approval step.

**10. What is the `post` section for?**
It defines actions based on build/stage outcome — `always`, `success`, `failure`, `unstable`, `changed`, `aborted`. Common uses: notifications, publishing reports, cleaning the workspace.

**11. How do you trigger builds automatically?**
Via SCM webhooks (GitHub/GitLab plugins) for push/PR events, `pollSCM` polling, `cron` schedules, upstream/downstream job triggers, or the REST API.

**12. How do you handle build agents dynamically?**
Use the Kubernetes or Docker plugin so each build spins up a fresh, ephemeral agent (pod/container) and tears it down afterward — clean, isolated, reproducible, and scalable.

**13. What causes flaky Jenkins builds and how do you fix them?**
Shared mutable agent state, external service dependencies, race conditions, and non-deterministic tests. Fixes: ephemeral agents, retries with backoff, service mocking/containers, and cleaning the workspace.

**14. What is JCasC?**
Jenkins Configuration as Code — a plugin that lets you define Jenkins' entire configuration in YAML, versioned in Git, making the controller reproducible and disaster-recoverable.

**15. How do you optimize slow Jenkins pipelines?**
Parallelize independent stages, cache dependencies, fail fast (cheap checks first), use faster/ephemeral agents, incremental/matrix builds, artifact stashing, and avoid unnecessary controller-side Groovy computation.
