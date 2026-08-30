'use client';

import React from 'react';
import { AlertTriangle, ShieldAlert, ArrowDownRight, Flame, Scale } from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

interface Section5WeaknessesProps {
  data: CompanyAnalysis['section5'];
}

export default function Section5Weaknesses({ data }: Section5WeaknessesProps) {
  if (!data || !data.weaknesses) return null;

  const getRiskBadge = (riskCategory?: string) => {
    switch (riskCategory) {
      case 'Regulatory':
        return { label: 'Regulatory', color: 'border-rose-500/30 text-rose-300 bg-rose-500/10' };
      case 'Margin Pressure':
        return { label: 'Margin Risk', color: 'border-amber-500/30 text-amber-300 bg-amber-500/10' };
      case 'Concentration Risk':
        return { label: 'Concentration', color: 'border-orange-500/30 text-orange-300 bg-orange-500/10' };
      case 'Cyclicality':
        return { label: 'Cyclicality', color: 'border-indigo-500/30 text-indigo-300 bg-indigo-500/10' };
      case 'Leverage':
        return { label: 'Leverage', color: 'border-red-500/30 text-red-300 bg-red-500/10' };
      default:
        return { label: 'Vulnerability', color: 'border-rose-500/30 text-rose-300 bg-rose-500/10' };
    }
  };

  return (
    <section id="section-5-weaknesses" className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4 shadow-lg flex flex-col relative">
      {/* Bento Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
          <span className="text-xs uppercase tracking-widest font-black text-rose-400">
            05. Weaknesses & Vulnerabilities
          </span>
        </div>
        <span className="text-[10px] bg-rose-500/10 text-rose-400 px-2 py-0.5 rounded-full border border-rose-500/20 font-mono font-bold uppercase">
          {data.weaknesses.length} Risk Factors
        </span>
      </div>

      {/* Weaknesses Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {data.weaknesses.map((item, idx) => {
          const badge = getRiskBadge(item.riskCategory);
          return (
            <div
              key={idx}
              className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 hover:border-rose-500/40 transition-all space-y-2.5 relative group flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-rose-300 transition-colors">
                  {item.title}
                </h3>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${badge.color}`}>
                  {badge.label}
                </span>
              </div>

              <ul className="space-y-1.5 text-xs text-slate-300">
                {item.bulletPoints?.map((bp, bIdx) => (
                  <li key={bIdx} className="flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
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
