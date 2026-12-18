'use client';

import React, { useId } from 'react';
import { CompanyAnalysis } from '@/lib/types';
import { formatIndianCurrency, formatMultiplier, formatParentheses } from '@/lib/formatters';
import {
  Globe,
  Copy,
  Check,
  Download,
  RefreshCw,
  Bookmark,
  TrendingUp,
  TrendingDown,
  Layers,
  Sparkles,
} from 'lucide-react';

export interface HeroKpiStripProps {
  analysis: CompanyAnalysis;
  isSavedInWatchlist?: boolean;
  onToggleWatchlist?: () => void;
  onOpenSourcesModal?: () => void;
  onOpenComparison?: () => void;
  onOpenCopilot?: () => void;
  onExportPdf?: () => void;
  onCopyMarkdown?: () => void;
  isCopyingMarkdown?: boolean;
  isExportingPdf?: boolean;
  onRefreshQuote?: () => void;
  isRefreshingQuote?: boolean;
  fiftyTwoWeekLow?: number | string;
  fiftyTwoWeekHigh?: number | string;
}

function displayOrNA(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return 'N/A';
  const str = String(val).trim();
  if (!str || str === '—' || str === '-' || str.toUpperCase() === 'N/A') {
    return 'N/A';
  }
  return str;
}

function safeFormatMultiple(val: string | number | null | undefined): string {
  const normalized = displayOrNA(val);
  if (normalized === 'N/A') return 'N/A';
  const formatted = formatMultiplier(normalized);
  if (!formatted || formatted === '—' || /^N\/A/i.test(formatted)) {
    return 'N/A';
  }
  return formatted;
}

function parseNumericPrice(value?: number | string | null): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === '—' || trimmed === '-' || trimmed.toUpperCase() === 'N/A') {
    return null;
  }
  const cleaned = trimmed.replace(/[₹$,\s]/g, '').replace(/[^\d.-]/g, '');
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseSeriesNumber(raw: string): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '—' || trimmed === '-' || trimmed.toUpperCase() === 'N/A') {
    return null;
  }
  const cleaned = trimmed.replace(/[₹$,%\s]/g, '').replace(/,/g, '').replace(/[^\d.-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

interface SparklineData {
  points: number[];
  label: string;
  spanLabel?: string;
  isPositive: boolean;
}

function extractSparklineData(analysis: CompanyAnalysis): SparklineData | null {
  const ext = analysis as unknown as Record<string, unknown>;

  // 1. Prefer explicit price trend points if attached to analysis
  const candidateArrays = [ext.priceTrend, ext.historicalPrices, ext.sparkline];
  for (const candidate of candidateArrays) {
    if (Array.isArray(candidate) && candidate.length >= 2) {
      const nums = candidate
        .map((item) => {
          if (typeof item === 'number') return Number.isFinite(item) ? item : null;
          if (typeof item === 'string') return parseSeriesNumber(item);
          if (item && typeof item === 'object') {
            const obj = item as Record<string, unknown>;
            const val = obj.price ?? obj.close ?? obj.value;
            if (typeof val === 'number') return Number.isFinite(val) ? val : null;
            if (typeof val === 'string') return parseSeriesNumber(val);
          }
          return null;
        })
        .filter((v): v is number => v !== null);

      if (nums.length >= 2) {
        return {
          points: nums,
          label: 'Price trend',
          isPositive: nums[nums.length - 1] >= nums[0],
        };
      }
    }
  }

  // 2. Fallback to Revenue or PAT trajectory from detailedStatement
  const ds = analysis.section2?.detailedStatement;
  if (ds) {
    const periods = Array.isArray(ds.periods) ? ds.periods : [];
    const spanLabel =
      periods.length >= 2 ? `${periods[0]}–${periods[periods.length - 1]}` : undefined;

    const revNums = (ds.revenue?.values || [])
      .map(parseSeriesNumber)
      .filter((v): v is number => v !== null);
    if (revNums.length >= 2) {
      return {
        points: revNums,
        label: 'Rev trajectory',
        spanLabel,
        isPositive: revNums[revNums.length - 1] >= revNums[0],
      };
    }

    const patNums = (ds.pat?.values || [])
      .map(parseSeriesNumber)
      .filter((v): v is number => v !== null);
    if (patNums.length >= 2) {
      return {
        points: patNums,
        label: 'PAT trajectory',
        spanLabel,
        isPositive: patNums[patNums.length - 1] >= patNums[0],
      };
    }
  }

  return null;
}

function extractDayChangePercent(
  analysis: CompanyAnalysis,
  priceSubLabel: string | null
): number | null {
  const ext = analysis as unknown as Record<string, unknown>;
  const rawCandidates = [
    analysis.dayChangePercent,
    ext.changePercent,
    ext.priceChangePercent,
    ext.change1D,
  ];
  for (const c of rawCandidates) {
    if (typeof c === 'number' && Number.isFinite(c)) return c;
    if (typeof c === 'string') {
      const m = c.match(/([+-]?\d+(?:\.\d+)?)\s*%?/);
      if (m) {
        const parsed = Number(m[1]);
        if (Number.isFinite(parsed)) return parsed;
      }
    }
  }
  if (priceSubLabel) {
    const pctMatch = priceSubLabel.match(/([+-]?\d+(?:\.\d+)?)\s*%/);
    if (pctMatch) {
      const parsed = Number(pctMatch[1]);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function extractRangeFromHighlights(
  analysis: CompanyAnalysis
): { low?: string; high?: string } {
  const highlights = analysis.section2?.quarterlyHighlights || [];
  for (const item of highlights) {
    const match = item.match(/52-week[^₹\d]*([₹\d,.]+)\s*[-–to]+\s*([₹\d,.]+)/i);
    if (match) {
      return { low: match[1], high: match[2] };
    }
  }
  return {};
}

export default function HeroKpiStrip({
  analysis,
  isSavedInWatchlist = false,
  onToggleWatchlist,
  onOpenSourcesModal,
  onOpenComparison,
  onOpenCopilot,
  onExportPdf,
  onCopyMarkdown,
  isCopyingMarkdown = false,
  isExportingPdf = false,
  onRefreshQuote,
  isRefreshingQuote = false,
  fiftyTwoWeekLow,
  fiftyTwoWeekHigh,
}: HeroKpiStripProps) {
  const sparkGradId = useId();
  const km = analysis.section2?.keyMetrics || {
    revenueLatest: 'N/A',
    revenueGrowthYoY: 'N/A',
    ebitdaMargin: 'N/A',
    netProfitPAT: 'N/A',
    patGrowthYoY: 'N/A',
    roce: 'N/A',
    roe: 'N/A',
    debtToEquity: 'N/A',
    peRatio: 'N/A',
    pbRatio: 'N/A',
    dividendYield: 'N/A',
  };

  const currentPrice = displayOrNA(analysis.currentPriceApprox);
  const priceMatch = currentPrice.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  const priceValue = priceMatch ? priceMatch[1].trim() : currentPrice;
  const priceSubLabel = priceMatch ? priceMatch[2].trim() : null;

  const dayChangePct = extractDayChangePercent(analysis, priceSubLabel);
  const cleanSubLabel =
    priceSubLabel && !/^[+-]?\d+(?:\.\d+)?%$/.test(priceSubLabel.trim())
      ? priceSubLabel
      : null;

  const highlightRange = extractRangeFromHighlights(analysis);
  const rawLow = fiftyTwoWeekLow ?? analysis.fiftyTwoWeekLow ?? highlightRange.low;
  const rawHigh = fiftyTwoWeekHigh ?? analysis.fiftyTwoWeekHigh ?? highlightRange.high;
  const lowNum = parseNumericPrice(rawLow);
  const highNum = parseNumericPrice(rawHigh);
  const priceNum = parseNumericPrice(analysis.currentPriceApprox);
  const has52WRange =
    lowNum !== null && highNum !== null && priceNum !== null && highNum > lowNum;
  const rangePct = has52WRange
    ? Math.min(100, Math.max(0, ((priceNum - lowNum) / (highNum - lowNum)) * 100))
    : 0;

  const sparkline = extractSparklineData(analysis);
  let sparklinePath = '';
  let sparklineAreaPath = '';
  let sparklineEndX = 0;
  let sparklineEndY = 0;

  if (sparkline) {
    const w = 112;
    const h = 28;
    const padX = 3;
    const padY = 4;
    const min = Math.min(...sparkline.points);
    const max = Math.max(...sparkline.points);
    const span = max - min || 1;

    const coords = sparkline.points.map((val, idx) => {
      const x =
        padX +
        (idx / Math.max(1, sparkline.points.length - 1)) * (w - padX * 2);
      const y = h - padY - ((val - min) / span) * (h - padY * 2);
      return { x, y };
    });

    sparklinePath = coords
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    sparklineAreaPath = `${sparklinePath} L ${coords[coords.length - 1].x.toFixed(1)} ${h} L ${coords[0].x.toFixed(1)} ${h} Z`;
    sparklineEndX = coords[coords.length - 1].x;
    sparklineEndY = coords[coords.length - 1].y;
  }

  const revDisplay = displayOrNA(km.revenueLatest);
  const patDisplay = displayOrNA(km.netProfitPAT);
  const ebitdaMarginDisplay = displayOrNA(km.ebitdaMargin);
  const roceDisplay = displayOrNA(km.roce);
  const roeDisplay = displayOrNA(km.roe);
  const peDisplay = safeFormatMultiple(km.peRatio);
  const deRaw = displayOrNA(km.debtToEquity);
  const deDisplay = deRaw.includes('Zero') ? '0.00 (Zero Debt)' : deRaw;

  const sparkStroke = sparkline?.isPositive
    ? 'var(--status-positive)'
    : 'var(--status-negative)';

  return (
    <div className="w-full bg-[var(--bg-surface)] border-b border-[var(--border-hairline)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left (Primary): Identity, LTP + 1D Badge, Sparkline, 52W Range */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            {/* Company Identity */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)] font-sans">
                  {analysis.companyName}
                </h1>
                <span className="px-2 py-0.5 rounded-md text-xs font-mono font-medium bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-hairline)] tabular-nums">
                  {analysis.tickerSymbol}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                  {analysis.exchange}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                  {displayOrNA(analysis.marketCapCategory)}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {displayOrNA(analysis.sector)}{' '}
                <span className="text-[var(--text-muted)]">•</span>{' '}
                {displayOrNA(analysis.industry)}
              </p>
            </div>

            {/* Live Price (LTP) + 1D Change Badge + Inline Sparkline */}
            <div className="flex items-end justify-between gap-4 pt-1">
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                  Price <span className="text-[11px] font-normal text-[var(--text-muted)]">(LTP)</span>
                </span>
                <div className="flex items-baseline gap-2.5 mt-1 flex-wrap">
                  <span className="text-2xl sm:text-[28px] leading-none font-semibold font-mono text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                    {priceValue === 'N/A' ? 'N/A' : formatParentheses(priceValue)}
                  </span>
                  {dayChangePct !== null && (
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-mono font-medium tabular-nums border ${
                        dayChangePct > 0
                          ? 'bg-[var(--status-positive-bg)] text-[var(--status-positive)] border-[var(--status-positive-border)]'
                          : dayChangePct < 0
                            ? 'bg-[var(--status-negative-bg)] text-[var(--status-negative)] border-[var(--status-negative-border)]'
                            : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {dayChangePct > 0 ? (
                        <TrendingUp className="w-3 h-3" strokeWidth={1.6} />
                      ) : dayChangePct < 0 ? (
                        <TrendingDown className="w-3 h-3" strokeWidth={1.6} />
                      ) : null}
                      {dayChangePct > 0 ? '+' : ''}
                      {dayChangePct.toFixed(2)}% 1D
                    </span>
                  )}
                </div>
                {cleanSubLabel && (
                  <div className="text-[11px] font-mono text-[var(--text-muted)] mt-1 tabular-nums truncate">
                    {cleanSubLabel}
                  </div>
                )}
              </div>

              {/* Compact Inline SVG Sparkline */}
              {sparkline && (
                <div className="shrink-0 flex flex-col items-end gap-1">
                  <svg
                    width="112"
                    height="28"
                    viewBox="0 0 112 28"
                    className="overflow-visible"
                    aria-label={`${sparkline.label} sparkline`}
                    role="img"
                  >
                    <defs>
                      <linearGradient id={sparkGradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={sparkStroke} stopOpacity="0.22" />
                        <stop offset="100%" stopColor={sparkStroke} stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <line
                      x1="0"
                      y1="27"
                      x2="112"
                      y2="27"
                      stroke="var(--border-hairline-strong)"
                      strokeWidth="0.75"
                    />
                    <path d={sparklineAreaPath} fill={`url(#${sparkGradId})`} />
                    <path
                      d={sparklinePath}
                      fill="none"
                      stroke={sparkStroke}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle cx={sparklineEndX} cy={sparklineEndY} r="2.25" fill={sparkStroke} />
                  </svg>
                  <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                    {sparkline.label}
                    {sparkline.spanLabel ? ` · ${sparkline.spanLabel}` : ''}
                  </span>
                </div>
              )}
            </div>

            {/* 52-Week High/Low Range Position Bar */}
            {has52WRange && (
              <div className="bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] flex items-center gap-3">
                <span className="text-[11px] font-medium text-[var(--text-secondary)] shrink-0">
                  52W
                </span>
                <span className="text-xs font-mono text-[var(--text-primary)] tabular-nums shrink-0">
                  {typeof rawLow === 'number' ? rawLow.toLocaleString('en-IN') : rawLow}
                </span>
                <div
                  className="relative flex-1 h-1.5 rounded-full bg-[var(--bg-surface-hover)] border border-[var(--border-hairline-subtle)]"
                  role="progressbar"
                  aria-valuenow={Math.round(rangePct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="52-week price range position"
                >
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-[var(--accent-primary)]/60"
                    style={{ width: `${rangePct}%` }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[var(--text-primary)] border border-[var(--bg-surface)]"
                    style={{ left: `${rangePct}%` }}
                  />
                </div>
                <span className="text-xs font-mono text-[var(--text-primary)] tabular-nums shrink-0">
                  {typeof rawHigh === 'number' ? rawHigh.toLocaleString('en-IN') : rawHigh}
                </span>
                <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums shrink-0 hidden sm:inline">
                  {rangePct.toFixed(0)}%
                </span>
              </div>
            )}
          </div>

          {/* Right (Compact Tabular Strip): Action Toolbar + Unified 3x2 Metrics Grid */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-3">
            {/* Action Toolbar */}
            <div className="flex items-center justify-start lg:justify-end gap-2 flex-wrap">
              {/* Live Quote */}
              {onRefreshQuote && (
                <button
                  type="button"
                  onClick={onRefreshQuote}
                  disabled={isRefreshingQuote}
                  className="px-3 py-2 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] text-xs font-medium flex items-center gap-2 transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer disabled:opacity-50 disabled:active:scale-100"
                  title="Refresh live market data"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-[var(--text-muted)] ${isRefreshingQuote ? 'animate-spin text-[var(--accent-primary)]' : ''}`}
                    strokeWidth={1.6}
                  />
                  <span>{isRefreshingQuote ? 'Updating...' : 'Live Quote'}</span>
                </button>
              )}

              {/* Sources */}
              {onOpenSourcesModal && (
                <button
                  type="button"
                  onClick={onOpenSourcesModal}
                  className="px-3 py-2 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] text-xs font-medium flex items-center gap-2 transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
                  title="Inspect grounding citations"
                >
                  <Globe className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.6} />
                  <span className="tabular-nums">
                    Sources ({analysis.sources?.length || 'Live'})
                  </span>
                </button>
              )}

              {/* Compare */}
              {onOpenComparison && (
                <button
                  type="button"
                  onClick={onOpenComparison}
                  className="px-3 py-2 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] text-xs font-medium flex items-center gap-2 transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
                  title="Compare with NSE/BSE peers"
                >
                  <Layers className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.6} />
                  <span>Compare</span>
                </button>
              )}

              {/* Copilot */}
              {onOpenCopilot && (
                <button
                  type="button"
                  onClick={onOpenCopilot}
                  className="px-3 py-2 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] text-xs font-medium flex items-center gap-2 transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
                  title="Open Filing Copilot (⌘J)"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" strokeWidth={1.6} />
                  <span>Copilot</span>
                </button>
              )}

              {/* Watchlist */}
              {onToggleWatchlist && (
                <button
                  type="button"
                  onClick={onToggleWatchlist}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer ${
                    isSavedInWatchlist
                      ? 'bg-[var(--accent-primary-muted)] text-[var(--text-primary)] border-[var(--border-hairline-strong)]'
                      : 'bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-hairline)]'
                  }`}
                  title={isSavedInWatchlist ? 'Remove from Watchlist' : 'Save to Watchlist'}
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${
                      isSavedInWatchlist
                        ? 'text-[var(--accent-primary)] fill-[var(--accent-primary)]/20'
                        : 'text-[var(--text-muted)]'
                    }`}
                    strokeWidth={1.6}
                  />
                  <span>{isSavedInWatchlist ? 'Saved' : 'Watchlist'}</span>
                </button>
              )}

              {/* Export Markdown */}
              {onCopyMarkdown && (
                <button
                  type="button"
                  onClick={onCopyMarkdown}
                  className="p-2 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
                  title="Copy Markdown Report"
                  aria-label="Copy Markdown Report"
                >
                  {isCopyingMarkdown ? (
                    <Check className="w-3.5 h-3.5 text-[var(--status-positive)]" strokeWidth={1.6} />
                  ) : (
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.6} />
                  )}
                </button>
              )}

              {/* Export PDF */}
              {onExportPdf && (
                <button
                  type="button"
                  onClick={onExportPdf}
                  disabled={isExportingPdf}
                  className="px-3 py-2 rounded-lg bg-[var(--bg-surface-active)] hover:opacity-90 text-[var(--text-on-active)] text-xs font-medium flex items-center gap-1.5 transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer disabled:opacity-50 disabled:active:scale-100"
                  title="Export PDF Report"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>{isExportingPdf ? 'Exporting...' : 'Export'}</span>
                </button>
              )}
            </div>

            {/* Unified 3x2 Tabular KPI Grid */}
            <div className="bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] rounded-xl divide-y divide-[var(--border-hairline)] overflow-hidden">
              {/* Top Row: Revenue (LTM) / Net Profit (PAT) / Operating Margin */}
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]">
                <div className="px-4 py-3.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                    Revenue <span className="text-[11px] font-normal text-[var(--text-muted)]">(LTM)</span>
                  </span>
                  <div className="text-base sm:text-lg font-semibold font-mono text-[var(--text-primary)] tabular-nums mt-1 whitespace-nowrap">
                    {revDisplay === 'N/A'
                      ? 'N/A'
                      : formatParentheses(formatIndianCurrency(revDisplay))}
                  </div>
                </div>

                <div className="px-4 py-3.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                    Net profit <span className="text-[11px] font-normal text-[var(--text-muted)]">(PAT)</span>
                  </span>
                  <div className="text-base sm:text-lg font-semibold font-mono text-[var(--text-primary)] tabular-nums mt-1 whitespace-nowrap">
                    {patDisplay === 'N/A'
                      ? 'N/A'
                      : formatParentheses(formatIndianCurrency(patDisplay))}
                  </div>
                </div>

                <div className="px-4 py-3.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                    Operating margin
                  </span>
                  <div className="text-base sm:text-lg font-semibold font-mono text-[var(--text-primary)] tabular-nums mt-1 whitespace-nowrap">
                    {ebitdaMarginDisplay === 'N/A' ? 'N/A' : formatParentheses(ebitdaMarginDisplay)}
                  </div>
                </div>
              </div>

              {/* Bottom Row: ROCE / ROE / P/E (TTM) / Debt / Equity */}
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]">
                <div className="px-4 py-3.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                    ROCE / ROE
                  </span>
                  <div className="text-base sm:text-lg font-semibold font-mono text-[var(--text-primary)] tabular-nums mt-1 whitespace-nowrap">
                    {roceDisplay === 'N/A' ? 'N/A' : formatParentheses(roceDisplay)}{' '}
                    <span className="text-[11px] font-normal text-[var(--text-muted)] font-mono tabular-nums">
                      / {roeDisplay}
                    </span>
                  </div>
                </div>

                <div className="px-4 py-3.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                    P/E <span className="text-[11px] font-normal text-[var(--text-muted)]">(TTM)</span>
                  </span>
                  <div className="text-base sm:text-lg font-semibold font-mono text-[var(--text-primary)] tabular-nums mt-1 whitespace-nowrap">
                    {peDisplay === 'N/A' ? 'N/A' : formatParentheses(peDisplay)}
                  </div>
                </div>

                <div className="px-4 py-3.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                    Debt / Equity
                  </span>
                  <div className="text-base sm:text-lg font-semibold font-mono text-[var(--text-primary)] tabular-nums mt-1 whitespace-nowrap">
                    {deDisplay === 'N/A' ? 'N/A' : formatParentheses(deDisplay)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
