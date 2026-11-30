# MarketMind — Development Roadmap

Development follows an incremental, verification-gated 9-phase workflow. Advanced modules are never started until foundational layers are tested and verified.

## Phase 1: Foundation (Current Phase — Completed & Verified)
- Monorepo scaffolding (`client/`, `server/`, `docs/`, root orchestration).
- Strict TypeScript configuration across frontend (`React 18`, `Vite`, `Tailwind`, `shadcn/ui`) and backend (`Express`, `Zod`, `Mongoose`).
- Server-only environment validation (`server/src/config/env.ts`) and `.env.example`.
- Centralized `ScrapingDogClient` (`server/src/integrations/scrapingdog/`) with Zod parameter validation, deterministic LRU/TTL caching, token-bucket + concurrency rate limiting, exponential backoff retries, secret-redacting logging, and credit tracking (`api_logs` model).
- Complete `API_INTEGRATION_REGISTRY` (`server/src/integrations/registry.ts`) and live System Foundation + Registry Explorer UI.

## Phase 2: ScrapingDog Engine Live Validation
- Provision `SCRAPINGDOG_API_KEY` and `MONGODB_URI` in `.env`.
- Run empirical validation scripts (stored cleanly outside frontend) for:
  - `RELIANCE:NSE` and `NIFTY_50:INDEXNSE` on `/google_finance` (confirming what fields exist vs. historical OHLC gaps).
  - `/google` and `/google` (`advance_search=true`).
  - `/google_news` and `/google_news/v2`.
  - `/google_trends`, `/google/ai_overview`, `/google/ai_mode`.
  - Verify exact paths/params for endpoints currently marked `requires_endpoint_verification`.
- Build response normalizers strictly from observed live JSON payloads.

## Phase 3: Market Data Engine & Background Jobs
- Integrate Redis + BullMQ workers for scheduled daily ingestion.
- Implement NSE `sec_bhavdata_full` CSV parser (trim headers/values, filter `EQ` series, handle missing `DELIV_QTY`/`DELIV_PER`, deduplicate `(symbol, date)`).
- Persist `stocks`, `historical_prices`, `market_indices`, `bulk_deals`, and `corporate_announcements` (corporate-action adjustments).
- Integrate BSE India announcement and disclosure scraping.

## Phase 4: Core Frontend (Market & Fundamentals)
- Module 1: Market Dashboard (NIFTY 50, SENSEX, gainers/losers, sector heat, unusual activity).
- Module 2: Stock Explorer (search by symbol/name/ISIN, comprehensive overview page).
- Module 3: Fundamental Analysis (revenue, margins, EPS, P/E, P/B, ROE, ROCE, debt/equity, cash flows with historical comparisons).

## Phase 5: Technical Intelligence
- Evaluate KLineChart capabilities (`klinecharts` overlay API, drawing tools, indicator extensibility) before final commitment.
- Module 4: Candlestick/line/volume charts, RSI, MACD, SMA, EMA, Bollinger Bands, algorithmic support/resistance, user trendlines & persisted drawings.

## Phase 6: Smart Money Intelligence
- Module 5: Bulk deals, block deals, buyer/seller attribution, delivery percentage anomalies, accumulation/distribution signals, and chart overlays linking deal markers to price candles.

## Phase 7: Research Intelligence (News, Social, Alternative Data, Finfluencers)
- Modules 6–9: Deduplicated news timeline & sentiment, X + YouTube sentiment, YouTube transcript-based finfluencer prediction tracking vs. actual subsequent NSE returns (zero fabricated history), and sector-aware alternative business intelligence (Google Maps, Amazon/Flipkart, LinkedIn/Google Jobs, Google Patents).

## Phase 8: AI Research Analyst & Risk Intelligence
- Modules 10–11: Evidence-backed risk flags (profitability, debt, cash flows, promoter pledging, auditor changes) and Gemini tool-orchestrated Research Analyst distinguishing verified facts, calculated metrics, statistical interpretations, and hypotheses with strict citations.

## Phase 9: Product Completion & Hardening
- Module 12: JWT + Bcrypt authentication, stock comparison, stock screener, watchlists, portfolios, price/unusual-activity alerts, report exports, performance tuning, and deployment readiness.
