'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import { formatIndianCurrency, formatMultiplier, formatParentheses } from '@/lib/formatters';
import {
  Globe,
  Copy,
  Check,
  Download,
  RefreshCw,
} from 'lucide-react';

export interface HeroKpiStripProps {
  analysis: CompanyAnalysis;
  isSavedInWatchlist?: boolean;
  onToggleWatchlist?: () => void;
  onOpenSourcesModal?: () => void;
  onOpenCopilot?: () => void;
  onExportPdf?: () => void;
  onCopyMarkdown?: () => void;
  isCopyingMarkdown?: boolean;
  isExportingPdf?: boolean;
  onRefreshQuote?: () => void;
  isRefreshingQuote?: boolean;
}

export default function HeroKpiStrip({
  analysis,
  onOpenSourcesModal,
  onExportPdf,
  onCopyMarkdown,
  isCopyingMarkdown = false,
  isExportingPdf = false,
  onRefreshQuote,
  isRefreshingQuote = false,
}: HeroKpiStripProps) {
  const km = analysis.section2?.keyMetrics || {
    revenueLatest: '—',
    revenueGrowthYoY: '—',
    ebitdaMargin: '—',
    netProfitPAT: '—',
    patGrowthYoY: '—',
    roce: '—',
    roe: '—',
    debtToEquity: '—',
    peRatio: '—',
    pbRatio: '—',
    dividendYield: '—',
  };

  const currentPrice = analysis.currentPriceApprox || '—';

  return (
    <div className="w-full bg-[#121217] border-b border-zinc-800/80 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
        {/* Top Line: Company Identity & Core Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-zinc-800/40">
          {/* Company Title */}
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white font-sans">
                {analysis.companyName}
              </h1>
              <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-zinc-800 text-zinc-200 border border-zinc-700/60">
                {analysis.tickerSymbol}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-800/80 text-zinc-400 border border-zinc-700/40">
                {analysis.exchange}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                {analysis.marketCapCategory}
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              {analysis.sector} <span className="text-zinc-600">•</span> {analysis.industry}
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-2 self-start md:self-auto">
            {/* Live Refresh Quote */}
            {onRefreshQuote && (
              <button
                type="button"
                onClick={onRefreshQuote}
                disabled={isRefreshingQuote}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                title="Refresh Live Market Data"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingQuote ? 'animate-spin text-emerald-400' : ''}`} />
                <span>{isRefreshingQuote ? 'Updating...' : 'Live Quote'}</span>
              </button>
            )}

            {/* Grounding Sources */}
            {onOpenSourcesModal && (
              <button
                type="button"
                onClick={onOpenSourcesModal}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Inspect Grounding Citations"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-400" />
                <span>Sources ({analysis.sources?.length || 'Live'})</span>
              </button>
            )}

            {/* Export Markdown */}
            {onCopyMarkdown && (
              <button
                type="button"
                onClick={onCopyMarkdown}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 transition-colors cursor-pointer"
                title="Copy Markdown Report"
              >
                {isCopyingMarkdown ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}

            {/* Export PDF */}
            {onExportPdf && (
              <button
                type="button"
                onClick={onExportPdf}
                disabled={isExportingPdf}
                className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer disabled:opacity-50"
                title="Export PDF Report"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Bottom Row: 7-Metric Terminal Strip with Micro-Typography */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 pt-3">
          {/* 1. Price */}
          <div className="bg-zinc-900/40 p-2.5 rounded-lg border border-zinc-800/40">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 block">
              Price <span className="text-[9px] font-normal text-zinc-500 lowercase">(ltp)</span>
            </span>
            <div className="text-base sm:text-lg font-bold font-mono text-white tabular-nums mt-0.5">
              {formatParentheses(currentPrice)}
            </div>
          </div>

          {/* 2. Revenue */}
          <div className="bg-zinc-900/40 p-2.5 rounded-lg border border-zinc-800/40">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 block">
              Revenue <span className="text-[9px] font-normal text-zinc-500 lowercase">(ltm)</span>
            </span>
            <div className="text-base sm:text-lg font-bold font-mono text-zinc-100 tabular-nums mt-0.5">
              {formatParentheses(formatIndianCurrency(km.revenueLatest))}
            </div>
          </div>

          {/* 3. Net Profit (PAT) */}
          <div className="bg-zinc-900/40 p-2.5 rounded-lg border border-zinc-800/40">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 block">
              Net Profit <span className="text-[9px] font-normal text-zinc-500 lowercase">(pat)</span>
            </span>
            <div className="text-base sm:text-lg font-bold font-mono text-emerald-400 tabular-nums mt-0.5">
              {formatParentheses(formatIndianCurrency(km.netProfitPAT))}
            </div>
          </div>

          {/* 4. EBITDA Margin */}
          <div className="bg-zinc-900/40 p-2.5 rounded-lg border border-zinc-800/40">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 block">
              Operating Margin
            </span>
            <div className="text-base sm:text-lg font-bold font-mono text-emerald-400 tabular-nums mt-0.5">
              {formatParentheses(km.ebitdaMargin)}
            </div>
          </div>

          {/* 5. ROCE */}
          <div className="bg-zinc-900/40 p-2.5 rounded-lg border border-zinc-800/40">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 block">
              ROCE / ROE
            </span>
            <div className="text-base sm:text-lg font-bold font-mono text-zinc-100 tabular-nums mt-0.5">
              {formatParentheses(km.roce)}{' '}
              <span className="text-[10px] font-normal text-zinc-500 font-mono">/ {km.roe}</span>
            </div>
          </div>

          {/* 6. P/E Ratio */}
          <div className="bg-zinc-900/40 p-2.5 rounded-lg border border-zinc-800/40">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 block">
              P/E <span className="text-[9px] font-normal text-zinc-500 lowercase">(ttm)</span>
            </span>
            <div className="text-base sm:text-lg font-bold font-mono text-zinc-100 tabular-nums mt-0.5">
              {formatParentheses(formatMultiplier(km.peRatio))}
            </div>
          </div>

          {/* 7. Debt to Equity */}
          <div className="bg-zinc-900/40 p-2.5 rounded-lg border border-zinc-800/40">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 block">
              Debt / Equity
            </span>
            <div className="text-base sm:text-lg font-bold font-mono text-zinc-100 tabular-nums mt-0.5">
              {formatParentheses((km.debtToEquity || '—').includes('Zero') ? '0.00 (Zero Debt)' : km.debtToEquity || '—')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
