'use client';

import React from 'react';
import { formatParentheses } from '@/lib/formatters';

export interface MetricCardProps {
  label: string;
  value: string | number | React.ReactNode;
  subValue?: string;
  delta?: {
    text: string;
    isPositive?: boolean;
    isNegative?: boolean;
    isNeutral?: boolean;
  };
  footnote?: string;
  className?: string;
}

export default function MetricCard({
  label,
  value,
  subValue,
  delta,
  footnote,
  className = '',
}: MetricCardProps) {
  const renderedValue = typeof value === 'string' ? formatParentheses(value) : value;
  const renderedSubValue = subValue ? formatParentheses(subValue) : null;
  const renderedFootnote = footnote ? formatParentheses(footnote) : null;

  return (
    <div
      className={`p-3.5 sm:p-4 rounded-xl bg-[#121217] border border-zinc-800/60 hover:border-zinc-700/60 transition-all flex flex-col justify-between ${className}`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-zinc-400 truncate">
          {label}
        </span>
        {delta && (
          <span
            className={`text-[11px] font-mono font-bold px-1.5 py-0.2 rounded ${
              delta.isPositive
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : delta.isNegative
                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                : 'bg-zinc-800 text-zinc-400 border border-zinc-700/40'
            }`}
          >
            {delta.text}
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-2 flex-wrap">
        <div className="text-lg sm:text-xl font-bold font-mono tracking-tight text-white tabular-nums">
          {renderedValue}
        </div>
        {renderedSubValue && (
          <span className="text-xs text-zinc-400 font-mono tabular-nums">
            {renderedSubValue}
          </span>
        )}
      </div>

      {renderedFootnote && (
        <p className="text-[10px] text-zinc-500 mt-1.5 border-t border-zinc-800/40 pt-1 font-mono">
          {renderedFootnote}
        </p>
      )}
    </div>
  );
}
