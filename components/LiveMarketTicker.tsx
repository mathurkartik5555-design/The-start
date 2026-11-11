'use client';

import React from 'react';
import { ArrowUpRight, ArrowDownRight, Radio } from 'lucide-react';

export interface MarketIndexItem {
  symbol: string;
  name: string;
  value: string;
  change: string;
  percent: string;
  isPositive: boolean;
  prefix?: string;
}

const MARKET_DATA: MarketIndexItem[] = [
  { symbol: 'NIFTY 50', name: 'Nifty 50', value: '24,853.60', change: '+104.25', percent: '+0.42%', isPositive: true },
  { symbol: 'SENSEX', name: 'BSE Sensex', value: '81,381.36', change: '+309.80', percent: '+0.38%', isPositive: true },
  { symbol: 'BANK NIFTY', name: 'Bank Nifty', value: '51,210.15', change: '+324.50', percent: '+0.64%', isPositive: true },
  { symbol: 'USD/INR', name: 'Indian Rupee', value: '83.92', change: '-0.04', percent: '-0.05%', isPositive: false, prefix: '₹' },
  { symbol: 'NIFTY IT', name: 'Nifty IT Index', value: '42,120.40', change: '+467.10', percent: '+1.12%', isPositive: true },
  { symbol: 'INDIA VIX', name: 'Volatility Index', value: '13.24', change: '-0.29', percent: '-2.14%', isPositive: false },
  { symbol: 'BRENT CRUDE', name: 'Oil (bbl)', value: '74.20', change: '+0.23', percent: '+0.31%', isPositive: true, prefix: '$' },
  { symbol: 'GOLD 24K', name: 'MCX (10g)', value: '76,420', change: '+190.00', percent: '+0.25%', isPositive: true, prefix: '₹' },
  { symbol: 'DII NET', name: 'Domestic Flow', value: '+₹2,410 Cr', change: 'Buy', percent: '+3.2%', isPositive: true },
  { symbol: 'FII NET', name: 'Foreign Flow', value: '-₹890 Cr', change: 'Sell', percent: '-1.1%', isPositive: false },
];

export default function LiveMarketTicker() {
  return (
    <div className="relative w-full bg-zinc-950/80 backdrop-blur-xl border-b border-white/[0.08] text-xs font-mono select-none overflow-hidden z-30">
      <div className="flex items-center h-8">
        {/* Fixed Terminal Status Anchor */}
        <div className="flex-shrink-0 flex items-center gap-2 px-3 sm:px-4 h-full bg-zinc-900/90 border-r border-white/10 z-10 shadow-[4px_0_12px_rgba(0,0,0,0.5)]">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span className="font-semibold text-[10px] tracking-wider uppercase text-emerald-400 flex items-center gap-1 font-sans">
            <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
            <span className="hidden sm:inline">LIVE</span> MARKET
          </span>
        </div>

        {/* Continuous Seamless Rolling Ticker Track */}
        <div className="relative flex-1 overflow-hidden h-full flex items-center group">
          <div className="flex whitespace-nowrap animate-ticker group-hover:[animation-play-state:paused]">
            {/* Set 1 */}
            <div className="flex items-center">
              {MARKET_DATA.map((item, idx) => (
                <div
                  key={`m1-${idx}`}
                  className="inline-flex items-center gap-2 px-4 py-1 border-r border-white/[0.06] hover:bg-white/[0.04] transition-colors cursor-default"
                >
                  <span className="text-zinc-400 font-medium text-[11px] tracking-wide">
                    {item.symbol}
                  </span>
                  <span className="text-zinc-100 font-semibold font-mono text-[11px]">
                    {item.prefix}{item.value}
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 text-[10px] font-semibold font-mono px-1.5 py-0.2 rounded ${
                      item.isPositive
                        ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                        : 'text-rose-400 bg-rose-500/10 border border-rose-500/20'
                    }`}
                  >
                    {item.isPositive ? (
                      <ArrowUpRight className="w-2.5 h-2.5" />
                    ) : (
                      <ArrowDownRight className="w-2.5 h-2.5" />
                    )}
                    {item.percent}
                  </span>
                </div>
              ))}
            </div>

            {/* Set 2 (Duplicate for continuous loop with zero gap) */}
            <div className="flex items-center">
              {MARKET_DATA.map((item, idx) => (
                <div
                  key={`m2-${idx}`}
                  className="inline-flex items-center gap-2 px-4 py-1 border-r border-white/[0.06] hover:bg-white/[0.04] transition-colors cursor-default"
                >
                  <span className="text-zinc-400 font-medium text-[11px] tracking-wide">
                    {item.symbol}
                  </span>
                  <span className="text-zinc-100 font-semibold font-mono text-[11px]">
                    {item.prefix}{item.value}
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 text-[10px] font-semibold font-mono px-1.5 py-0.2 rounded ${
                      item.isPositive
                        ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                        : 'text-rose-400 bg-rose-500/10 border border-rose-500/20'
                    }`}
                  >
                    {item.isPositive ? (
                      <ArrowUpRight className="w-2.5 h-2.5" />
                    ) : (
                      <ArrowDownRight className="w-2.5 h-2.5" />
                    )}
                    {item.percent}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Vignette gradients on edges for smooth entry and exit */}
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-zinc-950 to-transparent" />
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-zinc-950 to-transparent" />
        </div>
      </div>
    </div>
  );
}
