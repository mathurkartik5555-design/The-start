'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import SegmentDonutChart from '@/components/charts/SegmentDonutChart';
import DisclosureSection from '@/components/ui/DisclosureSection';
import { formatIndianCurrency, formatMultiplier, formatParentheses } from '@/lib/formatters';
import {
  ShieldCheck,
  AlertTriangle,
  ShoppingBag,
  ArrowRight,
  BarChart3,
  Building,
} from 'lucide-react';

interface SnapshotTabProps {
  analysis: CompanyAnalysis;
  onSelectTab: (tab: 'financials' | 'business' | 'governance' | 'research') => void;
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

export default function SnapshotTab({ analysis, onSelectTab }: SnapshotTabProps) {
  const s1 = analysis.section1;
  const s2 = analysis.section2;
  const s4 = analysis.section4;
  const s5 = analysis.section5;
  const s8 = analysis.section8;
  const km = s2?.keyMetrics;

  const whatDoesCompanyDo = s1?.whatDoesCompanyDo || [];
  const sectorsList = s1?.sectorsList || [];
  const topStrengths = s4?.strengths?.slice(0, 3) || [];
  const topRisks = s5?.weaknesses?.slice(0, 3) || [];
  const touchpoints = s8?.relatableTouchpoints?.slice(0, 4) || [];

  const revDisplay = displayOrNA(km?.revenueLatest);
  const patDisplay = displayOrNA(km?.netProfitPAT);

  return (
    <div className="space-y-6">
      {/* Executive Summary & Core Engines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline-subtle)]">
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Business anatomy &amp; core thesis
                </span>
              </div>
              <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                {s1?.numberOfSectorsOperated || sectorsList.length || 0} segments
              </span>
            </div>

            {whatDoesCompanyDo.length === 0 ? (
              <p className="py-6 text-xs text-[var(--text-muted)]">
                Not disclosed in available filings.
              </p>
            ) : (
              <div className="space-y-3 my-4">
                {whatDoesCompanyDo.map((bullet, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-[var(--text-secondary)]"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] mt-2 flex-shrink-0" />
                    <span className="leading-relaxed">{bullet}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline-subtle)] flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[var(--text-muted)] font-medium mr-1">
              Engines:
            </span>
            {sectorsList.length === 0 ? (
              <span className="text-[11px] text-[var(--text-muted)]">Not disclosed</span>
            ) : (
              sectorsList.map((sec, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 rounded-md text-[11px] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]"
                >
                  {sec}
                </span>
              ))
            )}
          </div>
        </div>

        {/* Right: Revenue Breakdown */}
        <div className="lg:col-span-5">
          <SegmentDonutChart revenueMix={s1?.revenueMix || []} />
        </div>
      </div>

      {/* Core Fundamentals Snapshot Strip */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Verified fundamentals &amp; solvency health
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('financials')}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline flex items-center gap-1 cursor-pointer transition-[transform,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
          >
            <span>View full financials</span>
            <ArrowRight className="w-3 h-3" strokeWidth={1.6} />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
          {/* Revenue */}
          <div className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)]">
            <span className="text-[11px] text-[var(--text-secondary)] font-medium block">
              Gross Revenue
            </span>
            <div className="text-sm font-mono font-semibold text-[var(--text-primary)] tabular-nums mt-1">
              {revDisplay === 'N/A' ? 'N/A' : formatParentheses(formatIndianCurrency(revDisplay))}
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              YoY: {displayOrNA(km?.revenueGrowthYoY)}
            </span>
          </div>

          {/* Net Profit */}
          <div className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)]">
            <span className="text-[11px] text-[var(--text-secondary)] font-medium block">
              Net Profit (PAT)
            </span>
            <div className="text-sm font-mono font-semibold text-[var(--status-positive)] tabular-nums mt-1">
              {patDisplay === 'N/A' ? 'N/A' : formatParentheses(formatIndianCurrency(patDisplay))}
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              YoY: {displayOrNA(km?.patGrowthYoY)}
            </span>
          </div>

          {/* Operating Margin */}
          <div className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)]">
            <span className="text-[11px] text-[var(--text-secondary)] font-medium block">
              EBITDA Margin
            </span>
            <div className="text-sm font-mono font-semibold text-[var(--text-primary)] tabular-nums mt-1">
              {displayOrNA(km?.ebitdaMargin)}
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-mono">Operating Margin</span>
          </div>

          {/* Return on Capital */}
          <div className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)]">
            <span className="text-[11px] text-[var(--text-secondary)] font-medium block">
              ROCE / ROE
            </span>
            <div className="text-sm font-mono font-semibold text-[var(--status-positive)] tabular-nums mt-1">
              {displayOrNA(km?.roce)}
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              ROE: {displayOrNA(km?.roe)}
            </span>
          </div>

          {/* Valuation Multiple */}
          <div className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)]">
            <span className="text-[11px] text-[var(--text-secondary)] font-medium block">
              P/E Ratio
            </span>
            <div className="text-sm font-mono font-semibold text-[var(--text-primary)] tabular-nums mt-1">
              {safeFormatMultiple(km?.peRatio)}
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              P/B: {safeFormatMultiple(km?.pbRatio)}
            </span>
          </div>

          {/* Debt to Equity */}
          <div className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)]">
            <span className="text-[11px] text-[var(--text-secondary)] font-medium block">
              Debt to Equity
            </span>
            <div className="text-sm font-mono font-semibold text-[var(--text-primary)] tabular-nums mt-1">
              {displayOrNA(km?.debtToEquity)}
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-mono">Solvency Leverage</span>
          </div>
        </div>
      </div>

      {/* Moats vs Vulnerabilities (Side by Side) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Moats / Strengths */}
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline-subtle)]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--status-positive)]" strokeWidth={1.6} />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Primary competitive moats
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)] tabular-nums">
                {s4?.strengths?.length || 0} moats
              </span>
            </div>

            {topStrengths.length === 0 ? (
              <p className="py-6 text-xs text-[var(--text-muted)]">
                Not disclosed in available filings.
              </p>
            ) : (
              <div className="space-y-3 my-4">
                {topStrengths.map((str, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {str.title}
                      </span>
                      {str.moatType && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                          {str.moatType}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                      {str.bulletPoints?.[0]}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('business')}
            className="w-full mt-2 py-2 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] text-center cursor-pointer"
          >
            View moats &amp; rivalry breakdown →
          </button>
        </div>

        {/* Risks / Vulnerabilities */}
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline-subtle)]">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--status-negative)]" strokeWidth={1.6} />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Key investment risks &amp; headwinds
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)] tabular-nums">
                {s5?.weaknesses?.length || 0} risks
              </span>
            </div>

            {topRisks.length === 0 ? (
              <p className="py-6 text-xs text-[var(--text-muted)]">
                Not disclosed in available filings.
              </p>
            ) : (
              <div className="space-y-3 my-4">
                {topRisks.map((risk, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {risk.title}
                      </span>
                      {risk.riskCategory && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[var(--status-negative-bg)] text-[var(--status-negative)] border border-[var(--status-negative-border)]">
                          {risk.riskCategory}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                      {risk.bulletPoints?.[0]}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('governance')}
            className="w-full mt-2 py-2 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] text-center cursor-pointer"
          >
            Inspect governance &amp; macro risks →
          </button>
        </div>
      </div>

      {/* Real-World Consumer Touchpoints Strip */}
      {touchpoints.length > 0 && (
        <DisclosureSection
          title="Daily consumer touchpoints & relatable brands"
          subtitle={s8?.realWorldCaseNarrative}
          badge={`${touchpoints.length} touchpoints`}
          icon={<ShoppingBag className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />}
          defaultOpen={true}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            {touchpoints.map((tp, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {tp.brandOrDivision}
                  </span>
                  <span className="text-[11px] font-mono text-[var(--text-muted)] px-1.5 py-0.5 rounded-md bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)]">
                    Product
                  </span>
                </div>
                <div className="text-xs text-[var(--text-secondary)] font-medium">
                  {tp.actionOrProduct}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                  {tp.dailyLifeContext}
                </p>
              </div>
            ))}
          </div>
        </DisclosureSection>
      )}
    </div>
  );
}
