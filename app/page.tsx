'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Navbar from '@/components/Navbar';
import CompanySearchBar from '@/components/CompanySearchBar';
import HeroKpiStrip from '@/components/HeroKpiStrip';
import SegmentedWorkspace from '@/components/SegmentedWorkspace';
import LandingHero from '@/components/LandingHero';
import GroundingSourcesModal from '@/components/GroundingSourcesModal';
import WatchlistDrawer from '@/components/WatchlistDrawer';
import GlossaryModal from '@/components/GlossaryModal';
import ComparisonModal from '@/components/ComparisonModal';
import CommandPalette from '@/components/CommandPalette';
import FloatingCopilotDrawer from '@/components/FloatingCopilotDrawer';
import AnalysisSkeleton from '@/components/AnalysisSkeleton';
import LiveMarketTicker from '@/components/LiveMarketTicker';
import { CompanyAnalysis, WatchlistItem } from '@/lib/types';
import {
  auth,
  User,
  onAuthStateChanged,
  fetchWatchlist,
  saveToWatchlist,
  removeFromWatchlist,
} from '@/lib/firebase';
import { exportAnalysisAsPdf, exportAnalysisAsMarkdown } from '@/lib/export-helpers';
import { AlertCircle, ArrowLeft, Info, RefreshCw, X } from 'lucide-react';

const RECENT_EQUITIES_KEY = 'financialist_recent_equities_v1';
const MAX_RECENT_EQUITIES = 6;

interface RecentEquityEntry {
  ticker: string;
  companyName: string;
  sector: string;
}

function recordRecentEquity(data: CompanyAnalysis): void {
  if (typeof window === 'undefined' || !data?.tickerSymbol) return;
  try {
    const raw = window.localStorage.getItem(RECENT_EQUITIES_KEY);
    const existing: RecentEquityEntry[] = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(existing) ? existing : [];
    const entry: RecentEquityEntry = {
      ticker: data.tickerSymbol,
      companyName: data.companyName || data.tickerSymbol,
      sector: data.sector || 'NSE / BSE',
    };
    const filtered = safeList.filter(
      (item) =>
        item &&
        typeof item.ticker === 'string' &&
        item.ticker.toUpperCase() !== entry.ticker.toUpperCase()
    );
    const updated = [entry, ...filtered].slice(0, MAX_RECENT_EQUITIES);
    window.localStorage.setItem(RECENT_EQUITIES_KEY, JSON.stringify(updated));
  } catch {
    // Ignore localStorage failures in restricted contexts
  }
}

export default function HomePage() {
  const [analysis, setAnalysis] = useState<CompanyAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isStreamingEnrichment, setIsStreamingEnrichment] = useState(false);
  const [partialEnrichmentNotice, setPartialEnrichmentNotice] = useState<string | null>(null);
  const [isRefreshingQuote, setIsRefreshingQuote] = useState(false);
  const [lastQuery, setLastQuery] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const searchAbortRef = useRef<AbortController | null>(null);
  const quoteAbortRef = useRef<AbortController | null>(null);

  // Modals & Drawers
  const [isSourcesOpen, setIsSourcesOpen] = useState(false);
  const [isWatchlistOpen, setIsWatchlistOpen] = useState(false);
  const [isGlossaryOpen, setIsGlossaryOpen] = useState(false);
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);
  const [compareInitialPeer, setCompareInitialPeer] = useState<string | undefined>(undefined);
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
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  // Watchlist state & Auth
  const [user, setUser] = useState<User | null>(null);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [isCopyingMarkdown, setIsCopyingMarkdown] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const refreshWatchlist = useCallback(async () => {
    try {
      const items = await fetchWatchlist(user);
      setWatchlist(items);
    } catch (err) {
      console.error('Error loading watchlist:', err);
    }
  }, [user]);

  useEffect(() => {
    if (!auth) {
      fetchWatchlist(null)
        .then((items) => setWatchlist(items))
        .catch(() => {});
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      fetchWatchlist(currentUser)
        .then((items) => setWatchlist(items))
        .catch(() => {});
    });
    return () => unsubscribe();
  }, []);

  const isSavedInWatchlist = Boolean(
    analysis &&
      watchlist.some(
        (item) => item.ticker.toUpperCase() === analysis.tickerSymbol.toUpperCase()
      )
  );

  const handleSearchCompany = async (query: string, deepSearch: boolean = true) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    searchAbortRef.current?.abort();
    quoteAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setLastQuery(trimmed);
    setIsLoading(true);
    setIsStreamingEnrichment(false);
    setIsRefreshingQuote(false);
    setPartialEnrichmentNotice(null);
    setError(null);

    let receivedPreliminary = false;
    let receivedTerminalStage = false;

    const handleStreamEvent = (event: {
      stage?: 'preliminary' | 'complete' | 'error';
      data?: CompanyAnalysis;
      error?: string;
    }) => {
      if (controller.signal.aborted) return;

      if (event.stage === 'preliminary' && event.data) {
        receivedPreliminary = true;
        setAnalysis(event.data);
        recordRecentEquity(event.data);
        setIsLoading(false);
        setIsStreamingEnrichment(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (event.stage === 'complete' && event.data) {
        receivedTerminalStage = true;
        setAnalysis(event.data);
        recordRecentEquity(event.data);
        setIsLoading(false);
        setIsStreamingEnrichment(false);
        setPartialEnrichmentNotice(null);
      } else if (event.stage === 'error') {
        receivedTerminalStage = true;
        throw new Error(event.error || 'Failed to analyze company');
      }
    };

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyQuery: trimmed, deepSearch, stream: true }),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok) {
        const errData = contentType.includes('application/json')
          ? await res.json().catch(() => ({}))
          : {};
        throw new Error(errData.error || 'Failed to analyze company');
      }

      if (contentType.includes('application/x-ndjson') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (value) {
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';
            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line) continue;
              handleStreamEvent(JSON.parse(line));
            }
          }
          if (done) break;
        }

        const remaining = buffer.trim();
        if (remaining) {
          handleStreamEvent(JSON.parse(remaining));
        }

        if (
          receivedPreliminary &&
          !receivedTerminalStage &&
          !controller.signal.aborted &&
          searchAbortRef.current === controller
        ) {
          setIsStreamingEnrichment(false);
          setPartialEnrichmentNotice(
            'Market and filing snapshot loaded; deep AI synthesis stream closed before final enrichment.'
          );
        }
      } else {
        const data = await res.json();
        if (data.error) {
          throw new Error(data.error || 'Failed to analyze company');
        }
        if (data.data) {
          setAnalysis(data.data);
          recordRecentEquity(data.data);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      console.error('Search error:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to analyze Indian listed company. Please try again.';
      setError(message);
    } finally {
      if (searchAbortRef.current === controller) {
        setIsLoading(false);
        setIsStreamingEnrichment(false);
      }
    }
  };

  const handleRefreshQuote = async () => {
    if (!analysis) return;

    const requestedTicker = analysis.tickerSymbol;
    const requestedCompany = analysis.companyName;

    quoteAbortRef.current?.abort();
    const controller = new AbortController();
    quoteAbortRef.current = controller;

    setIsRefreshingQuote(true);
    try {
      const res = await fetch(
        `/api/quote?ticker=${encodeURIComponent(requestedTicker)}&companyName=${encodeURIComponent(
          requestedCompany
        )}`,
        { signal: controller.signal }
      );
      if (res.ok) {
        const json = await res.json();
        if (controller.signal.aborted || quoteAbortRef.current !== controller) return;
        if (json.quote) {
          const livePrice = json.quote.price ?? json.quote.nsePrice;
          if (typeof livePrice === 'number') {
            setAnalysis((prev) => {
              if (!prev || prev.tickerSymbol.toUpperCase() !== requestedTicker.toUpperCase()) {
                return prev;
              }
              return {
                ...prev,
                currentPriceApprox: `₹${livePrice.toFixed(2)} (${json.quote.exchange || 'NSE'} Live)`,
                dayChangePercent:
                  typeof json.quote.changePercent === 'number'
                    ? json.quote.changePercent
                    : prev.dayChangePercent,
                fiftyTwoWeekLow:
                  typeof json.quote.fiftyTwoWeekLow === 'number'
                    ? json.quote.fiftyTwoWeekLow
                    : prev.fiftyTwoWeekLow,
                fiftyTwoWeekHigh:
                  typeof json.quote.fiftyTwoWeekHigh === 'number'
                    ? json.quote.fiftyTwoWeekHigh
                    : prev.fiftyTwoWeekHigh,
              };
            });
          }
        }
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      console.warn('Error refreshing live quote:', err);
    } finally {
      if (quoteAbortRef.current === controller) {
        setIsRefreshingQuote(false);
      }
    }
  };

  const handleToggleWatchlist = async () => {
    if (!analysis) return;
    try {
      if (isSavedInWatchlist) {
        await removeFromWatchlist(user, analysis.tickerSymbol.toUpperCase());
      } else {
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
      }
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

  const handleBackToHome = () => {
    searchAbortRef.current?.abort();
    quoteAbortRef.current?.abort();
    setIsLoading(false);
    setIsStreamingEnrichment(false);
    setIsRefreshingQuote(false);
    setPartialEnrichmentNotice(null);
    setError(null);
    setAnalysis(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenComparison = (peerTicker?: string) => {
    setCompareInitialPeer(peerTicker);
    setIsComparisonOpen(true);
  };

  return (
    <div className="relative min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col antialiased scroll-smooth overflow-x-clip">
      {/* 0. Live Market Rolling Ticker */}
      <LiveMarketTicker />

      {/* 1. Institutional Top Bar */}
      <Navbar
        onOpenWatchlist={() => setIsWatchlistOpen(true)}
        watchlistCount={watchlist.length}
        currentCompanyTicker={analysis?.tickerSymbol}
        onExportReport={handleExportPdf}
        isExporting={isExportingPdf}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onOpenComparison={() => handleOpenComparison()}
      />

      {/* 2. Fixed Editorial Terminal Header Strip (When Stock is Loaded) */}
      {analysis && (
        <HeroKpiStrip
          analysis={analysis}
          isSavedInWatchlist={isSavedInWatchlist}
          onToggleWatchlist={handleToggleWatchlist}
          onOpenSourcesModal={() => setIsSourcesOpen(true)}
          onOpenComparison={() => handleOpenComparison()}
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
        {/* Workspace Context Bar */}
        {analysis && !isLoading && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
            <div className="flex flex-wrap items-center gap-3 self-start">
              <button
                type="button"
                onClick={handleBackToHome}
                className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition-[transform,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>Back to Home</span>
              </button>

              {isStreamingEnrichment && (
                <div
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-mono text-[var(--text-secondary)]"
                  role="status"
                  aria-live="polite"
                >
                  <span className="w-2 h-2 rounded-full bg-[var(--accent-primary)] animate-pulse motion-reduce:animate-none" />
                  <span>Enriching AI thesis &amp; peers…</span>
                </div>
              )}
            </div>

            <div className="w-full sm:w-[28rem] lg:w-[32rem]">
              <CompanySearchBar
                onSearch={handleSearchCompany}
                isLoading={isLoading}
                selectedTicker={analysis.tickerSymbol}
              />
            </div>
          </div>
        )}

        {/* Stage-1 Fatal Lookup Error Alert */}
        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--status-negative-border)] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 max-w-3xl mx-auto"
          >
            <div className="flex items-start gap-3 min-w-0">
              <AlertCircle
                className="w-4 h-4 text-[var(--status-negative)] shrink-0 mt-0.5"
                strokeWidth={1.6}
              />
              <div className="space-y-1 min-w-0">
                <div className="font-semibold text-[var(--status-negative)]">Lookup Error:</div>
                <p className="text-[var(--text-secondary)] break-words">{error}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              {lastQuery && (
                <button
                  type="button"
                  onClick={() => handleSearchCompany(lastQuery)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface-active)] hover:opacity-90 text-[var(--text-on-active)] text-xs font-medium inline-flex items-center gap-1.5 transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" strokeWidth={1.6} />
                  <span>Retry</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setError(null)}
                className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition-[transform,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Non-blocking Partial Enrichment Notice (when stream ends after Stage 1) */}
        {partialEnrichmentNotice && !error && (
          <div
            role="status"
            aria-live="polite"
            className="px-4 py-2.5 rounded-xl bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] text-xs flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-[var(--status-warning)] min-w-0">
              <Info className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span className="truncate sm:whitespace-normal">{partialEnrichmentNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setPartialEnrichmentNotice(null)}
              aria-label="Dismiss partial enrichment notice"
              className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
          </div>
        )}

        {/* Dynamic State Rendering */}
        {isLoading ? (
          <AnalysisSkeleton />
        ) : analysis ? (
          <SegmentedWorkspace
            analysis={analysis}
            onSearchCompany={handleSearchCompany}
            onSelectCompany={handleSearchCompany}
            onComparePeer={(peerTicker) => handleOpenComparison(peerTicker)}
            onOpenCopilot={() => setIsCopilotOpen(true)}
            onOpenSourcesModal={() => setIsSourcesOpen(true)}
          />
        ) : (
          <LandingHero onSearch={handleSearchCompany} isLoading={isLoading} />
        )}
      </main>

      {/* 4. Minimal Footer */}
      <footer className="relative z-10 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-6 text-xs text-[var(--text-muted)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span className="font-medium text-[var(--text-primary)]">Financialist</span>
            <span className="text-[var(--text-muted)]">•</span>
            <span>Fundamental equity terminal for Indian markets (NSE / BSE)</span>
          </div>

          <div className="flex items-center gap-3 text-[var(--text-muted)] text-[11px] font-mono">
            <span>SEBI &amp; exchange filings</span>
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
        key={
          isComparisonOpen
            ? `cmp-${analysis?.tickerSymbol || 'home'}-${compareInitialPeer || ''}`
            : 'cmp-closed'
        }
        isOpen={isComparisonOpen}
        onClose={() => {
          setIsComparisonOpen(false);
          setCompareInitialPeer(undefined);
        }}
        currentCompanyTicker={analysis?.tickerSymbol}
        initialPeerTicker={compareInitialPeer}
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
        onOpenComparison={() => handleOpenComparison()}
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
