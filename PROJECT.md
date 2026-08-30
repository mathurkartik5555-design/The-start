# Project: Financialist Institutional Equity Research Terminal Transformation

## Architecture
Financialist is a Next.js 15 (App Router) equity research web application for Indian listed equities (NSE / BSE).
The transformation upgrades the interface from a basic vertical-scroll website into an institutional-grade, Bloomberg/Linear-tier financial terminal.

### Key Architectural Pillars:
1. **Institutional Dark Obsidian Foundation**: Unified `#09090b` canvas and `#121217` card surfaces with hairline grid borders (`border-zinc-800/60`), muted sage green (`#34d399`) and soft coral (`#fb7185`) exclusively for financial deltas.
2. **Segmented 5-Tab Workspace & Progressive Disclosure**: Replaces 8-section vertical scroll with a 5-tab view controller (`Executive Snapshot`, `Financials & Valuation`, `Business & Moats`, `Governance & Risks`, `AI Research Terminal`) equipped with expandable deep-dive accordions.
3. **Hero KPI Header Strip & Tabular Typography**: Editorial header with 7 core financial metrics, monospace tabular numerals (`font-mono tabular-nums`), and standard Indian currency notation (`₹ Cr` / `₹ Lakh`).
4. **Custom Interactive SVG Visualizations**: Native React 19 SVG charts with hairline grids (`stroke-zinc-800/40`), linear opacity gradients, frosted glass tooltips (`backdrop-blur-md bg-zinc-900/90`), and smooth transitions.
5. **Floating Command Bar & Side-Over AI Copilot**: Global keyboard-driven Command Palette (`⌘K` / `Ctrl+K`) for ticker searching and action execution, paired with a contextual slide-over AI research drawer (`⌘J` / `Ctrl+J`) for side-by-side filing and fundamental analysis.

---

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Obsidian Dark Palette & Tokens | Unified deep dark palette (`#09090b` / `#121217`), hairline borders (`border-zinc-800/60`), custom scrollbars | M1 | R1 |
| 2 | Typography & Tabular Numerals | `Inter` + `JetBrains Mono`, `tabular-nums` formatting across metrics | M1 | R1, R3 |
| 3 | Indian Currency & Metric Formatters | `lib/formatters.ts` (`formatIndianCurrency`, `parseDelta`, `formatMultiplier`, `formatIndianNumber`) | M1 | R3 |
| 4 | Command Palette (`⌘K`) | Centered modal for stock search and quick action triggers with full keyboard navigation | M1 | R5 |
| 5 | Slide-Over AI Copilot Drawer (`⌘J`) | Contextual slide-over research drawer for side-by-side filing and fundamental analysis | M1 | R5 |
| 6 | Shimmer Skeleton Loaders | Structured transition skeletons for zero-latency feedback during search | M1 | R4 |
| 7 | Hero KPI Header Strip | Fixed 7-metric header (LTP, Day Change, Market Cap, P/E, ROCE, D/E, Div Yield) | M2 | R3 |
| 8 | 5-Tab Segmented Workspace Controller | High-end tab switcher organizing 8 fundamental sections without vertical scrolling | M2 | R2 |
| 9 | Progressive Disclosure Accordions | Reusable `DisclosureSection.tsx` component with count badges and smooth expansion | M2 | R2 |
| 10 | Elimination of Box-in-Box Nesting | Clean single-layer bento grids with hairline dividers across all sections | M2 | R1 |
| 11 | Executive Snapshot Tab | High-level investment thesis, solvency quick bar, top moats vs risks, touchpoints | M2 | R2 |
| 12 | Financials & Valuation Tab | Modernized 6-card tabular matrix, balance sheet solvency breakdown, quarterly performance | M2 | R2, R3 |
| 13 | AI Research Terminal Tab | In-tab grounded Q&A, query inspector, verified BSE/NSE primary citations, prompt chips | M2 | R2, R5 |
| 14 | Interactive SVG Charts | Custom React 19 SVG charts with hairline grids, subtle opacity gradients, and frosted glass tooltips | M3 | R4 |
| 15 | Business & Moats + Governance & Risks Tabs | Segment revenue donut chart, moat badges, peer benchmark matrix, macro analysis, capex deep-dives | M3 | R2, R4 |

---

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Design System, Formatters, Shell & Navigation Infrastructure | `app/globals.css`, `app/layout.tsx`, `lib/formatters.ts`, `components/CommandPalette.tsx`, `components/FloatingCopilotDrawer.tsx`, `components/AnalysisSkeleton.tsx`, `components/Navbar.tsx` | none | IN_PROGRESS |
| M2 | Hero KPI Strip, Segmented Workspace & Core Tabs | `components/HeroKpiStrip.tsx`, `components/SegmentedWorkspace.tsx`, `components/ui/DisclosureSection.tsx`, `components/tabs/SnapshotTab.tsx`, `components/tabs/FinancialsTab.tsx`, `components/tabs/ResearchTab.tsx`, `components/Section2Financials.tsx`, `components/CompanyQnAPanel.tsx` | M1 | PLANNED |
| M3 | Interactive Visualizations, Moats & Governance Tabs, Page Integration | `components/charts/*.tsx`, `components/tabs/BusinessTab.tsx`, `components/tabs/GovernanceTab.tsx`, Refactored Sections 1, 3, 4, 5, 6, 7, 8, `app/page.tsx` integration | M2 | PLANNED |
| M4 | Comprehensive E2E Verification & Adversarial Quality Audit | Build validation (`npm run build`), lint check (`npm run lint`), TypeScript validation (`npx tsc --noEmit`), full functional acceptance verification | M3 | PLANNED |

---

## Interface Contracts

### 1. Indian Currency & Metric Formatters (`lib/formatters.ts`)
```typescript
export function formatIndianCurrency(value: string | number | null | undefined, options?: { fallback?: string; showSymbol?: boolean }): string;
export function parseDelta(value: string | number | null | undefined): { text: string; isPositive: boolean; isNegative: boolean; isNeutral: boolean };
export function formatMultiplier(val: string | number | null | undefined): string;
export function formatIndianNumber(val: string | number | null | undefined): string;
```

### 2. Progressive Disclosure Accordion (`components/ui/DisclosureSection.tsx`)
```typescript
export interface DisclosureSectionProps {
  title: string;
  badge?: string | number;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}
```

### 3. Segmented Workspace Controller (`components/SegmentedWorkspace.tsx`)
```typescript
export type WorkspaceTab = 'snapshot' | 'financials' | 'business' | 'governance' | 'research';

export interface SegmentedWorkspaceProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  analysis: CompanyAnalysis;
  onSearchCompany: (ticker: string) => void;
  onOpenCopilot: () => void;
  onOpenSourcesModal: () => void;
}
```

### 4. Hero KPI Header Strip (`components/HeroKpiStrip.tsx`)
```typescript
export interface HeroKpiStripProps {
  analysis: CompanyAnalysis;
  onOpenComparison: () => void;
  onOpenWatchlist: () => void;
  onOpenCopilot: () => void;
}
```

---

## Code Layout
```
Financialist/
├── app/
│   ├── layout.tsx                    # Obsidian background & Google Fonts (Inter + JetBrains Mono)
│   ├── globals.css                   # Obsidian color tokens, hairline utilities, custom scrollbars
│   ├── page.tsx                      # Main Page: HeroKpiStrip + SegmentedWorkspace + Floating Drawers
│   └── api/
│       ├── analyze/route.ts          # Search Grounded Equity Analysis API
│       └── ask/route.ts              # Search Grounded Equity Q&A API
├── components/
│   ├── Navbar.tsx                    # Institutional Top Bar with ⌘K and ⌘J Triggers
│   ├── HeroKpiStrip.tsx              # 7-KPI Fixed Editorial Terminal Header
│   ├── SegmentedWorkspace.tsx        # 5-Tab Segmented Workspace View Controller
│   ├── CommandPalette.tsx            # Global ⌘K Quick Action & Ticker Search Modal
│   ├── FloatingCopilotDrawer.tsx     # Contextual ⌘J Slide-Over AI Terminal Drawer
│   ├── AnalysisSkeleton.tsx          # Shimmer Placeholder Skeleton for Fast Feedback
│   ├── CompanySearchBar.tsx          # Dark Obsidian Autocomplete Search Bar
│   ├── CompanyQnAPanel.tsx           # In-tab / Embedded AI Research Panel
│   ├── ui/
│   │   ├── DisclosureSection.tsx     # Hairline Progressive Disclosure Accordion
│   │   └── MetricCard.tsx            # Tabular Monospace Financial Card
│   ├── charts/
│   │   ├── InteractiveTrajectoryChart.tsx  # Revenue/PAT Multi-Quarter Trajectory Chart (SVG)
│   │   ├── SegmentDonutChart.tsx           # Segment Revenue Mix Donut Chart (SVG)
│   │   └── PeerBenchmarkChart.tsx          # Peer Valuation & Multiples Radar/Bar Chart (SVG)
│   ├── tabs/
│   │   ├── SnapshotTab.tsx           # Tab 1: Executive Snapshot
│   │   ├── FinancialsTab.tsx         # Tab 2: Financials & Valuation
│   │   ├── BusinessTab.tsx           # Tab 3: Business & Moats
│   │   ├── GovernanceTab.tsx         # Tab 4: Governance & Risks
│   │   └── ResearchTab.tsx           # Tab 5: AI Research Terminal
│   └── ... (Modals & Legacy Sections)
└── lib/
    ├── formatters.ts                 # Indian Currency & Number Formatting Utilities
    ├── types.ts                      # Data Interfaces & Tab Definitions
    ├── utils.ts                      # ClassName Merging & Core Helpers
    ├── initial-preset.ts             # Initial ITC Preset Analysis
    └── stock-database.ts             # Popular Indian Equities Registry
```
