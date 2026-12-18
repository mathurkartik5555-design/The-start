'use client';

import React, { useState, useEffect } from 'react';
import { Check, Loader2 } from 'lucide-react';

const PIPELINE_STEPS = [
  {
    id: 1,
    label: 'Exchange Resolution',
    detail: 'Verifying NSE/BSE symbol, ISIN, and listing metadata',
  },
  {
    id: 2,
    label: 'Market & Filings',
    detail: 'Fetching live price action, 52W range, and corporate disclosures',
  },
  {
    id: 3,
    label: 'Financial Statements',
    detail: 'Extracting multi-year P&L, cash flows, and balance sheet ratios',
  },
  {
    id: 4,
    label: 'Thesis Synthesis',
    detail: 'Compiling competitive moats, peer benchmarks, and risk factors',
  },
] as const;

export default function AnalysisSkeleton() {
  const [activeStepIndex, setActiveStepIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStepIndex((prev) => (prev < PIPELINE_STEPS.length - 1 ? prev + 1 : prev));
    }, 2400);

    return () => clearInterval(timer);
  }, []);

  const progressPercent = Math.round(((activeStepIndex + 1) / PIPELINE_STEPS.length) * 100);

  return (
    <div
      className="w-full max-w-6xl mx-auto space-y-6 font-sans"
      role="status"
      aria-live="polite"
      aria-label="Loading equity research dossier"
    >
      {/* 4-Step Deterministic Pipeline Stepper */}
      <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-[var(--border-hairline-subtle)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Loader2
              className="w-4 h-4 text-[var(--accent-primary)] animate-spin shrink-0"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                Preparing fundamental equity dossier
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                {PIPELINE_STEPS[activeStepIndex].detail}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-[var(--text-secondary)] tabular-nums shrink-0">
            Step {activeStepIndex + 1} / {PIPELINE_STEPS.length} · {progressPercent}%
          </span>
        </div>

        {/* Hairline Progress Track */}
        <div className="h-0.5 w-full bg-[var(--bg-surface-subtle)]">
          <div
            className="h-full bg-[var(--accent-primary)] transition-[width] duration-300 ease-[var(--ease-out)]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* 4 Pipeline Steps Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 [&>*:not(:first-child)]:border-t sm:[&>*:not(:first-child)]:border-t-0 sm:[&>*:nth-child(even)]:border-l sm:[&>*:nth-child(n+3)]:border-t lg:[&>*:nth-child(n+3)]:border-t-0 lg:[&>*:not(:first-child)]:border-l [&>*]:border-[var(--border-hairline-subtle)]">
          {PIPELINE_STEPS.map((step, idx) => {
            const isComplete = idx < activeStepIndex;
            const isCurrent = idx === activeStepIndex;
            return (
              <div
                key={step.id}
                className={`px-4 py-3 flex items-center gap-2.5 ${
                  isCurrent ? 'bg-[var(--bg-surface)]' : 'bg-[var(--bg-surface)]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-mono tabular-nums border shrink-0 ${
                    isComplete
                      ? 'bg-[var(--status-positive-bg)] text-[var(--status-positive)] border-[var(--status-positive-border)]'
                      : isCurrent
                      ? 'bg-[var(--accent-primary-muted)] text-[var(--accent-primary)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                  }`}
                >
                  {isComplete ? (
                    <Check className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                  ) : (
                    step.id
                  )}
                </span>
                <span
                  className={`text-xs font-medium truncate ${
                    isCurrent
                      ? 'text-[var(--text-primary)]'
                      : isComplete
                      ? 'text-[var(--text-secondary)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {step.id}. {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Wireframe HeroKpiStrip Skeleton */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 5 Cols: Identity + Price + Range */}
          <div className="lg:col-span-5 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="h-5 w-16 rounded-md animate-shimmer" />
                <div className="h-5 w-20 rounded-md animate-shimmer" />
              </div>
              <div className="h-7 w-64 max-w-full rounded-md animate-shimmer" />
              <div className="h-4 w-44 rounded animate-shimmer" />
            </div>

            <div className="pt-2 flex items-baseline gap-3">
              <div className="h-8 w-32 rounded-md animate-shimmer" />
              <div className="h-5 w-20 rounded-md animate-shimmer" />
            </div>

            <div className="h-12 w-full rounded-lg animate-shimmer border border-[var(--border-hairline-subtle)]" />
          </div>

          {/* Right 7 Cols: Action Bar + 3x2 KPI Grid */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-start lg:justify-end gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-8 w-20 rounded-lg animate-shimmer" />
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 border border-[var(--border-hairline)] rounded-lg overflow-hidden [&>*:nth-child(even)]:border-l [&>*:nth-child(n+3)]:border-t sm:[&>*:nth-child(even)]:border-l-0 sm:[&>*:nth-child(n+3)]:border-t-0 sm:[&>*:not(:nth-child(3n+1))]:border-l sm:[&>*:nth-child(n+4)]:border-t [&>*]:border-[var(--border-hairline-subtle)]">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="p-3 space-y-2">
                  <div className="h-3 w-16 rounded animate-shimmer" />
                  <div className="h-5 w-20 rounded animate-shimmer" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Wireframe 6-Tab Segmented Workspace Bar */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-3 py-2 flex items-center gap-2 overflow-hidden">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="h-8 w-24 rounded-lg animate-shimmer shrink-0" />
        ))}
      </div>

      {/* Wireframe 2-Column Analytical Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2].map((card) => (
          <div
            key={card}
            className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--border-hairline-subtle)]">
              <div className="h-4 w-40 rounded animate-shimmer" />
              <div className="h-4 w-16 rounded animate-shimmer" />
            </div>
            <div className="space-y-2.5">
              <div className="h-3.5 w-full rounded animate-shimmer" />
              <div className="h-3.5 w-11/12 rounded animate-shimmer" />
              <div className="h-3.5 w-4/5 rounded animate-shimmer" />
            </div>
            <div className="h-36 w-full rounded-lg animate-shimmer border border-[var(--border-hairline-subtle)]" />
          </div>
        ))}
      </div>
    </div>
  );
}
