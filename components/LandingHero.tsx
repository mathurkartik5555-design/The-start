'use client';

import React from 'react';
import {
  TrendingUp,
  Building2,
  ShieldCheck,
  Activity,
  Layers,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import CompanySearchBar from './CompanySearchBar';

interface LandingHeroProps {
  onSelectBenchmark: (ticker: string) => void;
  onSearch: (query: string, deepSearch?: boolean) => void;
  isLoading: boolean;
}

const BENCHMARK_EQUITIES = [
  {
    ticker: 'ITC',
    name: 'ITC Limited',
    sector: 'FMCG & Cigarettes',
    cap: 'Large Cap',
    highlight: 'Near-Monopoly Cash Engine & 80% FCF Payout',
  },
  {
    ticker: 'RELIANCE',
    name: 'Reliance Industries',
    sector: 'Oil, Retail & Telecom',
    cap: 'Large Cap',
    highlight: 'Consumer Scale (Jio + Retail) & Green Energy',
  },
  {
    ticker: 'HDFCBANK',
    name: 'HDFC Bank',
    sector: 'Banking & Financials',
    cap: 'Large Cap',
    highlight: 'Post-Merger Credit Expansion & Asset Quality',
  },
  {
    ticker: 'TATAMOTORS',
    name: 'Tata Motors (CV & PV)',
    sector: 'Automotive & EVs',
    cap: 'Large Cap',
    highlight: 'JLR Cash Generation & EV Market Leadership',
  },
  {
    ticker: 'TRENT',
    name: 'Trent Limited',
    sector: 'Consumer Retail & Fashion',
    cap: 'Large Cap',
    highlight: 'Zudio Fast-Fashion Hypergrowth & 30%+ ROCE',
  },
  {
    ticker: 'CDSL',
    name: 'Central Depository (CDSL)',
    sector: 'Financial Market Infrastructure',
    cap: 'Mid Cap',
    highlight: '115M+ Demat Accounts & Tollbooth Monopoly Moat',
  },
];

export default function LandingHero({
  onSelectBenchmark,
  onSearch,
  isLoading,
}: LandingHeroProps) {
  return (
    <div className="w-full max-w-5xl mx-auto py-8 sm:py-14 space-y-10 animate-fadeIn font-sans">
      {/* Title & Tagline */}
      <div className="text-center space-y-4 max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Institutional Fundamental Terminal for Indian Equities
        </div>
        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
          Institutional Equity Intelligence <br />
          <span className="text-emerald-400">on NSE & BSE</span>
        </h1>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed font-sans max-w-2xl mx-auto">
          Search any Indian listed company to generate a structured 5-dimension fundamental dossier with audited P&L, balance sheet strength, and Free Cash Flow waterfall.
        </p>
      </div>

      {/* Main Large Search Bar */}
      <div className="max-w-2xl mx-auto space-y-2">
        <CompanySearchBar onSearch={onSearch} isLoading={isLoading} />
        <div className="flex items-center justify-center gap-2 text-[11px] font-mono text-zinc-500 flex-wrap pt-1">
          <span>QUICK LOOKUPS:</span>
          {['ITC', 'RELIANCE', 'HDFCBANK', 'TATAMOTORS', 'TRENT', 'HINDUNILVR', 'HAL', 'CDSL'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onSelectBenchmark(t)}
              className="hover:text-emerald-400 hover:underline cursor-pointer"
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Benchmark Equities Cards Grid */}
      <div className="space-y-3 pt-4">
        <div className="flex items-center justify-between text-xs text-zinc-400 font-mono">
          <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
            <Building2 className="w-4 h-4" />
            FEATURED BENCHMARK EQUITIES
          </span>
          <span className="text-zinc-500">Click to load full audit</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {BENCHMARK_EQUITIES.map((stock) => (
            <div
              key={stock.ticker}
              onClick={() => onSelectBenchmark(stock.ticker)}
              className="p-4 rounded-xl bg-zinc-950/70 hover:bg-zinc-900/90 border border-zinc-800/80 hover:border-emerald-500/40 transition-all duration-200 cursor-pointer space-y-2.5 group shadow-sm hover:shadow-emerald-950/30"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                      {stock.name}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                      {stock.ticker}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5 font-mono">{stock.sector}</div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                  {stock.cap}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-400 border-t border-zinc-900 pt-2 font-sans">
                <span className="text-[11px] line-clamp-1">{stock.highlight}</span>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-600 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0 ml-1" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
