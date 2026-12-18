'use client';

import React, { useMemo } from 'react';
import { CompanyAnalysis } from '@/lib/types';
import MetricCard from '@/components/ui/MetricCard';
import DisclosureSection from '@/components/ui/DisclosureSection';
import InteractiveTrajectoryChart, {
  TrajectoryDataPoint,
} from '@/components/charts/InteractiveTrajectoryChart';
import FinancialWaterfallBridge from '@/components/charts/FinancialWaterfallBridge';
import DetailedFinancialTable from '@/components/DetailedFinancialTable';
import { formatIndianCurrency, formatMultiplier, parseDelta } from '@/lib/formatters';
import { ShieldAlert, BarChart4, Activity } from 'lucide-react';

interface FinancialsTabProps {
  analysis: CompanyAnalysis;
}

function displayOrNA(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return 'N/A';
  const s = String(val).trim();
  if (!s || s === '—' || s === '-' || s.toUpperCase() === 'N/A') return 'N/A';
  return s;
}

function safeFormatMultiple(val: string | number | null | undefined): string {
  const clean = displayOrNA(val);
  if (clean === 'N/A' || /^(?:n\/?a|—|-)x$/i.test(clean)) return 'N/A';
  const formatted = formatMultiplier(clean);
  if (!formatted || formatted === '—' || /^(?:n\/?a|—|-)x$/i.test(formatted)) return 'N/A';
  return formatted;
}

function parseCrNum(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '—' || trimmed === '-' || /^n\/?a$/i.test(trimmed)) return null;
  const isParenNeg = /^\(.*\)$/.test(trimmed);
  const stripped = trimmed.replace(/[₹$,\s]/g, '').replace(/[()]/g, '');
  const m = stripped.match(/[+-]?\d+(?:\.\d+)?/);
  if (!m) return null;
  let num = parseFloat(m[0]);
  if (!Number.isFinite(num)) return null;
  if (isParenNeg && num > 0) num = -num;
  if (/\blakhs?\b/i.test(trimmed) && !/\bcr(?:ore)?s?\b/i.test(trimmed)) num /= 100;
  return num;
}

export default function FinancialsTab({ analysis }: FinancialsTabProps) {
  const s2 = analysis.section2 || ({} as CompanyAnalysis['section2']);
  const km = s2.keyMetrics || ({} as CompanyAnalysis['section2']['keyMetrics']);

  const revRaw = displayOrNA(km.revenueLatest);
  const patRaw = displayOrNA(km.netProfitPAT);
  const revDelta = parseDelta(displayOrNA(km.revenueGrowthYoY) === 'N/A' ? null : km.revenueGrowthYoY);
  const patDelta = parseDelta(displayOrNA(km.patGrowthYoY) === 'N/A' ? null : km.patGrowthYoY);

  const trajectoryPoints: TrajectoryDataPoint[] = useMemo(() => {
    const ds = s2.detailedStatement;
    if (!ds || !Array.isArray(ds.periods) || ds.periods.length === 0) {
      return [];
    }
    return ds.periods.map((period, idx) => {
      const rev = parseCrNum(ds.revenue?.values?.[idx]);
      const pat = parseCrNum(ds.pat?.values?.[idx]);
      const ebitda = parseCrNum(ds.ebitda?.values?.[idx]);
      const margin =
        rev !== null && rev > 0 && ebitda !== null
          ? Number(((ebitda / rev) * 100).toFixed(2))
          : null;
      return {
        period,
        revenue: rev,
        netProfit: pat,
        margin,
      };
    });
  }, [s2.detailedStatement]);

  const balanceSheetStrength = s2.balanceSheetStrength || [];
  const quarterlyHighlights = s2.quarterlyHighlights || [];
  const financialHealthBullets = s2.financialHealthBullets || [];

  return (
    <div className="space-y-6">
      {/* 1. Core Financial Ratio & Fundamentals Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MetricCard
          label="Gross Revenue (LTM)"
          value={revRaw === 'N/A' ? 'N/A' : formatIndianCurrency(revRaw)}
          delta={revDelta.text === '—' ? undefined : revDelta}
          footnote="Audited Topline Sales"
        />
        <MetricCard
          label="Net Profit (PAT)"
          value={patRaw === 'N/A' ? 'N/A' : formatIndianCurrency(patRaw)}
          delta={patDelta.text === '—' ? undefined : patDelta}
          footnote="Bottomline PAT"
        />
        <MetricCard
          label="Operating EBITDA Margin"
          value={displayOrNA(km.ebitdaMargin)}
          footnote="Operational Pricing Power"
        />
        <MetricCard
          label="Return on Capital (ROCE)"
          value={displayOrNA(km.roce)}
          subValue={`ROE: ${displayOrNA(km.roe)}`}
          footnote="Capital Allocation Efficiency"
        />
        <MetricCard
          label="Price-to-Earnings (P/E)"
          value={safeFormatMultiple(km.peRatio)}
          footnote="Market Multiple"
        />
        <MetricCard
          label="Price-to-Book (P/B)"
          value={safeFormatMultiple(km.pbRatio)}
          footnote="Book Value Ratio"
        />
        <MetricCard
          label="Debt to Equity"
          value={displayOrNA(km.debtToEquity)}
          footnote="Leverage & Solvency Risk"
        />
        <MetricCard
          label="Dividend Yield"
          value={displayOrNA(km.dividendYield)}
          footnote="Annual Cash Yield"
        />
      </div>

      {/* 2. Multi-Period Trajectory & P&L / Cash Flow Waterfall */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7">
          <InteractiveTrajectoryChart
            tickerSymbol={analysis.tickerSymbol}
            companyName={analysis.companyName}
            data={trajectoryPoints}
          />
        </div>
        <div className="xl:col-span-5">
          <FinancialWaterfallBridge analysis={analysis} />
        </div>
      </div>

      {/* 3. Detailed Multi-Year Financial Statement Table */}
      <DetailedFinancialTable analysis={analysis} />

      {/* 4. Solvency, Balance Sheet & Quarterly Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Balance sheet &amp; solvency health
              </span>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
              {balanceSheetStrength.length} factors
            </span>
          </div>

          {balanceSheetStrength.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Not disclosed in available filings.</p>
          ) : (
            <div className="space-y-3">
              {balanceSheetStrength.map((point, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] mt-1.5 flex-shrink-0" />
                  <span className="leading-relaxed">{point}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
            <div className="flex items-center gap-2">
              <BarChart4 className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Quarterly trajectory &amp; operational insights
              </span>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
              {quarterlyHighlights.length} updates
            </span>
          </div>

          {quarterlyHighlights.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Not disclosed in available filings.</p>
          ) : (
            <div className="space-y-3">
              {quarterlyHighlights.map((hl, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] mt-1.5 flex-shrink-0" />
                  <span className="leading-relaxed">{hl}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 5. Comprehensive Working Capital & Liquidity Audit */}
      <DisclosureSection
        title="Working capital & liquidity audit"
        badge={`${financialHealthBullets.length} indicators`}
        icon={<Activity className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />}
        defaultOpen={true}
      >
        {financialHealthBullets.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] pt-1">
            Not disclosed in available filings.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {financialHealthBullets.map((bullet, idx) => (
              <div
                key={idx}
                className="p-4 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] flex items-start gap-2.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] mt-1.5 flex-shrink-0" />
                <span className="leading-relaxed">{bullet}</span>
              </div>
            ))}
          </div>
        )}
      </DisclosureSection>
    </div>
  );
}
