'use client';

import React, { useState } from 'react';
import { CompanyAnalysis } from '@/lib/types';
import { Layers } from 'lucide-react';

interface FinancialWaterfallBridgeProps {
  analysis: CompanyAnalysis;
}

interface WaterfallStep {
  label: string;
  tag: string;
  pct: number;
  amount: string;
  barColor: string;
  sign: string;
  desc: string;
}

function parseCrValue(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;

  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '—' || trimmed === '-' || /^n\/?a$/i.test(trimmed)) {
    return null;
  }

  const isParenNegative = /^\(.*\)$/.test(trimmed);
  const stripped = trimmed.replace(/[₹$,\s]/g, '').replace(/[()]/g, '');
  const match = stripped.match(/[+-]?\d+(?:\.\d+)?/);
  if (!match) return null;

  let num = parseFloat(match[0]);
  if (!Number.isFinite(num)) return null;
  if (isParenNegative && num > 0) num = -num;
  if (/\blakhs?\b/i.test(trimmed) && !/\bcr(?:ore)?s?\b/i.test(trimmed)) {
    num = num / 100;
  }
  return num;
}

function parsePctValue(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '—' || trimmed === '-' || /^n\/?a$/i.test(trimmed)) {
    return null;
  }
  const isParenNegative = /^\(.*\)$/.test(trimmed);
  const stripped = trimmed.replace(/[₹$,%\s]/g, '').replace(/[()]/g, '');
  const match = stripped.match(/[+-]?\d+(?:\.\d+)?/);
  if (!match) return null;
  let num = parseFloat(match[0]);
  if (!Number.isFinite(num)) return null;
  if (isParenNegative && num > 0) num = -num;
  return num;
}

function formatCrAmount(num: number): string {
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
}

export default function FinancialWaterfallBridge({ analysis }: FinancialWaterfallBridgeProps) {
  const [viewMode, setViewMode] = useState<'percent' | 'absolute'>('percent');
  const ds = analysis.section2?.detailedStatement;
  const km = analysis.section2?.keyMetrics;

  const steps: WaterfallStep[] = [];
  const latestIdx = ds?.periods && ds.periods.length > 0 ? ds.periods.length - 1 : -1;

  const revRaw = latestIdx >= 0 ? ds?.revenue?.values?.[latestIdx] : km?.revenueLatest;
  const revNum = parseCrValue(revRaw) ?? parseCrValue(km?.revenueLatest);

  if (revNum !== null && revNum > 0) {
    const revStr = revRaw && revRaw !== 'N/A' ? String(revRaw) : formatCrAmount(revNum);
    steps.push({
      label: 'Gross Revenue',
      tag: 'Topline',
      pct: 100,
      amount: revStr,
      barColor: 'bg-[var(--chart-series-5)]',
      sign: '+',
      desc: 'Total reported sales from operations',
    });

    const getStepVal = (line?: { values?: string[] }) => {
      if (!line || latestIdx < 0) return null;
      const raw = line.values?.[latestIdx];
      const num = parseCrValue(raw);
      return num !== null ? { raw: String(raw), num } : null;
    };

    const cogs = getStepVal(ds?.cogs);
    if (cogs) {
      steps.push({
        label: 'Cost of Goods (COGS)',
        tag: 'Direct Costs',
        pct: Number(((Math.abs(cogs.num) / revNum) * 100).toFixed(1)),
        amount: cogs.raw,
        barColor: 'bg-[var(--status-negative)]',
        sign: '-',
        desc: ds?.cogs?.note || 'Direct raw materials and production inputs',
      });
    }

    const gp = getStepVal(ds?.grossProfit);
    if (gp) {
      const pct = Number(((gp.num / revNum) * 100).toFixed(1));
      steps.push({
        label: 'Gross Profit (GP)',
        tag: 'Gross Margin',
        pct,
        amount: gp.raw,
        barColor: 'bg-[var(--status-positive)]',
        sign: '=',
        desc: `${pct.toFixed(1)}% gross margin after direct costs`,
      });
    }

    const opex = getStepVal(ds?.opex);
    if (opex) {
      steps.push({
        label: 'Operating Opex',
        tag: 'Admin & Selling',
        pct: Number(((Math.abs(opex.num) / revNum) * 100).toFixed(1)),
        amount: opex.raw,
        barColor: 'bg-[var(--status-negative)]',
        sign: '-',
        desc: 'Employee, logistics, selling & administrative costs',
      });
    }

    const ebitda = getStepVal(ds?.ebitda);
    if (ebitda) {
      const pct = Number(((ebitda.num / revNum) * 100).toFixed(1));
      steps.push({
        label: 'Operating EBITDA',
        tag: 'Core Earnings',
        pct,
        amount: ebitda.raw,
        barColor: 'bg-[var(--chart-series-1)]',
        sign: '=',
        desc: `${ds?.ebitda?.margin && ds.ebitda.margin !== 'N/A' ? ds.ebitda.margin : `${pct.toFixed(1)}%`} operating EBITDA margin`,
      });
    } else if (km?.ebitdaMargin) {
      const opmPct = parsePctValue(km.ebitdaMargin);
      if (opmPct !== null) {
        steps.push({
          label: 'Operating EBITDA',
          tag: 'Core Earnings',
          pct: Number(opmPct.toFixed(1)),
          amount: formatCrAmount((revNum * opmPct) / 100),
          barColor: opmPct < 0 ? 'bg-[var(--status-negative)]' : 'bg-[var(--chart-series-1)]',
          sign: '=',
          desc: `${opmPct.toFixed(1)}% reported operating margin`,
        });
      }
    }

    const dna = getStepVal(ds?.depreciation);
    const tax = getStepVal(ds?.taxExpense);
    if (dna && tax) {
      const combined = Math.abs(dna.num) + Math.abs(tax.num);
      steps.push({
        label: 'Taxes & D&A',
        tag: 'Statutory & D&A',
        pct: Number(((combined / revNum) * 100).toFixed(1)),
        amount: formatCrAmount(combined),
        barColor: 'bg-[var(--text-muted)]',
        sign: '-',
        desc: `Depreciation (${dna.raw}) + Corporate Tax (${tax.raw})`,
      });
    } else if (tax) {
      steps.push({
        label: 'Corporate Tax',
        tag: 'Statutory Tax',
        pct: Number(((Math.abs(tax.num) / revNum) * 100).toFixed(1)),
        amount: tax.raw,
        barColor: 'bg-[var(--text-muted)]',
        sign: '-',
        desc: 'Reported income tax expense',
      });
    }

    const pat = getStepVal(ds?.pat);
    const patFallbackNum = parseCrValue(km?.netProfitPAT);
    if (pat) {
      const pct = Number(((pat.num / revNum) * 100).toFixed(1));
      steps.push({
        label: 'Net Profit (PAT)',
        tag: 'Bottomline',
        pct,
        amount: pat.raw,
        barColor: pat.num < 0 ? 'bg-[var(--status-negative)]' : 'bg-[var(--status-positive)]',
        sign: '=',
        desc: 'Net profit attributable to shareholders',
      });
    } else if (patFallbackNum !== null) {
      const pct = Number(((patFallbackNum / revNum) * 100).toFixed(1));
      steps.push({
        label: 'Net Profit (PAT)',
        tag: 'Bottomline',
        pct,
        amount: km?.netProfitPAT && km.netProfitPAT !== 'N/A' ? km.netProfitPAT : formatCrAmount(patFallbackNum),
        barColor: patFallbackNum < 0 ? 'bg-[var(--status-negative)]' : 'bg-[var(--status-positive)]',
        sign: '=',
        desc: 'Verified LTM net profit after tax',
      });
    }

    const fcff = getStepVal(ds?.fcff);
    if (fcff) {
      const pct = Number(((fcff.num / revNum) * 100).toFixed(1));
      steps.push({
        label: 'Free Cash Flow (FCFF)',
        tag: 'Cash to Firm',
        pct,
        amount: fcff.raw,
        barColor: 'bg-[var(--accent-primary)]',
        sign: '→',
        desc: 'Operating cash flow less capital expenditure reinvestment',
      });
    }
  }

  const hasWaterfall = steps.length >= 2;
  const periodLabel = latestIdx >= 0 ? ds?.periods?.[latestIdx] : undefined;

  return (
    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 sm:p-5 space-y-4">
      {/* Header & Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline-subtle)]">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-[var(--accent-primary)] flex-shrink-0" strokeWidth={1.6} />
          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
            P&amp;L &amp; cash flow conversion bridge
          </span>
          {periodLabel && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border border-[var(--border-hairline)]">
              {periodLabel}
            </span>
          )}
        </div>

        <div
          role="group"
          aria-label="Waterfall display unit"
          className="flex items-center gap-1 bg-[var(--bg-surface-subtle)] p-1 rounded-lg border border-[var(--border-hairline)]"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'percent'}
            onClick={() => setViewMode('percent')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer active:scale-[0.97] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] ${
              viewMode === 'percent'
                ? 'bg-[var(--bg-surface-active)] text-[var(--text-on-active)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            % of Revenue
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'absolute'}
            onClick={() => setViewMode('absolute')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer active:scale-[0.97] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] ${
              viewMode === 'absolute'
                ? 'bg-[var(--bg-surface-active)] text-[var(--text-on-active)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            ₹ Amount
          </button>
        </div>
      </div>

      {!hasWaterfall ? (
        <div className="py-8 px-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] text-center text-xs text-[var(--text-muted)]">
          Line-item waterfall unavailable in current filing
        </div>
      ) : (
        <div className="space-y-2.5">
          {steps.map((step, idx) => (
            <div
              key={`${step.label}-${idx}`}
              className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] hover:border-[var(--border-hairline-strong)] transition-[border-color] duration-150 ease-[var(--ease-out)] space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-4 text-center font-mono font-semibold text-[var(--text-muted)]">
                    {step.sign}
                  </span>
                  <span className="font-semibold text-[var(--text-primary)] truncate">
                    {step.label}
                  </span>
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hidden sm:inline">
                    {step.tag}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0 font-mono tabular-nums">
                  <span className="text-xs font-semibold text-[var(--text-primary)] text-right">
                    {viewMode === 'percent' ? `${step.pct.toFixed(1)}%` : step.amount}
                  </span>
                </div>
              </div>

              <div className="w-full bg-[var(--bg-surface)] border border-[var(--border-hairline-subtle)] rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-full rounded-full ${step.barColor}`}
                  style={{ width: `${Math.min(100, Math.max(4, Math.abs(step.pct)))}%` }}
                />
              </div>

              <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 pl-6">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
