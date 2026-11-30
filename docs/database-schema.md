# MarketMind — Database Schema Design (MongoDB / Mongoose)

All persistent collections are designed around **historical preservation**, **duplicate prevention**, **source attribution** (`sourceUrl`, `retrievedAt`, `publishedAt`), and **data freshness** checks.

Only `api_logs` (`server/src/models/apiLog.model.ts`) is instantiated as an active Mongoose model in Phase 1. The remaining collections below establish the schema blueprint for Phases 3–9.

---

## Core Design Rules

1. **Never overwrite historical series unnecessarily**: Daily prices, corporate disclosures, news items, and influencer predictions preserve historical snapshots.
2. **Idempotent ingestion**: Time-series and event collections enforce compound unique indexes (e.g., `(symbol, series, tradeDate)` for Bhavcopy OHLC).
3. **Provenance fields**: External documents carry `sourceUrl`, `sourceProvider`, `retrievedAt`, and `publishedAt` (when applicable).
4. **Corporate action awareness**: Unadjusted raw Bhavcopy prices are preserved alongside split/bonus adjustment factors so charts and historical backtests remain auditable.

---

## Planned Collections (20)

| # | Collection | Primary Key / Unique Indexes | Purpose & Key Fields |
| :--- | :--- | :--- | :--- |
| 1 | `users` | `email` (unique), `createdAt` | Auth accounts (`email`, `passwordHash`, `role`, `preferences`, `lastLoginAt`). |
| 2 | `stocks` | `symbol` (unique NSE), `isin` (unique sparse), `bseCode` | Master security directory (`symbol`, `companyName`, `series`, `sector`, `industry`, `exchange`, `isActive`). |
| 3 | `market_indices` | `(indexCode, tradeDate)` (unique) | NIFTY 50, SENSEX, sectoral indices (`open`, `high`, `low`, `close`, `changePct`, `retrievedAt`). |
| 4 | `historical_prices` | `(symbol, series, tradeDate)` (unique), `(tradeDate)` | Normalized NSE `sec_bhavdata_full` records (`prevClose`, `open`, `high`, `low`, `close`, `lastPrice`, `avgPrice`, `totalTradedQty`, `turnoverLacs`, `noOfTrades`, `deliveryQty`, `deliveryPct`, `adjustmentFactor`, `sourceUrl`, `retrievedAt`). |
| 5 | `financial_statements` | `(symbol, periodType, fiscalPeriodEnd, statementType)` (unique) | Quarterly & annual P&L, balance sheet, cash flow, ratios (`revenue`, `operatingProfit`, `netProfit`, `eps`, `roe`, `roce`, `debtToEquity`, `sourceUrl`, `retrievedAt`). |
| 6 | `corporate_announcements` | `(exchange, sourceAnnouncementId)` (unique) | NSE/BSE filings, corporate actions (splits, bonuses, dividends), governance flags (`symbol`, `category`, `headline`, `attachmentUrl`, `publishedAt`, `retrievedAt`). |
| 7 | `bulk_deals` | `(exchange, tradeDate, symbol, clientName, dealType, quantity, tradePrice)` (unique hash) | Smart Money bulk deal records (`buyerOrSeller`, `quantity`, `price`, `valueInr`, `sourceUrl`, `retrievedAt`). |
| 8 | `block_deals` | `(exchange, tradeDate, symbol, clientName, dealType, quantity, tradePrice)` (unique hash) | Institutional block deals synced with chart overlays. |
| 9 | `news_articles` | `canonicalUrlHash` (unique), `(symbol, publishedAt)` | Deduplicated company/market news (`title`, `sourceName`, `url`, `category`, `sentiment`, `publishedAt`, `retrievedAt`). |
| 10 | `social_posts` | `(platform, externalPostId)` (unique), `(symbol, postedAt)` | Public X / social discussions (`authorHandle`, `content`, `engagement`, `sentimentLabel`, `sourceUrl`, `postedAt`, `retrievedAt`). |
| 11 | `youtube_videos` | `videoId` (unique), `(symbol, publishedAt)` | Financial video metadata (`channelId`, `title`, `viewCount`, `likeCount`, `publishedAt`, `sourceUrl`, `retrievedAt`). |
| 12 | `video_transcripts` | `(videoId, language)` (unique) | Timestamped YouTube captions (`segments[]`, `fullText`, `sourceUrl`, `retrievedAt`). |
| 13 | `influencer_predictions` | `(sourcePlatform, sourceId, symbol, predictedAt)` | Extracted finfluencer calls (`influencerName`, `stance`, `targetPrice`, `horizonDays`, `entryPriceOnDate`, `outcomeStatus`, `evidenceQuote`, `sourceUrl`). |
| 14 | `company_profiles` | `symbol` (unique) | Rich overview, management, subsidiaries, IR URLs, competitor tickers (`updatedAt`, `sourceUrls`). |
| 15 | `alternative_data` | `(symbol, sourceType, snapshotDate, externalKey)` | Industry-scoped Google Maps, Amazon/Flipkart, LinkedIn/Google Jobs, Google Patents snapshots (`metrics`, `caveats`, `sourceUrl`, `retrievedAt`). |
| 16 | `research_reports` | `reportId` (unique), `(userId, symbol, createdAt)` | Structured AI analyst reports separating `verifiedFacts`, `calculatedMetrics`, `statisticalInterpretations`, `hypotheses`, `riskFlags`, and `citations`. |
| 17 | `watchlists` | `(userId, name)` (unique) | User stock watchlists (`symbols[]`, `notes`, `updatedAt`). |
| 18 | `portfolios` | `(userId, name)` (unique) | User holdings & cost basis (`positions[]`, `transactions[]`). |
| 19 | `alerts` | `(userId, symbol, status)` | Price, volume, delivery-spike, and bulk-deal alert rules & trigger logs. |
| 20 | `api_logs` | `(provider, endpointId, requestedAt)`, `(requestedAt)` | **Active in Phase 1**: Sanitized request audit trail, cache hits, latencies, error codes, and estimated ScrapingDog credits. |
