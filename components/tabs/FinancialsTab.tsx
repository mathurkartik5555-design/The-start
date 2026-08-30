'use client';

import React, { useState } from 'react';
import { CompanyAnalysis } from '@/lib/types';
import MetricCard from '@/components/ui/MetricCard';
import DisclosureSection from '@/components/ui/DisclosureSection';
import DetailedFinancialTable from '@/components/DetailedFinancialTable';
import FinancialWaterfallBridge from '@/components/charts/FinancialWaterfallBridge';
import InteractiveTrajectoryChart from '@/components/charts/InteractiveTrajectoryChart';
import { formatIndianCurrency, formatMultiplier, parseDelta } from '@/lib/formatters';
import {
  DollarSign,
  TrendingUp,
  ShieldAlert,
  BarChart4,
  Layers,
  Activity,
  ChevronDown,
} from 'lucide-react';

interface FinancialsTabProps {
  analysis: CompanyAnalysis;
}

export default function FinancialsTab({ analysis }: FinancialsTabProps) {
  const s2 = analysis.section2;
  const km = s2.keyMetrics;
  const [showChart, setShowChart] = useState(false);
  const [showBridge, setShowBridge] = useState(true);

  const revDelta = parseDelta(km.revenueGrowthYoY);
  const patDelta = parseDelta(km.patGrowthYoY);

  return (
    <div className="space-y-6">
      {/* 1. Core Financial Ratio Matrix */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3">
        <MetricCard
          label="Gross Revenue (LTM)"
          value={formatIndianCurrency(km.revenueLatest)}
          delta={revDelta}
          footnote="YoY Topline Growth"
        />
        <MetricCard
          label="Net Profit (PAT)"
          value={formatIndianCurrency(km.netProfitPAT)}
          delta={patDelta}
          footnote="Bottomline PAT YoY"
        />
        <MetricCard
          label="Operating EBITDA Margin"
          value={km.ebitdaMargin}
          footnote="Pricing Power & Cost Base"
        />
        <MetricCard
          label="Return on Capital (ROCE)"
          value={km.roce}
          subValue={`ROE: ${km.roe}`}
          footnote="Capital Allocation Efficiency"
        />
        <MetricCard
          label="Price-to-Earnings (P/E)"
          value={formatMultiplier(km.peRatio)}
          footnote="TTM Valuation Multiple"
        />
        <MetricCard
          label="Price-to-Book (P/B)"
          value={formatMultiplier(km.pbRatio)}
          footnote="Book Value Multiplier"
        />
        <MetricCard
          label="Debt to Equity"
          value={km.debtToEquity}
          footnote="Leverage & Solvency Risk"
        />
        <MetricCard
          label="Dividend Yield"
          value={km.dividendYield || '—'}
          footnote="Annual Cash Distribution"
        />
      </div>

      {/* 2. Visual P&L Waterfall Bridge (Revenue -> COGS -> GP -> EBITDA -> PAT -> FCFF) */}
      <FinancialWaterfallBridge analysis={analysis} />

      {/* 3. Detailed Income Statement & Cash Flow Waterfall Table */}
      <DetailedFinancialTable analysis={analysis} />

      {/* 4. Optional Medium Trend Visualizer (Collapsible) */}
      <div className="rounded-xl bg-[#121217] border border-zinc-800/60 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowChart(!showChart)}
          className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-zinc-800/30 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Multi-Year Visual Trend Trajectory (Revenue, PAT, Margins)
            </span>
          </div>
          <span className="text-xs text-zinc-400 font-mono flex items-center gap-1">
            <span>{showChart ? 'Hide Trend Chart' : 'Show Trend Chart'}</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showChart ? 'rotate-180' : ''}`} />
          </span>
        </button>
        {showChart && (
          <div className="p-4 border-t border-zinc-800/40">
            <InteractiveTrajectoryChart
              tickerSymbol={analysis.tickerSymbol}
              companyName={analysis.companyName}
            />
          </div>
        )}
      </div>

      {/* 5. Solvency, Balance Sheet & Quarterly Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Balance Sheet Strength */}
        <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Balance Sheet &amp; Solvency Strength
              </span>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {s2.balanceSheetStrength.length} Checks
            </span>
          </div>

          <div className="space-y-2">
            {s2.balanceSheetStrength.map((point, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs text-zinc-300">
                <span className="text-emerald-400 font-bold mt-0.5">•</span>
                <span className="leading-relaxed">{point}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Quarterly Highlights & Operational Insights */}
        <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
            <div className="flex items-center gap-2">
              <BarChart4 className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Quarterly Highlights &amp; Margin Trends
              </span>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {s2.quarterlyHighlights.length} Updates
            </span>
          </div>

          <div className="space-y-2">
            {s2.quarterlyHighlights.map((hl, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs text-zinc-300">
                <span className="text-emerald-400 font-bold mt-0.5">•</span>
                <span className="leading-relaxed">{hl}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 6. Comprehensive Financial Health Bullet Points */}
      <DisclosureSection
        title="Working Capital & Liquidity Audit"
        badge={`${s2.financialHealthBullets.length} Indicators`}
        icon={<Activity className="w-4 h-4 text-emerald-400" />}
        defaultOpen={true}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {s2.financialHealthBullets.map((bullet, idx) => (
            <div
              key={idx}
              className="p-3 rounded-lg bg-zinc-900/40 border border-zinc-800/40 text-xs text-zinc-300 flex items-start gap-2"
            >
              <span className="text-emerald-400 font-bold">•</span>
              <span className="leading-relaxed">{bullet}</span>
            </div>
          ))}
        </div>
      </DisclosureSection>
    </div>
  );
}
