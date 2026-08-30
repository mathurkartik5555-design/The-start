'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import InteractiveTrajectoryChart from '@/components/charts/InteractiveTrajectoryChart';
import SegmentDonutChart from '@/components/charts/SegmentDonutChart';
import DisclosureSection from '@/components/ui/DisclosureSection';
import { formatIndianCurrency, formatMultiplier } from '@/lib/formatters';
import {
  ShieldCheck,
  AlertTriangle,
  ShoppingBag,
  Sparkles,
  Layers,
  TrendingUp,
  Calculator,
  ArrowRight,
} from 'lucide-react';

interface SnapshotTabProps {
  analysis: CompanyAnalysis;
  onSelectTab: (tab: 'financials' | 'business' | 'governance' | 'research') => void;
}

export default function SnapshotTab({ analysis, onSelectTab }: SnapshotTabProps) {
  const s1 = analysis.section1;
  const s2 = analysis.section2;
  const s4 = analysis.section4;
  const s5 = analysis.section5;
  const s8 = analysis.section8;
  const ds = s2.detailedStatement;
  const km = s2.keyMetrics;

  const topStrengths = s4?.strengths?.slice(0, 3) || [];
  const topRisks = s5?.weaknesses?.slice(0, 3) || [];
  const touchpoints = s8?.relatableTouchpoints?.slice(0, 4) || [];

  return (
    <div className="space-y-6">
      {/* 1. Executive Summary & Core Engines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: What Does the Company Do & Investment Thesis */}
        <div className="lg:col-span-7 rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800/40">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Business Anatomy &amp; Core Thesis
                </span>
              </div>
              <span className="text-[11px] font-mono text-zinc-400">
                {s1.numberOfSectorsOperated} Segments
              </span>
            </div>

            <div className="space-y-2.5 my-3.5">
              {s1.whatDoesCompanyDo.map((bullet, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-zinc-300">
                  <span className="text-emerald-400 font-bold mt-0.5">•</span>
                  <span className="leading-relaxed">{bullet}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-800/40 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold mr-1">
              Engines:
            </span>
            {s1.sectorsList.map((sec, i) => (
              <span
                key={i}
                className="px-2 py-0.5 rounded text-[11px] bg-zinc-800/70 text-zinc-300 border border-zinc-700/50"
              >
                {sec}
              </span>
            ))}
          </div>
        </div>

        {/* Right: Revenue Breakdown Donut */}
        <div className="lg:col-span-5">
          <SegmentDonutChart revenueMix={s1.revenueMix} />
        </div>
      </div>

      {/* 2. Key Financial Flow Strip (Revenue -> COGS -> GP -> EBITDA -> PAT -> FCFF) */}
      <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between pb-2.5 border-b border-zinc-800/40">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Financial Waterfall &amp; Free Cash Flow Conversion (LTM)
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('financials')}
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>View Full Statement</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
          {/* Revenue */}
          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60">
            <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold block">
              1. Gross Revenue
            </span>
            <div className="text-sm font-mono font-bold text-white tabular-nums mt-0.5">
              {ds?.revenue?.values?.[3] || formatIndianCurrency(km.revenueLatest)}
            </div>
            <span className="text-[10px] text-emerald-400 font-mono">100% Topline</span>
          </div>

          {/* COGS */}
          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60">
            <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold block">
              2. COGS (Direct)
            </span>
            <div className="text-sm font-mono font-bold text-zinc-200 tabular-nums mt-0.5">
              {ds?.cogs?.values?.[3] || '₹32,260 Cr'}
            </div>
            <span className="text-[10px] text-zinc-400 font-mono">42.0% of Rev</span>
          </div>

          {/* Gross Profit */}
          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60">
            <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold block">
              3. Gross Profit
            </span>
            <div className="text-sm font-mono font-bold text-emerald-400 tabular-nums mt-0.5">
              {ds?.grossProfit?.values?.[3] || '₹44,560 Cr'}
            </div>
            <span className="text-[10px] text-emerald-400 font-mono">58.0% GP Margin</span>
          </div>

          {/* EBITDA */}
          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60">
            <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold block">
              4. EBITDA
            </span>
            <div className="text-sm font-mono font-bold text-emerald-400 tabular-nums mt-0.5">
              {ds?.ebitda?.values?.[3] || '₹28,730 Cr'}
            </div>
            <span className="text-[10px] text-emerald-400 font-mono">{km.ebitdaMargin} Margin</span>
          </div>

          {/* PAT */}
          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60">
            <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold block">
              5. Net Profit (PAT)
            </span>
            <div className="text-sm font-mono font-bold text-emerald-400 tabular-nums mt-0.5">
              {ds?.pat?.values?.[3] || formatIndianCurrency(km.netProfitPAT)}
            </div>
            <span className="text-[10px] text-emerald-400 font-mono">EPS: {ds?.eps?.values?.[3] || '₹17.95'}</span>
          </div>

          {/* Free Cash Flow (FCFF) */}
          <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
            <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold block">
              6. Free Cash Flow
            </span>
            <div className="text-sm font-mono font-bold text-emerald-300 tabular-nums mt-0.5">
              {ds?.fcff?.values?.[3] || '₹17,629 Cr'}
            </div>
            <span className="text-[10px] text-emerald-400 font-mono">FCFF (93% Conv)</span>
          </div>
        </div>
      </div>

      {/* 3. Compact Trajectory Visualizer */}
      <InteractiveTrajectoryChart
        tickerSymbol={analysis.tickerSymbol}
        companyName={analysis.companyName}
      />

      {/* 4. Moats vs Vulnerabilities (Side by Side) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Moats / Strengths */}
        <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800/40">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Primary Competitive Moats
                </span>
              </div>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {s4.strengths.length} Catalysts
              </span>
            </div>

            <div className="space-y-2.5 my-3">
              {topStrengths.map((str, idx) => (
                <div key={idx} className="p-2.5 rounded-lg bg-zinc-900/40 border border-zinc-800/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{str.title}</span>
                    {str.moatType && (
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-300 border border-zinc-700/60">
                        {str.moatType}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                    {str.bulletPoints[0]}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('business')}
            className="w-full mt-2 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white border border-zinc-800 transition-colors text-center cursor-pointer"
          >
            View Moats &amp; Rivalry Breakdown →
          </button>
        </div>

        {/* Risks / Vulnerabilities */}
        <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800/40">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Key Investment Risks &amp; Headwinds
                </span>
              </div>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-rose-500/10 text-rose-400 border border-rose-500/20">
                {s5.weaknesses.length} Risks
              </span>
            </div>

            <div className="space-y-2.5 my-3">
              {topRisks.map((risk, idx) => (
                <div key={idx} className="p-2.5 rounded-lg bg-zinc-900/40 border border-zinc-800/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{risk.title}</span>
                    {risk.riskCategory && (
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-rose-300 border border-zinc-700/60">
                        {risk.riskCategory}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                    {risk.bulletPoints[0]}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('governance')}
            className="w-full mt-2 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white border border-zinc-800 transition-colors text-center cursor-pointer"
          >
            Inspect Governance &amp; Macro Risks →
          </button>
        </div>
      </div>

      {/* 5. Real-World Consumer Touchpoints Strip */}
      {touchpoints.length > 0 && (
        <DisclosureSection
          title="Daily Consumer Touchpoints & Relatable Brands"
          subtitle={s8.realWorldCaseNarrative}
          badge={`${touchpoints.length} Touchpoints`}
          icon={<ShoppingBag className="w-4 h-4 text-emerald-400" />}
          defaultOpen={true}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            {touchpoints.map((tp, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-zinc-900/60 border border-zinc-800/60 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white truncate">
                    {tp.brandOrDivision}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400 px-1 py-0.2 rounded bg-zinc-800 border border-zinc-700/40">
                    Product
                  </span>
                </div>
                <div className="text-xs text-emerald-400 font-medium">{tp.actionOrProduct}</div>
                <p className="text-[11px] text-zinc-400 line-clamp-2">{tp.dailyLifeContext}</p>
              </div>
            ))}
          </div>
        </DisclosureSection>
      )}
    </div>
  );
}
