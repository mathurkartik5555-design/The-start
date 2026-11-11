'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import CompanySearchBar from '@/components/CompanySearchBar';
import HeroKpiStrip from '@/components/HeroKpiStrip';
import SegmentedWorkspace, { WorkspaceTab } from '@/components/SegmentedWorkspace';
import LandingHero from '@/components/LandingHero';
import GroundingSourcesModal from '@/components/GroundingSourcesModal';
import WatchlistDrawer from '@/components/WatchlistDrawer';
import GlossaryModal from '@/components/GlossaryModal';
import ComparisonModal from '@/components/ComparisonModal';
import CommandPalette from '@/components/CommandPalette';
import FloatingCopilotDrawer from '@/components/FloatingCopilotDrawer';
import AnalysisSkeleton from '@/components/AnalysisSkeleton';
import LiveMarketTicker from '@/components/LiveMarketTicker';
import { LiquidMetalBackground } from '@/components/ui/liquid-metal';
import { CompanyAnalysis, WatchlistItem } from '@/lib/types';
import { auth, User, onAuthStateChanged, fetchWatchlist, saveToWatchlist } from '@/lib/firebase';
import { exportAnalysisAsPdf, exportAnalysisAsMarkdown } from '@/lib/export-helpers';
import { Sparkles, AlertCircle, ArrowLeft } from 'lucide-react';

export default function HomePage() {
  // Start with clean initial landing state (not auto-loading ITC)
  const [analysis, setAnalysis] = useState<CompanyAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshingQuote, setIsRefreshingQuote] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modals & Drawers
  const [isSourcesOpen, setIsSourcesOpen] = useState(false);
  const [isWatchlistOpen, setIsWatchlistOpen] = useState(false);
  const [isGlossaryOpen, setIsGlossaryOpen] = useState(false);
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);

  // Global keyboard shortcuts for Command Palette (⌘K) and Copilot Drawer (⌘J)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setIsCopilotOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Watchlist state & Auth
  const [user, setUser] = useState<User | null>(null);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [isCopyingMarkdown, setIsCopyingMarkdown] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const refreshWatchlist = React.useCallback(async () => {
    try {
      const items = await fetchWatchlist(user);
      setWatchlist(items);
    } catch (err) {
      console.error('Error loading watchlist:', err);
    }
  }, [user]);

  // Listen to Auth and load initial watchlist
  useEffect(() => {
    if (!auth) {
      fetchWatchlist(null).then((items) => setWatchlist(items)).catch(() => {});
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      fetchWatchlist(currentUser).then((items) => setWatchlist(items)).catch(() => {});
    });
    return () => unsubscribe();
  }, []);

  // Derived check if current stock is in watchlist
  const isSavedInWatchlist = Boolean(
    analysis &&
      watchlist.some(
        (item) => item.ticker.toUpperCase() === analysis.tickerSymbol.toUpperCase()
      )
  );

  const handleSearchCompany = async (query: string, deepSearch: boolean = true) => {
    if (!query.trim()) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyQuery: query, deepSearch }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to analyze company');
      }

      if (data.data) {
        setAnalysis(data.data);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err: any) {
      console.error('Search error:', err);
      setError(err?.message || 'Failed to analyze Indian listed company. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefreshQuote = async () => {
    if (!analysis) return;
    setIsRefreshingQuote(true);
    try {
      const res = await fetch(
        `/api/quote?ticker=${encodeURIComponent(analysis.tickerSymbol)}&companyName=${encodeURIComponent(
          analysis.companyName
        )}`
      );
      if (res.ok) {
        const json = await res.json();
        if (json.quote) {
          setAnalysis((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              currentPriceApprox: `₹${json.quote.nsePrice.toFixed(2)} (NSE Live)`,
            };
          });
        }
      }
    } catch (err) {
      console.warn('Error refreshing live quote:', err);
    } finally {
      setIsRefreshingQuote(false);
    }
  };

  const handleToggleWatchlist = async () => {
    if (!analysis) return;
    try {
      await saveToWatchlist(user, {
        ticker: analysis.tickerSymbol,
        companyName: analysis.companyName,
        sector: analysis.sector,
        marketCapCategory: analysis.marketCapCategory,
        addedAt: new Date().toISOString(),
        notes: `Analyzed on ${analysis.lastUpdated}`,
        analysisSnapshot: {
          tickerSymbol: analysis.tickerSymbol,
          companyName: analysis.companyName,
          sector: analysis.sector,
          section2: analysis.section2,
        },
      });
      await refreshWatchlist();
    } catch (err) {
      console.error('Error toggling watchlist:', err);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!analysis) return;
    try {
      setIsCopyingMarkdown(true);
      const md = exportAnalysisAsMarkdown(analysis);
      await navigator.clipboard.writeText(md);
      setTimeout(() => setIsCopyingMarkdown(false), 2000);
    } catch (err) {
      console.error('Copy markdown error:', err);
      setIsCopyingMarkdown(false);
    }
  };

  const handleExportPdf = () => {
    if (!analysis) return;
    setIsExportingPdf(true);
    try {
      exportAnalysisAsPdf(analysis);
    } catch (err) {
      console.error('PDF export error:', err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#09090b] text-zinc-100 flex flex-col antialiased selection:bg-emerald-500/20 selection:text-emerald-300 scroll-smooth overflow-x-hidden">
      {/* Ambient Fluid Liquid Metal Background */}
      <LiquidMetalBackground opacity={0.25} />

      {/* 0. Live Market Rolling Ticker (Nifty, Sensex, Bank Nifty, USD/INR, VIX) */}
      <LiveMarketTicker />

      {/* 1. Institutional Top Bar */}
      <Navbar
        onOpenWatchlist={() => setIsWatchlistOpen(true)}
        watchlistCount={watchlist.length}
        onOpenGlossary={() => setIsGlossaryOpen(true)}
        onOpenComparison={() => setIsComparisonOpen(true)}
        currentCompanyTicker={analysis?.tickerSymbol}
        onExportReport={handleExportPdf}
        isExporting={isExportingPdf}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onOpenCopilot={() => setIsCopilotOpen(true)}
      />

      {/* 2. Fixed Editorial Terminal Header Strip (When Stock is Loaded) */}
      {analysis && (
        <HeroKpiStrip
          analysis={analysis}
          isSavedInWatchlist={isSavedInWatchlist}
          onToggleWatchlist={handleToggleWatchlist}
          onOpenSourcesModal={() => setIsSourcesOpen(true)}
          onOpenCopilot={() => setIsCopilotOpen(true)}
          onExportPdf={handleExportPdf}
          onCopyMarkdown={handleCopyMarkdown}
          isCopyingMarkdown={isCopyingMarkdown}
          isExportingPdf={isExportingPdf}
          onRefreshQuote={handleRefreshQuote}
          isRefreshingQuote={isRefreshingQuote}
        />
      )}

      {/* 3. Main Body */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* If stock is active, show quick switcher / back to landing button */}
        {analysis && !isLoading && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <button
              type="button"
              onClick={() => {
                setAnalysis(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-emerald-400 font-medium transition-colors cursor-pointer self-start"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home / Browse Other Equities</span>
            </button>

            <div className="w-full sm:w-80">
              <CompanySearchBar
                onSearch={handleSearchCompany}
                isLoading={isLoading}
                selectedTicker={analysis.tickerSymbol}
              />
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-start gap-3 max-w-3xl mx-auto backdrop-blur-xl">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold">Lookup Error:</span>
              <p>{error}</p>
            </div>
          </div>
        )}

        {/* Dynamic State Rendering */}
        {isLoading ? (
          <AnalysisSkeleton />
        ) : analysis ? (
          /* 5-Section Smooth Scroll Workspace starting with Executive Snapshot till AI Research Terminal */
          <SegmentedWorkspace
            analysis={analysis}
            onSearchCompany={handleSearchCompany}
            onOpenCopilot={() => setIsCopilotOpen(true)}
            onOpenSourcesModal={() => setIsSourcesOpen(true)}
          />
        ) : (
          /* Clean Starting Point / Landing Page */
          <LandingHero
            onSearch={handleSearchCompany}
            onSelectPreset={(preset) => {
              setAnalysis(preset);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            isLoading={isLoading}
          />
        )}
      </main>

      {/* 4. Minimal Glassmorphic Footer */}
      <footer className="relative z-10 border-t border-white/5 bg-zinc-950/30 backdrop-blur-2xl py-6 text-xs text-zinc-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span className="font-bold text-zinc-300">Financialist</span>
            <span className="text-zinc-700">•</span>
            <span>Institutional Fundamental Terminal for Indian Equities (NSE / BSE)</span>
          </div>

          <div className="flex items-center gap-3 text-zinc-500 text-[11px] font-mono">
            <span>Glassmorphic Liquid Engine</span>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <GroundingSourcesModal
        isOpen={isSourcesOpen}
        onClose={() => setIsSourcesOpen(false)}
        sources={analysis?.sources}
        searchQueriesUsed={analysis?.searchQueriesUsed}
        companyName={analysis?.companyName || 'Stock'}
      />

      <WatchlistDrawer
        isOpen={isWatchlistOpen}
        onClose={() => setIsWatchlistOpen(false)}
        watchlist={watchlist}
        user={user}
        onSelectCompany={(ticker) => handleSearchCompany(ticker)}
        onRefreshWatchlist={refreshWatchlist}
      />

      <GlossaryModal
        isOpen={isGlossaryOpen}
        onClose={() => setIsGlossaryOpen(false)}
      />

      <ComparisonModal
        isOpen={isComparisonOpen}
        onClose={() => setIsComparisonOpen(false)}
        currentCompanyTicker={analysis?.tickerSymbol}
        onCompare={(a, b) => {
          handleSearchCompany(`${a} vs ${b}`);
        }}
      />

      {/* Global Command Palette (⌘K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectStock={(ticker) => handleSearchCompany(ticker)}
        onNavigateTab={(tab) => {
          const el = document.getElementById(`section-${tab}`);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }}
        onOpenWatchlist={() => setIsWatchlistOpen(true)}
        onOpenComparison={() => setIsComparisonOpen(true)}
        onOpenGlossary={() => setIsGlossaryOpen(true)}
        onOpenCopilot={() => setIsCopilotOpen(true)}
        onExportPdf={handleExportPdf}
        onCopyMarkdown={handleCopyMarkdown}
        currentTicker={analysis?.tickerSymbol}
      />

      {/* Slide-Over Contextual AI Copilot Drawer (⌘J) */}
      <FloatingCopilotDrawer
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        analysis={analysis || undefined}
      />
    </div>
  );
}
