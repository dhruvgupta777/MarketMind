# MarketMind

**AI-Powered Financial Intelligence & Stock Research Platform for Indian Equities**

MarketMind unifies traditional equity fundamentals, NSE/BSE market & delivery intelligence, Smart Money bulk/block deal tracking, technical charting, news/social sentiment, alternative business intelligence, and evidence-backed AI research orchestration inside an institutional-grade terminal UI.

---

## Current Status: Phase 1 — Foundation

Phase 1 establishes the verified TypeScript foundation, environment configuration, centralized ScrapingDog client infrastructure, API integration registry, documentation, and Phase 1 terminal shell.

### Workspace Structure

- `client/` — React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui primitives, React Router, Axios, Lucide React
- `server/` — Node.js, Express, TypeScript, Mongoose, Zod, Axios, Vitest
- `docs/` — Architecture, API integration registry, MongoDB schema blueprint, and 9-phase roadmap

See [Architecture](docs/architecture.md), [API Registry](docs/api-registry.md), [Database Schema](docs/database-schema.md), and [Development Roadmap](docs/development-roadmap.md).

---

## Environment Setup

Copy `.env.example` to `.env` in the repository root and configure credentials as needed:

```bash
cp .env.example .env
```

Key environment variables (server-only, never exposed to `client/`):
- `SCRAPINGDOG_API_KEY` — Required for live ScrapingDog calls (Phase 2+)
- `MONGODB_URI` — Required for persistent MongoDB storage (`api_logs`, market & research collections)
- `REDIS_URL` — Planned for Phase 3 BullMQ queues and distributed cache
- `JWT_SECRET` — Signs account sessions; use a random secret of at least 32 characters
- `JWT_EXPIRES_IN` — Account-session lifetime (for example `7d`, `12h`, or `30m`)
- `GEMINI_API_KEY` — Planned for Phase 8 AI Research Analyst orchestration

### Accounts and sign-in

MarketMind supports email/password account creation and sign-in. Accounts are stored in MongoDB;
passwords are stored as salted scrypt hashes, and signed sessions use an HttpOnly cookie. The
landing page remains public, while workspace pages and their API routes require a valid session.
Set both `MONGODB_URI` and a strong `JWT_SECRET` to enable account services. Email verification,
password reset, and social sign-in are not configured because this project has no email or OAuth
provider integration yet.

---

## Commands

Run from `c:\MARKETMIND`:

```bash
# Install dependencies for server and client
npm run install:all

# Run backend API server (http://localhost:5000)
npm run dev:server

# Run frontend terminal UI (http://localhost:5173)
npm run dev:client

# Type-check both workspaces
npm run typecheck

# Run backend foundation tests
npm run test

# Production build for both workspaces
npm run build
```

---

## Verification Endpoints (Phase 1)

- `GET /api/health` — Runtime health, MongoDB status, credential readiness matrix, and ScrapingDog cache/rate-limiter/credit telemetry
- `GET /api/integrations/registry` — Searchable catalog of ScrapingDog, NSE India, BSE India, Company IR, and LLM integrations
- `GET /api/integrations/scrapingdog/usage` — Session cache, rate-limiter, and estimated credit metrics
