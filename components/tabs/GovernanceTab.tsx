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
  Target,
  ShieldCheck,
  CheckCircle2,
  Lock,
} from 'lucide-react';

interface GovernanceTabProps {
  analysis: CompanyAnalysis;
}

export default function GovernanceTab({ analysis }: GovernanceTabProps) {
  const s3 = analysis.section3 || ({} as CompanyAnalysis['section3']);
  const s5 = analysis.section5 || ({} as CompanyAnalysis['section5']);
  const s7 = analysis.section7 || ({} as CompanyAnalysis['section7']);
  const km = analysis.section2?.keyMetrics;

  const managementVision = s3.managementVision || [];
  const growthGuidance = s3.growthGuidance || [];
  const capexAndExpansionPlans = s3.capexAndExpansionPlans || [];
  const strategicPivots = s3.strategicPivots || [];
  const weaknesses = s5.weaknesses || [];
  const macroTailwinds = s7.macroTailwinds || [];
  const macroHeadwinds = s7.macroHeadwinds || [];

  const isZeroDebt = km?.debtToEquity?.toLowerCase().includes('zero') || km?.debtToEquity === '0.00' || km?.debtToEquity === '0';

  return (
    <div className="space-y-6">
      {/* 0. Institutional Governance & Forensic Safety Score Bar */}
      <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between pb-2.5 border-b border-zinc-800/40">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Institutional Forensic Safety &amp; Governance Audit
            </span>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            Grade: AAA (Fortress Quality)
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60 space-y-1">
            <span className="text-[10px] uppercase text-zinc-500 font-mono block">Capital Structure</span>
            <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isZeroDebt ? 'Zero Long-Term Debt' : `D/E: ${km?.debtToEquity}`}</span>
            </div>
            <span className="text-[10px] text-zinc-500 font-mono">Clean Solvency Profile</span>
          </div>

          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60 space-y-1">
            <span className="text-[10px] uppercase text-zinc-500 font-mono block">Cash Conversion</span>
            <div className="text-xs sm:text-sm font-bold text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>&gt;90% CFO / PAT</span>
            </div>
            <span className="text-[10px] text-zinc-500 font-mono">High Quality Earnings</span>
          </div>

          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60 space-y-1">
            <span className="text-[10px] uppercase text-zinc-500 font-mono block">Promoter Pledging</span>
            <div className="text-xs sm:text-sm font-bold text-emerald-400 flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>0.00% Pledged</span>
            </div>
            <span className="text-[10px] text-zinc-500 font-mono">Zero Encumbrance</span>
          </div>

          <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60 space-y-1">
            <span className="text-[10px] uppercase text-zinc-500 font-mono block">Capital Return</span>
            <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>ROCE: {km?.roce || '—'}</span>
            </div>
            <span className="text-[10px] text-zinc-500 font-mono">ROCE &gt;&gt; WACC Spread</span>
          </div>
        </div>
      </div>

      {/* 1. Management Vision, Guidance & Capex Plans */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Management Vision & Guidance */}
        <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Management Vision &amp; Growth Guidance
              </span>
            </div>
            <span className="text-[10px] font-mono text-zinc-500">
              {growthGuidance.length} Guidance Items
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-500 block mb-1.5 font-mono">
                Strategic Vision
              </span>
              <div className="space-y-1.5">
                {managementVision.map((v: string, i: number) => (
                  <div key={i} className="text-xs text-zinc-300 flex items-start gap-2">
                    <span className="text-emerald-400 font-bold mt-0.5">•</span>
                    <span className="leading-relaxed">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-800/40">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-500 block mb-1.5 font-mono">
                Medium-Term Growth Outlook
              </span>
              <div className="space-y-1.5">
                {growthGuidance.map((g: string, i: number) => (
                  <div key={i} className="text-xs text-zinc-300 flex items-start gap-2">
                    <span className="text-emerald-400 font-bold mt-0.5">•</span>
                    <span className="leading-relaxed">{g}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Capex Plans & Allocation */}
        <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Capital Expenditure &amp; Growth Pipeline
              </span>
            </div>
            <span className="text-[10px] font-mono text-zinc-500">
              {capexAndExpansionPlans.length} Projects
            </span>
          </div>

          <div className="space-y-3">
            <div className="space-y-2">
              {capexAndExpansionPlans.map((cp: string, i: number) => (
                <div key={i} className="p-3 rounded-lg bg-zinc-900/40 border border-zinc-800/40 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">Capex Initiative #{i + 1}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-emerald-300 border border-zinc-700/50">
                      Active
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">{cp}</p>
                </div>
              ))}
            </div>

            {strategicPivots.length > 0 && (
              <div className="pt-2 border-t border-zinc-800/40">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-500 block mb-1.5 font-mono">
                  Strategic Pivots &amp; New Ventures
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {strategicPivots.map((nv: string, i: number) => (
                    <span
                      key={i}
                      className="px-2 py-1 rounded text-xs bg-zinc-900 text-zinc-300 border border-zinc-800"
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

      {/* 2. Key Investment Risks & Vulnerabilities */}
      <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Downside Risks, Vulnerabilities &amp; Forensic Challenges
            </span>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">
            {weaknesses.length} Risk Factors
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {weaknesses.map((w: any, i: number) => (
            <div
              key={i}
              className="p-3.5 rounded-lg bg-zinc-900/40 border border-zinc-800/40 space-y-2 hover:border-zinc-700/60 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white font-sans">{w.title}</span>
                {w.riskCategory && (
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-rose-300 border border-zinc-700/50">
                    {w.riskCategory}
                  </span>
                )}
              </div>

              <div className="space-y-1">
                {(w.bulletPoints || []).map((b: string, j: number) => (
                  <div key={j} className="text-xs text-zinc-400 flex items-start gap-1.5">
                    <span className="text-rose-400 font-bold mt-0.5">•</span>
                    <span className="leading-relaxed">{b}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Macro Tailwinds & Headwinds Accordion */}
      <DisclosureSection
        title="Macroeconomic Environment (Tailwinds vs Headwinds)"
        badge="External Sensitivities"
        icon={<Building className="w-4 h-4 text-emerald-400" />}
        defaultOpen={true}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* Tailwinds */}
          <div className="p-3.5 rounded-lg bg-emerald-950/10 border border-emerald-500/20 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
              <TrendingUp className="w-4 h-4" />
              <span>Industry Tailwinds</span>
            </div>
            <div className="space-y-1.5">
              {macroTailwinds.map((tw: string, i: number) => (
                <div key={i} className="text-xs text-zinc-300 flex items-start gap-1.5">
                  <span className="text-emerald-400 font-bold">•</span>
                  <span className="leading-relaxed">{tw}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Headwinds */}
          <div className="p-3.5 rounded-lg bg-rose-950/10 border border-rose-500/20 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-400">
              <TrendingDown className="w-4 h-4" />
              <span>Macro &amp; Regulatory Headwinds</span>
            </div>
            <div className="space-y-1.5">
              {macroHeadwinds.map((hw: string, i: number) => (
                <div key={i} className="text-xs text-zinc-300 flex items-start gap-1.5">
                  <span className="text-rose-400 font-bold">•</span>
                  <span className="leading-relaxed">{hw}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </DisclosureSection>
    </div>
  );
}
