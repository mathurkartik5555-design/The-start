'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUpRight, ArrowDownRight, Pause, Play, Radio, Loader2 } from 'lucide-react';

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
  const [isPaused, setIsPaused] = useState(false);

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
        className="inline-flex items-center gap-2 px-3.5 py-1 border-r border-[var(--border-hairline-subtle)] hover:bg-[var(--bg-surface-hover)] transition-colors duration-150 cursor-default shrink-0"
      >
        <span className="text-[var(--text-secondary)] font-medium text-[11px] tracking-normal">
          {item.symbol}
        </span>
        <span className="text-[var(--text-primary)] font-medium font-mono text-[11px] tabular-nums">
          {item.prefix}
          {item.value}
        </span>
        <span
          className={`inline-flex items-center gap-0.5 text-[11px] font-medium font-mono px-1.5 py-0.5 rounded tabular-nums border ${
            item.isPositive
              ? 'text-[var(--status-positive)] bg-[var(--status-positive-bg)] border-[var(--status-positive-border)]'
              : 'text-[var(--status-negative)] bg-[var(--status-negative-bg)] border-[var(--status-negative-border)]'
          }`}
        >
          {item.isPositive ? (
            <ArrowUpRight className="w-3 h-3 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <ArrowDownRight className="w-3 h-3 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          )}
          <span>{item.percent}</span>
        </span>
      </div>
    ));

  return (
    <div
      role="region"
      aria-label="Live market ticker"
      className="relative w-full bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] text-xs font-mono select-none overflow-hidden z-30 no-print"
    >
      <div className="flex items-center h-8">
        {/* Fixed Status Anchor + Pause/Resume Control */}
        <div
          className="shrink-0 flex items-center gap-2 px-2.5 sm:px-4 h-full bg-[var(--bg-surface-subtle)] border-r border-[var(--border-hairline)] z-20 whitespace-nowrap"
          title={
            formattedTime
              ? `Live exchange feed synced at ${formattedTime} IST`
              : 'Connecting to live NSE/BSE & global feeds'
          }
        >
          <span
            className="inline-flex rounded-full h-1.5 w-1.5 bg-[var(--status-positive)] shrink-0"
            aria-hidden="true"
          />
          <span className="font-medium text-[11px] text-[var(--text-primary)] flex items-center gap-1.5 font-sans">
            <Radio className="w-3 h-3 text-[var(--text-muted)] shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span className="hidden sm:inline">Live market</span>
            <span className="sm:hidden">Live</span>
          </span>
          {formattedTime && (
            <span className="hidden md:inline text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              · {formattedTime} IST
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            aria-pressed={isPaused}
            aria-label={isPaused ? 'Resume live market ticker' : 'Pause live market ticker'}
            title={isPaused ? 'Resume ticker' : 'Pause ticker'}
            className="ml-0.5 inline-flex items-center justify-center w-5 h-5 rounded bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-primary)]"
          >
            {isPaused ? (
              <Play className="w-2.5 h-2.5" strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Pause className="w-2.5 h-2.5" strokeWidth={1.8} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Continuous Ticker Track (static/scrollable when paused or reduced motion) */}
        <div
          className={`relative flex-1 h-full flex items-center group ${
            isPaused ? 'overflow-x-auto no-scrollbar' : 'overflow-hidden'
          }`}
        >
          {isLoading && items.length === 0 ? (
            <div className="flex items-center gap-3 px-4 text-[11px] text-[var(--text-muted)] font-sans">
              <Loader2 className="w-3 h-3 animate-spin text-[var(--text-muted)] shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span className="whitespace-nowrap">Syncing live NSE / BSE feeds</span>
              <div className="hidden sm:flex items-center gap-3 ml-2">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-3.5 w-24 rounded animate-shimmer border border-[var(--border-hairline-subtle)]"
                  />
                ))}
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="flex items-center gap-4 px-4 text-[11px] text-[var(--text-muted)] font-sans">
              <span>Live market feed temporarily unavailable</span>
            </div>
          ) : (
            <div
              className={`flex whitespace-nowrap animate-ticker motion-reduce:animate-none ${
                isPaused ? '' : 'group-hover:[animation-play-state:paused]'
              }`}
              style={isPaused ? { animationPlayState: 'paused' } : undefined}
            >
              <div className="flex items-center pl-2">{renderTickerSet('m1')}</div>
              <div className="flex items-center" aria-hidden="true">
                {renderTickerSet('m2')}
              </div>
            </div>
          )}

          {/* Edge Vignette Fades matching --bg-surface */}
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-5 bg-gradient-to-r from-[var(--bg-surface)] to-transparent z-10" />
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[var(--bg-surface)] to-transparent z-10" />
        </div>
      </div>
    </div>
  );
}
