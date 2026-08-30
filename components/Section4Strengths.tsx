'use client';

import React from 'react';
import { ShieldAlert, Zap, CheckCircle2, Award, Network, Truck, DollarSign, Layers } from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

interface Section4StrengthsProps {
  data: CompanyAnalysis['section4'];
}

export default function Section4Strengths({ data }: Section4StrengthsProps) {
  if (!data || !data.strengths) return null;

  const getMoatBadge = (moatType?: string) => {
    switch (moatType) {
      case 'Brand':
        return { label: 'Brand Moat', color: 'border-amber-500/30 text-amber-300 bg-amber-500/10', icon: Award };
      case 'Distribution':
        return { label: 'Distribution', color: 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10', icon: Truck };
      case 'Network Effect':
        return { label: 'Network Effect', color: 'border-indigo-500/30 text-indigo-300 bg-indigo-500/10', icon: Network };
      case 'Cost Advantage':
        return { label: 'Cost Edge', color: 'border-teal-500/30 text-teal-300 bg-teal-500/10', icon: DollarSign };
      case 'Scale':
        return { label: 'Scale Moat', color: 'border-sky-500/30 text-sky-300 bg-sky-500/10', icon: Layers };
      default:
        return { label: 'Moat', color: 'border-indigo-500/30 text-indigo-300 bg-indigo-500/10', icon: Zap };
    }
  };

  return (
    <section id="section-4-strengths" className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4 shadow-lg flex flex-col relative">
      {/* Bento Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
          <span className="text-xs uppercase tracking-widest font-black text-indigo-400">
            04. Strengths & Moats
          </span>
        </div>
        <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-full border border-indigo-500/20 font-mono font-bold uppercase">
          {data.strengths.length} Moats
        </span>
      </div>

      {/* Strengths Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {data.strengths.map((item, idx) => {
          const badge = getMoatBadge(item.moatType);
          const Icon = badge.icon;
          return (
            <div
              key={idx}
              className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 hover:border-indigo-500/40 transition-all space-y-2.5 relative group flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-indigo-300 transition-colors">
                  {item.title}
                </h3>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border flex items-center gap-1 shrink-0 ${badge.color}`}>
                  <Icon className="w-3 h-3" />
                  {badge.label}
                </span>
              </div>

              <ul className="space-y-1.5 text-xs text-slate-300">
                {item.bulletPoints?.map((bp, bIdx) => (
                  <li key={bIdx} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 mt-0.5 shrink-0" />
                    <span className="leading-relaxed">{bp}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
