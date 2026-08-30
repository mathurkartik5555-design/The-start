'use client';

import React, { useState } from 'react';
import { DetailedStatement } from '@/lib/types';
import { Layers, ArrowDownRight, IndianRupee, Percent } from 'lucide-react';
import { formatParentheses } from '@/lib/formatters';

interface FinancialWaterfallBridgeProps {
  statement: DetailedStatement;
}

export default function FinancialWaterfallBridge({ statement }: FinancialWaterfallBridgeProps) {
  const [viewMode, setViewMode] = useState<'percent' | 'absolute'>('percent');

  const steps = [
    { label: 'Gross Revenue', valPct: 100, valAbs: statement.revenue.values[statement.revenue.values.length - 1] || '₹76,820 Cr', type: 'base', color: 'bg-emerald-500' },
    { label: 'COGS & Raw Mat', valPct: 42.0, valAbs: statement.cogs?.values[statement.cogs?.values.length - 1] || '-₹32,260 Cr', type: 'deduct', color: 'bg-rose-500/80' },
    { label: 'Gross Profit', valPct: 58.0, valAbs: statement.grossProfit?.values[statement.grossProfit?.values.length - 1] || '₹44,560 Cr', type: 'subtotal', color: 'bg-teal-500' },
    { label: 'Opex & Employee', valPct: 20.6, valAbs: statement.opex?.values[statement.opex?.values.length - 1] || '-₹15,830 Cr', type: 'deduct', color: 'bg-rose-500/80' },
    { label: 'EBITDA (Operating)', valPct: 37.4, valAbs: statement.ebitda.values[statement.ebitda.values.length - 1] || '₹28,730 Cr', type: 'subtotal', color: 'bg-emerald-400' },
    { label: 'D&A & Taxes', valPct: 8.2, valAbs: '-₹6,330 Cr', type: 'deduct', color: 'bg-amber-500/80' },
    { label: 'Net Profit (PAT)', valPct: 29.2, valAbs: statement.pat.values[statement.pat.values.length - 1] || '₹22,400 Cr', type: 'final', color: 'bg-emerald-400' },
    { label: 'Capex Reinvest', valPct: 4.2, valAbs: statement.capex?.values[statement.capex?.values.length - 1] || '-₹3,210 Cr', type: 'deduct', color: 'bg-blue-500/80' },
    { label: 'FCFF Surplus', valPct: 22.9, valAbs: statement.fcff?.values[statement.fcff?.values.length - 1] || '₹17,629 Cr', type: 'cash', color: 'bg-teal-300' },
  ];

  return (
    <div className="rounded-2xl bg-[#0d0d12] border border-zinc-800 p-5 sm:p-6 space-y-4 shadow-xl font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-white tracking-wide uppercase font-mono">
            P&L Value Creation Waterfall Bridge
          </h3>
        </div>

        <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 text-xs font-mono">
          <button
            onClick={() => setViewMode('percent')}
            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
              viewMode === 'percent' ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            % of Revenue
          </button>
          <button
            onClick={() => setViewMode('absolute')}
            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
              viewMode === 'absolute' ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            ₹ Absolute Cr
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 pt-2">
        {steps.map((s, idx) => (
          <div key={idx} className="p-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 flex flex-col justify-between space-y-2">
            <div className="text-[10px] font-mono text-zinc-400 font-medium leading-tight">
              {s.label}
            </div>
            <div>
              <div className="text-xs font-bold font-mono text-white">
                {viewMode === 'percent' ? `${s.valPct}%` : formatParentheses(s.valAbs)}
              </div>
              <div className="w-full bg-zinc-900 rounded-full h-1.5 mt-1.5 overflow-hidden">
                <div className={`h-full ${s.color}`} style={{ width: `${Math.min(s.valPct, 100)}%` }} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
