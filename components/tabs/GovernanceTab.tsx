'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import DisclosureSection from '@/components/ui/DisclosureSection';
import {
  Briefcase,
  AlertTriangle,
  Compass,
  TrendingDown,
  TrendingUp,
  Building,
  ShieldCheck,
  CheckCircle2,
  Lock,
  Info,
} from 'lucide-react';

interface GovernanceTabProps {
  analysis: CompanyAnalysis;
}

function parseFirstNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '—' || trimmed === '-' || /^n\/?a$/i.test(trimmed)) return null;
  const isParenNegative = /^\(.*\)$/.test(trimmed);
  const stripped = trimmed.replace(/[₹$,\s]/g, '').replace(/[()]/g, '');
  const m = stripped.match(/[+-]?\d+(?:\.\d+)?/);
  if (!m) return null;
  let num = parseFloat(m[0]);
  if (!Number.isFinite(num)) return null;
  if (isParenNegative && num > 0) num = -num;
  return num;
}

function displayOrNA(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return 'N/A';
  const s = String(val).trim();
  if (!s || s === '—' || s === '-' || s.toUpperCase() === 'N/A') return 'N/A';
  return s;
}

export default function GovernanceTab({ analysis }: GovernanceTabProps) {
  const s2 = analysis.section2;
  const s3 = analysis.section3 || ({} as CompanyAnalysis['section3']);
  const s5 = analysis.section5 || ({} as CompanyAnalysis['section5']);
  const s7 = analysis.section7 || ({} as CompanyAnalysis['section7']);
  const km = s2?.keyMetrics;
  const ds = s2?.detailedStatement;

  const managementVision = s3.managementVision || [];
  const growthGuidance = s3.growthGuidance || [];
  const capexAndExpansionPlans = s3.capexAndExpansionPlans || [];
  const strategicPivots = s3.strategicPivots || [];
  const weaknesses = s5.weaknesses || [];
  const macroTailwinds = s7.macroTailwinds || [];
  const macroHeadwinds = s7.macroHeadwinds || [];

  // 1. Capital structure from Debt/Equity
  const deRaw = displayOrNA(km?.debtToEquity);
  const deNum = parseFirstNumber(deRaw);
  const isZeroDebt =
    deRaw.toLowerCase().includes('zero') || (deNum !== null && deNum === 0);

  let capitalStructureValue = 'N/A';
  let capitalStructureNote = 'Not disclosed in filing';
  let capitalStructureTone: 'positive' | 'neutral' | 'negative' = 'neutral';

  if (isZeroDebt) {
    capitalStructureValue = 'Zero / Minimal Debt';
    capitalStructureNote = 'Debt-free balance sheet';
    capitalStructureTone = 'positive';
  } else if (deNum !== null) {
    capitalStructureValue = `D/E: ${deRaw}`;
    if (deNum <= 0.5) {
      capitalStructureNote = 'Conservative leverage';
      capitalStructureTone = 'positive';
    } else if (deNum <= 1.2) {
      capitalStructureNote = 'Moderate leverage';
      capitalStructureTone = 'neutral';
    } else {
      capitalStructureNote = 'Elevated leverage';
      capitalStructureTone = 'negative';
    }
  }

  // 2. Cash conversion from detailedStatement (CFO / PAT) when available
  let cfoPatValue = 'Not disclosed';
  let cfoPatNote = 'Cash flow breakdown unavailable';
  let cfoPatTone: 'positive' | 'neutral' | 'negative' = 'neutral';

  if (ds?.cfo?.values?.length && ds?.pat?.values?.length) {
    const latestIdx = Math.min(ds.cfo.values.length, ds.pat.values.length) - 1;
    if (latestIdx >= 0) {
      const cfoNum = parseFirstNumber(ds.cfo.values[latestIdx]);
      const patNum = parseFirstNumber(ds.pat.values[latestIdx]);
      if (cfoNum !== null && patNum !== null && patNum > 0) {
        const ratioPct = (cfoNum / patNum) * 100;
        if (Number.isFinite(ratioPct)) {
          cfoPatValue = `${ratioPct.toFixed(0)}% CFO / PAT`;
          if (ratioPct >= 80) {
            cfoPatNote = 'Strong cash conversion';
            cfoPatTone = 'positive';
          } else if (ratioPct >= 50) {
            cfoPatNote = 'Moderate cash conversion';
            cfoPatTone = 'neutral';
          } else {
            cfoPatNote = 'Working-capital intensive';
            cfoPatTone = 'negative';
          }
        }
      }
    }
  } else if (ds?.cfo?.cashConversionRate) {
    const cleanedConv = displayOrNA(ds.cfo.cashConversionRate);
    if (cleanedConv !== 'N/A') {
      cfoPatValue = cleanedConv;
      cfoPatNote = 'Reported cash conversion';
      cfoPatTone = 'positive';
    }
  }

  // 3. Promoter pledging extracted strictly from disclosed balance-sheet / health text
  const filingCorpus = [
    ...(s2?.balanceSheetStrength || []),
    ...(s2?.financialHealthBullets || []),
  ].join(' ');
  const pledgedMatch = filingCorpus.match(/(\d+(?:\.\d+)?)\s*%\s*pledged/i);
  const pledgedPct = pledgedMatch ? parseFloat(pledgedMatch[1]) : null;
  const promoterPledgeValue =
    pledgedPct !== null && Number.isFinite(pledgedPct)
      ? `${pledgedPct.toFixed(2)}% encumbered`
      : 'Not disclosed in filing';
  const promoterPledgeNote =
    pledgedPct !== null && Number.isFinite(pledgedPct)
      ? pledgedPct === 0
        ? 'No promoter share pledge reported'
        : 'Monitor promoter share encumbrance'
      : 'Check BSE/NSE shareholding filing';
  const promoterPledgeTone: 'positive' | 'neutral' | 'negative' =
    pledgedPct === null
      ? 'neutral'
      : pledgedPct <= 1
      ? 'positive'
      : pledgedPct <= 15
      ? 'neutral'
      : 'negative';

  // 4. Capital return (ROCE / ROE)
  const roceRaw = displayOrNA(km?.roce);
  const roeRaw = displayOrNA(km?.roe);
  const roceNum = parseFirstNumber(roceRaw);
  const capitalReturnTone: 'positive' | 'neutral' | 'negative' =
    roceNum === null
      ? 'neutral'
      : roceNum >= 15
      ? 'positive'
      : roceNum >= 8
      ? 'neutral'
      : 'negative';

  // 5. Dynamic governance & solvency summary badge (never hardcoded AAA)
  let summaryBadgeText = 'Filing Coverage Partial';
  let summaryBadgeStyle =
    'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]';

  if (deNum !== null && roceNum !== null) {
    if (deNum <= 0.4 && roceNum >= 18) {
      summaryBadgeText = 'Low Leverage · High ROCE';
      summaryBadgeStyle =
        'bg-[var(--status-positive-bg)] text-[var(--status-positive)] border-[var(--status-positive-border)]';
    } else if (deNum <= 0.9 && roceNum >= 12) {
      summaryBadgeText = 'Balanced Capital Profile';
      summaryBadgeStyle =
        'bg-[var(--status-positive-bg)] text-[var(--status-positive)] border-[var(--status-positive-border)]';
    } else if (deNum > 1.2) {
      summaryBadgeText = 'Elevated Leverage Watch';
      summaryBadgeStyle =
        'bg-[var(--status-negative-bg)] text-[var(--status-negative)] border-[var(--status-negative-border)]';
    } else {
      summaryBadgeText = 'Standard Solvency Profile';
    }
  } else if (deNum !== null) {
    if (deNum <= 0.5) {
      summaryBadgeText = 'Low Leverage';
      summaryBadgeStyle =
        'bg-[var(--status-positive-bg)] text-[var(--status-positive)] border-[var(--status-positive-border)]';
    } else if (deNum <= 1.2) {
      summaryBadgeText = 'Moderate Leverage';
    } else {
      summaryBadgeText = 'Elevated Leverage';
      summaryBadgeStyle =
        'bg-[var(--status-negative-bg)] text-[var(--status-negative)] border-[var(--status-negative-border)]';
    }
  }

  const toneIconColor = (tone: 'positive' | 'neutral' | 'negative') =>
    tone === 'positive'
      ? 'text-[var(--status-positive)]'
      : tone === 'negative'
      ? 'text-[var(--status-negative)]'
      : 'text-[var(--text-muted)]';

  return (
    <div className="space-y-6">
      {/* Data-Driven Forensic Solvency & Governance Strip */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline-subtle)]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Forensic solvency &amp; capital allocation audit
            </span>
          </div>
          <span
            className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-medium border ${summaryBadgeStyle}`}
          >
            {summaryBadgeText}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] space-y-1">
            <span className="text-[11px] text-[var(--text-muted)] font-mono block">
              Capital structure
            </span>
            <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <CheckCircle2
                className={`w-3.5 h-3.5 shrink-0 ${toneIconColor(capitalStructureTone)}`}
                strokeWidth={1.6}
              />
              <span className="font-mono tabular-nums">{capitalStructureValue}</span>
            </div>
            <span className="text-[11px] text-[var(--text-secondary)] font-mono block">
              {capitalStructureNote}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] space-y-1">
            <span className="text-[11px] text-[var(--text-muted)] font-mono block">
              Cash conversion
            </span>
            <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Info
                className={`w-3.5 h-3.5 shrink-0 ${toneIconColor(cfoPatTone)}`}
                strokeWidth={1.6}
              />
              <span className="font-mono tabular-nums">{cfoPatValue}</span>
            </div>
            <span className="text-[11px] text-[var(--text-secondary)] font-mono block">
              {cfoPatNote}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] space-y-1">
            <span className="text-[11px] text-[var(--text-muted)] font-mono block">
              Promoter pledging
            </span>
            <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Lock
                className={`w-3.5 h-3.5 shrink-0 ${toneIconColor(promoterPledgeTone)}`}
                strokeWidth={1.6}
              />
              <span className="font-mono tabular-nums">{promoterPledgeValue}</span>
            </div>
            <span className="text-[11px] text-[var(--text-secondary)] font-mono block">
              {promoterPledgeNote}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] space-y-1">
            <span className="text-[11px] text-[var(--text-muted)] font-mono block">
              Capital return
            </span>
            <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <CheckCircle2
                className={`w-3.5 h-3.5 shrink-0 ${toneIconColor(capitalReturnTone)}`}
                strokeWidth={1.6}
              />
              <span className="font-mono tabular-nums">ROCE: {roceRaw}</span>
            </div>
            <span className="text-[11px] text-[var(--text-secondary)] font-mono block">
              ROE: {roeRaw}
            </span>
          </div>
        </div>
      </div>

      {/* Management Vision, Guidance & Capex Plans */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Management vision &amp; growth guidance
              </span>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
              {growthGuidance.length} guidance items
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <span className="text-[11px] font-medium text-[var(--text-secondary)] block mb-2">
                Strategic vision
              </span>
              {managementVision.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">Not disclosed in available filings.</p>
              ) : (
                <div className="space-y-2">
                  {managementVision.map((v, i) => (
                    <div
                      key={i}
                      className="text-xs text-[var(--text-secondary)] flex items-start gap-2"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] mt-1.5 flex-shrink-0" />
                      <span className="leading-relaxed">{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--border-hairline-subtle)]">
              <span className="text-[11px] font-medium text-[var(--text-secondary)] block mb-2">
                Medium-term growth outlook
              </span>
              {growthGuidance.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">Not disclosed in available filings.</p>
              ) : (
                <div className="space-y-2">
                  {growthGuidance.map((g, i) => (
                    <div
                      key={i}
                      className="text-xs text-[var(--text-secondary)] flex items-start gap-2"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] mt-1.5 flex-shrink-0" />
                      <span className="leading-relaxed">{g}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Capex Plans & Allocation */}
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Capital expenditure &amp; growth pipeline
              </span>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
              {capexAndExpansionPlans.length} projects
            </span>
          </div>

          <div className="space-y-3">
            {capexAndExpansionPlans.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Not disclosed in available filings.</p>
            ) : (
              <div className="space-y-2">
                {capexAndExpansionPlans.map((cp, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Capex initiative {i + 1}
                      </span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-[var(--border-hairline)]">
                        Disclosed
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{cp}</p>
                  </div>
                ))}
              </div>
            )}

            {strategicPivots.length > 0 && (
              <div className="pt-3 border-t border-[var(--border-hairline-subtle)]">
                <span className="text-[11px] font-medium text-[var(--text-secondary)] block mb-2">
                  Strategic pivots &amp; new ventures
                </span>
                <div className="flex flex-wrap gap-2">
                  {strategicPivots.map((nv, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 rounded-md text-xs bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]"
                    >
                      {nv}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Key Investment Risks & Vulnerabilities */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[var(--status-negative)]" strokeWidth={1.6} />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Downside risks, vulnerabilities &amp; forensic challenges
            </span>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[var(--status-negative-bg)] text-[var(--status-negative)] border border-[var(--status-negative-border)] tabular-nums">
            {weaknesses.length} risk factors
          </span>
        </div>

        {weaknesses.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">Not disclosed in available filings.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {weaknesses.map((w, i) => (
              <div
                key={i}
                className="p-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] hover:border-[var(--border-hairline-strong)] transition-[border-color] duration-150 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)] font-sans">
                    {w.title}
                  </span>
                  {w.riskCategory && (
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[var(--status-negative-bg)] text-[var(--status-negative)] border border-[var(--status-negative-border)]">
                      {w.riskCategory}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  {(w.bulletPoints || []).map((b, j) => (
                    <div
                      key={j}
                      className="text-xs text-[var(--text-secondary)] flex items-start gap-2"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-negative)] mt-1.5 flex-shrink-0" />
                      <span className="leading-relaxed">{b}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Macro Tailwinds & Headwinds Accordion */}
      <DisclosureSection
        title="Macroeconomic environment (tailwinds vs headwinds)"
        badge="External sensitivities"
        icon={<Building className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />}
        defaultOpen={true}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* Tailwinds */}
          <div className="p-4 rounded-lg bg-[var(--bg-surface)] border border-[var(--status-positive-border)] space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--status-positive)]">
              <TrendingUp className="w-4 h-4" strokeWidth={1.6} />
              <span>Industry tailwinds</span>
            </div>
            {macroTailwinds.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Not disclosed in available filings.</p>
            ) : (
              <div className="space-y-2">
                {macroTailwinds.map((tw, i) => (
                  <div
                    key={i}
                    className="text-xs text-[var(--text-secondary)] flex items-start gap-2"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-positive)] mt-1.5 flex-shrink-0" />
                    <span className="leading-relaxed">{tw}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Headwinds */}
          <div className="p-4 rounded-lg bg-[var(--bg-surface)] border border-[var(--status-negative-border)] space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--status-negative)]">
              <TrendingDown className="w-4 h-4" strokeWidth={1.6} />
              <span>Macro &amp; regulatory headwinds</span>
            </div>
            {macroHeadwinds.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Not disclosed in available filings.</p>
            ) : (
              <div className="space-y-2">
                {macroHeadwinds.map((hw, i) => (
                  <div
                    key={i}
                    className="text-xs text-[var(--text-secondary)] flex items-start gap-2"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-negative)] mt-1.5 flex-shrink-0" />
                    <span className="leading-relaxed">{hw}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DisclosureSection>
    </div>
  );
}
