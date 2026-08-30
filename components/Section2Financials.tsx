'use client';

import React from 'react';
import { TrendingUp, Activity, ShieldCheck, PieChart, Sparkles, Scale, IndianRupee, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

interface Section2FinancialsProps {
  data: CompanyAnalysis['section2'];
}

export default function Section2Financials({ data }: Section2FinancialsProps) {
  if (!data) return null;

  const { keyMetrics, financialHealthBullets, balanceSheetStrength, quarterlyHighlights } = data;

  const metricCards = [
    {
      label: 'Latest Revenue',
      value: keyMetrics?.revenueLatest || 'N/A',
      growth: keyMetrics?.revenueGrowthYoY,
      highlight: true,
      color: 'emerald',
    },
    {
      label: 'EBITDA Margin',
      value: keyMetrics?.ebitdaMargin || 'N/A',
      growth: undefined,
      color: 'teal',
    },
    {
      label: 'Net Profit (PAT)',
      value: keyMetrics?.netProfitPAT || 'N/A',
      growth: keyMetrics?.patGrowthYoY,
      highlight: true,
      color: 'emerald',
    },
    {
      label: 'ROCE / ROE',
      value: `${keyMetrics?.roce || 'N/A'} / ${keyMetrics?.roe || 'N/A'}`,
      growth: undefined,
      color: 'sky',
    },
    {
      label: 'Debt / Equity',
      value: keyMetrics?.debtToEquity || '0.00',
      growth: undefined,
      color: 'indigo',
    },
    {
      label: 'Valuation (P/E & P/B)',
      value: `${keyMetrics?.peRatio || 'N/A'}x / ${keyMetrics?.pbRatio || 'N/A'}x`,
      growth: keyMetrics?.dividendYield ? `Div: ${keyMetrics.dividendYield}` : undefined,
      color: 'amber',
    },
  ];

  return (
    <section id="section-2-financials" className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-5 shadow-lg flex flex-col relative">
      {/* Bento Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <span className="text-xs uppercase tracking-widest font-black text-emerald-400">
            02. Financial Performance
          </span>
        </div>
        <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20 font-mono font-bold uppercase flex items-center gap-1">
          <Activity className="w-3 h-3" />
          Filings & TTM
        </span>
      </div>

      {/* Primary Key Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
        {metricCards.map((card, idx) => (
          <div
            key={idx}
            className="p-3 rounded-xl bg-slate-950 border border-slate-800/50 flex flex-col justify-between space-y-1.5 hover:border-slate-700 transition-colors"
          >
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
              {card.label}
            </div>
            <div className="text-sm sm:text-base font-bold text-white font-mono tracking-tight">
              {card.value}
            </div>
            {card.growth ? (
              <div className="text-[10px] font-bold text-emerald-400 flex items-center gap-0.5 truncate">
                {card.growth.includes('+') ? (
                  <ArrowUpRight className="w-3 h-3 text-emerald-400 shrink-0" />
                ) : card.growth.includes('-') ? (
                  <ArrowDownRight className="w-3 h-3 text-rose-400 shrink-0" />
                ) : null}
                <span className="truncate">{card.growth}</span>
              </div>
            ) : (
              <div className="text-[10px] text-slate-600 font-mono">Stable Base</div>
            )}
          </div>
        ))}
      </div>

      {/* 3 Detail Bento Blocks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
        {/* Financial Health Bullets */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
          <h3 className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            Financial Solvency
          </h3>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {financialHealthBullets?.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Balance Sheet Strength */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
          <h3 className="text-[11px] font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5" />
            Cash Flow & Assets
          </h3>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {balanceSheetStrength?.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-1.5 shrink-0" />
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Quarterly Trend Highlights */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
          <h3 className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            Recent Trajectory
          </h3>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {quarterlyHighlights?.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
