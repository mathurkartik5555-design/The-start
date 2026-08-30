'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import CompanySearchBar from '@/components/CompanySearchBar';
import HeroKpiStrip from '@/components/HeroKpiStrip';
import SegmentedWorkspace from '@/components/SegmentedWorkspace';
import AnalysisSkeleton from '@/components/AnalysisSkeleton';
import LandingHero from '@/components/LandingHero';
import GlossaryModal from '@/components/GlossaryModal';
import ComparisonModal from '@/components/ComparisonModal';
import GroundingSourcesModal from '@/components/GroundingSourcesModal';
import WatchlistDrawer from '@/components/WatchlistDrawer';
import FloatingCopilotDrawer from '@/components/FloatingCopilotDrawer';
import CommandPalette from '@/components/CommandPalette';
import { CompanyAnalysis } from '@/lib/types';
import { INITIAL_ITC_ANALYSIS } from '@/lib/initial-preset';
import { exportAnalysisToJSON, exportAnalysisToMarkdown } from '@/lib/export-helpers';
import { ArrowLeft, RefreshCw, AlertCircle } from 'lucide-react';

export default function Home() {
  const [analysis, setAnalysis] = useState<CompanyAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Modals & Panels
  const [isGlossaryOpen, setIsGlossaryOpen] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isSourcesOpen, setIsSourcesOpen] = useState(false);
  const [isWatchlistOpen, setIsWatchlistOpen] = useState(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  // Watchlist state
  const [watchlist, setWatchlist] = useState<string[]>(['ITC', 'RELIANCE', 'TRENT', 'CDSL']);

  const handleSearch = async (query: string, deepSearch: boolean = true) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyQuery: query, deepSearch }),
      });

      const resData = await response.json();

      if (!response.ok || !resData.success) {
        throw new Error(resData.error || 'Failed to complete fundamental analysis.');
      }

      setAnalysis(resData.data);
    } catch (err: any) {
      console.error('Search error:', err);
      setError(err.message || 'An unexpected error occurred. Please try another NSE/BSE ticker.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectBenchmark = (ticker: string) => {
    handleSearch(ticker, true);
  };

  const handleResetToLanding = () => {
    setAnalysis(null);
    setError(null);
  };

  const toggleWatchlist = (symbol: string) => {
    setWatchlist((prev) =>
      prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol]
    );
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-300">
      <Navbar
        onOpenGlossary={() => setIsGlossaryOpen(true)}
        onOpenCompare={() => setIsCompareOpen(true)}
        onOpenWatchlist={() => setIsWatchlistOpen(true)}
        onOpenCopilot={() => setIsCopilotOpen(true)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        watchlistCount={watchlist.length}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {analysis && (
          <div className="flex items-center justify-between gap-4 pb-2">
            <button
              onClick={handleResetToLanding}
              className="flex items-center gap-2 text-xs font-mono text-zinc-400 hover:text-white transition-colors px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home / Browse Other Equities</span>
            </button>

            <div className="w-full max-w-md">
              <CompanySearchBar onSearch={handleSearch} isLoading={isLoading} />
            </div>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span><strong>Lookup Error:</strong> {error}</span>
            </div>
            <button
              onClick={() => setError(null)}
              className="text-rose-400 hover:text-white underline text-xs cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {isLoading ? (
          <AnalysisSkeleton />
        ) : !analysis ? (
          <LandingHero
            onSelectBenchmark={handleSelectBenchmark}
            onSearch={handleSearch}
            isLoading={isLoading}
          />
        ) : (
          <div className="space-y-6 animate-fadeIn">
            <HeroKpiStrip
              analysis={analysis}
              onExportJSON={() => exportAnalysisToJSON(analysis)}
              onExportMarkdown={() => exportAnalysisToMarkdown(analysis)}
              onViewSources={() => setIsSourcesOpen(true)}
              isWatchlisted={watchlist.includes(analysis.tickerSymbol)}
              onToggleWatchlist={() => toggleWatchlist(analysis.tickerSymbol)}
            />

            <SegmentedWorkspace analysis={analysis} />
          </div>
        )}
      </main>

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectStock={(ticker) => handleSearch(ticker, true)}
        onOpenCopilot={() => setIsCopilotOpen(true)}
        onOpenCompare={() => setIsCompareOpen(true)}
        onOpenGlossary={() => setIsGlossaryOpen(true)}
      />

      <GlossaryModal isOpen={isGlossaryOpen} onClose={() => setIsGlossaryOpen(false)} />
      <ComparisonModal
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        currentAnalysis={analysis}
      />
      {analysis && (
        <GroundingSourcesModal
          isOpen={isSourcesOpen}
          onClose={() => setIsSourcesOpen(false)}
          sources={analysis.sources || []}
          searchQueries={analysis.searchQueriesUsed || []}
          companyName={analysis.companyName}
        />
      )}
      <WatchlistDrawer
        isOpen={isWatchlistOpen}
        onClose={() => setIsWatchlistOpen(false)}
        watchlist={watchlist}
        onSelectTicker={(t) => handleSearch(t, true)}
        onRemoveTicker={toggleWatchlist}
      />
      <FloatingCopilotDrawer
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        analysis={analysis}
      />
    </div>
  );
}
