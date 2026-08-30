'use client';

import React, { useState } from 'react';
import { formatIndianCurrency } from '@/lib/formatters';
import { TrendingUp, BarChart3, Activity } from 'lucide-react';

export interface TrajectoryDataPoint {
  period: string;
  revenue: number; // in Cr
  netProfit: number; // in Cr
  margin: number; // in %
}

interface InteractiveTrajectoryChartProps {
  tickerSymbol: string;
  companyName: string;
  data?: TrajectoryDataPoint[];
}

const DEFAULT_SERIES: TrajectoryDataPoint[] = [
  { period: 'FY21', revenue: 48500, netProfit: 13160, margin: 34.2 },
  { period: 'FY22', revenue: 59100, netProfit: 15240, margin: 35.8 },
  { period: 'FY23', revenue: 69480, netProfit: 18750, margin: 37.1 },
  { period: 'FY24', revenue: 74480, netProfit: 20420, margin: 38.2 },
  { period: 'FY25 (E)', revenue: 81200, netProfit: 22800, margin: 38.9 },
];

export default function InteractiveTrajectoryChart({
  tickerSymbol,
  companyName,
  data = DEFAULT_SERIES,
}: InteractiveTrajectoryChartProps) {
  const [selectedMetric, setSelectedMetric] = useState<'revenue' | 'netProfit' | 'margin'>('revenue');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const values = data.map((d) =>
    selectedMetric === 'revenue' ? d.revenue : selectedMetric === 'netProfit' ? d.netProfit : d.margin
  );

  const maxVal = Math.max(...values) * 1.15;
  const minVal = selectedMetric === 'margin' ? 0 : 0;

  // Compact Medium SVG dimensions
  const width = 560;
  const height = 150;
  const paddingX = 35;
  const paddingY = 18;
  const chartW = width - paddingX * 2;
  const chartH = height - paddingY * 2;

  // Map data to coordinates
  const points = data.map((d, i) => {
    const val = selectedMetric === 'revenue' ? d.revenue : selectedMetric === 'netProfit' ? d.netProfit : d.margin;
    const x = paddingX + (i / (data.length - 1)) * chartW;
    const y = height - paddingY - ((val - minVal) / (maxVal - minVal)) * chartH;
    return { x, y, data: d, val };
  });

  const pathD = points.reduce((acc, p, i) => {
    return i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
  }, '');

  const areaD = `${pathD} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`;

  const metricLabel =
    selectedMetric === 'revenue'
      ? 'Gross Revenue (₹ Cr)'
      : selectedMetric === 'netProfit'
      ? 'Net Profit / PAT (₹ Cr)'
      : 'Operating Margin (%)';

  return (
    <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 flex flex-col justify-between">
      {/* Header & Metric Selector */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-800/40">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Trend: {metricLabel}
          </span>
          <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-zinc-800 text-zinc-300 border border-zinc-700/60">
            {tickerSymbol}
          </span>
        </div>

        {/* Compact Selector Pills */}
        <div className="flex items-center gap-1 bg-zinc-900/90 p-0.5 rounded-lg border border-zinc-800/80">
          <button
            type="button"
            onClick={() => setSelectedMetric('revenue')}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
              selectedMetric === 'revenue'
                ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Revenue
          </button>
          <button
            type="button"
            onClick={() => setSelectedMetric('netProfit')}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
              selectedMetric === 'netProfit'
                ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            PAT
          </button>
          <button
            type="button"
            onClick={() => setSelectedMetric('margin')}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
              selectedMetric === 'margin'
                ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Margin %
          </button>
        </div>
      </div>

      {/* SVG Line & Area Chart (Medium Compact) */}
      <div className="relative w-full aspect-[28/9] min-h-[130px] my-1">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="metricGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#34d399" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Hairline Horizontal Grid Lines */}
          {[0, 0.5, 1].map((pct, i) => {
            const y = paddingY + pct * chartH;
            return (
              <line
                key={i}
                x1={paddingX}
                y1={y}
                x2={width - paddingX}
                y2={y}
                stroke="#27272a"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            );
          })}

          {/* Area Fill */}
          <path d={areaD} fill="url(#metricGradient)" />

          {/* Line Stroke */}
          <path
            d={pathD}
            fill="none"
            stroke="#34d399"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Points */}
          {points.map((p, i) => {
            const isHovered = hoveredIndex === i;
            return (
              <g
                key={i}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 5 : 3.5}
                  fill="#121217"
                  stroke="#34d399"
                  strokeWidth={isHovered ? 2.5 : 1.5}
                  className="transition-all duration-150"
                />
                <text
                  x={p.x}
                  y={height - 2}
                  textAnchor="middle"
                  fill="#71717a"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {p.data.period}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Interactive Floating Tooltip */}
        {hoveredIndex !== null && points[hoveredIndex] && (
          <div
            className="absolute -top-1 pointer-events-none transform -translate-x-1/2 px-2 py-1 rounded-md bg-zinc-900/95 border border-zinc-700 shadow-lg backdrop-blur-md text-[11px] font-mono z-10"
            style={{
              left: `${(points[hoveredIndex].x / width) * 100}%`,
            }}
          >
            <span className="text-zinc-400 mr-1.5">{points[hoveredIndex].data.period}:</span>
            <span className="font-bold text-emerald-400 tabular-nums">
              {selectedMetric === 'margin'
                ? `${points[hoveredIndex].val}%`
                : `₹${points[hoveredIndex].val.toLocaleString('en-IN')} Cr`}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
