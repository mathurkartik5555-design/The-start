'use client';

import React, { useEffect, useState } from 'react';
import { Globe2 } from 'lucide-react';
import type { IndiaMacroSnapshot, MacroIndicator } from '@/lib/macro-data';

const SHORT_LABEL_MAP: Record<string, string> = {
  'NY.GDP.MKTP.KD.ZG': 'Real GDP',
  'FP.CPI.TOTL.ZG': 'CPI Inflation',
  'NE.EXP.GNFS.ZS': 'Exports / GDP',
  'BX.KLT.DINV.WD.GD.ZS': 'FDI / GDP',
};

export interface IndiaMacroStripProps {
  initialSnapshot?: IndiaMacroSnapshot | null;
  className?: string;
}

function formatIndicatorLabel(ind: MacroIndicator): string {
  return SHORT_LABEL_MAP[ind.id] || ind.label.replace(/^India\s+/i, '');
}

export default function IndiaMacroStrip({
  initialSnapshot = null,
  className = '',
}: IndiaMacroStripProps) {
  const [snapshot, setSnapshot] = useState<IndiaMacroSnapshot | null>(initialSnapshot);
  const [isLoading, setIsLoading] = useState<boolean>(!initialSnapshot);
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    if (initialSnapshot) return;

    const controller = new AbortController();
    let active = true;

    async function loadMacro() {
      try {
        const res = await fetch('/api/macro', { signal: controller.signal });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as IndiaMacroSnapshot;
        if (active && data && Array.isArray(data.indicators) && data.indicators.length > 0) {
          setSnapshot(data);
          setHasError(false);
        } else if (active) {
          setHasError(true);
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError' && active) {
          setHasError(true);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadMacro();

    return () => {
      active = false;
      controller.abort();
    };
  }, [initialSnapshot]);

  if (hasError && !snapshot) {
    return null;
  }

  if (isLoading && !snapshot) {
    return (
      <section
        aria-label="India macro indicators loading"
        className={`w-full max-w-3xl mx-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden ${className}`}
      >
        <div className="px-4 py-2 border-b border-[var(--border-hairline-subtle)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-2">
          <div className="h-3.5 w-36 rounded animate-shimmer" />
          <div className="h-3.5 w-24 rounded animate-shimmer" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 [&>*:nth-child(even)]:border-l [&>*:nth-child(n+3)]:border-t sm:[&>*:nth-child(n+3)]:border-t-0 sm:[&>*:not(:first-child)]:border-l [&>*]:border-[var(--border-hairline-subtle)]">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="px-4 py-3 space-y-2">
              <div className="h-3 w-20 rounded animate-shimmer" />
              <div className="h-5 w-14 rounded animate-shimmer" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (!snapshot || snapshot.indicators.length === 0) {
    return null;
  }

  const indicators = snapshot.indicators.slice(0, 4);
  const isBaseline = snapshot.source.toLowerCase().includes('baseline');

  return (
    <section
      aria-label="India macroeconomic context"
      className={`w-full max-w-3xl mx-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden text-left ${className}`}
    >
      <div className="px-4 py-2 border-b border-[var(--border-hairline-subtle)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          <Globe2 className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" strokeWidth={1.6} aria-hidden="true" />
          <span>India macro context</span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-muted)]">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isBaseline ? 'bg-[var(--status-warning)]' : 'bg-[var(--status-positive)]'
            }`}
            aria-hidden="true"
          />
          <span>{snapshot.source}</span>
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 [&>*:nth-child(even)]:border-l [&>*:nth-child(n+3)]:border-t sm:[&>*:nth-child(n+3)]:border-t-0 sm:[&>*:not(:first-child)]:border-l [&>*]:border-[var(--border-hairline-subtle)]">
        {indicators.map((ind) => (
          <div key={ind.id} className="px-4 py-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[var(--text-secondary)] truncate">
                {formatIndicatorLabel(ind)}
              </span>
              {ind.year && (
                <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums shrink-0">
                  {ind.year}
                </span>
              )}
            </div>
            <div className="mt-1 text-base font-semibold font-mono text-[var(--text-primary)] tabular-nums">
              {ind.value !== null && Number.isFinite(ind.value)
                ? `${ind.value.toFixed(2).replace(/\.00$/, '.0')}${ind.unit}`
                : 'N/A'}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
