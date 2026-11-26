# E2E Test Infra: Financialist Sentiment Analysis & Social Intelligence Engine

## Test Philosophy
- Opaque-box, requirement-driven. No dependency on implementation design.
- Methodology: Category-Partition + Boundary Value Analysis + Pairwise Combinatorial + Real-World Workloads.

## Feature Inventory
| # | Feature | Source (requirement) | Tier 1 | Tier 2 | Tier 3 |
|---|---------|---------------------|:------:|:------:|:------:|
| 1 | Backend Skill Files Present | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ |
| 2 | Python Subprocess Execution | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ |
| 3 | Indian Equity Disambiguation | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ |
| 4 | Resilient API Route (/api/sentiment) | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ |
| 5 | Workspace Tab UI Integration | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ |
| 6 | Auto-Sync on Equity Change | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ |
| 7 | Multi-Platform 6-Source Grid | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ |
| 8 | Sentiment Scorecard & Gauge | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ |
| 9 | Thematic Catalysts & Citations | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ |
| 10 | Automated Test Suite | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ |
| 11 | Dev Server Accessibility (HTTP 200) | ORIGINAL_REQUEST §R4 | 5 | 5 | ✓ |

## Test Architecture
- Test runner: `scripts/test_sentiment_integration.ts` and automated verifiers
- Invocation: `bun test scripts/test_sentiment_integration.ts` or `node --experimental-strip-types scripts/test_sentiment_integration.ts`
- Pass/fail semantics: Process exits with code 0 on 100% assertion pass; non-zero on failure
- Directory layout: `scripts/`, `tests/`

## Real-World Application Scenarios (Tier 4)
| # | Scenario | Features Exercised | Complexity |
|---|----------|--------------------|------------|
| 1 | Large-Cap Indian Tech Equity (TCS) sentiment research | F1, F2, F3, F4, F6, F7, F8, F9 | High |
| 2 | Large-Cap Conglomerate (RELIANCE) multi-platform radar | F1, F2, F3, F4, F6, F7, F8, F9 | High |
| 3 | Defense Sector PSU (HAL) disambiguation & social pulse | F1, F2, F3, F4, F6, F7, F8, F9 | High |
| 4 | Offline / Zero-Key Fallback Resilience simulation | F2, F4, F7, F10 | Medium |
| 5 | Workspace navigation ⌘K & scrollspy jump | F5, F6, F11 | Medium |

## Coverage Thresholds
- Tier 1: >=5 per feature
- Tier 2: >=5 per feature (boundary and error states)
- Tier 3: Pairwise coverage across major feature pairs
- Tier 4: >=5 realistic end-to-end application scenarios
