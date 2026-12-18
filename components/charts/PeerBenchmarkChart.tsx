'use client';

import React, { useState } from 'react';
import { Layers, ArrowUpRight, GitCompareArrows } from 'lucide-react';

export interface PeerItem {
  peerName: string;
  peerTicker: string;
  marketPosition: string;
  keyDifference: string;
}

interface PeerBenchmarkChartProps {
  currentTicker: string;
  currentCompanyName: string;
  peers?: PeerItem[];
  pricingPowerNotes?: string[];
  onSelectPeer?: (ticker: string) => void;
  onComparePeer?: (peerTicker: string) => void;
}

function extractBenchmarkSignal(marketPosition: string): string | null {
  if (!marketPosition) return null;
  const pctMatch = marketPosition.match(/~?\d+(?:\.\d+)?%/);
  if (pctMatch) return pctMatch[0];
  const rankMatch = marketPosition.match(/#\d+/);
  if (rankMatch) return rankMatch[0];
  return null;
}

function isValidPeerTicker(ticker?: string): boolean {
  const clean = (ticker || '').trim().toUpperCase();
  return Boolean(
    clean &&
      clean !== 'PEER' &&
      clean !== 'PEER1' &&
      clean !== 'PEER2' &&
      clean !== 'N/A' &&
      clean !== 'EQUITY' &&
      clean !== '—'
  );
}

export default function PeerBenchmarkChart({
  currentTicker,
  currentCompanyName,
  peers = [],
  pricingPowerNotes = [],
  onSelectPeer,
  onComparePeer,
}: PeerBenchmarkChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const safePeers = Array.isArray(peers) ? peers : [];
  const safePricingNotes = Array.isArray(pricingPowerNotes) ? pricingPowerNotes : [];

  return (
    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 sm:p-5 flex flex-col justify-between gap-4">
      {/* Header + Metric Callouts */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline-subtle)]">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" strokeWidth={1.6} />
          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
            Competitive benchmarking &amp; NSE/BSE direct peers
          </span>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 font-mono text-[11px] tabular-nums">
          <span className="px-2 py-0.5 rounded-md bg-[var(--accent-primary-muted)] text-[var(--accent-primary)] border border-[var(--border-hairline)]">
            {currentTicker}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
            {safePeers.length} {safePeers.length === 1 ? 'peer' : 'peers'}
          </span>
          {safePricingNotes.length > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border border-[var(--border-hairline)] hidden sm:inline">
              {safePricingNotes.length} moat {safePricingNotes.length === 1 ? 'signal' : 'signals'}
            </span>
          )}
        </div>
      </div>

      {/* Benchmark Rows */}
      <div className="relative">
        {safePeers.length === 0 ? (
          <div className="p-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] text-xs text-[var(--text-muted)] text-center">
            No direct NSE/BSE peer comparisons available for {currentCompanyName || currentTicker}.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline-subtle)] border-y border-[var(--border-hairline-subtle)]">
            {/* Subject Company Anchor Row */}
            <div className="py-2.5 px-2 flex items-center justify-between gap-3 bg-[var(--bg-surface-subtle)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-5 text-[11px] font-mono text-[var(--accent-primary)] tabular-nums flex-shrink-0">
                  00
                </span>
                <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {currentCompanyName || currentTicker}
                </span>
                <span className="px-1.5 py-0.5 rounded-md text-[11px] font-mono bg-[var(--accent-primary-muted)] text-[var(--accent-primary)] border border-[var(--border-hairline)] flex-shrink-0">
                  {currentTicker}
                </span>
              </div>
              <span className="text-[11px] font-mono text-[var(--accent-primary)] tabular-nums flex-shrink-0">
                Subject
              </span>
            </div>

            {safePeers.map((peer, idx) => {
              const isHovered = hoveredIdx === idx;
              const signal = extractBenchmarkSignal(peer.marketPosition);
              const rankLabel = String(idx + 1).padStart(2, '0');
              const canAct = isValidPeerTicker(peer.peerTicker);

              return (
                <div
                  key={`${peer.peerTicker}-${idx}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`relative py-3 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-[background-color] duration-150 ease-[var(--ease-out)] ${
                    isHovered ? 'bg-[var(--bg-surface-hover)]/50' : 'hover:bg-[var(--bg-surface-subtle)]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-5 pt-0.5 text-[11px] font-mono text-[var(--text-muted)] tabular-nums flex-shrink-0">
                      {rankLabel}
                    </span>
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                          {peer.peerName}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md text-[11px] font-mono font-medium bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                          {peer.peerTicker}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {peer.marketPosition}
                      </p>
                    </div>
                  </div>

                  {/* Strategic Difference + Quick Peer Actions */}
                  <div className="pl-7 sm:pl-0 sm:max-w-sm text-left sm:text-right flex-shrink-0 space-y-1.5">
                    <div className="flex items-center sm:justify-end gap-2">
                      <span className="text-[11px] font-medium text-[var(--text-muted)]">
                        Key differentiation
                      </span>
                      {signal && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] text-[11px] font-mono text-[var(--text-primary)] tabular-nums">
                          {signal}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-snug">
                      {peer.keyDifference}
                    </p>

                    {canAct && (onSelectPeer || onComparePeer) && (
                      <div className="flex items-center sm:justify-end gap-1.5 pt-0.5">
                        {onSelectPeer && (
                          <button
                            type="button"
                            onClick={() => onSelectPeer(peer.peerTicker)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
                          >
                            <span>Analyze</span>
                            <ArrowUpRight className="w-3 h-3" strokeWidth={1.6} />
                          </button>
                        )}
                        {onComparePeer && (
                          <button
                            type="button"
                            onClick={() => onComparePeer(peer.peerTicker)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
                          >
                            <GitCompareArrows className="w-3 h-3" strokeWidth={1.6} />
                            <span>Compare</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Tabular-Nums Hover Tooltip */}
                  {isHovered && (
                    <div className="hidden md:block absolute right-2 -top-2 -translate-y-full z-20 max-w-sm px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline-strong)] shadow-[var(--shadow-popover)] pointer-events-none">
                      <div className="flex items-center justify-between gap-3 mb-1 font-mono text-[11px] tabular-nums">
                        <span className="text-[var(--text-primary)] font-semibold">
                          #{rankLabel} · {peer.peerTicker}
                        </span>
                        {signal && (
                          <span className="text-[var(--accent-primary)] font-semibold">
                            {signal}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                        {peer.keyDifference}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pricing Power & Moat Dynamics */}
      {safePricingNotes.length > 0 && (
        <div className="pt-3 border-t border-[var(--border-hairline-subtle)]">
          <span className="text-[11px] font-medium text-[var(--text-secondary)] block mb-2">
            Pricing power &amp; moat dynamics
          </span>
          <div className="space-y-1.5">
            {safePricingNotes.map((note, i) => (
              <p
                key={i}
                className="text-xs text-[var(--text-secondary)] flex items-start gap-2 leading-relaxed"
              >
                <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums mt-0.5 flex-shrink-0">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span>{note}</span>
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
