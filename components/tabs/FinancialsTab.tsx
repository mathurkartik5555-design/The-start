'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import MetricCard from '@/components/ui/MetricCard';
import DisclosureSection from '@/components/ui/DisclosureSection';
import { formatIndianCurrency, formatMultiplier, parseDelta } from '@/lib/formatters';
import {
  TrendingUp,
  ShieldAlert,
  BarChart4,
  Activity,
  Percent,
  Coins,
  Scale,
  BadgeDollarSign,
} from 'lucide-react';

interface FinancialsTabProps {
  analysis: CompanyAnalysis;
}

export default function FinancialsTab({ analysis }: FinancialsTabProps) {
  const s2 = analysis.section2 || ({} as CompanyAnalysis['section2']);
  const km = s2.keyMetrics || ({} as CompanyAnalysis['section2']['keyMetrics']);

  const revDelta = parseDelta(km.revenueGrowthYoY);
  const patDelta = parseDelta(km.patGrowthYoY);

  return (
    <div className="space-y-6">
      {/* 1. Core Financial Ratio & Fundamentals Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3">
        <MetricCard
          label="Gross Revenue (LTM)"
          value={formatIndianCurrency(km.revenueLatest || '—')}
          delta={revDelta}
          footnote="Audited Topline Sales"
        />
        <MetricCard
          label="Net Profit (PAT)"
          value={formatIndianCurrency(km.netProfitPAT || '—')}
          delta={patDelta}
          footnote="Bottomline PAT"
        />
        <MetricCard
          label="Operating EBITDA Margin"
          value={km.ebitdaMargin || '—'}
          footnote="Operational Pricing Power"
        />
        <MetricCard
          label="Return on Capital (ROCE)"
          value={km.roce || '—'}
          subValue={`ROE: ${km.roe || '—'}`}
          footnote="Capital Allocation Efficiency"
        />
        <MetricCard
          label="Price-to-Earnings (P/E)"
          value={formatMultiplier(km.peRatio)}
          footnote="Market Multiple"
        />
        <MetricCard
          label="Price-to-Book (P/B)"
          value={formatMultiplier(km.pbRatio)}
          footnote="Book Value Ratio"
        />
        <MetricCard
          label="Debt to Equity"
          value={km.debtToEquity || '—'}
          footnote="Leverage & Solvency Risk"
        />
        <MetricCard
          label="Dividend Yield"
          value={km.dividendYield || '—'}
          footnote="Annual Cash Yield"
        />
      </div>

      {/* 2. Solvency, Balance Sheet & Quarterly Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Balance Sheet Strength */}
        <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Balance Sheet &amp; Solvency Health
              </span>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {s2.balanceSheetStrength?.length || 0} Factors
            </span>
          </div>

          <div className="space-y-2.5">
            {s2.balanceSheetStrength?.map((point, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-xs text-zinc-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 flex-shrink-0" />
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
                Quarterly Trajectory &amp; Operational Insights
              </span>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {s2.quarterlyHighlights?.length || 0} Updates
            </span>
          </div>

          <div className="space-y-2.5">
            {s2.quarterlyHighlights?.map((hl, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-xs text-zinc-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 flex-shrink-0" />
                <span className="leading-relaxed">{hl}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Comprehensive Financial Health Bullet Points */}
      <DisclosureSection
        title="Working Capital & Liquidity Audit"
        badge={`${s2.financialHealthBullets?.length || 0} Indicators`}
        icon={<Activity className="w-4 h-4 text-emerald-400" />}
        defaultOpen={true}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {s2.financialHealthBullets?.map((bullet, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-lg bg-zinc-900/40 border border-zinc-800/40 text-xs text-zinc-300 flex items-start gap-2.5"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 flex-shrink-0" />
              <span className="leading-relaxed">{bullet}</span>
            </div>
          ))}
        </div>
      </DisclosureSection>
    </div>
  );
}
