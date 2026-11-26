'use client';

import React from 'react';
import { Layers } from 'lucide-react';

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
}

export default function PeerBenchmarkChart({
  currentTicker,
  currentCompanyName,
  peers = [],
  pricingPowerNotes = [],
}: PeerBenchmarkChartProps) {
  const safePeers = Array.isArray(peers) ? peers : [];
  const safePricingNotes = Array.isArray(pricingPowerNotes) ? pricingPowerNotes : [];

  return (
    <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800/40">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Competitive Benchmarking & NSE/BSE Direct Peers
          </span>
        </div>
        <span className="text-[11px] font-mono text-zinc-400">
          {safePeers.length} Listed Rivals
        </span>
      </div>

      <div className="space-y-3 my-3">
        {safePeers.length === 0 ? (
          <div className="p-4 rounded-lg bg-zinc-900/40 border border-zinc-800/40 text-xs text-zinc-400 text-center">
            No direct NSE/BSE peer comparisons available for {currentCompanyName || currentTicker}.
          </div>
        ) : (
          safePeers.map((peer, idx) => (
            <div
              key={idx}
              className="p-3 rounded-lg bg-zinc-900/60 border border-zinc-800/60 hover:border-zinc-700/60 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-white truncate">
                    {peer.peerName}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-zinc-800 text-zinc-300 border border-zinc-700/60">
                    {peer.peerTicker}
                  </span>
                </div>
                <p className="text-xs text-zinc-400">{peer.marketPosition}</p>
              </div>

              <div className="sm:max-w-xs text-left sm:text-right">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 block">
                  Key Strategic Difference
                </span>
                <p className="text-xs text-zinc-300 mt-0.5 line-clamp-2">
                  {peer.keyDifference}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {safePricingNotes.length > 0 && (
        <div className="pt-3 border-t border-zinc-800/40">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 block mb-1.5">
            Pricing Power & Moat Dynamics
          </span>
          <div className="space-y-1">
            {safePricingNotes.map((note, i) => (
              <p key={i} className="text-xs text-zinc-400 flex items-start gap-2">
                <span className="text-emerald-400 mt-1">•</span>
                <span>{note}</span>
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
