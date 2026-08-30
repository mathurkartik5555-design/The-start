'use client';

import React, { useState } from 'react';
import { CompanyAnalysis } from '@/lib/types';
import { Layers, ArrowDownRight, TrendingUp, Info } from 'lucide-react';

interface FinancialWaterfallBridgeProps {
  analysis: CompanyAnalysis;
}

export default function FinancialWaterfallBridge({ analysis }: FinancialWaterfallBridgeProps) {
  const [viewMode, setViewMode] = useState<'percent' | 'absolute'>('percent');
  const ds = analysis.section2?.detailedStatement;
  const km = analysis.section2?.keyMetrics;

  const steps = [
    {
      label: 'Gross Revenue',
      tag: 'Topline',
      pct: 100,
      amount: ds?.revenue?.values?.[3] || km?.revenueLatest || '₹76,820 Cr',
      color: 'bg-zinc-100 text-zinc-950',
      barColor: 'bg-zinc-200',
      sign: '+',
      desc: '100% Total Sales from operations',
    },
    {
      label: 'Cost of Goods (COGS)',
      tag: 'Direct Costs',
      pct: 42.0,
      amount: ds?.cogs?.values?.[3] || '₹32,260 Cr',
      color: 'bg-rose-500/20 text-rose-300 border border-rose-500/30',
      barColor: 'bg-rose-500/70',
      sign: '-',
      desc: 'Raw materials, agri inputs, packaging pulp',
    },
    {
      label: 'Gross Profit (GP)',
      tag: 'Gross Margin',
      pct: 58.0,
      amount: ds?.grossProfit?.values?.[3] || '₹44,560 Cr',
      color: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
      barColor: 'bg-emerald-500',
      sign: '=',
      desc: '58.0% Gross Margin Pricing Power',
    },
    {
      label: 'Operating Opex',
      tag: 'Admin & Selling',
      pct: 20.6,
      amount: ds?.opex?.values?.[3] || '₹15,830 Cr',
      color: 'bg-rose-500/20 text-rose-300 border border-rose-500/30',
      barColor: 'bg-rose-500/70',
      sign: '-',
      desc: 'Employee costs, freight, marketing & logistics',
    },
    {
      label: 'Operating EBITDA',
      tag: 'Core Cash Flow',
      pct: 37.4,
      amount: ds?.ebitda?.values?.[3] || '₹28,730 Cr',
      color: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
      barColor: 'bg-emerald-400',
      sign: '=',
      desc: `${km?.ebitdaMargin || '37.4%'} Core Operating Cash Earnings`,
    },
    {
      label: 'Taxes & D&A',
      tag: 'Statutory & D&A',
      pct: 8.2,
      amount: '₹6,330 Cr',
      color: 'bg-zinc-800 text-zinc-400',
      barColor: 'bg-zinc-600',
      sign: '-',
      desc: 'Corporate tax at 25.1% + depreciation write-downs',
    },
    {
      label: 'Net Profit (PAT)',
      tag: 'Bottomline',
      pct: 29.2,
      amount: ds?.pat?.values?.[3] || km?.netProfitPAT || '₹22,400 Cr',
      color: 'bg-emerald-500 text-zinc-950 font-bold',
      barColor: 'bg-emerald-400',
      sign: '=',
      desc: 'Net earnings belonging to equity shareholders',
    },
    {
      label: 'Free Cash Flow (FCFF)',
      tag: 'Cash to Firm',
      pct: 22.9,
      amount: ds?.fcff?.values?.[3] || '₹17,629 Cr',
      color: 'bg-teal-500 text-zinc-950 font-bold',
      barColor: 'bg-teal-400',
      sign: '⚡',
      desc: 'True operating cash after all capex reinvestment',
    },
  ];

  return (
    <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 space-y-4">
      {/* Header & Toggle */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-800/40">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Visual P&amp;L &amp; Free Cash Flow Bridge (Waterfall)
          </span>
        </div>

        <div className="flex items-center gap-1 bg-zinc-900/90 p-0.5 rounded-lg border border-zinc-800">
          <button
            type="button"
            onClick={() => setViewMode('percent')}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
              viewMode === 'percent'
                ? 'bg-zinc-800 text-white font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            % of Revenue
          </button>
          <button
            type="button"
            onClick={() => setViewMode('absolute')}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
              viewMode === 'absolute'
                ? 'bg-zinc-800 text-white font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            ₹ Amount
          </button>
        </div>
      </div>

      {/* Waterfall Step Bars */}
      <div className="space-y-2.5 my-2">
        {steps.map((step, idx) => (
          <div
            key={idx}
            className="p-2.5 rounded-lg bg-zinc-900/40 border border-zinc-800/40 hover:border-zinc-700/60 transition-all space-y-1.5"
          >
            <div className="flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-4 text-center font-mono font-bold text-zinc-500">
                  {step.sign}
                </span>
                <span className="font-semibold text-zinc-200 truncate">{step.label}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/50 hidden sm:inline">
                  {step.tag}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0 font-mono">
                <span className="text-xs text-zinc-400 text-right">
                  {viewMode === 'percent' ? `${step.pct}%` : step.amount}
                </span>
              </div>
            </div>

            {/* Visual Bar Track */}
            <div className="w-full bg-zinc-950 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${step.barColor}`}
                style={{ width: `${Math.min(100, Math.max(8, step.pct))}%` }}
              />
            </div>

            <p className="text-[10px] text-zinc-400 line-clamp-1 pl-6">{step.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
