# MarketMind — API Integration Registry

All external data integrations are cataloged in `server/src/integrations/registry.ts` and exposed via `GET /api/integrations/registry` (surfaced under **Settings → System Status**).

## Truthful Status Definitions

Each integration reports explicit boolean flags rather than inflating readiness:

| Stage / Status | Meaning |
| :--- | :--- |
| `registered` | Documented in the MarketMind registry |
| `configured` | Required environment credential exists |
| `implemented` | Server-side client/module code exists |
| `tested` | Live request verified against real upstream response |
| `integrated` | Output is actively consumed by a working UI/backend feature |
| `failed` | Most recent probe or runtime call returned an error |
| `disabled` | Deliberately disabled |

---

## 1. ScrapingDog Integrations (25 Endpoints)

Base URL: `https://api.scrapingdog.com` (server-side `SCRAPINGDOG_API_KEY`; embedded `scrapingdog_link` URLs are stripped before caching or returning responses).

### Financial & Search (10 + Account)
| ID | Path | Tested Live | Integrated Into | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `scrapingdog.account` | `/account` | Yes (200) | Settings > System Status | Quota & concurrency verification |
| `scrapingdog.general_scraper` | `/scrape` | Yes (200) | Market Overview, Explorer, Technical, Smart Money | NSE Bhavcopy, Bulk & Block CSVs |
| `scrapingdog.google_finance` | `/google_finance` | Yes (200) | Market Overview, Company Research, Technical (1D) | Parses price from `summary.price` (fixes ScrapingDog `extracted_price` truncation) |
| `scrapingdog.google_search` | `/google` | Yes (200) | Social Sentiment (`site:x.com`), AI Research | Public web & X post search |
| `scrapingdog.google_search_advance` | `/google` (`advance_search=true`) | No | — | Implemented in client |
| `scrapingdog.google_news` | `/google_news/v2` | No | — | Implemented in client |
| `scrapingdog.google_news_light` | `/google_light` | No | — | Requires endpoint path verification |
| `scrapingdog.google_news_search` | `/google_news` | Yes (200) | Market Overview, Company Research, News Intelligence | Deduplicated Indian equity news |
| `scrapingdog.google_trends` | `/google_trends` | Failed (400) | — | Probe returned HTTP 400; requires parameter fix |
| `scrapingdog.google_ai_overview` | `/google/ai_overview` | No | — | Implemented in client |
| `scrapingdog.google_ai_mode` | `/google/ai_mode` | No | — | Implemented in client |

### Social Intelligence (7)
| ID | Path | Tested Live | Integrated Into |
| :--- | :--- | :--- | :--- |
| `scrapingdog.x_post` | `/x/post` | No | — |
| `scrapingdog.x_profile` | `/x/profile` | No | — |
| `scrapingdog.youtube_search` | `/youtube/search` | Yes (200) | Social Sentiment, Company Research, Finfluencers |
| `scrapingdog.youtube_transcripts` | `/youtube/transcripts` | No | Finfluencer Inspector (on-demand) |
| `scrapingdog.youtube_comments` | `/youtube/comments` | No | — |
| `scrapingdog.youtube_channel` | `/youtube/channel` | No | — |
| `scrapingdog.youtube_video` | `/youtube/video` | No | — |

### Additional Company Research (7)
| ID | Path | Tested Live | Integrated Into |
| :--- | :--- | :--- | :--- |
| `scrapingdog.linkedin_jobs` | `/jobs` | No | — |
| `scrapingdog.linkedin_company` | `/profile` | No | — |
| `scrapingdog.google_jobs` | `/google_jobs` | No | — |
| `scrapingdog.google_patents` | `/google_patents` | No | — |
| `scrapingdog.google_patent_details` | `/google_patents/details` | No | — |
| `scrapingdog.bing_search` | `/bing/search` | Yes (200) | AI Research Analyst |
| `scrapingdog.brave_search` | `/brave/search` | Yes (200) | AI Research Analyst |

---

## 2. Exchange & AI Integrations (8)

- `nse.bhavcopy`, `nse.bulk_deals`, `nse.block_deals`, `nse.historical_ohlc` — **Tested & Integrated**
- `nse.corporate_announcements`, `bse.corporate_announcements`, `bse.financial_results` — **Registered (Pending implementation)**
- `llm.gemini` (`gemini-4-hydrogen`) — **Tested & Integrated** (`POST /api/research`)
