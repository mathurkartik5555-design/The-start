'use client';

import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  Building2,
  Bookmark,
  BookmarkCheck,
  Share2,
  FileDown,
  Sparkles,
  ShieldCheck,
  Percent,
  Coins,
  Activity,
  Layers,
  Scale,
} from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';
import { formatParentheses } from '@/lib/formatters';

interface HeroKpiStripProps {
  analysis: CompanyAnalysis;
  onExportJSON: () => void;
  onExportMarkdown: () => void;
  onViewSources: () => void;
  isWatchlisted: boolean;
  onToggleWatchlist: () => void;
}

export default function HeroKpiStrip({
  analysis,
  onExportJSON,
  onExportMarkdown,
  onViewSources,
  isWatchlisted,
  onToggleWatchlist,
}: HeroKpiStripProps) {
  const km = analysis.section2.keyMetrics;

  return (
    <div className="rounded-2xl bg-[#0d0d12] border border-zinc-800 p-5 sm:p-6 space-y-5 shadow-2xl">
      {/* Top row: Company details & action toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {analysis.tickerSymbol}
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800">
              {analysis.exchange}
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800">
              {analysis.marketCapCategory}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mt-1.5 font-sans">
            {analysis.companyName}
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5 font-mono">
            {analysis.sector} &bull; {analysis.industry}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={onToggleWatchlist}
            className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              isWatchlisted
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
            }`}
          >
            {isWatchlisted ? <BookmarkCheck className="w-3.5 h-3.5 text-emerald-400" /> : <Bookmark className="w-3.5 h-3.5" />}
            <span>{isWatchlisted ? 'Watchlisted' : 'Watchlist'}</span>
          </button>

          <button
            onClick={onViewSources}
            className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-mono font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Audited Sources</span>
          </button>

          <div className="flex items-center gap-1">
            <button
              onClick={onExportJSON}
              className="px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-mono transition-colors cursor-pointer"
              title="Export JSON"
            >
              JSON
            </button>
            <button
              onClick={onExportMarkdown}
              className="px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-mono transition-colors cursor-pointer"
              title="Export Markdown Dossier"
            >
              MD
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1">
          <div className="text-[10px] uppercase font-mono text-zinc-500 font-semibold">Current Price</div>
          <div className="text-base sm:text-lg font-bold font-mono text-white">
            {formatParentheses(analysis.currentPriceApprox || 'N/A')}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1">
          <div className="text-[10px] uppercase font-mono text-zinc-500 font-semibold">Latest Revenue</div>
          <div className="text-base sm:text-lg font-bold font-mono text-emerald-400">
            {formatParentheses(km.revenueLatest || 'N/A')}
          </div>
          {km.revenueGrowthYoY && (
            <div className="text-[10px] font-mono text-emerald-400/80 font-medium">
              YoY {km.revenueGrowthYoY}
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1">
          <div className="text-[10px] uppercase font-mono text-zinc-500 font-semibold">Net Profit (PAT)</div>
          <div className="text-base sm:text-lg font-bold font-mono text-white">
            {formatParentheses(km.netProfitPAT || 'N/A')}
          </div>
          {km.patGrowthYoY && (
            <div className="text-[10px] font-mono text-emerald-400/80 font-medium">
              YoY {km.patGrowthYoY}
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1">
          <div className="text-[10px] uppercase font-mono text-zinc-500 font-semibold">Return on Capital (ROCE)</div>
          <div className="text-base sm:text-lg font-bold font-mono text-teal-400">
            {formatParentheses(km.roce || 'N/A')}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1">
          <div className="text-[10px] uppercase font-mono text-zinc-500 font-semibold">Valuation (P/E)</div>
          <div className="text-base sm:text-lg font-bold font-mono text-white">
            {formatParentheses(km.peRatio || 'N/A')}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1">
          <div className="text-[10px] uppercase font-mono text-zinc-500 font-semibold">Capital Structure (D/E)</div>
          <div className="text-base sm:text-lg font-bold font-mono text-emerald-400">
            {formatParentheses(km.debtToEquity || '0.00')}
          </div>
        </div>
      </div>
    </div>
  );
}
