# ☁️ CloudShell Academy

> **Stop watching videos. Start doing.** Master DevOps, Cloud, and Infrastructure through an interactive, AI-powered laboratory environment.

![CloudShell Academy Banner](https://img.shields.io/badge/Platform-CloudShell_Academy-blue?style=for-the-badge&logo=icloud)
![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)

---

## ✨ Why CloudShell Academy?

In the world of DevOps, theory isn't enough. **CloudShell Academy** bridges the gap between learning and practice by providing instant, browser-based Linux environments for every lesson. Whether you're mastering the Linux filesystem, orchestrating Docker containers, or deploying to AWS, you do it all in a real shell.

### 🚀 Key Features

- **⚡ Instant Sandboxes**: Spin up isolated Docker containers in milliseconds. No local setup, no "it works on my machine" issues.
- **🤖 AI-Guided Mentorship**: Stuck on a complex command? Our built-in AI tutor analyzes your terminal state and provides surgical guidance.
- **🛠️ Hands-on Curriculum**: Real-world scenarios covering Linux, Git, Docker, AWS, Terraform, and GitHub Actions.
- **🏆 Gamified Learning**: Track your progress, earn achievements, and climb the global leaderboard.
- **💬 Vibrant Community**: Share insights, ask questions, and grow alongside fellow learners in our discussion forums.

---

## 🏗️ Architecture

CloudShell Academy is built for scale and performance:

- **Frontend**: Next.js 16 with Tailwind CSS for a sleek, responsive dark-mode first experience.
- **Backend**: Node.js and Prisma (PostgreSQL) managing users, progress, and course content.
- **Orchestrator**: A custom Docker-based engine that handles container lifecycle, resource limiting (CPU/RAM), and isolation.
- **Terminal Gateway**: A dedicated WebSocket server providing low-latency, real-time terminal interaction via `xterm.js`.
- **AI Engine**: Any OpenAI-compatible chat API (Groq, OpenRouter, Gemini, or a local Ollama); the tutor sees the student's recent terminal output.

---

## 🛠️ Quick Start (Local Development)

### Prerequisites
- Node.js 20.9+
- Docker (Running)
- PostgreSQL

### Installation

1. **Clone & Install**
   ```bash
   git clone https://github.com/your-repo/cloudshell-academy.git
   cd cloudshell-academy
   npm install
   ```

2. **Environment Setup**
   Create a `.env` file:
   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/cloudshell"
   DIRECT_URL="postgresql://user:password@localhost:5432/cloudshell"
   NEXTAUTH_URL="http://localhost:3000"
   NEXTAUTH_SECRET="your-secret"
   AI_BASE_URL="https://api.groq.com/openai/v1"   # any OpenAI-compatible API
   AI_API_KEY="your-key"
   AI_MODEL="openai/gpt-oss-120b"
   ```

3. **Database Setup**
   ```bash
   npx prisma migrate dev
   npm run sync        # Synchronizes local course content to DB
   npm run seed        # Creates the admin user (admin@devopsacademy.com / admin123 — change it)
   npm run build-labs  # Builds the lab image (labs/Dockerfile) every course except Docker runs in
   npm run pull-images # Downloads docker:dind and LocalStack for the Docker, AWS and Terraform courses
   ```

   `npm run stop` frees ports 3000 and 3005 if a dev server was left running.

4. **Launch**
   ```bash
   npm run dev
   ```
   *The platform will be available at `http://localhost:3000`.*

   `npm run dev` uses webpack on purpose: Turbopack runs PostCSS (Tailwind) in a pool of Node.js
   worker processes, and on Node 26 that pool grew to hundreds of processes and stalled the machine.

5. **Tests**
   ```bash
   npm test           # unit tests + every lesson's steps and MDX
   npm run test:labs  # proves new lessons' checks in a real lab (needs Docker and npm run build-labs)
   ```

### Writing lessons

Each lesson is an `.mdx` file whose frontmatter lists its `steps`. A step passes in one of two ways:

- `validationCommand`: a shell command run in the student's container; exit code 0 means done
  (`test -f logs/app.log`, `actionlint .github/workflows/test.yml`).
- `ranCommand`: for commands that change nothing (`ls`, `git log`, `docker ps`); passes once the student
  has run a command starting like this during the lesson, read from the lab's shell history.

An optional `setup` runs each time the lesson's lab starts and creates the files the lesson talks about;
it must be safe to run twice. `npm test` checks every lesson: steps, checks, and that the MDX compiles. For a new course, add a wrong and a right
answer per lesson to `scripts/prove-lesson-checks.mjs`; `npm run test:labs` then proves each check fails before
any work, fails on the wrong answer and passes on the right one. Courses are grouped into tracks in
`src/lib/courseCatalog.ts`.

### The AI tutor

The tutor talks to any OpenAI-compatible chat API, chosen with `AI_BASE_URL`, `AI_API_KEY` and `AI_MODEL`:

| Provider | `AI_BASE_URL` | Cost |
| --- | --- | --- |
| Groq | `https://api.groq.com/openai/v1` | Free tier with daily request limits |
| OpenRouter (models ending in `:free`) | `https://openrouter.ai/api/v1` | Free models with a small daily cap |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | Free tier in Google AI Studio |
| Ollama on your own machine | `http://localhost:11434/v1` (no key) | Free, uses your CPU/GPU |

Free-tier limits change often; check the provider's console. Setting only `GEMINI_API_KEY` still works.
With nothing set, the tutor answers that it is offline.

### Labs on Docker Cloud Sandboxes (optional)

Instead of Docker on your own server, labs can run on [Docker Cloud Sandboxes](https://docs.docker.com/ai/sandboxes/):
one small VM per student per course, created on demand, stopped automatically when idle (not billed while
stopped) and resumed with its files when the student returns.

1. Create a Docker personal access token with **Cloud Sandboxes access** and **Public Repo Read-only**.
2. In `.env`: `LAB_BACKEND="cloud"`, `DOCKER_SANDBOX_USER="<docker-id>"`, `DOCKER_SANDBOX_PAT="<token>"`
   (optional: `LAB_IDLE_MINUTES`, default 20).
3. `docker login`, then `npm run push-labs` to publish the lab image as `<docker-id>/cloudshell-lab:2` (x86_64).
4. `npx prisma migrate deploy` (adds the `CloudLab` table), then `npm run dev` as usual.

Without `LAB_BACKEND=cloud`, labs keep using local Docker.

### The Docker course

Its lab runs Docker inside Docker, which needs the [Sysbox](https://github.com/nestybox/sysbox) runtime on
the lab server (no `--privileged` containers). Install Sysbox and set `LAB_DIND_RUNTIME=sysbox-runc` in `.env`;
without it the Docker course's terminal shows an error explaining this instead of starting a broken lab.

---

## 🚢 Deployment (AWS)

CloudShell Academy is production-ready. We provide a `setup-server.sh` script to automate deployment on AWS Ubuntu instances, including:
- Automatic Docker & Node.js installation.
- Nginx Reverse Proxy with WebSocket support.
- DuckDNS Dynamic IP updates.
- PM2 process management.

---

## 🤝 Contributing

We love contributions! Whether it's adding new course modules, fixing bugs, or improving the AI tutor, feel free to open a PR.

---

## 📜 License

Distributed under the MIT License. See `LICENSE` for more information.

---

<p align="center">
  Built with ❤️ for the DevOps Community.
</p>
