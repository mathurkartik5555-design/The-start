'use client';

import React from 'react';
import { ShoppingBag, Coffee, Sparkles, HeartHandshake, Check, Utensils, Cigarette, PenTool, Car, Smartphone } from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

interface Section8TouchpointsProps {
  data: CompanyAnalysis['section8'];
  companyName: string;
}

export default function Section8Touchpoints({ data, companyName }: Section8TouchpointsProps) {
  if (!data) return null;

  const getWordCount = (str: string) => {
    if (!str) return 0;
    return str.trim().split(/\s+/).filter(Boolean).length;
  };

  const wordCount = getWordCount(data.realWorldCaseNarrative);

  return (
    <section id="section-8-touchpoints" className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4 shadow-lg flex flex-col relative">
      {/* Bento Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <span className="text-xs uppercase tracking-widest font-black text-amber-400">
            08. Real-World Touchpoints
          </span>
        </div>
        <span className="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-full border border-amber-500/20 font-mono font-bold uppercase flex items-center gap-1">
          <Sparkles className="w-3 h-3" />
          Everyday Context
        </span>
      </div>

      {/* Main Relatable Case Narrative (Bento Highlight) */}
      <div className="p-3.5 bg-amber-500/5 border-l-2 border-amber-500 rounded-r-xl space-y-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-400 uppercase tracking-wider">
            <ShoppingBag className="w-3.5 h-3.5" />
            Everyday Experience Story
          </div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-amber-400 border border-slate-800">
            {wordCount} words
          </span>
        </div>

        <p className="text-xs sm:text-sm text-slate-100 font-medium leading-relaxed italic">
          &ldquo;{data.realWorldCaseNarrative}&rdquo;
        </p>
      </div>

      {/* Touchpoint Cards */}
      {data.relatableTouchpoints && data.relatableTouchpoints.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
            <Coffee className="w-3.5 h-3.5 text-amber-400" />
            Everyday Touchpoint Breakdown
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {data.relatableTouchpoints.map((tp, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-slate-950 border border-slate-800/50 hover:border-amber-500/30 transition-colors space-y-1.5 flex flex-col justify-between"
              >
                <div>
                  <div className="text-[11px] font-bold text-amber-300 font-mono">
                    {tp.brandOrDivision}
                  </div>
                  <div className="text-xs font-semibold text-white mt-0.5">
                    {tp.actionOrProduct}
                  </div>
                </div>

                <div className="pt-1.5 border-t border-slate-800/50 text-[11px] text-slate-300 leading-relaxed">
                  {tp.dailyLifeContext}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
