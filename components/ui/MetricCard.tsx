'use client';

import React from 'react';
import { LucideIcon } from 'lucide-react';
import { formatParentheses } from '@/lib/formatters';

interface MetricCardProps {
  title: string;
  value: string;
  subValue?: string;
  icon?: LucideIcon;
  variant?: 'emerald' | 'amber' | 'teal' | 'neutral';
  footnote?: string;
}

export default function MetricCard({
  title,
  value,
  subValue,
  icon: Icon,
  variant = 'neutral',
  footnote,
}: MetricCardProps) {
  return (
    <div className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1.5 shadow-sm">
      <div className="flex items-center justify-between text-xs text-zinc-400 font-mono">
        <span className="uppercase">{title}</span>
        {Icon && <Icon className="w-3.5 h-3.5 opacity-70" />}
      </div>
      <div className="text-lg font-bold font-mono text-white">
        {formatParentheses(value)}
      </div>
      {subValue && (
        <div className="text-xs text-zinc-400 font-mono">
          {formatParentheses(subValue)}
        </div>
      )}
      {footnote && (
        <div className="text-[10px] text-zinc-500 font-mono pt-1">
          {formatParentheses(footnote)}
        </div>
      )}
    </div>
  );
}
