'use client';

import React from 'react';
import CompanySearchBar from '@/components/CompanySearchBar';
import { Sparkles } from 'lucide-react';

interface LandingHeroProps {
  onSearch: (query: string, deepSearch?: boolean) => void;
  onSelectPreset?: (analysis: any) => void;
  isLoading: boolean;
}

export default function LandingHero({ onSearch, isLoading }: LandingHeroProps) {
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
          />
        </div>

        {/* Micro Terminal Status Footer */}
        <div className="pt-2 flex items-center justify-center gap-4 text-[11px] font-mono text-zinc-500">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Live NSE/BSE Connected
          </span>
          <span>•</span>
          <span className="hidden sm:inline">Grounded in SEBI Filings & BSE Announcements</span>
        </div>

      </div>
    </div>
  );
}
