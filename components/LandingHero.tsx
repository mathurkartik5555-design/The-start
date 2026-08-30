'use client';

import React from 'react';
import CompanySearchBar from '@/components/CompanySearchBar';
import {
  Sparkles,
  TrendingUp,
  ShieldCheck,
  Calculator,
  Compass,
  Bot,
  Layers,
  ArrowRight,
  Database,
  Building2,
} from 'lucide-react';
import { StockLookupItem } from '@/lib/types';
import { ITC_INITIAL_ANALYSIS } from '@/lib/initial-preset';

interface LandingHeroProps {
  onSearch: (query: string, deepSearch?: boolean) => void;
  onSelectPreset: (analysis: any) => void;
  isLoading: boolean;
}

const FEATURED_STOCKS = [
  {
    symbol: 'ITC',
    name: 'ITC Limited',
    sector: 'FMCG & Cigarettes',
    mcap: 'Large Cap',
    tag: 'Near-Monopoly Cash Engine & 80% FCF Payout',
    isPreset: true,
  },
  {
    symbol: 'RELIANCE',
    name: 'Reliance Industries',
    sector: 'Oil, Retail & Telecom',
    mcap: 'Large Cap',
    tag: 'Consumer Scale (Jio + Retail) & Green Energy',
    isPreset: false,
  },
  {
    symbol: 'HDFCBANK',
    name: 'HDFC Bank',
    sector: 'Banking & Financials',
    mcap: 'Large Cap',
    tag: 'Post-Merger Credit Expansion & Asset Quality',
    isPreset: false,
  },
  {
    symbol: 'TATAMOTORS',
    name: 'Tata Motors (CV & PV)',
    sector: 'Automotive & EVs',
    mcap: 'Large Cap',
    tag: 'JLR Cash Generation & Indian EV Market Lead',
    isPreset: false,
  },
  {
    symbol: 'TRENT',
    name: 'Trent Limited',
    sector: 'Retail & Fashion',
    mcap: 'Large Cap',
    tag: 'Zudio Hyper-Growth & High Return on Capital',
    isPreset: false,
  },
  {
    symbol: 'CDSL',
    name: 'Central Depository (CDSL)',
    sector: 'Capital Markets',
    mcap: 'Mid Cap',
    tag: '100M+ Demat Accounts & Operating Leverage',
    isPreset: false,
  },
];

const VECTORS = [
  {
    number: '01',
    title: 'Executive Snapshot',
    desc: 'Instant investment thesis, primary business engines, segment revenue mix, and consumer touchpoints.',
    icon: <Sparkles className="w-4 h-4 text-emerald-400" />,
  },
  {
    number: '02',
    title: 'Financials & Waterfall',
    desc: 'Line-by-line breakdown of Revenue, COGS, Gross Profit, EBITDA, PBT, PAT, EPS, FCFF & FCFE.',
    icon: <Calculator className="w-4 h-4 text-emerald-400" />,
  },
  {
    number: '03',
    title: 'Business & Moats',
    desc: 'Competitive moat barriers, market share dominance, and direct peer rivalry on NSE/BSE.',
    icon: <ShieldCheck className="w-4 h-4 text-emerald-400" />,
  },
  {
    number: '04',
    title: 'Governance & Capex',
    desc: 'Management growth guidance, capex pipeline, de-mergers, and macro tailwinds vs headwinds.',
    icon: <Compass className="w-4 h-4 text-emerald-400" />,
  },
  {
    number: '05',
    title: 'AI Filing Copilot',
    desc: 'Side-by-side conversational research terminal grounded across current BSE/NSE annual filings.',
    icon: <Bot className="w-4 h-4 text-indigo-400" />,
  },
];

export default function LandingHero({ onSearch, onSelectPreset, isLoading }: LandingHeroProps) {
  return (
    <div className="max-w-6xl mx-auto space-y-12 py-6 sm:py-10 animate-fadeIn">
      {/* 1. Hero Title & Search Area */}
      <div className="text-center space-y-5 max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs font-semibold shadow-inner">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Institutional Fundamental Terminal for Indian Equities</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight font-sans leading-tight">
          Institutional Equity Intelligence on <span className="text-emerald-400">NSE &amp; BSE</span>
        </h1>

        <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto font-normal leading-relaxed">
          Search any Indian listed company to generate a structured 5-dimension fundamental dossier with audited P&amp;L, balance sheet strength, and Free Cash Flow waterfall.
        </p>

        {/* Search Bar */}
        <div className="pt-2">
          <CompanySearchBar
            onSearch={onSearch}
            isLoading={isLoading}
          />
        </div>
      </div>

      {/* 2. Featured Benchmark Equities */}
      <div className="space-y-4 pt-4 border-t border-zinc-800/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Featured Benchmark Equities
            </span>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">Click to load full audit</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {FEATURED_STOCKS.map((stock) => (
            <button
              key={stock.symbol}
              type="button"
              onClick={() => {
                if (stock.isPreset) {
                  onSelectPreset(ITC_INITIAL_ANALYSIS);
                } else {
                  onSearch(`${stock.name} ${stock.symbol}`);
                }
              }}
              disabled={isLoading}
              className="p-4 rounded-xl bg-[#121217] border border-zinc-800/70 hover:border-zinc-700/80 hover:bg-zinc-800/40 text-left transition-all group cursor-pointer flex flex-col justify-between space-y-3 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors truncate">
                      {stock.name}
                    </span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-zinc-800 text-zinc-300 border border-zinc-700/60">
                      {stock.symbol}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400 mt-0.5 block">{stock.sector}</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-zinc-900 text-zinc-400 border border-zinc-800 flex-shrink-0">
                  {stock.mcap}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-zinc-800/40">
                <p className="text-xs text-zinc-400 line-clamp-1">{stock.tag}</p>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-400 group-hover:translate-x-1 transition-all flex-shrink-0 ml-2" />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 3. 5-Dimension Research Vectors Bento Grid */}
      <div className="space-y-4 pt-4 border-t border-zinc-800/60">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            5 Institutional Research Dimensions Included in Every Audit
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {VECTORS.map((v, i) => (
            <div
              key={i}
              className="p-3.5 rounded-xl bg-[#121217] border border-zinc-800/60 space-y-2 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 pb-1">
                  <span>VECTOR {v.number}</span>
                  {v.icon}
                </div>
                <div className="text-xs font-bold text-white font-sans">{v.title}</div>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">{v.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
