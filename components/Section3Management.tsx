'use client';

import React from 'react';
import { Target, Compass, HardHat, Shuffle, ChevronRight } from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

interface Section3ManagementProps {
  data: CompanyAnalysis['section3'];
}

export default function Section3Management({ data }: Section3ManagementProps) {
  if (!data) return null;

  return (
    <section id="section-3-management" className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4 shadow-lg flex flex-col relative">
      {/* Bento Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <span className="text-xs uppercase tracking-widest font-black text-amber-400">
            03. Management & Outlook
          </span>
        </div>
        <span className="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-full border border-amber-500/20 font-mono font-bold uppercase flex items-center gap-1">
          <Target className="w-3 h-3" />
          Guidance & Strategy
        </span>
      </div>

      {/* Core Strategy Callout Highlight (Bento Signature) */}
      {data.managementVision && data.managementVision.length > 0 && (
        <div className="p-3.5 bg-amber-500/5 border-l-2 border-amber-500 rounded-r-xl space-y-1.5">
          <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
            <Compass className="w-3 h-3" />
            Core Strategic Vision
          </div>
          <p className="text-xs text-slate-200 leading-relaxed font-medium">
            {data.managementVision[0]}
          </p>
        </div>
      )}

      {/* Grid of Remaining Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
        {/* Growth Guidance */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <Target className="w-3.5 h-3.5" />
            <h3 className="text-[11px] font-bold uppercase tracking-wider">Growth Guidance</h3>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {data.growthGuidance?.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <ChevronRight className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Capex & Expansion */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
          <div className="flex items-center gap-1.5 text-amber-400">
            <HardHat className="w-3.5 h-3.5" />
            <h3 className="text-[11px] font-bold uppercase tracking-wider">Capex Pipeline</h3>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {data.capexAndExpansionPlans?.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <ChevronRight className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Strategic Pivots */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
          <div className="flex items-center gap-1.5 text-sky-400">
            <Shuffle className="w-3.5 h-3.5" />
            <h3 className="text-[11px] font-bold uppercase tracking-wider">Strategic Pivots</h3>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {data.strategicPivots?.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <ChevronRight className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
