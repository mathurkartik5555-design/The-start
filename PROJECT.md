# Project: Financialist Sentiment Analysis & Social Intelligence Engine

## Architecture
- **Next.js 15 App Router Frontend**: React 19, Tailwind CSS v4, Lucide icons, Dark Terminal aesthetic (`#09090b`).
- **Workspace Navigation**: `components/SegmentedWorkspace.tsx` with 6-tab scrollspy system and `components/CommandPalette.tsx`.
- **Active Equity State**: Hoisted in `app/page.tsx` as `CompanyAnalysis`, linked to Indian equities database in `lib/stock-database.ts`.
- **Backend Service Layer**: `backend/services/last30days/` housing the skill scripts and modular Python libraries (`scripts/last30days.py`, `scripts/lib/`).
- **API Route**: `app/api/sentiment/route.ts` executing the Python skill with cross-platform executable resolution, timeout protection, stream separation (JSON on stdout), and graceful multi-tier fallbacks.
- **Testing Architecture**: Automated integration assertions in `scripts/test_sentiment_integration.ts` executed via `bun test` or Node test runner.
- **Dev Server**: Next.js development server running on localhost with HTTP 200 verification.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Backend Skill Files | Incorporate `last30days-skill` files under `backend/services/last30days/` | M1 | ORIGINAL_REQUEST §R2 |
| 2 | Python Subprocess Execution | Cross-platform Python resolver (`python` on Win32, `python3` on Unix) with argument array spawn | M1 | ORIGINAL_REQUEST §R2 |
| 3 | Indian Equity Disambiguation | Intelligent mapper resolving bare tickers (`TCS`, `HAL`, `RELIANCE`) to `${companyName} stock` | M1 | Survey Explorer 3 |
| 4 | Resilient API Route | `/api/sentiment` route with streaming JSON parse, 25s timeout, and unconfigured source fallbacks | M1 | ORIGINAL_REQUEST §R2 |
| 5 | Workspace Tab Integration | Add "Sentiment Analysis" (Section 06) to `SegmentedWorkspace.tsx` and `CommandPalette.tsx` | M2 | ORIGINAL_REQUEST §R1 |
| 6 | Auto-Sync Equity Linking | Automatically query sentiment analysis whenever active Indian equity changes in `app/page.tsx` | M2 | ORIGINAL_REQUEST §R1 |
| 7 | Multi-Platform 6-Source Grid | Render sentiment cards across Reddit, X, YouTube, Hacker News, Polymarket, and the Web | M2 | ORIGINAL_REQUEST §R1 |
| 8 | Sentiment Scorecard & Gauge | Composite sentiment index (0-100), net bullish/bearish ratio, and signal volume counter | M2 | Survey Explorer 3 |
| 9 | Thematic Catalysts & Citations | Key bullish/bearish theme clusters and filterable evidence feed with direct source URLs | M2 | Survey Spec Miner 2 |
| 10 | Automated Test Suite | Unit/integration tests asserting topic mapping, API contract, 6-source keys, and fallback behavior | M3 | ORIGINAL_REQUEST §R2 |
| 11 | Dev Server Accessibility | Ensure Next.js dev server starts without fatal errors and responds with HTTP 200 on localhost | M3 | ORIGINAL_REQUEST §R4 |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | Backend Service & API Integration | `backend/services/last30days/`, `lib/sentiment-mapper.ts`, `app/api/sentiment/route.ts` | none | DONE |
| 2 | Sentiment Analysis UI Section | `components/tabs/SentimentTab.tsx`, `components/SegmentedWorkspace.tsx`, `components/CommandPalette.tsx` | M1 | DONE |
| 3 | Automated Tests & Dev Server | `scripts/test_sentiment_integration.ts`, `package.json`, Dev Server launch & HTTP 200 verification | M1, M2 | DONE |

## Interface Contracts

### `lib/sentiment-mapper.ts` -> `/api/sentiment`
- `resolveEquityTopic(ticker: string, companyName?: string): { topic: string, companyName: string, ticker: string }`

### `/api/sentiment` API Contract
- Method: `GET /api/sentiment?ticker=RELIANCE&company=Reliance+Industries` or `POST /api/sentiment` `{ ticker, companyName }`
- Output:
```json
{
  "success": true,
  "ticker": "RELIANCE",
  "companyName": "Reliance Industries Ltd",
  "topic": "Reliance Industries Limited stock",
  "generatedAt": "2026-11-18T...",
  "overallScore": 72,
  "netSentiment": "Bullish",
  "signalCount": 42,
  "sources": {
    "reddit": { "status": "ok", "sentiment": "Bullish", "score": 75, "count": 12, "items": [] },
    "x": { "status": "ok", "sentiment": "Bullish", "score": 68, "count": 8, "items": [] },
    "youtube": { "status": "ok", "sentiment": "Neutral", "score": 55, "count": 5, "items": [] },
    "hackernews": { "status": "ok", "sentiment": "Bullish", "score": 80, "count": 6, "items": [] },
    "polymarket": { "status": "ok", "sentiment": "Neutral", "score": 50, "count": 2, "items": [] },
    "web": { "status": "ok", "sentiment": "Bullish", "score": 70, "count": 9, "items": [] }
  },
  "clusters": [],
  "items": []
}
```

### `SentimentTab.tsx` Component Props
- Props: `{ analysis: CompanyAnalysis | null }`
- Internal state: `sentimentData`, `loading`, `error`, `activeFilter`

## Code Layout
- `backend/services/last30days/`: skill files and scripts (`scripts/last30days.py`, `scripts/lib/`, `references/`, `SKILL.md`)
- `lib/sentiment-mapper.ts`: topic mapping & ticker disambiguation
- `app/api/sentiment/route.ts`: Next.js App Router handler for `/api/sentiment`
- `components/tabs/SentimentTab.tsx`: Sentiment Analysis UI tab component
- `components/SegmentedWorkspace.tsx`: Workspace navigation update
- `components/CommandPalette.tsx`: ⌘K navigation update
- `scripts/test_sentiment_integration.ts`: Automated test assertions
- `package.json`: Add test script
