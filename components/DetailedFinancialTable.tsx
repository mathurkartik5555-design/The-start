'use client';

import React, { useMemo, useState } from 'react';
import { CompanyAnalysis } from '@/lib/types';
import { formatParentheses } from '@/lib/formatters';
import {
  ShieldCheck,
  Calculator,
  Download,
  Search,
  X,
  Info,
} from 'lucide-react';

type TableViewMode = 'absolute' | 'yoy' | 'commonSize';
type UnitScale = 'cr' | 'lakh';

const KEY_YOY_ROW_IDS = new Set(['revenue', 'ebitda', 'pat']);

interface StatementRow {
  id: string;
  category: 'pl' | 'cashflow';
  name: string;
  tag: string;
  isPrimary: boolean;
  isPercentRow?: boolean;
  isPerShare?: boolean;
  values: string[];
  pctOfRev: string;
  yoy: string;
  note: string;
}

function cleanMetricOrNA(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return 'N/A';
  const s = String(val).trim();
  if (!s || s === '—' || s === '-' || s === '--' || /^n\/?a$/i.test(s)) {
    return 'N/A';
  }
  return s;
}

/**
 * Extracts a numeric value in ₹ Crore (or per-share ₹ for EPS) from formatted strings
 * such as "₹59,101 Cr", "(₹1,234 Cr)", "₹12.20", or "450 Lakh".
 */
function parseNumericValue(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;

  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '—' || trimmed === '-' || trimmed === '--' || /^n\/?a$/i.test(trimmed)) {
    return null;
  }

  const isParenNegative = /^\(.*\)$/.test(trimmed);
  const stripped = trimmed.replace(/[₹$,\s]/g, '').replace(/[()]/g, '');
  const match = stripped.match(/[+-]?\d+(?:\.\d+)?/);
  if (!match) return null;

  let num = parseFloat(match[0]);
  if (!Number.isFinite(num)) return null;
  if (isParenNegative && num > 0) {
    num = -num;
  }

  if (/\blakhs?\b/i.test(trimmed) && !/\bcr(?:ore)?s?\b/i.test(trimmed)) {
    num = num / 100;
  }

  return num;
}

function computeYoYPercent(currentRaw: string, prevRaw: string | undefined): number | null {
  if (prevRaw === undefined) return null;
  const curr = parseNumericValue(currentRaw);
  const prev = parseNumericValue(prevRaw);
  if (curr === null || prev === null || prev === 0) return null;
  const pct = ((curr - prev) / Math.abs(prev)) * 100;
  if (!Number.isFinite(pct)) return null;
  return Math.abs(pct) < 0.05 ? 0 : pct;
}

function formatSignedPercent(pct: number): string {
  if (!Number.isFinite(pct)) return 'N/A';
  const normalized = Math.abs(pct) < 0.05 ? 0 : pct;
  const sign = normalized > 0 ? '+' : '';
  return `${sign}${normalized.toFixed(1)}%`;
}

function computeSafeCagr(values: string[], isPercentRow?: boolean): string {
  if (isPercentRow || values.length < 2) return 'N/A';

  const indexedNums = values
    .map((v, idx) => ({ idx, num: parseNumericValue(v) }))
    .filter((entry): entry is { idx: number; num: number } => entry.num !== null);

  if (indexedNums.length < 2) return 'N/A';

  const first = indexedNums[0];
  const last = indexedNums[indexedNums.length - 1];
  const span = last.idx - first.idx;
  if (span < 1 || first.num <= 0 || last.num <= 0) return 'N/A';

  const cagrPct = (Math.pow(last.num / first.num, 1 / span) - 1) * 100;
  if (!Number.isFinite(cagrPct)) return 'N/A';
  return formatSignedPercent(cagrPct);
}

function formatLakhAmount(crVal: number): string {
  const lakhVal = crVal * 100;
  const sign = lakhVal < 0 ? '-' : '';
  const abs = Math.abs(lakhVal);
  const formatted = abs.toLocaleString('en-IN', {
    maximumFractionDigits: abs >= 100 ? 0 : 2,
  });
  return `${sign}₹${formatted} Lakh`;
}

function padValues(values: string[] | undefined, length: number): string[] {
  const arr = Array.isArray(values) ? values : [];
  return Array.from({ length }, (_, idx) => cleanMetricOrNA(arr[idx]));
}

interface DetailedFinancialTableProps {
  analysis: CompanyAnalysis;
}

export default function DetailedFinancialTable({ analysis }: DetailedFinancialTableProps) {
  const [filterView, setFilterView] = useState<'all' | 'pl' | 'cashflow'>('all');
  const [viewMode, setViewMode] = useState<TableViewMode>('absolute');
  const [unitScale, setUnitScale] = useState<UnitScale>('cr');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const ds = analysis.section2?.detailedStatement;
  const km = analysis.section2?.keyMetrics;
  const hasDetailedStatement = Boolean(ds && Array.isArray(ds.periods) && ds.periods.length > 0);

  const periods = useMemo(
    () => (hasDetailedStatement && ds?.periods ? ds.periods : ['LTM / Latest']),
    [hasDetailedStatement, ds]
  );

  const statementRows: StatementRow[] = useMemo(() => {
    if (!hasDetailedStatement || !ds) {
      const rev = cleanMetricOrNA(km?.revenueLatest);
      const pat = cleanMetricOrNA(km?.netProfitPAT);
      const ebitdaMargin = cleanMetricOrNA(km?.ebitdaMargin);
      const roce = cleanMetricOrNA(km?.roce);
      const roe = cleanMetricOrNA(km?.roe);

      const revNum = parseNumericValue(rev);
      const patNum = parseNumericValue(pat);
      const patPctOfRev =
        revNum !== null && revNum > 0 && patNum !== null
          ? `${((patNum / revNum) * 100).toFixed(1)}%`
          : 'N/A';

      return [
        {
          id: 'revenue',
          category: 'pl',
          name: 'Gross Revenue from Operations',
          tag: 'Topline',
          isPrimary: true,
          values: [rev],
          pctOfRev: rev === 'N/A' ? 'N/A' : '100.0%',
          yoy: cleanMetricOrNA(km?.revenueGrowthYoY),
          note: 'Latest verified consolidated operating revenue',
        },
        {
          id: 'ebitda-margin',
          category: 'pl',
          name: 'Operating Margin (OPM / EBITDA %)',
          tag: 'Margin %',
          isPrimary: false,
          isPercentRow: true,
          values: [ebitdaMargin],
          pctOfRev: ebitdaMargin,
          yoy: 'N/A',
          note: 'Operating profit margin reported in latest filings',
        },
        {
          id: 'pat',
          category: 'pl',
          name: '(=) Net Profit (PAT / Bottomline)',
          tag: 'Net Profit',
          isPrimary: true,
          values: [pat],
          pctOfRev: patPctOfRev,
          yoy: cleanMetricOrNA(km?.patGrowthYoY),
          note: 'Net profit attributable to equity shareholders',
        },
        {
          id: 'roce',
          category: 'pl',
          name: 'Return on Capital Employed (ROCE)',
          tag: 'Efficiency',
          isPrimary: false,
          isPercentRow: true,
          values: [roce],
          pctOfRev: 'N/A',
          yoy: 'N/A',
          note: 'Pre-tax return on total capital employed',
        },
        {
          id: 'roe',
          category: 'pl',
          name: 'Return on Equity (ROE)',
          tag: 'Efficiency',
          isPrimary: false,
          isPercentRow: true,
          values: [roe],
          pctOfRev: 'N/A',
          yoy: 'N/A',
          note: 'Net profit return on shareholder equity',
        },
      ];
    }

    const len = periods.length;
    const revValues = padValues(ds.revenue?.values, len);
    const latestRevNum = parseNumericValue(revValues[len - 1]);

    const calcPctOfRev = (values: string[], explicit?: string, isPerShare?: boolean): string => {
      if (isPerShare) return 'N/A';
      const cleanedExplicit = cleanMetricOrNA(explicit);
      if (cleanedExplicit !== 'N/A') return cleanedExplicit;
      const latestValNum = parseNumericValue(values[len - 1]);
      if (latestRevNum !== null && latestRevNum > 0 && latestValNum !== null) {
        return `${((latestValNum / latestRevNum) * 100).toFixed(1)}%`;
      }
      return 'N/A';
    };

    const calcLatestYoY = (values: string[], explicit?: string): string => {
      const cleanedExplicit = cleanMetricOrNA(explicit);
      if (cleanedExplicit !== 'N/A') return cleanedExplicit;
      if (len >= 2) {
        const pct = computeYoYPercent(values[len - 1], values[len - 2]);
        if (pct !== null) return formatSignedPercent(pct);
      }
      return 'N/A';
    };

    const rows: StatementRow[] = [];

    const pushIfPresent = (
      id: string,
      category: 'pl' | 'cashflow',
      name: string,
      tag: string,
      isPrimary: boolean,
      rawValues: string[] | undefined,
      note: string,
      opts?: {
        explicitPctOfRev?: string;
        explicitYoY?: string;
        isPerShare?: boolean;
        required?: boolean;
      }
    ) => {
      const padded = padValues(rawValues, len);
      const hasAnyNumeric = padded.some((v) => v !== 'N/A');
      if (!opts?.required && !hasAnyNumeric) return;
      rows.push({
        id,
        category,
        name,
        tag,
        isPrimary,
        isPerShare: opts?.isPerShare,
        values: padded,
        pctOfRev: calcPctOfRev(padded, opts?.explicitPctOfRev, opts?.isPerShare),
        yoy: calcLatestYoY(padded, opts?.explicitYoY),
        note,
      });
    };

    pushIfPresent(
      'revenue',
      'pl',
      'Gross Revenue from Operations',
      'Topline',
      true,
      ds.revenue?.values,
      'Net sales from consolidated operational business divisions',
      {
        explicitPctOfRev: ds.revenue?.pctOfRev || '100.0%',
        explicitYoY: ds.revenue?.yoyGrowth || km?.revenueGrowthYoY,
        required: true,
      }
    );
    pushIfPresent(
      'cogs',
      'pl',
      '(-) Cost of Goods Sold (COGS)',
      'Direct Costs',
      false,
      ds.cogs?.values,
      ds.cogs?.note || 'Direct raw materials and production inputs consumed',
      { explicitPctOfRev: ds.cogs?.pctOfRev, explicitYoY: ds.cogs?.yoyGrowth }
    );
    pushIfPresent(
      'gp',
      'pl',
      '(=) Gross Profit (GP)',
      'Gross Profit',
      true,
      ds.grossProfit?.values,
      'Revenue minus direct COGS; structural product pricing power',
      { explicitYoY: ds.grossProfit?.yoyGrowth }
    );
    pushIfPresent(
      'opex',
      'pl',
      '(-) Operating & Admin Opex',
      'Opex',
      false,
      ds.opex?.values,
      'Employee, logistics, selling & administrative expenses',
      { explicitPctOfRev: ds.opex?.pctOfRev, explicitYoY: ds.opex?.yoyGrowth }
    );
    pushIfPresent(
      'ebitda',
      'pl',
      '(=) Operating EBITDA',
      'Core EBITDA',
      true,
      ds.ebitda?.values,
      'Earnings before Interest, Tax, Depreciation & Amortization',
      { explicitYoY: ds.ebitda?.yoyGrowth, required: true }
    );
    pushIfPresent(
      'dna',
      'pl',
      '(-) Depreciation & Amortization (D&A)',
      'D&A',
      false,
      ds.depreciation?.values,
      'Non-cash depreciation and amortization charges',
      { explicitPctOfRev: ds.depreciation?.pctOfRev }
    );
    pushIfPresent(
      'ebit',
      'pl',
      '(=) Operating Profit (EBIT)',
      'EBIT',
      false,
      ds.ebit?.values,
      'Operating profit before financing costs and non-operating income',
      { explicitYoY: ds.ebit?.yoyGrowth }
    );
    pushIfPresent(
      'financeCosts',
      'pl',
      '(-) Finance / Interest Expense',
      'Interest',
      false,
      ds.financeCosts?.values,
      ds.financeCosts?.note || 'Debt servicing and interest obligations'
    );
    pushIfPresent(
      'otherIncome',
      'pl',
      '(+) Other Income / Treasury',
      'Treasury',
      false,
      ds.otherIncome?.values,
      'Non-operating treasury yield and other income'
    );
    pushIfPresent(
      'pbt',
      'pl',
      '(=) Profit Before Tax (PBT)',
      'PBT',
      true,
      ds.pbt?.values,
      'Consolidated pre-tax earnings',
      { explicitYoY: ds.pbt?.yoyGrowth }
    );
    pushIfPresent(
      'tax',
      'pl',
      '(-) Corporate Tax Expense',
      'Taxes',
      false,
      ds.taxExpense?.values,
      'Statutory corporate income tax provision'
    );
    pushIfPresent(
      'pat',
      'pl',
      '(=) Net Profit (PAT / Bottomline)',
      'Net Profit',
      true,
      ds.pat?.values,
      'Net earnings belonging to equity shareholders',
      { explicitYoY: ds.pat?.yoyGrowth || km?.patGrowthYoY, required: true }
    );
    pushIfPresent(
      'eps',
      'pl',
      'Diluted Earnings Per Share (EPS)',
      '₹ / Share',
      true,
      ds.eps?.values,
      'Per-share net earnings backing each equity unit (exempt from ₹ Cr/Lakh scaling)',
      { explicitYoY: ds.eps?.yoyGrowth, isPerShare: true, required: true }
    );
    pushIfPresent(
      'cfo',
      'cashflow',
      'Cash Flow from Operations (CFO)',
      'Operating Cash',
      true,
      ds.cfo?.values,
      ds.cfo?.cashConversionRate
        ? `Operational cash generated (${ds.cfo.cashConversionRate})`
        : 'Net cash generated from core operating activities'
    );
    pushIfPresent(
      'capex',
      'cashflow',
      '(-) Capital Expenditure (Capex)',
      'Reinvestment',
      false,
      ds.capex?.values,
      'Capital expenditure into plant, machinery & growth assets'
    );
    pushIfPresent(
      'fcff',
      'cashflow',
      '(=) Free Cash Flow to Firm (FCFF)',
      'FCFF Engine',
      true,
      ds.fcff?.values,
      'Surplus operating cash after capital expenditure reinvestment'
    );
    pushIfPresent(
      'fcfe',
      'cashflow',
      '(=) Free Cash Flow to Equity (FCFE)',
      'Shareholder FCF',
      true,
      ds.fcfe?.values,
      'Surplus cash available to equity shareholders'
    );

    return rows;
  }, [hasDetailedStatement, ds, km, periods]);

  const revenueValues = useMemo(
    () => statementRows.find((r) => r.id === 'revenue')?.values || [],
    [statementRows]
  );

  const getCellDisplayText = (row: StatementRow, idx: number): string => {
    const rawVal = cleanMetricOrNA(row.values[idx]);
    if (viewMode === 'absolute') {
      if (rawVal === 'N/A') return 'N/A';
      if (unitScale === 'lakh' && !row.isPerShare && !row.isPercentRow && row.id !== 'eps') {
        const crNum = parseNumericValue(rawVal);
        if (crNum !== null) {
          return formatLakhAmount(crNum);
        }
      }
      return rawVal;
    }

    if (viewMode === 'yoy') {
      if (row.isPercentRow) return 'N/A';
      if (idx === 0) return 'N/A';
      const yoyPct = computeYoYPercent(rawVal, row.values[idx - 1]);
      return yoyPct === null ? 'N/A' : formatSignedPercent(yoyPct);
    }

    // Common-Size (% Rev)
    if (row.id === 'eps' || row.isPerShare || row.isPercentRow) return 'N/A';
    const cellNum = parseNumericValue(rawVal);
    const revNum = parseNumericValue(revenueValues[idx]);
    if (cellNum === null || revNum === null || revNum === 0) return 'N/A';
    const pctOfRev = (cellNum / revNum) * 100;
    if (!Number.isFinite(pctOfRev)) return 'N/A';
    const normalized = Math.abs(pctOfRev) < 0.05 ? 0 : pctOfRev;
    return `${normalized.toFixed(1)}%`;
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return statementRows.filter((r) => {
      if (filterView === 'pl' && r.category !== 'pl') return false;
      if (filterView === 'cashflow' && r.category !== 'cashflow') return false;
      if (q) {
        return (
          r.name.toLowerCase().includes(q) ||
          r.tag.toLowerCase().includes(q) ||
          r.note.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [statementRows, filterView, searchQuery]);

  const handleExportCsv = () => {
    const escapeCsv = (val: string) => {
      let str = String(val ?? '');
      if (/^[=+\-@\t\r]/.test(str) && !/^[+-]\d+(?:\.\d+)?%?$/.test(str)) {
        str = `'${str}`;
      }
      if (/[,"\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = ['Line Item', 'Tag', ...periods, '% Rev', 'YoY', 'CAGR', 'Note'];
    const rows = filteredRows.map((r) => [
      r.name,
      r.tag,
      ...periods.map((_, idx) => getCellDisplayText(r, idx)),
      r.pctOfRev,
      r.yoy,
      computeSafeCagr(r.values, r.isPercentRow),
      r.note,
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const tickerSlug = (analysis.tickerSymbol || analysis.companyName || 'financials')
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-');
    link.href = url;
    link.download = `${tickerSlug}-financial-statement-${filterView}-${viewMode}-${unitScale}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const viewModeOptions: { id: TableViewMode; label: string }[] = [
    { id: 'absolute', label: unitScale === 'cr' ? 'Absolute (₹ Cr)' : 'Absolute (₹ Lakh)' },
    { id: 'yoy', label: 'YoY Growth (%)' },
    { id: 'commonSize', label: 'Common-Size (% Rev)' },
  ];

  const viewModeHint =
    viewMode === 'absolute'
      ? `Values in ${unitScale === 'cr' ? '₹ Crore' : '₹ Lakh'} · EPS fixed in ₹/Share`
      : viewMode === 'yoy'
      ? 'Period-over-period % change vs prior column'
      : 'Each line item expressed as % of period revenue';

  return (
    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 sm:p-5 space-y-4">
      {/* Header & Statement Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline-subtle)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Calculator className="w-4 h-4 text-[var(--accent-primary)] shrink-0" strokeWidth={1.6} />
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
              Detailed multi-year financial statement
            </h3>
            <p className="text-[11px] text-[var(--text-muted)] font-mono">
              {hasDetailedStatement
                ? `Audited Historicals (${periods.length} periods) · EPS in ₹/Share`
                : 'Verified LTM Filing Summary · Partial Period Coverage'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Statement Filter */}
          <div
            role="group"
            aria-label="Statement filter"
            className="flex items-center gap-1 bg-[var(--bg-surface-subtle)] p-1 rounded-lg border border-[var(--border-hairline)]"
          >
            {(
              [
                { id: 'all', label: 'All Metrics' },
                { id: 'pl', label: 'P&L (Rev → PAT)' },
                { id: 'cashflow', label: 'Cash Flows' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={filterView === opt.id}
                onClick={() => setFilterView(opt.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer active:scale-[0.97] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] whitespace-nowrap ${
                  filterView === opt.id
                    ? 'bg-[var(--bg-surface-active)] text-[var(--text-on-active)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Unit Scale Toggle (Cr / Lakh) */}
          <div
            role="group"
            aria-label="Currency unit scale"
            className="flex items-center gap-1 bg-[var(--bg-surface-subtle)] p-1 rounded-lg border border-[var(--border-hairline)]"
          >
            <button
              type="button"
              aria-pressed={unitScale === 'cr'}
              onClick={() => setUnitScale('cr')}
              className={`px-2 py-1 rounded-md text-[11px] font-mono font-medium cursor-pointer active:scale-[0.97] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] ${
                unitScale === 'cr'
                  ? 'bg-[var(--bg-surface-active)] text-[var(--text-on-active)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              ₹ Cr
            </button>
            <button
              type="button"
              aria-pressed={unitScale === 'lakh'}
              onClick={() => setUnitScale('lakh')}
              className={`px-2 py-1 rounded-md text-[11px] font-mono font-medium cursor-pointer active:scale-[0.97] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] ${
                unitScale === 'lakh'
                  ? 'bg-[var(--bg-surface-active)] text-[var(--text-on-active)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              ₹ Lakh
            </button>
          </div>

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCsv}
            title="Download currently displayed table as CSV"
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] flex items-center gap-1.5 transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer whitespace-nowrap print:hidden"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Partial Filing Notice when detailedStatement is absent */}
      {!hasDetailedStatement && (
        <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
          <Info className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" strokeWidth={1.6} />
          <span>
            Multi-year line-item statement unavailable in current filing; displaying verified LTM summary metrics.
          </span>
        </div>
      )}

      {/* Analyst View Mode + Line-Item Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Table calculation view"
            className="inline-flex items-center gap-1 bg-[var(--bg-surface-subtle)] p-1 rounded-lg border border-[var(--border-hairline)]"
          >
            {viewModeOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setViewMode(opt.id)}
                aria-pressed={viewMode === opt.id}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer active:scale-[0.97] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] whitespace-nowrap ${
                  viewMode === opt.id
                    ? 'bg-[var(--bg-surface-active)] text-[var(--text-on-active)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            {viewModeHint}
          </span>
        </div>

        {/* Line-item search filter */}
        <div className="relative w-full md:w-64">
          <Search
            className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.6}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter line items..."
            aria-label="Filter financial statement line items"
            className="w-full bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] focus:border-[var(--border-hairline-strong)] rounded-lg pl-8 pr-7 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear line item filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
          )}
        </div>
      </div>

      {/* Main Tabular Grid */}
      <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-lg">
        <table className="w-full text-left text-xs border-collapse min-w-[680px]">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[11px] font-semibold text-[var(--text-secondary)]">
              <th className="py-2.5 px-3 sticky left-0 bg-[var(--bg-surface-subtle)] z-10 border-r border-[var(--border-hairline-subtle)]">
                Line Item / Metric
              </th>
              <th className="py-2.5 px-3">Tag</th>
              {periods.map((p, idx) => (
                <th
                  key={`${p}-${idx}`}
                  className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                    idx === periods.length - 1
                      ? 'text-[var(--accent-primary)] font-semibold'
                      : ''
                  }`}
                >
                  {formatParentheses(p)}
                </th>
              ))}
              <th className="py-2.5 px-3 text-right font-mono">% of Rev</th>
              <th className="py-2.5 px-3 text-right font-mono">YoY</th>
              <th className="py-2.5 px-3 text-right font-mono">CAGR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline-subtle)]">
            {filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={periods.length + 5}
                  className="py-8 px-4 text-center text-xs text-[var(--text-muted)]"
                >
                  No financial line items match &ldquo;{searchQuery || filterView}&rdquo;.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const cagr = computeSafeCagr(row.values, row.isPercentRow);
                const cagrTone = cagr.startsWith('+')
                  ? 'text-[var(--status-positive)]'
                  : cagr.startsWith('-')
                  ? 'text-[var(--status-negative)]'
                  : 'text-[var(--text-muted)]';

                return (
                  <tr
                    key={row.id}
                    className={`hover:bg-[var(--bg-surface-hover)]/45 transition-colors duration-150 group ${
                      row.isPrimary ? 'bg-[var(--bg-surface-subtle)]/40' : 'bg-[var(--bg-surface)]'
                    }`}
                  >
                    {/* Sticky Metric Name + Note */}
                    <td className="py-2.5 px-3 min-w-[220px] sticky left-0 bg-[var(--bg-surface)] z-10 border-r border-[var(--border-hairline-subtle)]">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-xs ${
                            row.isPrimary
                              ? 'font-semibold text-[var(--text-primary)]'
                              : 'font-medium text-[var(--text-secondary)]'
                          }`}
                        >
                          {formatParentheses(row.name)}
                        </span>
                      </div>
                      {row.note && (
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5 line-clamp-1">
                          {row.note}
                        </p>
                      )}
                    </td>

                    {/* Tag */}
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="px-1.5 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                        {row.tag}
                      </span>
                    </td>

                    {/* Multi-Year Values */}
                    {periods.map((_, idx) => {
                      const rawVal = row.values[idx] ?? 'N/A';
                      const displayText = getCellDisplayText(row, idx);
                      const yoyPct = idx > 0 ? computeYoYPercent(rawVal, row.values[idx - 1]) : null;
                      const showInlineYoY =
                        viewMode === 'absolute' &&
                        KEY_YOY_ROW_IDS.has(row.id) &&
                        yoyPct !== null;

                      let valueTone =
                        idx === periods.length - 1
                          ? 'text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-secondary)]';

                      if (displayText === 'N/A') {
                        valueTone = 'text-[var(--text-muted)]';
                      } else if (viewMode === 'yoy') {
                        if (yoyPct === null) {
                          valueTone = 'text-[var(--text-muted)]';
                        } else if (yoyPct > 0) {
                          valueTone = 'text-[var(--status-positive)] font-medium';
                        } else if (yoyPct < 0) {
                          valueTone = 'text-[var(--status-negative)] font-medium';
                        }
                      }

                      return (
                        <td
                          key={idx}
                          className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap align-top ${valueTone}`}
                        >
                          <div>
                            {viewMode === 'absolute' && unitScale === 'cr' && displayText !== 'N/A'
                              ? formatParentheses(displayText)
                              : displayText}
                          </div>
                          {showInlineYoY && yoyPct !== null && (
                            <div className="text-[11px] font-normal text-[var(--text-muted)] mt-0.5 tabular-nums">
                              {formatSignedPercent(yoyPct)} YoY
                            </div>
                          )}
                        </td>
                      );
                    })}

                    {/* % of Rev */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {row.pctOfRev}
                    </td>

                    {/* YoY Growth */}
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[11px] font-medium ${
                          row.yoy.startsWith('+')
                            ? 'text-[var(--status-positive)] bg-[var(--status-positive-bg)]'
                            : row.yoy.startsWith('-')
                            ? 'text-[var(--status-negative)] bg-[var(--status-negative-bg)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {row.yoy}
                      </span>
                    </td>

                    {/* Computed CAGR */}
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap font-medium ${cagrTone}`}
                    >
                      {cagr}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Explanatory Cash Flow Footnote Strip */}
      <div className="pt-3 border-t border-[var(--border-hairline-subtle)] grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-[var(--text-secondary)]">
        <div className="flex items-start gap-2 bg-[var(--bg-surface-subtle)] p-3 rounded-lg border border-[var(--border-hairline-subtle)]">
          <ShieldCheck
            className="w-4 h-4 text-[var(--status-positive)] flex-shrink-0 mt-0.5"
            strokeWidth={1.6}
          />
          <div>
            <span className="font-semibold text-[var(--text-primary)]">
              Free Cash Flow to Firm (FCFF):
            </span>{' '}
            <code className="text-[var(--accent-primary)] font-mono">
              CFO + Interest × (1 - TaxRate) - Capex
            </code>{' '}
            represents operating cash available to all capital providers after reinvestment.
          </div>
        </div>

        <div className="flex items-start gap-2 bg-[var(--bg-surface-subtle)] p-3 rounded-lg border border-[var(--border-hairline-subtle)]">
          <ShieldCheck
            className="w-4 h-4 text-[var(--status-positive)] flex-shrink-0 mt-0.5"
            strokeWidth={1.6}
          />
          <div>
            <span className="font-semibold text-[var(--text-primary)]">
              Free Cash Flow to Equity (FCFE):
            </span>{' '}
            <code className="text-[var(--accent-primary)] font-mono">
              CFO - Capex + Net Debt Issued
            </code>{' '}
            represents surplus cash attributable to equity shareholders.
          </div>
        </div>
      </div>
    </div>
  );
}
