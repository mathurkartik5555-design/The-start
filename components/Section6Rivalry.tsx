'use client';

import React from 'react';
import { Layers, ArrowRight } from 'lucide-react';
import { formatParentheses } from '@/lib/formatters';

interface Section6RivalryProps {
  section6: {
    title: string;
    directPeersNSEBSE: Array<{
      peerName: string;
      peerTicker?: string;
      marketPosition?: string;
      keyDifference?: string;
    }>;
    rivalryDynamics?: string[];
    pricingPowerAndMoatAssessment?: string[];
  };
}

export default function Section6Rivalry({ section6 }: Section6RivalryProps) {
  return (
    <div className="rounded-2xl bg-[#0d0d12] border border-zinc-800 p-5 sm:p-6 space-y-4 shadow-xl font-sans">
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 text-white font-bold">
        <Layers className="w-4 h-4 text-emerald-400" />
        <span className="uppercase text-sm font-mono tracking-wide">Direct Peer Rivals on NSE / BSE</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {section6.directPeersNSEBSE.map((peer, idx) => (
          <div key={idx} className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-white">{peer.peerName}</span>
              {peer.peerTicker && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                  {peer.peerTicker}
                </span>
              )}
            </div>
            {peer.marketPosition && (
              <div className="text-xs text-emerald-400 font-mono">{formatParentheses(peer.marketPosition)}</div>
            )}
            {peer.keyDifference && (
              <p className="text-xs text-zinc-400 leading-relaxed font-sans">{formatParentheses(peer.keyDifference)}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
