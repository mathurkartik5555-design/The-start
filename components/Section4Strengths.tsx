'use client';

import React from 'react';
import { ShieldCheck, Award, TrendingUp, Zap } from 'lucide-react';
import { formatParentheses } from '@/lib/formatters';

interface Section4StrengthsProps {
  section4: {
    title: string;
    strengths: Array<{
      title: string;
      bulletPoints: string[];
      moatType?: string;
    }>;
  };
}

export default function Section4Strengths({ section4 }: Section4StrengthsProps) {
  return (
    <div className="rounded-2xl bg-[#0d0d12] border border-zinc-800 p-5 sm:p-6 space-y-4 shadow-xl font-sans">
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 text-white font-bold">
        <ShieldCheck className="w-4 h-4 text-emerald-400" />
        <span className="uppercase text-sm font-mono tracking-wide">Top Strengths & Competitive Moats</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {section4.strengths.map((item, idx) => (
          <div key={idx} className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-white">{item.title}</h4>
              {item.moatType && (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  {item.moatType}
                </span>
              )}
            </div>
            <div className="space-y-1">
              {item.bulletPoints.map((b, bIdx) => (
                <div key={bIdx} className="text-xs text-zinc-300 flex items-start gap-1.5">
                  <span className="text-emerald-400 font-bold">•</span>
                  <span>{formatParentheses(b)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
