# ResolveDesk | IT Helpdesk & DevOps CI/CD

[![CI/CD Pipeline](https://github.com/Arunkrishna02/resolvedesk-devops-cicd/actions/workflows/main.yml/badge.svg?branch=main)](https://github.com/Arunkrishna02/resolvedesk-devops-cicd/actions/workflows/main.yml)
![Node.js 22](https://img.shields.io/badge/Node.js-22_LTS-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-333333?logo=express)
![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED?logo=docker&logoColor=white)
![Tests](https://img.shields.io/badge/Local_tests-22_passed-brightgreen)
[![Docker Hub](https://img.shields.io/badge/Docker_Hub-ResolveDesk-2496ED?logo=docker&logoColor=white)](https://hub.docker.com/r/arunkrishnas/resolvedesk)

**Elevate Labs — DevOps Internship | Task 1**  
**Automate Code Deployment Using CI/CD Pipeline (GitHub Actions)**  
Developer: **Arun Krishna S** · December 10, 2026

ResolveDesk is a lightweight, single-instance IT helpdesk application for managing support incidents. This project demonstrates the delivery lifecycle of a Node.js application, from local development and automated API testing to containerization, GitHub Actions, Docker Hub publishing and deployment on a RHEL virtual machine.

> CI/CD automates testing, image building, container readiness verification and image publishing. Deployment to the RHEL VM is a separate manual pull-and-run step; it is not an automated production rollout.

## Application preview

[Open the live ResolveDesk demo](https://arunkrishna02.github.io/resolvedesk-devops-cicd/). You can create and edit sample tickets in your browser. Refreshing the page restores the sample data.

![ResolveDesk dashboard with fictional tickets](screenshots/dashboard.webp)

| Ticket management | Service reports |
| --- | --- |
| ![Ticket queue](screenshots/tickets.webp) | ![Service reports](screenshots/reports.webp) |

The screenshots show the local application populated with ten fictional tickets. To try a session-only demo without starting the server, open `preview.html` in a browser.

## Features

- Create, view, update, assign and delete tickets with unique IDs and activity history.
- Filter tickets by status, category and priority; search and sort the queue.
- Dashboard with live statistics, resolution rate, priority distribution and ticket intake charts.
- Responsive interface with light and dark themes.
- REST API, input validation, health endpoint and persistent JSON storage.
- Automated integration tests using Jest and Supertest.
- Non-root Docker container, named volume and automated CI/CD workflow.

## Architecture

```mermaid
flowchart TD
    A[Developer / RHEL / VS Code] -->|git push to main| B[GitHub repository]
    B --> C[CI: npm ci and npm test]
    C -->|Tests pass| D[Build Docker image]
    D --> E[Start temporary container]
    E --> F[HTTP readiness check with retries]
    F -->|Healthy| G[Docker Hub: latest and commit SHA]
    G -->|Manual pull and run| H[RHEL VM: Docker container]
    I[Browser via SSH port forwarding] -->|Host port 3002 to container port 3000| H
    H --> J[Named volume: resolvedesk-data]
```

Application architecture: the browser uses HTML, CSS and vanilla JavaScript to call the Express REST API. The ticket service validates requests and serializes storage operations in one process. JSON writes use a temporary sibling file and rename it over the previous snapshot. The storage directory is mounted into the Docker container to preserve tickets across container replacement.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Node.js 22, Express 5 |
| Storage | JSON file, Docker named volume |
| Testing | Jest, Supertest |
| Version control | Git, GitHub |
| Containerization | Docker, Node.js 22 Debian slim image |
| Automation | GitHub Actions, Ubuntu hosted runner |
| Registry | Docker Hub |
| Deployment environment | RHEL 9 VM, VS Code Remote SSH |

## Quick start: run locally

Prerequisites: Git, Node.js 22 (22.9 or later within the 22 series) and npm.

```bash
git clone https://github.com/Arunkrishna02/resolvedesk-devops-cicd.git
cd resolvedesk-devops-cicd
npm ci
npm test
PORT=3001 SEED_DEMO=true DATA_DIR=./data/demo npm start
```

Open `http://localhost:3001` (forward port 3001 through SSH when using a remote VM). In another terminal:

```bash
curl --fail http://localhost:3001/health
curl --fail http://localhost:3001/api/stats
```

Expected health response: `{"status":"ok"}`. Demo seeding occurs only when the store does not exist. `PORT` defaults to 3000; `DATA_DIR` defaults to the project data directory. See `.env.example` for configuration. Do not expose the application to untrusted networks because it has no authentication.

## Docker deployment

### Option A — Pull the CI/CD image

```bash
docker pull arunkrishnas/resolvedesk:latest
docker volume create resolvedesk-data
docker run -d \
  --name resolvedesk \
  --restart unless-stopped \
  -p 127.0.0.1:3002:3000 \
  -e SEED_DEMO=true \
  -v resolvedesk-data:/app/data \
  arunkrishnas/resolvedesk:latest
```

### Option B — Build from source

```bash
docker build -t resolvedesk:1.0.0 .
```

Use the same `docker run` command as Option A, replacing the final image name with `resolvedesk:1.0.0`. Run only one instance using the volume at a time. If replacing an existing container named `resolvedesk`, stop and remove it first, but retain the volume.

### Verify the container

```bash
docker ps
docker logs resolvedesk
curl --fail http://127.0.0.1:3002/health
curl --fail http://127.0.0.1:3002/api/stats
docker inspect --format='{{.State.Health.Status}}' resolvedesk
docker exec resolvedesk id
docker exec resolvedesk ls -lh /app/data
```

Open `http://localhost:3002` through VS Code SSH port forwarding. Docker health status may initially be `starting`; check again once the configured health probe has run.

### Persistent storage and security

The named volume `resolvedesk-data` is mounted at `/app/data`. The application runs as the non-root `node` user (UID 1000). The observed ticket file has permission mode `600`. The Docker image excludes development dependencies and does not embed local runtime data. The host port is bound to loopback for local-only access.

The volume is retained when the container is removed with `docker rm`. Do not remove the volume during redeployment. Never attach two running instances to the same JSON store.

## GitHub Actions CI/CD

Workflow: [`.github/workflows/main.yml`](.github/workflows/main.yml)

The workflow triggers on pushes to `main` and supports manual execution (`workflow_dispatch`). The build/publish job depends on the test job (`needs: test`).

| Job | Steps |
| --- | --- |
| Continuous Integration | Checkout, setup Node.js 22, `npm ci`, `npm test` |
| Build and Publish Docker Image | Build and tag, start temporary container, check `/health`, authenticate, push tags, clean up |

The registry credentials are stored as GitHub Actions repository secrets (`DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`). The pipeline authenticates using `docker login --password-stdin`. No secret values are committed to source control.

Published tags:

- `arunkrishnas/resolvedesk:latest`
- `arunkrishnas/resolvedesk:62d17d0bfc0f7f457b7e5a93321ab59e4cde3957` (successful run #2)

Commit-specific tags help identify a release; image digests can be used for immutable references. The successful run logged the same digest for both tags: `sha256:c9926b474f6e786ebffd05882963c8f98643c484cf3ea2cdb320b4cd0579f92d`.

[Docker Hub tags](https://hub.docker.com/r/arunkrishnas/resolvedesk/tags) · [Successful workflow run #2](https://github.com/Arunkrishna02/resolvedesk-devops-cicd/actions/runs/48514502408)

![GitHub Actions successful second run](screenshots/pipeline-success.webp)

## Troubleshooting: container readiness race

The first workflow passed automated tests and built the image but failed its immediate HTTP health check with `curl: (56) Recv failure: Connection reset by peer`. The logs showed the request began roughly 0.16 seconds after the container ID was returned. The likely cause was the application not yet being ready to accept HTTP requests.

![Initial workflow failure](screenshots/pipeline-failure.webp)

The original `--retry-connrefused` configuration did not retry this connection reset. I updated the health check to use a bounded retry count and `--retry-all-errors`:

```bash
curl --fail --show-error \
  --retry 15 --retry-all-errors \
  --retry-delay 3 --max-time 5 \
  http://127.0.0.1:3000/health
```

The second workflow encountered the same initial error, retried after three seconds, received `{"status":"ok"}`, authenticated to Docker Hub and published both tags successfully.

| Workflow | Result | Duration |
| --- | --- | ---: |
| [Run #1](https://github.com/Arunkrishna02/resolvedesk-devops-cicd/actions/runs/48513167269) | Failed at readiness check | 33 s |
| [Run #2](https://github.com/Arunkrishna02/resolvedesk-devops-cicd/actions/runs/48514502408) | Successful | 41 s |

## Testing results

Local RHEL test run: **22 passed, 0 failed; 1 test suite; 3.239 seconds.** This is the test pass rate, not measured code coverage.

```text
Test Suites: 1 passed, 1 total
Tests:       22 passed, 22 total
Snapshots:   0 total
Time:        3.239 s
```

The integration suite verifies health and static assets, CRUD, validation, unique IDs, stats, search/filter/sort, persistence, concurrent requests, corrupt storage handling and opt-in demo data. The deliberate corrupt-storage test logs an error while still passing. Tests use isolated temporary storage.

## REST API

| Method | Endpoint | Success response |
| --- | --- | --- |
| GET | `/health` | 200, `{"status":"ok"}` (503 if storage unavailable) |
| GET | `/api/tickets` | 200, ticket array |
| GET | `/api/tickets/:id` | 200, ticket |
| POST | `/api/tickets` | 201, created ticket |
| PATCH | `/api/tickets/:id` | 200, updated ticket |
| DELETE | `/api/tickets/:id` | 204, no content |
| GET | `/api/stats` | 200, counts and resolution rate |

Creation requires `title` (max 160 characters), `requester` (100) and `description` (4000). Optional fields include `assignee` (100), status (`Open`, `In Progress`, `Resolved`), priority (`Low`, `Medium`, `High`, `Critical`) and category (`Hardware`, `Software`, `Network`, `Linux`, `Cloud`, `Security`, `Other`). IDs, timestamps and activity history are server-managed. PATCH accepts a nonempty subset of writable fields. Errors include 400, 404, 413, 415 and 500 as appropriate.

```bash
curl -i http://127.0.0.1:3002/api/tickets \
  -H 'Content-Type: application/json' \
  -d '{"title":"VPN disconnects","requester":"Demo User","description":"Disconnects after resume.","priority":"High","category":"Network"}'

curl 'http://127.0.0.1:3002/api/tickets?status=Open&sort=priority&order=desc'
```

List queries support `q`, `status`, `priority`, `category`, `assignee`, `sort` (`updatedAt`, `createdAt`, `priority`, `title`) and `order` (`asc`, `desc`). The statistics endpoint returns `total`, `byStatus`, `byPriority`, `byCategory` and `resolutionRate`.

## Project structure

```text
resolvedesk-devops-cicd/
├── .github/workflows/main.yml
├── app.js
├── server.js
├── routes/api.js
├── services/
│   ├── demo.js
│   ├── store.js
│   └── tickets.js
├── public/
├── tests/api.test.js
├── data/.gitkeep
├── screenshots/
├── docs/interview-questions.md
├── Dockerfile
├── .dockerignore
├── .gitignore
├── .env.example
├── package.json
├── package-lock.json
├── preview.html
└── README.md
```

## Learning outcomes

- AI-assisted application development with manual DevOps implementation and verification.
- Runtime compatibility troubleshooting and reproducible dependency installation.
- Container networking, named volumes, non-root execution and health checks.
- Git workflows, GitHub Actions job dependencies, secret management and image publishing.
- Troubleshooting real workflow logs and validating a readiness retry fix.

## Limitations and future improvements

This is a learning application, not a production ITSM service. It has no authentication, authorization or TLS. Use fictional data and trusted local access only. JSON storage is intended for one process; it is not a shared multi-instance database. Concurrent edits to the same fields use the most recent write. Future improvements include authentication, role-based access, database migration, TLS, immutable deployment references and a separately secured automated deployment stage.

## Interview preparation

[Eight task-specific interview questions and answers](docs/interview-questions.md)

---

**Arun Krishna S** · DevOps Internship Task 1 · [GitHub profile](https://github.com/Arunkrishna02)
