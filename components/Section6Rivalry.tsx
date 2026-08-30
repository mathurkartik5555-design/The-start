'use client';

import React from 'react';
import { Swords, Scale, Zap, Shield, ArrowRight } from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

interface Section6RivalryProps {
  data: CompanyAnalysis['section6'];
  onSelectPeer?: (ticker: string) => void;
}

export default function Section6Rivalry({ data, onSelectPeer }: Section6RivalryProps) {
  if (!data) return null;

  return (
    <section id="section-6-rivalry" className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4 shadow-lg flex flex-col relative">
      {/* Bento Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <span className="text-xs uppercase tracking-widest font-black text-slate-300">
            06. Rivalry Landscape
          </span>
        </div>
        <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full border border-slate-700 font-mono font-bold uppercase">
          {data.directPeersNSEBSE?.length || 0} Listed Peers
        </span>
      </div>

      {/* Direct Listed Competitors Matrix */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
          <Swords className="w-3 h-3" />
          Direct NSE / BSE Competitors Matrix
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.directPeersNSEBSE?.map((peer, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 hover:border-slate-700 transition-all flex flex-col justify-between space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs sm:text-sm font-bold text-white">{peer.peerName}</h4>
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 text-[10px] font-mono text-slate-300 border border-slate-800">
                      {peer.peerTicker}
                    </span>
                  </div>
                  <p className="text-xs text-amber-400 font-medium mt-0.5">{peer.marketPosition}</p>
                </div>

                {onSelectPeer && (
                  <button
                    type="button"
                    onClick={() => onSelectPeer(peer.peerTicker || peer.peerName)}
                    className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition-colors text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                    title={`Analyze ${peer.peerName}`}
                  >
                    <span>Audit</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="pt-2 border-t border-slate-800/60 text-xs text-slate-300">
                <span className="font-semibold text-slate-400">Differentiation: </span>
                <span>{peer.keyDifference}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Two columns: Rivalry Dynamics & Pricing Power */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        {/* Rivalry Dynamics */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
          <h3 className="text-[11px] font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5" />
            Rivalry Dynamics & Price Battles
          </h3>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {data.rivalryDynamics?.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-1.5 shrink-0" />
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Pricing Power & Moat */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/50 space-y-2">
          <h3 className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            Pricing Power & Defense
          </h3>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {data.pricingPowerAndMoatAssessment?.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
