# MarketMind — System Architecture

## 1. Architectural Style

MarketMind is structured as a **modular monolith** with strict separation between the React presentation tier (`client/`) and the Node.js/TypeScript API and data-orchestration tier (`server/`).

```
MarketMind/
├── client/                        # React 18 + TypeScript + Vite + Tailwind + shadcn/ui
│   └── src/
│       ├── components/ui/         # Reusable terminal UI primitives
│       ├── hooks/                 # Data-fetching & UI state hooks
│       ├── layouts/               # Institutional terminal shell & navigation
│       ├── pages/                 # Route views (Foundation, Registry, future modules)
│       ├── services/              # Axios client (never accesses third-party API keys)
│       ├── types/                 # Frontend API DTO contracts
│       └── utils/                 # Formatting and display helpers
├── server/                        # Node.js + Express + TypeScript + Mongoose + Zod
│   └── src/
│       ├── config/                # Zod env validation & MongoDB connection manager
│       ├── integrations/          # Centralized external data clients & API registry
│       │   ├── scrapingdog/       # Rate-limited, cached, retried ScrapingDog client
│       │   └── registry.ts        # Master integration inventory & readiness checks
│       ├── middleware/            # Request logging & sanitized error handler
│       ├── models/                # Mongoose schemas (api_logs in Phase 1)
│       ├── routes/                # Express REST routers (/api/health, /api/integrations)
│       ├── services/              # Cross-cutting infra (ICacheProvider / InMemoryTTLCache)
│       ├── utils/                 # Structured secret-redacting logger & typed errors
│       ├── app.ts                 # Express application factory
│       └── server.ts              # Process lifecycle & graceful shutdown
├── docs/                          # Architecture, API registry, DB schema & roadmap
├── .env.example                   # Environment template (secrets stay out of VCS)
└── package.json                   # Root workspace convenience scripts
```

Future domain modules (`stocks`, `finance`, `market`, `technical`, `smart-money`, `news`, `sentiment`, `alternative-data`, `influencers`, `risk`, `ai`) and downstream integrations (`nse`, `bse`, `youtube`, `llm`) will be added incrementally inside `server/src/modules/` and `server/src/integrations/` as their respective phases begin.

---

## 2. Core Data Flow & Security Boundaries

1. **Zero Secret Exposure**: All API credentials (`SCRAPINGDOG_API_KEY`, `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`) are loaded and validated exclusively in `server/src/config/env.ts`. The browser client communicates solely with `/api/*` endpoints.
2. **Outbound ScrapingDog Pipeline**:
   - **Validation**: Every request is validated against endpoint-specific Zod schemas before touching the network.
   - **Deterministic Cache**: Query parameters are sorted and normalized into deterministic cache keys (`scrapingdog:<endpointId>:<params>`). `ICacheProvider` currently uses a bounded `InMemoryTTLCache` (LRU + TTL) and is designed for a seamless Phase 3 Redis swap.
   - **Traffic Shaping**: `ScrapingDogRateLimiter` enforces bounded concurrency and requests-per-second pacing.
   - **Resilience**: Exponential backoff with jitter retries transient failures (`429`, `502`, `503`, `504`, `ECONNABORTED`, `ETIMEDOUT`, `ECONNRESET`, `ENOTFOUND`) while failing fast on validation or auth errors (`400`, `401`, `403`).
   - **Auditability & Credit Tracking**: Every live call and cache hit is recorded by `ScrapingDogCreditTracker` and persisted to MongoDB `api_logs` when a database connection is active, with `api_key` values stripped from URLs, logs, and errors.
   - **Provenance Preservation**: Responses return a normalized `ScrapingDogResponse<T>` envelope carrying `sourceUrl`, `retrievedAt`, `cached`, `latencyMs`, `estimatedCredits`, and `validationStatus`.

---

## 3. Key Architectural Decisions & Trade-offs

### Decision 1: Independent `client/` and `server/` Packages vs. npm Workspaces Hoisting
- **Choice**: Separate `package.json` and `node_modules` inside `client/` and `server/`, orchestrated by a thin root `package.json`.
- **Trade-off**: Slightly longer initial `npm install` across two directories, in exchange for zero dependency-hoisting conflicts between React 18/Vite/Tailwind tooling and Node.js ESM (`NodeNext`) backend packages, plus straightforward independent deployment of static frontend assets and backend containers. Reversible at any time.

### Decision 2: Non-Fatal Credential Readiness in Development Mode
- **Choice**: `server/src/config/env.ts` validates all types and formats eagerly via Zod, requires `MONGODB_URI`, `JWT_SECRET`, and `SCRAPINGDOG_API_KEY` strictly when `NODE_ENV=production`, and allows `development`/`test` startup without keys while throwing `MissingCredentialError` if a live external call is attempted without its key.
- **Trade-off**: Requires readiness checks on `/api/health` (implemented) so operators immediately see missing keys, while allowing local UI/unit-test verification and foundation development before live API credentials are provisioned.

### Decision 3: `ICacheProvider` Interface Ahead of Redis / BullMQ (Phase 3)
- **Choice**: Introduce `ICacheProvider` with `InMemoryTTLCache` (LRU + TTL) in Phase 1 instead of requiring Redis on day one.
- **Trade-off**: Cache is per-process until Phase 3 adds Redis (`ioredis`) and BullMQ workers, at which point `RedisCacheProvider` will plug into `ScrapingDogClient` without changing any caller signatures.

### Decision 4: Pre-Commitment Evaluation of KLineChart (Phase 5)
- **Choice**: Do not install or lock in `klinecharts` or `recharts` in Phase 1.
- **Trade-off**: Keeps the initial bundle minimal and avoids unverified assumptions about KLineChart's custom drawing tools, overlay persistence, and bulk-deal marker APIs until Phase 5 evaluation.

### Decision 5: Honest Endpoint Verification Statuses
- **Choice**: Track `validationStatus` (`tested_via_scraper`, `awaiting_live_validation`, `requires_endpoint_verification`, `planned`) directly in code (`endpoints.ts` and `registry.ts`) and emit runtime warnings when invoking unverified paths.
- **Trade-off**: Prevents silent reliance on unvalidated endpoint assumptions (such as `google_finance` OHLC coverage or Google Maps sub-routes) until live Phase 2 tests inspect real payloads.
