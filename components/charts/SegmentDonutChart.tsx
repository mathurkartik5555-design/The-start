'use client';

import React, { useState } from 'react';
import { PieChart } from 'lucide-react';

export interface SegmentItem {
  segment: string;
  percentage: number;
  description?: string;
}

interface SegmentDonutChartProps {
  revenueMix: SegmentItem[];
  title?: string;
}

const PALETTE = [
  '#34d399', // Emerald / Sage
  '#60a5fa', // Blue
  '#a78bfa', // Violet
  '#f59e0b', // Amber
  '#f43f5e', // Rose
  '#38bdf8', // Sky
  '#a3e635', // Lime
];

export default function SegmentDonutChart({
  revenueMix,
  title = 'Segment Revenue Distribution',
}: SegmentDonutChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Normalize percentages if needed
  const total = revenueMix.reduce((sum, item) => sum + item.percentage, 0);
  const items = revenueMix.map((item) => ({
    ...item,
    normPct: total > 0 ? (item.percentage / total) * 100 : 0,
  }));

  // SVG parameters
  const size = 160;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercent = 0;

  return (
    <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800/40">
        <div className="flex items-center gap-2">
          <PieChart className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            {title}
          </span>
        </div>
        <span className="text-[11px] font-mono text-zinc-400">
          {items.length} Primary Segments
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center my-3">
        {/* SVG Donut */}
        <div className="md:col-span-5 flex items-center justify-center relative">
          <div className="relative w-40 h-40">
            <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full transform -rotate-90">
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke="#27272a"
                strokeWidth={strokeWidth}
              />
              {items.map((item, idx) => {
                const strokeDasharray = `${(item.normPct / 100) * circumference} ${circumference}`;
                const strokeDashoffset = -((accumulatedPercent / 100) * circumference);
                accumulatedPercent += item.normPct;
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
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
              <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                {hoveredIdx !== null ? items[hoveredIdx].segment : 'Top Engine'}
              </span>
              <span className="text-sm font-bold font-mono text-white tabular-nums">
                {hoveredIdx !== null
                  ? `${items[hoveredIdx].percentage}%`
                  : items.length > 0
                  ? `${items[0].percentage}%`
                  : '100%'}
              </span>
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
                className={`p-2 rounded-lg transition-all border cursor-pointer ${
                  isHovered
                    ? 'bg-zinc-800/80 border-zinc-700/80'
                    : 'bg-zinc-900/40 border-zinc-800/40 hover:bg-zinc-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-xs font-semibold text-zinc-200 truncate">
                      {item.segment}
                    </span>
                  </div>
                  <span className="text-xs font-mono font-bold text-white tabular-nums flex-shrink-0">
                    {item.percentage}%
                  </span>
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
