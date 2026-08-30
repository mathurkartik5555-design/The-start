'use client';

import React from 'react';
import { Globe, TrendingUp, TrendingDown } from 'lucide-react';
import { formatParentheses } from '@/lib/formatters';

interface Section7MacroProps {
  section7: {
    title: string;
    sectorCorrelationAndExternalDependencies: string;
    macroHeadwinds: string[];
    macroTailwinds: string[];
  };
}

export default function Section7Macro({ section7 }: Section7MacroProps) {
  return (
    <div className="rounded-2xl bg-[#0d0d12] border border-zinc-800 p-5 sm:p-6 space-y-4 shadow-xl font-sans">
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 text-white font-bold">
        <Globe className="w-4 h-4 text-teal-400" />
        <span className="uppercase text-sm font-mono tracking-wide">Macro Dynamics & Correlation</span>
      </div>

      <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
        {formatParentheses(section7.sectorCorrelationAndExternalDependencies)}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1.5">
          <div className="text-xs font-bold text-emerald-400 uppercase font-mono flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Macro Tailwinds</span>
          </div>
          <div className="space-y-1">
            {section7.macroTailwinds.map((tw, idx) => (
              <div key={idx} className="text-xs text-zinc-300 flex items-start gap-1.5">
                <span className="text-emerald-400 font-bold">•</span>
                <span>{formatParentheses(tw)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1.5">
          <div className="text-xs font-bold text-rose-400 uppercase font-mono flex items-center gap-1.5">
            <TrendingDown className="w-3.5 h-3.5" />
            <span>Macro Headwinds</span>
          </div>
          <div className="space-y-1">
            {section7.macroHeadwinds.map((hw, idx) => (
              <div key={idx} className="text-xs text-zinc-300 flex items-start gap-1.5">
                <span className="text-rose-400 font-bold">•</span>
                <span>{formatParentheses(hw)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
