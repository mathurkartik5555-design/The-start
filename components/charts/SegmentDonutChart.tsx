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
  'var(--chart-series-1)',
  'var(--chart-series-2)',
  'var(--chart-series-3)',
  'var(--chart-series-4)',
  'var(--chart-series-5)',
  'var(--chart-series-6)',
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

function hasValidValue(val?: string): boolean {
  if (!val) return false;
  const trimmed = val.trim().toLowerCase();
  return (
    trimmed !== '' &&
    trimmed !== 'n/a' &&
    trimmed !== 'na' &&
    trimmed !== 'null' &&
    trimmed !== 'undefined' &&
    trimmed !== '—' &&
    trimmed !== '-'
  );
}

export default function SegmentDonutChart({
  revenueMix = [],
  title = 'Segment revenue distribution',
}: SegmentDonutChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const parsedItems = (revenueMix || []).map((item) => ({
    segment: item.segment || 'Other Operations',
    rawPercentage: item.percentage,
    numericVal: parseNumericPercentage(item.percentage),
    description: item.description,
    value: hasValidValue(item.value) ? item.value!.trim() : undefined,
  }));

  const rawTotal = parsedItems.reduce((acc, curr) => acc + curr.numericVal, 0);

  const items = parsedItems
    .map((item) => {
      const normalizedPct =
        rawTotal > 0
          ? Number(((item.numericVal / rawTotal) * 100).toFixed(1))
          : Number((100 / (parsedItems.length || 1)).toFixed(1));
      return {
        ...item,
        normalizedPct,
      };
    })
    .sort((a, b) => b.normalizedPct - a.normalizedPct);

  const topSegment = items[0];
  const anyHasValue = items.some((item) => Boolean(item.value));

  return (
    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 sm:p-5 flex flex-col justify-between gap-4">
      {/* Header + Top-Segment Callout */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline-subtle)]">
        <div className="flex items-center gap-2 min-w-0">
          <PieChart className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" strokeWidth={1.6} />
          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
            {title}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {topSegment && (
            <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] text-[11px] font-mono text-[var(--text-secondary)] tabular-nums">
              Lead:{' '}
              <span className="text-[var(--status-positive)] font-semibold">
                {topSegment.normalizedPct.toFixed(1)}%
              </span>
            </span>
          )}
          <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
            {items.length} {items.length === 1 ? 'segment' : 'segments'}
          </span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="py-8 px-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] text-center text-xs text-[var(--text-muted)]">
          No segment mix disclosed
        </div>
      ) : (
        <div className="space-y-4">
          {/* Horizontal Stacked Proportional Bar */}
          <div className="relative">
            <div
              className="w-full h-3.5 rounded-md bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] overflow-hidden flex gap-px p-[1px]"
              role="img"
              aria-label="Segment revenue proportional distribution bar"
            >
              {items.map((item, idx) => {
                const color = PALETTE[idx % PALETTE.length];
                const isHovered = hoveredIdx === idx;
                const isDimmed = hoveredIdx !== null && !isHovered;

                return (
                  <div
                    key={`${item.segment}-${idx}`}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    style={{
                      width: `${Math.max(item.normalizedPct, 1)}%`,
                      backgroundColor: color,
                      opacity: isDimmed ? 0.35 : 1,
                    }}
                    className="h-full first:rounded-l-[4px] last:rounded-r-[4px] cursor-pointer transition-opacity duration-150 ease-[var(--ease-out)]"
                    title={`${item.segment}: ${item.normalizedPct.toFixed(1)}%${item.value ? ` (${item.value})` : ''}`}
                  />
                );
              })}
            </div>

            {/* Active Segment Tooltip Callout */}
            {hoveredIdx !== null && items[hoveredIdx] && (
              <div className="mt-2 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] text-[11px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: PALETTE[hoveredIdx % PALETTE.length] }}
                  />
                  <span className="text-[var(--text-primary)] font-medium truncate">
                    {items[hoveredIdx].segment}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 font-mono tabular-nums">
                  {items[hoveredIdx].value && (
                    <span className="text-[var(--text-secondary)]">{items[hoveredIdx].value}</span>
                  )}
                  <span className="text-[var(--status-positive)] font-semibold">
                    {items[hoveredIdx].normalizedPct.toFixed(1)}%
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Sorted Breakdown Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-muted)]">
                  <th className="py-1.5 pr-3 font-medium">Segment</th>
                  <th className="py-1.5 px-2 font-medium w-24 sm:w-32">Share</th>
                  {anyHasValue && (
                    <th className="py-1.5 px-2 font-medium text-right">Value</th>
                  )}
                  <th className="py-1.5 pl-2 font-medium text-right">Mix %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline-subtle)]">
                {items.map((item, idx) => {
                  const color = PALETTE[idx % PALETTE.length];
                  const isHovered = hoveredIdx === idx;
                  const isDimmed = hoveredIdx !== null && !isHovered;

                  return (
                    <tr
                      key={`${item.segment}-${idx}`}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className={`cursor-pointer transition-[background-color,opacity] duration-150 ease-[var(--ease-out)] ${
                        isHovered
                          ? 'bg-[var(--bg-surface-hover)]/60'
                          : isDimmed
                          ? 'opacity-55'
                          : 'hover:bg-[var(--bg-surface-subtle)]'
                      }`}
                    >
                      <td className="py-2.5 pr-3 align-top">
                        <div className="flex items-start gap-2">
                          <span
                            className="w-2 h-2 rounded-full flex-shrink-0 mt-1.5"
                            style={{ backgroundColor: color }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[var(--text-primary)] leading-snug">
                              {item.segment}
                            </div>
                            {item.description && (
                              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 align-middle">
                        <div className="w-full h-1.5 rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-opacity duration-150 ease-[var(--ease-out)]"
                            style={{
                              width: `${Math.min(100, Math.max(2, item.normalizedPct))}%`,
                              backgroundColor: color,
                            }}
                          />
                        </div>
                      </td>
                      {anyHasValue && (
                        <td className="py-2.5 px-2 align-middle text-right font-mono text-[11px] text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
                          {item.value ?? 'N/A'}
                        </td>
                      )}
                      <td className="py-2.5 pl-2 align-middle text-right font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                        {item.normalizedPct.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
