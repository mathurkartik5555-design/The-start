'use client';

import React from 'react';
import { Sparkles, ShoppingBag } from 'lucide-react';
import { formatParentheses } from '@/lib/formatters';

interface Section8TouchpointsProps {
  section8: {
    title: string;
    realWorldCaseNarrative: string;
    relatableTouchpoints: Array<{
      actionOrProduct: string;
      brandOrDivision: string;
      dailyLifeContext: string;
    }>;
  };
}

export default function Section8Touchpoints({ section8 }: Section8TouchpointsProps) {
  return (
    <div className="rounded-2xl bg-[#0d0d12] border border-zinc-800 p-5 sm:p-6 space-y-4 shadow-xl font-sans">
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 text-white font-bold">
        <ShoppingBag className="w-4 h-4 text-emerald-400" />
        <span className="uppercase text-sm font-mono tracking-wide">Real-World Consumer Touchpoints</span>
      </div>

      <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
        {formatParentheses(section8.realWorldCaseNarrative)}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {section8.relatableTouchpoints.map((tp, idx) => (
          <div key={idx} className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">{tp.brandOrDivision}</span>
              <span className="text-[10px] font-mono text-emerald-400">{tp.actionOrProduct}</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed font-sans">{formatParentheses(tp.dailyLifeContext)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
