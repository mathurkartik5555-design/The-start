'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUpRight, ArrowDownRight, Radio } from 'lucide-react';

export interface MarketIndexItem {
  symbol: string;
  name: string;
  value: string;
  change: string;
  percent: string;
  isPositive: boolean;
  prefix?: string;
  asOf?: string;
}

export default function LiveMarketTicker() {
  const [items, setItems] = useState<MarketIndexItem[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const fetchTicker = async () => {
      try {
        const res = await fetch('/api/market-ticker', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        if (active && Array.isArray(json.items) && json.items.length > 0) {
          setItems(json.items);
          setUpdatedAt(json.updatedAt || new Date().toISOString());
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          console.warn('Live ticker fetch error:', err);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void fetchTicker();
    const interval = setInterval(() => {
      void fetchTicker();
    }, 60_000);

    return () => {
      active = false;
      controller.abort();
      clearInterval(interval);
    };
  }, []);

  const formattedTime = updatedAt
    ? new Date(updatedAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Kolkata',
      })
    : null;

  const renderTickerSet = (prefixKey: string) =>
    items.map((item, idx) => (
      <div
        key={`${prefixKey}-${idx}`}
        title={item.asOf ? `${item.name} • As of ${item.asOf}` : item.name}
        className="inline-flex items-center gap-2 px-4 py-1 border-r border-white/[0.06] hover:bg-white/[0.04] transition-colors cursor-default"
      >
        <span className="text-zinc-400 font-medium text-[11px] tracking-wide">
          {item.symbol}
        </span>
        <span className="text-zinc-100 font-semibold font-mono text-[11px] tabular-nums">
          {item.prefix}
          {item.value}
        </span>
        <span
          className={`inline-flex items-center gap-0.5 text-[10px] font-semibold font-mono px-1.5 py-0.2 rounded tabular-nums ${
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
    ));

  return (
    <div className="relative w-full bg-zinc-950/80 backdrop-blur-xl border-b border-white/[0.08] text-xs font-mono select-none overflow-hidden z-30">
      <div className="flex items-center h-8">
        {/* Fixed Terminal Status Anchor */}
        <div
          className="flex-shrink-0 flex items-center gap-2 px-3 sm:px-4 h-full bg-zinc-900/95 border-r border-white/10 z-20 whitespace-nowrap"
          title={formattedTime ? `Live exchange feed synced at ${formattedTime} IST` : 'Connecting to live NSE/BSE & global feeds'}
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span className="font-semibold text-[10px] tracking-wider uppercase text-emerald-400 flex items-center gap-1 font-sans">
            <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
            <span className="hidden sm:inline">LIVE</span> MARKET
          </span>
          {formattedTime && (
            <span className="hidden md:inline text-[9px] text-zinc-500 font-mono">
              {formattedTime} IST
            </span>
          )}
        </div>

        {/* Continuous Seamless Rolling Ticker Track */}
        <div className="relative flex-1 overflow-hidden h-full flex items-center group">
          {isLoading && items.length === 0 ? (
            <div className="flex items-center gap-6 px-4 text-[11px] text-zinc-500 animate-pulse">
              <span>Syncing live NSE / BSE indices, INR, commodities &amp; FII/DII flows...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="flex items-center gap-4 px-4 text-[11px] text-zinc-500">
              <span>Live market feed temporarily unavailable</span>
            </div>
          ) : (
            <div className="flex whitespace-nowrap animate-ticker group-hover:[animation-play-state:paused]">
              {/* Set 1 */}
              <div className="flex items-center pl-4">{renderTickerSet('m1')}</div>
              {/* Set 2 (Duplicate for continuous loop with zero gap) */}
              <div className="flex items-center">{renderTickerSet('m2')}</div>
            </div>
          )}

          {/* Vignette gradients on edges for smooth entry and exit */}
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-zinc-950 to-transparent z-10" />
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-zinc-950 to-transparent z-10" />
        </div>
      </div>
    </div>
  );
}
