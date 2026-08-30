'use client';

import React, { useState, useEffect } from 'react';
import { Cpu, Zap, Lightbulb, ArrowRight, ArrowLeft } from 'lucide-react';

const TELEMETRY_STREAMS = [
  { code: 'SEC_NET_01', label: 'Connecting to NSE & BSE Real-Time Feeds', stat: 'PING: 14ms • DUAL NSE/BSE' },
  { code: 'FILING_AUDIT_02', label: 'Ingesting Q3/Q4 Disclosures & Balance Sheets', stat: '24 QUARTERS • AUDITED' },
  { code: 'WATERFALL_ENG_03', label: 'Computing P&L Waterfall (Rev → GP → EBITDA → PAT)', stat: 'WATERFALL: CONVERGED' },
  { code: 'DCF_FCFF_04', label: 'Deriving Free Cash Flows (FCFF & FCFE)', stat: 'CASH CONV: >90%' },
  { code: 'RIVALRY_RADAR_05', label: 'Benchmarking Competitive Moats & Listed Peers', stat: 'PEERS: CALIBRATED' },
  { code: 'SYNTHESIS_FINAL_06', label: 'Synthesizing 5-Dimension Research Terminal', stat: 'DOSSIER: FINALIZING' },
];

const INSTITUTIONAL_INTEL_FACTS = [
  { category: 'Depository Monopolies', title: '115M+ Demat Accounts on CDSL', detail: 'Over 75% of active retail demat accounts in India are hosted on CDSL, giving it an asset-light, high-operating-leverage tollbooth model.', tag: 'Tollbooth Moat' },
  { category: 'FMCG Cash Engines', title: 'ITC’s ₹17,000+ Cr Annual Free Cash Flow', detail: 'ITC’s near-monopoly cigarette division (~75% market share) self-funds its entire hotel de-merger, agribusiness scale, and FMCG brand incubations without taking on bank debt.', tag: 'Zero-Debt Fortress' },
  { category: 'Fast Fashion Compounding', title: 'Trent’s Zudio 15-Day Product Velocity', detail: 'Zudio operates an ultra-fast design-to-rack turnaround (under 15 days) at ₹799-₹999 price points, creating a Zara-like flywheel with ~30% ROCE in tier-2/3 Indian cities.', tag: 'Inventory Turnover' },
  { category: 'Automotive Restructuring', title: 'Tata Motors JLR Debt Reduction', detail: 'Jaguar Land Rover contributes over 68% of consolidated group revenues, transforming Tata Motors from a domestic CV maker into a global luxury cash-generating exporter.', tag: 'De-leveraging Play' },
  { category: 'Banking Scale', title: 'HDFC Bank Post-Merger Franchise', detail: 'With over 9,000+ branches, HDFC Bank manages over ₹25 Lakh Crore in deposits, acting as the primary credit engine for Indian corporate and retail capex.', tag: 'Low-Cost CASA Moat' },
  { category: 'Defense & Aerospace', title: 'HAL’s ₹94,000+ Cr Order Backlog', detail: 'Hindustan Aeronautics maintains a sovereign defense monopoly on Tejas Mk1A fighter jets, helicopters, and aero-engines with 3+ years of revenue visibility.', tag: 'Sovereign Monopoly' },
];

export default function AnalysisSkeleton() {
  const [stageIdx, setStageIdx] = useState(0);
  const [progress, setProgress] = useState(20);
  const [isOverclocked, setIsOverclocked] = useState(false);
  const [intelIdx, setIntelIdx] = useState(0);

  useEffect(() => {
    const speed = isOverclocked ? 1100 : 2300;
    const stageTimer = setInterval(() => {
      setStageIdx((prev) => (prev < TELEMETRY_STREAMS.length - 1 ? prev + 1 : prev));
    }, speed);

    const progressTimer = setInterval(() => {
      const increment = isOverclocked ? Math.floor(Math.random() * 8 + 4) : Math.floor(Math.random() * 4 + 2);
      setProgress((prev) => (prev < 96 ? prev + increment : 96));
    }, 450);

    const intelTimer = setInterval(() => {
      setIntelIdx((prev) => (prev + 1) % INSTITUTIONAL_INTEL_FACTS.length);
    }, 4000);

    return () => {
      clearInterval(stageTimer);
      clearInterval(progressTimer);
      clearInterval(intelTimer);
    };
  }, [isOverclocked]);

  const activeStream = TELEMETRY_STREAMS[stageIdx];
  const curIntel = INSTITUTIONAL_INTEL_FACTS[intelIdx];

  return (
    <div className="w-full max-w-3xl mx-auto my-6 space-y-4 animate-fadeIn font-sans">
      <div className={`rounded-2xl bg-[#0d0d12] border transition-all duration-500 p-5 sm:p-6 space-y-5 shadow-2xl relative overflow-hidden ${isOverclocked ? 'border-amber-500/60 shadow-amber-950/40 ring-1 ring-amber-500/40' : 'border-emerald-500/30 shadow-emerald-950/20'}`}>
        <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-zinc-800/80 relative z-10">
          <div className="flex items-center gap-3">
            <div className={`relative flex items-center justify-center w-10 h-10 rounded-xl bg-zinc-950 border shadow-lg transition-all duration-300 flex-shrink-0 ${isOverclocked ? 'border-amber-500/60 shadow-amber-950/50' : 'border-emerald-500/50 shadow-emerald-950/50'}`}>
              <div className={`absolute inset-0 rounded-xl border-2 border-t-transparent animate-spin ${isOverclocked ? 'border-amber-400' : 'border-emerald-400'}`} />
              <Cpu className={`w-4 h-4 animate-pulse ${isOverclocked ? 'text-amber-400' : 'text-emerald-400'}`} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-bold text-white tracking-wide uppercase font-mono">Autonomous Research Terminal</span>
                <span className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold flex items-center gap-1 border ${isOverclocked ? 'bg-amber-500/10 text-amber-300 border-amber-500/40' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full animate-ping ${isOverclocked ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                  {isOverclocked ? '2X SPEED' : 'ACTIVE'}
                </span>
              </div>
              <p className="text-[10px] text-zinc-400 mt-0.5 font-mono">Grounding with BSE / NSE Disclosures &bull; Auditing Financials</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsOverclocked(!isOverclocked)}
            className={`px-2.5 py-1 rounded-xl border text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${isOverclocked ? 'bg-amber-500 text-zinc-950 border-amber-400 shadow-md shadow-amber-500/30 scale-105' : 'bg-zinc-900 hover:bg-zinc-800 text-amber-300 border-amber-500/30 hover:border-amber-500/60'}`}
          >
            <Zap className={`w-3.5 h-3.5 ${isOverclocked ? 'fill-zinc-950 text-zinc-950' : 'fill-amber-400 text-amber-400 animate-pulse'}`} />
            <span>{isOverclocked ? '⚡ 2X OVERCLOCKED' : '⚡ Overclock'}</span>
          </button>
        </div>

        <div className="rounded-xl bg-zinc-950/90 border border-zinc-800/80 p-4 sm:p-5 space-y-3 relative z-10 shadow-inner">
          <div className="flex items-center justify-between border-b border-zinc-800/60 pb-2.5">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300 font-mono">Institutional Intel Radar</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-zinc-500">{intelIdx + 1} of {INSTITUTIONAL_INTEL_FACTS.length}</span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setIntelIdx((i) => (i - 1 + INSTITUTIONAL_INTEL_FACTS.length) % INSTITUTIONAL_INTEL_FACTS.length)} className="p-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 cursor-pointer">
                  <ArrowLeft className="w-3 h-3" />
                </button>
                <button type="button" onClick={() => setIntelIdx((i) => (i + 1) % INSTITUTIONAL_INTEL_FACTS.length)} className="p-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 cursor-pointer">
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h4 className="text-sm sm:text-base font-bold text-white tracking-tight">{curIntel.title}</h4>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">{curIntel.category}</span>
            </div>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed font-sans pt-1">{curIntel.detail}</p>
          </div>
        </div>

        <div className="space-y-1.5 relative z-10 pt-1">
          <div className="w-full bg-zinc-950 rounded-full h-1.5 overflow-hidden border border-zinc-800">
            <div className={`h-full transition-all duration-300 ease-out ${isOverclocked ? 'bg-gradient-to-r from-amber-500 via-orange-400 to-emerald-400' : 'bg-gradient-to-r from-emerald-500 via-teal-400 to-indigo-500'}`} style={{ width: `${progress}%` }} />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>[STAGE {stageIdx + 1}/6]: {activeStream.label}</span>
            <span className={isOverclocked ? 'text-amber-400 font-bold' : 'text-emerald-400 font-bold'}>{progress}% &bull; {activeStream.stat}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
