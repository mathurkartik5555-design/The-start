'use client';

import React from 'react';
import { Compass, CloudRain, Wind, Gauge, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

interface Section7MacroProps {
  data: CompanyAnalysis['section7'];
}

export default function Section7Macro({ data }: Section7MacroProps) {
  if (!data) return null;

  const getWordCount = (str: string) => {
    if (!str) return 0;
    return str.trim().split(/\s+/).filter(Boolean).length;
  };

  const narrativeWordCount = getWordCount(data.sectorCorrelationAndExternalDependencies);

  return (
    <section id="section-7-macro" className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4 shadow-lg flex flex-col relative">
      {/* Bento Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <span className="text-xs uppercase tracking-widest font-black text-teal-400">
            07. Sector & Macro Forces
          </span>
        </div>
        <span className="text-[10px] bg-teal-500/10 text-teal-400 px-2 py-0.5 rounded-full border border-teal-500/20 font-mono font-bold uppercase">
          &lt;60 Words Summary
        </span>
      </div>

      {/* Sector Correlation (Under 60 Words Bento Highlight) */}
      <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-1.5 relative">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-teal-400 uppercase tracking-wider">
            <Gauge className="w-3 h-3" />
            Sector Correlation & External Dependencies
          </div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800">
            {narrativeWordCount} words
          </span>
        </div>

        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-medium">
          {data.sectorCorrelationAndExternalDependencies}
        </p>
      </div>

      {/* Two columns: Macro Headwinds vs Macro Tailwinds */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        {/* Macro Headwinds */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
          <div className="flex items-center gap-1.5 text-rose-400">
            <CloudRain className="w-3.5 h-3.5" />
            <h3 className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
              <span>Macro Headwinds</span>
              <ArrowDownRight className="w-3 h-3 text-rose-400" />
            </h3>
          </div>

          <ul className="space-y-1.5 text-xs text-slate-300">
            {data.macroHeadwinds?.map((item, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 mt-1.5 shrink-0" />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Macro Tailwinds */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <Wind className="w-3.5 h-3.5" />
            <h3 className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
              <span>Macro Tailwinds</span>
              <ArrowUpRight className="w-3 h-3 text-emerald-400" />
            </h3>
          </div>

          <ul className="space-y-1.5 text-xs text-slate-300">
            {data.macroTailwinds?.map((item, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
