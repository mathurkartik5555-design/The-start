'use client';

import React, { useId, useState } from 'react';
import { BarChart3 } from 'lucide-react';

export interface TrajectoryDataPoint {
  period: string;
  revenue: number | null; // in Cr
  netProfit: number | null; // in Cr
  margin: number | null; // in %
}

interface InteractiveTrajectoryChartProps {
  tickerSymbol: string;
  companyName: string;
  data?: TrajectoryDataPoint[];
}

function formatCompactCr(val: number): string {
  if (Math.abs(val) >= 100000) {
    return `₹${(val / 100000).toFixed(2)}L Cr`;
  }
  if (Math.abs(val) >= 1000) {
    return `₹${(val / 1000).toFixed(1)}k Cr`;
  }
  return `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
}

function formatFullMetric(val: number, metric: 'revenue' | 'netProfit' | 'margin'): string {
  if (metric === 'margin') {
    return `${val.toFixed(1)}%`;
  }
  return `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
}

export default function InteractiveTrajectoryChart({
  tickerSymbol,
  companyName,
  data = [],
}: InteractiveTrajectoryChartProps) {
  const gradId = useId();
  const [selectedMetric, setSelectedMetric] = useState<'revenue' | 'netProfit' | 'margin'>('revenue');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const safeData = Array.isArray(data) ? data : [];

  const getRawValue = (d: TrajectoryDataPoint): number | null => {
    const val =
      selectedMetric === 'revenue'
        ? d.revenue
        : selectedMetric === 'netProfit'
        ? d.netProfit
        : d.margin;
    return typeof val === 'number' && Number.isFinite(val) ? val : null;
  };

  const validData = safeData
    .map((d) => {
      const val = getRawValue(d);
      return val !== null ? { data: d, val } : null;
    })
    .filter((item): item is { data: TrajectoryDataPoint; val: number } => item !== null);

  const hasEnoughPoints = validData.length >= 2;

  const values = validData.map((d) => d.val);
  const rawMax = values.length > 0 ? Math.max(...values) : 1;
  const rawMin = values.length > 0 ? Math.min(...values) : 0;

  const span = Math.max(1, rawMax - rawMin);
  const pad = span * 0.14;
  const minVal =
    selectedMetric === 'margin'
      ? rawMin < 0
        ? Math.floor(rawMin - pad)
        : Math.max(0, Math.floor(rawMin * 0.75))
      : rawMin < 0
      ? rawMin - pad
      : 0;
  const maxVal = rawMax > minVal ? rawMax + pad : minVal + 1;

  const width = 600;
  const height = 168;
  const paddingLeft = 50;
  const paddingRight = 76;
  const paddingTop = 20;
  const paddingBottom = 24;
  const chartW = width - paddingLeft - paddingRight;
  const chartH = height - paddingTop - paddingBottom;

  const points = validData.map((entry, i) => {
    const val = entry.val;
    const x =
      validData.length === 1
        ? paddingLeft + chartW / 2
        : paddingLeft + (i / (validData.length - 1)) * chartW;
    const y = paddingTop + chartH - ((val - minVal) / (maxVal - minVal)) * chartH;
    const prevVal = i > 0 ? validData[i - 1].val : null;
    const deltaPct =
      prevVal !== null && prevVal !== 0
        ? selectedMetric === 'margin'
          ? val - prevVal
          : ((val - prevVal) / Math.abs(prevVal)) * 100
        : null;
    return { x, y, data: entry.data, val, deltaPct };
  });

  const pathD = points.reduce((acc, p, i) => {
    return i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
  }, '');

  const baselineY = paddingTop + chartH;
  const areaD =
    points.length > 1
      ? `${pathD} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`
      : '';

  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const seriesDelta =
    firstPoint && lastPoint && firstPoint.val !== 0
      ? selectedMetric === 'margin'
        ? lastPoint.val - firstPoint.val
        : ((lastPoint.val - firstPoint.val) / Math.abs(firstPoint.val)) * 100
      : null;

  const metricLabel =
    selectedMetric === 'revenue'
      ? 'Gross Revenue'
      : selectedMetric === 'netProfit'
      ? 'Net Profit (PAT)'
      : 'Operating Margin';

  const gridLevels = [0, 0.33, 0.66, 1];
  const activeStroke =
    selectedMetric === 'revenue'
      ? 'var(--chart-series-1)'
      : selectedMetric === 'netProfit'
      ? 'var(--chart-series-4)'
      : 'var(--chart-series-2)';

  return (
    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 sm:p-5 flex flex-col justify-between gap-3">
      {/* Header & Metric Callout */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline-subtle)]">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {metricLabel}
            </span>
            <span
              className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]"
              title={companyName}
            >
              {tickerSymbol}
            </span>
          </div>

          {hasEnoughPoints && lastPoint && (
            <div className="flex items-center gap-2 pl-2.5 border-l border-[var(--border-hairline)]">
              <span className="text-sm font-semibold font-mono text-[var(--text-primary)] tabular-nums">
                {formatFullMetric(lastPoint.val, selectedMetric)}
              </span>
              {seriesDelta !== null && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-medium tabular-nums border ${
                    seriesDelta >= 0
                      ? 'bg-[var(--status-positive-bg)] text-[var(--status-positive)] border-[var(--status-positive-border)]'
                      : 'bg-[var(--status-negative-bg)] text-[var(--status-negative)] border-[var(--status-negative-border)]'
                  }`}
                >
                  {seriesDelta >= 0 ? '+' : ''}
                  {seriesDelta.toFixed(1)}
                  {selectedMetric === 'margin' ? 'pp' : '%'}
                </span>
              )}
              <span className="text-[11px] text-[var(--text-muted)] font-mono hidden sm:inline">
                {lastPoint.data.period}
              </span>
            </div>
          )}
        </div>

        {/* Segmented Metric Selector */}
        <div
          role="group"
          aria-label="Trajectory metric selector"
          className="flex items-center gap-1 bg-[var(--bg-surface-subtle)] p-1 rounded-lg border border-[var(--border-hairline)]"
        >
          {(
            [
              { id: 'revenue', label: 'Revenue' },
              { id: 'netProfit', label: 'PAT' },
              { id: 'margin', label: 'Margin %' },
            ] as const
          ).map((tab) => {
            const active = selectedMetric === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedMetric(tab.id);
                  setHoveredIndex(null);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer active:scale-[0.97] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] ${
                  active
                    ? 'bg-[var(--bg-surface-active)] text-[var(--text-on-active)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State or SVG Line & Area Chart */}
      {!hasEnoughPoints ? (
        <div className="py-10 px-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] flex flex-col items-center justify-center text-center gap-2">
          <BarChart3 className="w-5 h-5 text-[var(--text-muted)]" strokeWidth={1.6} />
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Multi-period historical series unavailable for this equity
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            At least two reported fiscal periods are required to plot {metricLabel.toLowerCase()}.
          </p>
        </div>
      ) : (
        <div className="relative w-full aspect-[30/9] min-h-[148px]">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-full overflow-visible"
            role="img"
            aria-label={`${companyName} ${metricLabel} multi-period trajectory`}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={activeStroke} stopOpacity="0.22" />
                <stop offset="100%" stopColor={activeStroke} stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines */}
            {gridLevels.map((pct, i) => {
              const y = paddingTop + pct * chartH;
              const gridVal = maxVal - pct * (maxVal - minVal);
              return (
                <g key={i}>
                  <line
                    x1={paddingLeft}
                    y1={y}
                    x2={width - paddingRight}
                    y2={y}
                    stroke="var(--border-hairline-subtle)"
                    strokeWidth="1"
                  />
                  <text
                    x={paddingLeft - 8}
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--text-muted)"
                    fontSize="9.5"
                    fontFamily="var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {selectedMetric === 'margin'
                      ? `${gridVal.toFixed(0)}%`
                      : Math.abs(gridVal) >= 1000
                      ? `${(gridVal / 1000).toFixed(0)}k`
                      : `${gridVal.toFixed(0)}`}
                  </text>
                </g>
              );
            })}

            {/* Area Fill */}
            {areaD && <path d={areaD} fill={`url(#${gradId})`} />}

            {/* Line Stroke */}
            {pathD && (
              <path
                d={pathD}
                fill="none"
                stroke={activeStroke}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Data Points & X-axis Period Labels */}
            {points.map((p, i) => {
              const isHovered = hoveredIndex === i;
              const isLast = i === points.length - 1;
              return (
                <g
                  key={`${p.data.period}-${i}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${p.data.period}: ${formatFullMetric(p.val, selectedMetric)}`}
                  className="cursor-pointer focus:outline-none"
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onFocus={() => setHoveredIndex(i)}
                  onBlur={() => setHoveredIndex(null)}
                >
                  <circle cx={p.x} cy={p.y} r={16} fill="transparent" />

                  {isLast && (
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={7}
                      fill="var(--accent-primary-muted)"
                      stroke={activeStroke}
                      strokeOpacity={0.45}
                      strokeWidth="1"
                    />
                  )}

                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? 5 : isLast ? 4 : 3}
                    fill={isLast || isHovered ? activeStroke : 'var(--bg-surface)'}
                    stroke={activeStroke}
                    strokeWidth={isHovered ? 2.5 : 1.75}
                  />

                  <text
                    x={p.x}
                    y={height - 4}
                    textAnchor="middle"
                    fill={isHovered || isLast ? 'var(--text-primary)' : 'var(--text-muted)'}
                    fontSize="10"
                    fontFamily="var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {p.data.period}
                  </text>
                </g>
              );
            })}

            {/* End-of-series Callout */}
            {lastPoint && (
              <g pointerEvents="none">
                <text
                  x={lastPoint.x + 10}
                  y={lastPoint.y + 3.5}
                  textAnchor="start"
                  fill={activeStroke}
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {selectedMetric === 'margin'
                    ? `${lastPoint.val.toFixed(1)}%`
                    : formatCompactCr(lastPoint.val)}
                </text>
              </g>
            )}
          </svg>

          {/* Tabular-Nums Floating Tooltip */}
          {hoveredIndex !== null && points[hoveredIndex] && (
            <div
              className="absolute top-0 pointer-events-none transform -translate-x-1/2 -translate-y-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline-strong)] shadow-[var(--shadow-popover)] text-[11px] font-mono tabular-nums z-10 whitespace-nowrap"
              style={{
                left: `${Math.min(86, Math.max(14, (points[hoveredIndex].x / width) * 100))}%`,
              }}
            >
              <div className="flex items-center gap-2">
                <span className="text-[var(--text-muted)]">{points[hoveredIndex].data.period}</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {formatFullMetric(points[hoveredIndex].val, selectedMetric)}
                </span>
                {points[hoveredIndex].deltaPct !== null && (
                  <span
                    className={
                      points[hoveredIndex].deltaPct! >= 0
                        ? 'text-[var(--status-positive)]'
                        : 'text-[var(--status-negative)]'
                    }
                  >
                    ({points[hoveredIndex].deltaPct! >= 0 ? '+' : ''}
                    {points[hoveredIndex].deltaPct!.toFixed(1)}
                    {selectedMetric === 'margin' ? 'pp' : '%'})
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
