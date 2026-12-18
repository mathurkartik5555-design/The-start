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
      className={`p-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] transition-[background-color,border-color] duration-150 ease-[var(--ease-out)] flex flex-col justify-between ${className}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-medium text-[var(--text-secondary)] truncate">
          {label}
        </span>
        {delta && (
          <span
            className={`text-[11px] font-mono font-medium tabular-nums px-1.5 py-0.5 rounded-md border shrink-0 ${
              delta.isPositive
                ? 'bg-[var(--status-positive-bg)] text-[var(--status-positive)] border-[var(--status-positive-border)]'
                : delta.isNegative
                  ? 'bg-[var(--status-negative-bg)] text-[var(--status-negative)] border-[var(--status-negative-border)]'
                  : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
            }`}
          >
            {delta.text}
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-2 flex-wrap">
        <div className="text-lg sm:text-xl font-semibold font-mono tracking-[-0.015em] text-[var(--text-primary)] tabular-nums">
          {renderedValue}
        </div>
        {renderedSubValue && (
          <span className="text-xs text-[var(--text-secondary)] font-mono tabular-nums">
            {renderedSubValue}
          </span>
        )}
      </div>

      {renderedFootnote && (
        <p className="text-[11px] text-[var(--text-muted)] mt-2 border-t border-[var(--border-hairline-subtle)] pt-2 font-mono tabular-nums">
          {renderedFootnote}
        </p>
      )}
    </div>
  );
}
