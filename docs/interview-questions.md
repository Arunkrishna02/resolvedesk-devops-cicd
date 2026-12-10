# ResolveDesk — Task 1 interview preparation

## 1. What is CI/CD?
Continuous Integration automatically integrates and tests changes. Continuous Delivery automates preparing and releasing validated artifacts. Continuous Deployment automatically rolls validated changes into a target environment. In ResolveDesk, GitHub Actions tests, builds, checks and publishes the Docker image; RHEL deployment is manual.

## 2. How do GitHub Actions work?
GitHub Actions executes workflows defined in YAML under `.github/workflows/`. Events such as a push to `main` trigger jobs. Each job runs on a runner and performs steps. My workflow tests the code before allowing the Docker publishing job to start.

## 3. What are runners?
A runner is the machine that executes workflow jobs. I used GitHub-hosted Ubuntu runners with Node.js 22 and Docker. Each job gets its own environment, so both jobs check out the source code.

## 4. Difference between jobs and steps?
A job is a group of steps scheduled on a runner. Steps are individual actions or commands executed in sequence within that job. My workflow has a test job and a build-and-push job, connected using `needs: test`.

## 5. How do you secure secrets in GitHub Actions?
Store credentials as repository or environment secrets and reference them only where required. I used `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`, a limited-scope Docker Hub access token, and `docker login --password-stdin`. Never commit or print tokens. Restrict workflow permissions, and rotate or revoke tokens when necessary.

## 6. How do you handle deployment errors?
Inspect the failed job and logs, identify the failing stage, reproduce if possible, correct the root cause, and rerun the workflow. My first workflow failed with curl exit code 56 after starting the container. I updated the readiness check to retry connection resets. The second run recovered after three seconds and published both tags. For deployment issues I would also inspect `docker ps`, `docker logs`, port mappings, health status, and use a known-good image digest for rollback if needed.

## 7. Explain the Docker build-push workflow.
Docker builds an image from the Dockerfile and locked dependencies. I tagged the image with `latest` and the Git commit SHA, started a test container, verified the `/health` API, authenticated to Docker Hub and pushed both tags. RHEL pulls the image and starts a container with a named volume for persistent data.

## 8. How can you test a CI/CD pipeline locally?
Run the same commands as the workflow: `npm ci`, `npm test`, `docker build`, `docker run`, and a health check using `curl`. Use an isolated test container and avoid writing to production data. A tool such as `act` can simulate some GitHub Actions jobs, but local execution does not perfectly reproduce GitHub-hosted runners or registry authentication.

## Short project explanation
I built and deployed ResolveDesk, an IT helpdesk ticket management application, for Elevate Labs DevOps Internship Task 1. It uses Node.js, Express and persistent JSON storage. I used AI assistance for application development, then implemented and verified the DevOps workflow on RHEL. All 22 local tests passed. I containerized the application, used a named Docker volume and non-root execution, and configured GitHub Actions to test, build, health-check and publish images to Docker Hub. I also troubleshot a container readiness error and verified the corrected workflow. Finally, I pulled the published image and deployed it on my RHEL VM.
