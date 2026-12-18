'use client';

import React, { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { History, ArrowUpRight } from 'lucide-react';
import CompanySearchBar from '@/components/CompanySearchBar';
import IndiaMacroStrip from '@/components/IndiaMacroStrip';
import type { CompanyAnalysis } from '@/lib/types';

export const RECENT_EQUITIES_STORAGE_KEY = 'financialist_recent_equities_v1';
const RECENT_EQUITIES_EVENT = 'financialist-recent-equities-change';

interface RecentEquityEntry {
  symbol: string;
  name?: string;
}

interface LandingHeroProps {
  onSearch: (query: string, deepSearch?: boolean) => void;
  onSelectPreset?: (analysis: CompanyAnalysis) => void;
  isLoading: boolean;
}

function readRecentEquitiesRaw(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(RECENT_EQUITIES_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerRecentEquitiesRaw(): string | null {
  return null;
}

function subscribeRecentEquities(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === RECENT_EQUITIES_STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };
  const handleCustom = () => onStoreChange();
  window.addEventListener('storage', handleStorage);
  window.addEventListener(RECENT_EQUITIES_EVENT, handleCustom);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(RECENT_EQUITIES_EVENT, handleCustom);
  };
}

function parseRecentEquities(raw: string | null): RecentEquityEntry[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const items: RecentEquityEntry[] = [];
    for (const entry of parsed) {
      if (typeof entry === 'string') {
        const sym = entry.trim().toUpperCase();
        if (sym && !seen.has(sym)) {
          seen.add(sym);
          items.push({ symbol: sym });
        }
      } else if (entry && typeof entry === 'object') {
        const record = entry as { symbol?: unknown; ticker?: unknown; name?: unknown; companyName?: unknown };
        const rawSym = typeof record.symbol === 'string' ? record.symbol : typeof record.ticker === 'string' ? record.ticker : '';
        const sym = rawSym.trim().toUpperCase();
        if (sym && !seen.has(sym)) {
          seen.add(sym);
          const rawName =
            typeof record.name === 'string'
              ? record.name
              : typeof record.companyName === 'string'
              ? record.companyName
              : undefined;
          items.push({ symbol: sym, name: rawName });
        }
      }
      if (items.length >= 5) break;
    }
    return items;
  } catch {
    return [];
  }
}

export default function LandingHero({ onSearch, isLoading }: LandingHeroProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const figureRef = useRef<SVGSVGElement>(null);
  const barsGroupRef = useRef<SVGGElement>(null);

  const recentRaw = useSyncExternalStore(
    subscribeRecentEquities,
    readRecentEquitiesRaw,
    getServerRecentEquitiesRaw
  );
  const recentEquities = useMemo(() => parseRecentEquities(recentRaw), [recentRaw]);

  useEffect(() => {
    const container = containerRef.current;
    const figure = figureRef.current;
    const barsGroup = barsGroupRef.current;
    if (!container || !figure || !barsGroup) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia('(pointer: fine)');
    if (reducedMotionQuery.matches || !finePointerQuery.matches) {
      return;
    }

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let rafId: number | null = null;

    const tick = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;

      figure.style.transform = `translate3d(${(currentX * 8).toFixed(2)}px, ${(currentY * 6).toFixed(2)}px, 0)`;
      barsGroup.style.transform = `translate3d(${(currentX * 4).toFixed(2)}px, ${(currentY * 3).toFixed(2)}px, 0)`;

      if (Math.abs(targetX - currentX) > 0.001 || Math.abs(targetY - currentY) > 0.001) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const startLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (reducedMotionQuery.matches) return;
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetX = Math.max(-1, Math.min(1, nx));
      targetY = Math.max(-1, Math.min(1, ny));
      startLoop();
    };

    const handlePointerLeave = () => {
      targetX = 0;
      targetY = 0;
      startLoop();
    };

    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <section
      ref={containerRef}
      aria-label="Equity discovery terminal"
      className="relative min-h-[calc(100vh-9rem)] flex flex-col items-center justify-center py-8 sm:py-12 px-4 sm:px-6 overflow-hidden"
    >
      {/* Theme-Aware Isometric Hairline Ledger Figure */}
      <div
        className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
        aria-hidden="true"
      >
        <svg
          ref={figureRef}
          viewBox="0 0 720 460"
          className="w-full max-w-[740px] h-auto text-[var(--text-primary)] will-change-transform"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <g
            stroke="currentColor"
            strokeOpacity={0.13}
            strokeWidth={1}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {/* Isometric Base Ledger Plane */}
            <path d="M360 110 L620 260 L360 410 L100 260 Z" />

            {/* Ledger Ruled Grid Lines (Axis 1) */}
            <path d="M165 222.5 L425 372.5" />
            <path d="M230 185 L490 335" />
            <path d="M295 147.5 L555 297.5" />

            {/* Ledger Ruled Grid Lines (Axis 2) */}
            <path d="M425 147.5 L165 297.5" />
            <path d="M490 185 L230 335" />
            <path d="M555 222.5 L295 372.5" />

            {/* Stepped Isometric Chart Columns & Trajectory */}
            <g ref={barsGroupRef} className="will-change-transform">
              {/* Column 1 */}
              <path d="M220 268 L254 248.4 L288 268 L254 287.6 Z" />
              <path d="M220 268 V304 L254 323.6 V287.6" />
              <path d="M288 268 V304 L254 323.6" />

              {/* Column 2 */}
              <path d="M292 226 L326 206.4 L360 226 L326 245.6 Z" />
              <path d="M292 226 V288 L326 307.6 V245.6" />
              <path d="M360 226 V288 L326 307.6" />

              {/* Column 3 */}
              <path d="M364 176 L398 156.4 L432 176 L398 195.6 Z" />
              <path d="M364 176 V272 L398 291.6 V195.6" />
              <path d="M432 176 V272 L398 291.6" />

              {/* Column 4 */}
              <path d="M436 118 L470 98.4 L504 118 L470 137.6 Z" />
              <path d="M436 118 V256 L470 275.6 V137.6" />
              <path d="M504 118 V256 L470 275.6" />

              {/* Isometric Trendline Connecting Column Tops */}
              <path
                d="M254 268 L326 226 L398 176 L470 118"
                stroke="var(--accent-primary)"
                strokeOpacity={0.35}
                strokeDasharray="3 4"
              />
              <circle cx="254" cy="268" r="2.5" fill="var(--accent-primary)" fillOpacity={0.45} stroke="none" />
              <circle cx="326" cy="226" r="2.5" fill="var(--accent-primary)" fillOpacity={0.45} stroke="none" />
              <circle cx="398" cy="176" r="2.5" fill="var(--accent-primary)" fillOpacity={0.45} stroke="none" />
              <circle cx="470" cy="118" r="2.5" fill="var(--accent-primary)" fillOpacity={0.45} stroke="none" />
            </g>
          </g>
        </svg>
      </div>

      {/* Main Discovery Console */}
      <div className="relative z-10 w-full max-w-3xl mx-auto flex flex-col items-center text-center space-y-6">
        {/* Terminal Context Tag */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
          <span
            className="h-1.5 w-1.5 rounded-full bg-[var(--status-positive)] shrink-0"
            aria-hidden="true"
          />
          <span className="font-medium text-[var(--text-primary)]">Equity Research Terminal</span>
          <span className="text-[var(--text-muted)] font-mono">·</span>
          <span className="font-mono text-[11px] text-[var(--text-muted)]">NSE &amp; BSE</span>
        </div>

        {/* Display Heading & Subtitle */}
        <div className="space-y-3">
          <h1 className="text-[clamp(2.5rem,5vw,4.25rem)] font-semibold leading-[1.06] tracking-[-0.025em] font-sans text-[var(--text-primary)]">
            Financialist
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl mx-auto font-sans font-normal leading-[1.55]">
            Fundamental equity research, financial statements, and live disclosures for Indian capital markets
          </p>
        </div>

        {/* Universal Live Equity Search */}
        <div className="w-full pt-1">
          <CompanySearchBar onSearch={onSearch} isLoading={isLoading} />
        </div>

        {/* Dynamic User-History Recent Coverage (Hidden when empty) */}
        {recentEquities.length > 0 && (
          <div className="w-full max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)] mr-1">
              <History className="w-3 h-3" strokeWidth={1.6} aria-hidden="true" />
              <span>Recent coverage</span>
            </span>
            {recentEquities.map((item) => (
              <button
                key={item.symbol}
                type="button"
                disabled={isLoading}
                onClick={() => onSearch(item.symbol, true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] text-xs font-mono text-[var(--text-primary)] transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                title={item.name ? `Open ${item.name} (${item.symbol})` : `Open ${item.symbol}`}
              >
                <span>{item.symbol}</span>
                <ArrowUpRight className="w-3 h-3 text-[var(--text-muted)]" strokeWidth={1.6} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        {/* Live India Macroeconomic Context Strip */}
        <div className="w-full pt-2">
          <IndiaMacroStrip />
        </div>

        {/* Grounding Footnote */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-mono text-[var(--text-muted)]">
          <span>8,000+ NSE &amp; BSE equities</span>
          <span aria-hidden="true">·</span>
          <span>SEBI filings &amp; World Bank macro context</span>
        </div>
      </div>
    </section>
  );
}
