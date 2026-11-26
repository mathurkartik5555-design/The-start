'use client';

import React, { useState } from 'react';
import { PieChart } from 'lucide-react';

export interface SegmentItem {
  segment: string;
  percentage: number | string;
  description?: string;
  value?: string;
}

interface SegmentDonutChartProps {
  revenueMix: SegmentItem[];
  title?: string;
}

const PALETTE = [
  '#10b981', // Emerald
  '#3b82f6', // Blue
  '#8b5cf6', // Violet
  '#f59e0b', // Amber
  '#06b6d4', // Cyan
  '#ec4899', // Pink
  '#84cc16', // Lime
];

function parseNumericPercentage(val: number | string): number {
  if (typeof val === 'number') {
    return isNaN(val) ? 0 : Math.max(0, val);
  }
  if (!val) return 0;
  const str = String(val).replace(/%/g, '').trim();
  const matches = str.match(/(\d+(?:\.\d+)?)/g);
  if (!matches || matches.length === 0) return 0;
  if (matches.length >= 2 && str.includes('-')) {
    const avg = (parseFloat(matches[0]) + parseFloat(matches[1])) / 2;
    return isNaN(avg) ? 0 : avg;
  }
  const parsed = parseFloat(matches[0]);
  return isNaN(parsed) ? 0 : parsed;
}

export default function SegmentDonutChart({
  revenueMix = [],
  title = 'Segment Revenue Distribution',
}: SegmentDonutChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Clean and normalize percentages safely
  const parsedItems = (revenueMix || []).map((item) => ({
    segment: item.segment || 'Other Operations',
    rawPercentage: item.percentage,
    numericVal: parseNumericPercentage(item.percentage),
    description: item.description,
    value: item.value,
  }));

  const rawTotal = parsedItems.reduce((acc, curr) => acc + curr.numericVal, 0);

  const items = parsedItems.reduce<
    Array<(typeof parsedItems)[number] & { normalizedPct: number; startPercent: number }>
  >((acc, item) => {
    const normalizedPct =
      rawTotal > 0
        ? Number(((item.numericVal / rawTotal) * 100).toFixed(1))
        : Number((100 / (parsedItems.length || 1)).toFixed(1));
    const prevEnd = acc.length > 0 ? acc[acc.length - 1].startPercent + acc[acc.length - 1].normalizedPct : 0;
    acc.push({
      ...item,
      normalizedPct,
      startPercent: prevEnd,
    });
    return acc;
  }, []);

  // SVG parameters
  const size = 170;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const activeIndex = hoveredIdx !== null ? hoveredIdx : 0;
  const activeItem = items[activeIndex];

  return (
    <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800/40">
        <div className="flex items-center gap-2">
          <PieChart className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            {title}
          </span>
        </div>
        <span className="text-[11px] font-mono text-zinc-400">
          {items.length} Operating Segments
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center my-3">
        {/* SVG Donut */}
        <div className="md:col-span-5 flex items-center justify-center relative">
          <div className="relative w-44 h-44 flex items-center justify-center">
            <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full transform -rotate-90">
              {/* Background Track */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke="#27272a"
                strokeWidth={strokeWidth}
              />
              {/* Segment Slices */}
              {items.map((item, idx) => {
                const strokeDasharray = `${(item.normalizedPct / 100) * circumference} ${circumference}`;
                const strokeDashoffset = -((item.startPercent / 100) * circumference);
                const color = PALETTE[idx % PALETTE.length];
                const isHovered = hoveredIdx === idx;

                return (
                  <circle
                    key={idx}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="transparent"
                    stroke={color}
                    strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                );
              })}
            </svg>

            {/* Center Label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
              <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold truncate max-w-[100px]">
                {activeItem ? activeItem.segment : 'Top Engine'}
              </span>
              <span className="text-base font-bold font-mono text-white tabular-nums mt-0.5">
                {activeItem ? `${activeItem.normalizedPct}%` : '—'}
              </span>
              {activeItem?.value && (
                <span className="text-[10px] font-mono text-emerald-400 truncate max-w-[100px]">
                  {activeItem.value}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Segment Legend Matrix */}
        <div className="md:col-span-7 space-y-2">
          {items.map((item, idx) => {
            const color = PALETTE[idx % PALETTE.length];
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`p-2.5 rounded-lg transition-all border cursor-pointer ${
                  isHovered
                    ? 'bg-zinc-800/90 border-zinc-700'
                    : 'bg-zinc-900/50 border-zinc-800/50 hover:bg-zinc-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-xs font-medium text-zinc-200 truncate">
                      {item.segment}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {item.value && (
                      <span className="text-[11px] font-mono text-zinc-400">
                        {item.value}
                      </span>
                    )}
                    <span className="text-xs font-mono font-bold text-emerald-400 tabular-nums">
                      {item.normalizedPct}%
                    </span>
                  </div>
                </div>
                {item.description && (
                  <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1 pl-4.5">
                    {item.description}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
