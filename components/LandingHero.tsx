'use client';

import React from 'react';
import CompanySearchBar from '@/components/CompanySearchBar';
import { 
  ShieldCheck, 
  BarChart3, 
  Bot, 
  ArrowUpRight, 
  Zap, 
  ChevronRight,
  Sparkles,
  Layers,
  TrendingUp,
  FileCheck2
} from 'lucide-react';

interface LandingHeroProps {
  onSearch: (query: string, deepSearch?: boolean) => void;
  onSelectPreset?: (analysis: any) => void;
  isLoading: boolean;
}

export default function LandingHero({ onSearch, isLoading }: LandingHeroProps) {
  const handleQuickLaunch = (ticker: string) => {
    onSearch(ticker, true);
  };

  return (
    <div className="relative min-h-[calc(100vh-6.5rem)] flex flex-col items-center justify-center py-8 sm:py-14 px-4 overflow-hidden">
      {/* Ambient Glassmorphic Radial Lighting */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
        <div className="w-[600px] h-[350px] sm:w-[850px] sm:h-[450px] rounded-full bg-cyan-500/[0.04] blur-[140px] -translate-y-16" />
        <div className="w-[450px] h-[300px] sm:w-[650px] sm:h-[400px] rounded-full bg-emerald-500/[0.04] blur-[130px] translate-y-24" />
      </div>

      {/* Main Terminal Container */}
      <div className="relative z-10 w-full max-w-4xl mx-auto flex flex-col items-center text-center space-y-6 sm:space-y-8">
        
        {/* Institutional Terminal Pill Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 backdrop-blur-xl shadow-sm text-xs font-mono text-zinc-300">
          <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-zinc-400">TERMINAL v2.5</span>
          <span className="text-zinc-600">•</span>
          <span className="text-cyan-400 font-semibold flex items-center gap-1 font-sans">
            <Sparkles className="w-3 h-3 text-cyan-400" />
            AI Equity Intelligence
          </span>
          <span className="text-zinc-600">•</span>
          <span className="text-zinc-400">NSE & BSE</span>
        </div>

        {/* Brand Title: Financialist with Radiant Liquid Metal */}
        <div className="space-y-3">
          <h1 className="text-5xl sm:text-7xl md:text-8xl font-black tracking-tight font-sans select-none liquid-metal-text leading-tight drop-shadow-[0_10px_35px_rgba(255,255,255,0.15)]">
            Financialist
          </h1>
          <p className="text-sm sm:text-base md:text-lg text-zinc-400 max-w-2xl mx-auto font-sans font-normal leading-relaxed">
            Institutional-grade equity research terminal for Indian capital markets. 
            Audited segment breakdowns, Piotroski health scores & forensic red flag detection.
          </p>
        </div>

        {/* High-Precision Search Console with GenerateButton */}
        <div className="w-full pt-1">
          <CompanySearchBar
            onSearch={onSearch}
            isLoading={isLoading}
            showQuickLookups={true}
          />
        </div>

        {/* Terminal Intelligence Showcase Grid (Resolves Empty State) */}
        <div className="w-full pt-4 grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 text-left">
          
          {/* Card 1: Forensic Health Screener */}
          <div 
            onClick={() => handleQuickLaunch('ITC')}
            className="group relative p-4 rounded-2xl bg-zinc-950/60 hover:bg-zinc-900/60 border border-white/[0.08] hover:border-emerald-500/30 backdrop-blur-xl transition-all duration-300 cursor-pointer shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)] hover:shadow-[0_15px_35px_-10px_rgba(16,185,129,0.15)] flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-zinc-200 font-sans">
                    Forensic Screener
                  </span>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-emerald-400 transition-colors" />
              </div>

              <div className="mt-3 space-y-1.5 font-mono text-[11px]">
                <div className="flex justify-between text-zinc-400">
                  <span>Piotroski F-Score</span>
                  <span className="text-emerald-400 font-semibold">8 / 9 (Pristine)</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Altman Z-Score</span>
                  <span className="text-zinc-200">6.42 (Safe Zone)</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Beneish M-Score</span>
                  <span className="text-emerald-400">-2.84 (Pass)</span>
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-white/[0.04] flex items-center justify-between text-[10px] text-zinc-500 font-mono">
              <span>Try: ITC Ltd Audit</span>
              <ChevronRight className="w-3 h-3 text-emerald-400 transform group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* Card 2: Institutional Flow & Block Deals */}
          <div 
            onClick={() => handleQuickLaunch('RELIANCE')}
            className="group relative p-4 rounded-2xl bg-zinc-950/60 hover:bg-zinc-900/60 border border-white/[0.08] hover:border-cyan-500/30 backdrop-blur-xl transition-all duration-300 cursor-pointer shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)] hover:shadow-[0_15px_35px_-10px_rgba(6,182,212,0.15)] flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-zinc-200 font-sans">
                    Institutional Radar
                  </span>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-cyan-400 transition-colors" />
              </div>

              <div className="mt-3 space-y-1.5 font-mono text-[11px]">
                <div className="flex justify-between text-zinc-400">
                  <span>Promoter Pledging</span>
                  <span className="text-emerald-400 font-semibold">0.00%</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>FII Positioning</span>
                  <span className="text-cyan-300">22.4% (+0.8%)</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>DII / Mutual Funds</span>
                  <span className="text-zinc-200">16.1% (+1.2%)</span>
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-white/[0.04] flex items-center justify-between text-[10px] text-zinc-500 font-mono">
              <span>Try: Reliance Flow</span>
              <ChevronRight className="w-3 h-3 text-cyan-400 transform group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* Card 3: Deep AI Research Copilot */}
          <div 
            onClick={() => handleQuickLaunch('TRENT')}
            className="group relative p-4 rounded-2xl bg-zinc-950/60 hover:bg-zinc-900/60 border border-white/[0.08] hover:border-purple-500/30 backdrop-blur-xl transition-all duration-300 cursor-pointer shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)] hover:shadow-[0_15px_35px_-10px_rgba(168,85,247,0.15)] flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-400">
                    <Bot className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-zinc-200 font-sans">
                    Multi-Segment AI
                  </span>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-purple-400 transition-colors" />
              </div>

              <div className="mt-3 space-y-1.5 font-mono text-[11px]">
                <div className="flex justify-between text-zinc-400">
                  <span>Segment Revenue</span>
                  <span className="text-purple-300">Westside vs Zudio</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Working Capital</span>
                  <span className="text-emerald-400">Negative CCC</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Export Report</span>
                  <span className="text-zinc-200">PDF & Markdown</span>
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-white/[0.04] flex items-center justify-between text-[10px] text-zinc-500 font-mono">
              <span>Try: Trent Retail Model</span>
              <ChevronRight className="w-3 h-3 text-purple-400 transform group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

        </div>

        {/* Micro Terminal Status Footer */}
        <div className="pt-2 flex items-center justify-center gap-4 text-[11px] font-mono text-zinc-500">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Live NSE/BSE Connected
          </span>
          <span>•</span>
          <span className="hidden sm:inline">Grounded in SEBI Filings & BSE Announcements</span>
          <span className="hidden sm:inline">•</span>
          <span>Latency: 0.18s</span>
        </div>

      </div>
    </div>
  );
}
