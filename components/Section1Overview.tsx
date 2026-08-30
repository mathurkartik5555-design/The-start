'use client';

import React from 'react';
import { Building2, Layers, DollarSign, Users, Globe2, Award, PieChart, CheckCircle2 } from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

interface Section1OverviewProps {
  data: CompanyAnalysis['section1'];
  companyName: string;
  tickerSymbol: string;
}

export default function Section1Overview({ data, companyName, tickerSymbol }: Section1OverviewProps) {
  if (!data) return null;

  return (
    <section id="section-1-overview" className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-5 shadow-lg flex flex-col relative">
      {/* Bento Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <span className="text-xs uppercase tracking-widest font-black text-indigo-400">
            01. Company Overview
          </span>
        </div>
        <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-full border border-indigo-500/20 font-mono font-bold uppercase">
          {data.numberOfSectorsOperated} Sectors
        </span>
      </div>

      {/* Grid Content */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left Column: What Does the Company Do & Revenue Engines */}
        <div className="space-y-4">
          {/* What does the company do */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2.5">
            <h3 className="text-xs font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-indigo-400" />
              Core Business Activities
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
              {data.whatDoesCompanyDo?.map((bullet, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 mt-0.5 shrink-0" />
                  <span className="leading-relaxed">{bullet}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Operating Sectors / Segments */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              Operating Sectors
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {data.sectorsList?.map((sector, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs font-medium"
                >
                  {sector}
                </span>
              ))}
            </div>
          </div>

          {/* Where Does Revenue Come From */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2.5">
            <h3 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-amber-400" />
              Primary Revenue Engines
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {data.revenueSources?.map((source, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                  <span className="leading-relaxed">{source}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right Column: Revenue Mix, Customer Mix, Geography & Market Share */}
        <div className="space-y-4">
          {/* Revenue Mix % Breakdown */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/50 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <PieChart className="w-3.5 h-3.5 text-emerald-400" />
                Revenue Mix Breakdown
              </h3>
            </div>

            {/* Segmented Multi-Bar Visual */}
            <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden flex">
              {data.revenueMix?.map((item, idx) => {
                const colors = [
                  'bg-indigo-500',
                  'bg-emerald-500',
                  'bg-amber-500',
                  'bg-sky-500',
                  'bg-violet-500',
                ];
                return (
                  <div
                    key={idx}
                    className={`h-full ${colors[idx % colors.length]}`}
                    style={{ width: `${Math.max(item.percentage, 5)}%` }}
                    title={`${item.segment}: ${item.percentage}%`}
                  />
                );
              })}
            </div>

            <div className="space-y-2.5 pt-1">
              {data.revenueMix?.map((item, idx) => (
                <div key={idx} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200">{item.segment}</span>
                    <span className="font-mono font-bold text-emerald-400">{item.percentage}%</span>
                  </div>
                  {item.description && (
                    <p className="text-[11px] text-slate-400 italic">{item.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Customer Mix & Geography Mix Side by Side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Customer Mix */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
              <h3 className="text-[11px] font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1">
                <Users className="w-3 h-3" />
                Customer Mix
              </h3>
              <div className="space-y-1.5">
                {data.customerMix?.map((cust, idx) => (
                  <div key={idx} className="text-xs">
                    <div className="flex items-center justify-between font-medium text-slate-200">
                      <span>{cust.category}</span>
                      {cust.share && <span className="font-mono text-sky-400 text-[11px]">{cust.share}</span>}
                    </div>
                    {cust.description && (
                      <p className="text-[10px] text-slate-400">{cust.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Geography Mix */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
              <h3 className="text-[11px] font-bold text-violet-400 uppercase tracking-wider flex items-center gap-1">
                <Globe2 className="w-3 h-3" />
                Geography Mix
              </h3>
              <div className="space-y-1.5">
                {data.geographyMix?.map((geo, idx) => (
                  <div key={idx} className="text-xs">
                    <div className="flex items-center justify-between font-medium text-slate-200">
                      <span>{geo.region}</span>
                      <span className="font-mono text-violet-400 text-[11px]">{geo.percentage}%</span>
                    </div>
                    {geo.description && (
                      <p className="text-[10px] text-slate-400">{geo.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Market Share & Dominance */}
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
            <h3 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              Market Share & Dominance
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {data.marketShare?.map((share, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                  <span className="leading-relaxed font-medium text-slate-200">{share}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
