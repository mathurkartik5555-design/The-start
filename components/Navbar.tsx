'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  User,
  auth,
  googleProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from '@/lib/firebase';
import type { IndiaMacroSnapshot } from '@/lib/macro-data';
import ThemeToggle from '@/components/ThemeToggle';
import {
  Bookmark,
  Share2,
  LogOut,
  LogIn,
  FileText,
  Check,
  Search,
  GitCompareArrows,
  Globe2,
  Menu,
  X,
} from 'lucide-react';

export interface NavbarProps {
  onOpenWatchlist: () => void;
  watchlistCount: number;
  currentCompanyTicker?: string;
  onExportReport?: () => void;
  isExporting?: boolean;
  onOpenCommandPalette?: () => void;
  onOpenComparison?: () => void;
}

const MACRO_SHORT_LABELS: Record<string, string> = {
  'NY.GDP.MKTP.KD.ZG': 'Real GDP',
  'FP.CPI.TOTL.ZG': 'CPI Inflation',
  'NE.EXP.GNFS.ZS': 'Exports / GDP',
  'BX.KLT.DINV.WD.GD.ZS': 'FDI / GDP',
};

export default function Navbar({
  onOpenWatchlist,
  watchlistCount,
  currentCompanyTicker,
  onExportReport,
  isExporting = false,
  onOpenCommandPalette,
  onOpenComparison,
}: NavbarProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isMacroOpen, setIsMacroOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [macroSnapshot, setMacroSnapshot] = useState<IndiaMacroSnapshot | null>(null);
  const [isMacroLoading, setIsMacroLoading] = useState(true);

  const macroWrapperRef = useRef<HTMLDivElement>(null);
  const mobileMenuWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadMacro() {
      try {
        const res = await fetch('/api/macro', { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as IndiaMacroSnapshot;
        if (active && data && Array.isArray(data.indicators) && data.indicators.length > 0) {
          setMacroSnapshot(data);
        }
      } catch {
        // Silently degrade when macro feed is unavailable
      } finally {
        if (active) {
          setIsMacroLoading(false);
        }
      }
    }

    void loadMacro();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (macroWrapperRef.current && !macroWrapperRef.current.contains(target)) {
        setIsMacroOpen(false);
      }
      if (mobileMenuWrapperRef.current && !mobileMenuWrapperRef.current.contains(target)) {
        setIsMobileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMacroOpen(false);
        setIsMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSignIn = async () => {
    if (!auth) return;
    try {
      setIsAuthLoading(true);
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      console.error('Sign-in error:', err);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
      setIsMobileMenuOpen(false);
    } catch (err) {
      console.error('Sign-out error:', err);
    }
  };

  const handleShare = async () => {
    if (typeof window !== 'undefined') {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error('Copy failed:', err);
      }
    }
  };

  const handleCommandPaletteTrigger = () => {
    setIsMobileMenuOpen(false);
    setIsMacroOpen(false);
    if (onOpenCommandPalette) {
      onOpenCommandPalette();
      return;
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'k',
          ctrlKey: true,
          metaKey: true,
          bubbles: true,
        })
      );
    }
  };

  const gdpIndicator = macroSnapshot?.indicators.find((i) => i.id === 'NY.GDP.MKTP.KD.ZG');
  const macroBadgeText =
    gdpIndicator && gdpIndicator.value !== null
      ? `GDP ${gdpIndicator.value.toFixed(1)}%`
      : 'Macro';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 backdrop-blur-md no-print">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand Mark & Wordmark */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center font-mono font-semibold text-[var(--text-primary)] text-sm shrink-0">
            F
          </div>
          <div className="flex items-center gap-2 font-sans whitespace-nowrap">
            <span className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
              Financialist
            </span>
            <span className="hidden md:inline-flex text-[11px] font-mono px-2 py-0.5 rounded-md bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)] font-medium whitespace-nowrap shrink-0">
              NSE • BSE
            </span>
          </div>
        </div>

        {/* Navigation Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Command Palette Trigger (Always visible, compact on mobile) */}
          <button
            id="nav-command-btn"
            type="button"
            onClick={handleCommandPaletteTrigger}
            className="inline-flex items-center justify-center gap-2 h-9 w-9 sm:w-auto sm:px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] rounded-lg border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            title="Command Palette (⌘K)"
            aria-label="Open command palette"
          >
            <Search className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span className="hidden lg:inline">Search</span>
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-mono bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border border-[var(--border-hairline)] leading-none">
              ⌘K
            </kbd>
          </button>

          {/* Desktop Macro Indicator & Popover */}
          <div ref={macroWrapperRef} className="relative hidden sm:block shrink-0">
            <button
              id="nav-macro-btn"
              type="button"
              onClick={() => setIsMacroOpen((prev) => !prev)}
              aria-expanded={isMacroOpen}
              aria-haspopup="dialog"
              className="inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] rounded-lg border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              title="India macroeconomic snapshot"
            >
              <Globe2
                className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <span className="hidden lg:inline font-mono tabular-nums">{macroBadgeText}</span>
              <span className="lg:hidden">Macro</span>
            </button>

            {isMacroOpen && (
              <div
                role="dialog"
                aria-label="India macroeconomic indicators"
                className="absolute right-0 top-full mt-2 w-80 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-popover)] overflow-hidden z-50 origin-top-right"
              >
                <div className="px-4 py-2.5 border-b border-[var(--border-hairline-subtle)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    India macro snapshot
                  </span>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {macroSnapshot?.source || (isMacroLoading ? 'Loading' : 'Unavailable')}
                  </span>
                </div>
                {macroSnapshot && macroSnapshot.indicators.length > 0 ? (
                  <div className="grid grid-cols-2 [&>*:nth-child(even)]:border-l [&>*:nth-child(n+3)]:border-t [&>*]:border-[var(--border-hairline-subtle)]">
                    {macroSnapshot.indicators.slice(0, 4).map((ind) => (
                      <div key={ind.id} className="px-3.5 py-2.5 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-[var(--text-secondary)] truncate">
                            {MACRO_SHORT_LABELS[ind.id] || ind.label}
                          </span>
                          {ind.year && (
                            <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums shrink-0">
                              {ind.year}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-sm font-semibold font-mono text-[var(--text-primary)] tabular-nums">
                          {ind.value !== null && Number.isFinite(ind.value)
                            ? `${ind.value.toFixed(2).replace(/\.00$/, '.0')}${ind.unit}`
                            : 'N/A'}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="px-4 py-4 text-xs text-[var(--text-muted)]">
                    {isMacroLoading
                      ? 'Fetching India macro indicators...'
                      : 'Macro indicators temporarily unavailable'}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Desktop Peer Workbench Action */}
          {onOpenComparison && (
            <button
              id="nav-compare-btn"
              type="button"
              onClick={onOpenComparison}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] rounded-lg border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              title="Open peer workbench"
              aria-label="Open peer workbench"
            >
              <GitCompareArrows className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span className="hidden lg:inline">Peers</span>
            </button>
          )}

          {/* Desktop Export PDF */}
          {currentCompanyTicker && onExportReport && (
            <button
              id="nav-export-btn"
              type="button"
              onClick={onExportReport}
              disabled={isExporting}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] rounded-lg border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              title="Export PDF Report"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span className="hidden lg:inline">{isExporting ? 'Exporting' : 'Export'}</span>
            </button>
          )}

          {/* Watchlist Button (Visible on both Mobile and Desktop) */}
          <button
            id="nav-watchlist-btn"
            type="button"
            onClick={onOpenWatchlist}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] rounded-lg border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            title="Watchlist"
            aria-label={`Open watchlist (${watchlistCount} saved)`}
          >
            <Bookmark className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span className="hidden lg:inline">Watchlist</span>
            {watchlistCount > 0 && (
              <span className="px-1.5 py-0.5 rounded text-[11px] font-mono font-medium tabular-nums bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-hairline)] leading-none">
                {watchlistCount}
              </span>
            )}
          </button>

          {/* Desktop Share Link */}
          <button
            id="nav-share-btn"
            type="button"
            onClick={handleShare}
            className="hidden sm:inline-flex items-center justify-center h-9 w-9 text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] rounded-lg border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            title="Copy app link"
            aria-label="Copy link"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[var(--status-positive)]" strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Share2 className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
            )}
          </button>

          {/* Theme Toggle (Always visible on both Mobile and Desktop) */}
          <ThemeToggle />

          {/* Desktop Auth Profile / Sign In */}
          <div className="hidden sm:flex items-center shrink-0">
            {user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-[var(--border-hairline)] shrink-0">
                <div className="flex items-center gap-2">
                  {user.photoURL ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      className="w-6 h-6 rounded-full border border-[var(--border-hairline-strong)] object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[11px] text-[var(--text-primary)] font-medium font-mono">
                      {user.displayName?.charAt(0) || 'U'}
                    </div>
                  )}
                  <span className="text-xs font-medium text-[var(--text-secondary)] hidden xl:inline max-w-[90px] truncate">
                    {user.displayName?.split(' ')[0]}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--status-negative)] hover:bg-[var(--status-negative-bg)] rounded-lg transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                id="nav-signin-btn"
                type="button"
                onClick={handleSignIn}
                disabled={isAuthLoading}
                className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-[var(--bg-surface-active)] text-[var(--text-on-active)] hover:opacity-90 rounded-lg transition-[transform,opacity] duration-150 ease-[var(--ease-out)] disabled:opacity-50 cursor-pointer active:scale-[0.97] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span>{isAuthLoading ? 'Signing in' : 'Sign In'}</span>
              </button>
            )}
          </div>

          {/* Mobile Overflow Menu (< sm) */}
          <div ref={mobileMenuWrapperRef} className="relative sm:hidden shrink-0">
            <button
              id="nav-mobile-menu-btn"
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-expanded={isMobileMenuOpen}
              aria-haspopup="menu"
              aria-label="More actions"
              className="inline-flex items-center justify-center h-9 w-9 text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] rounded-lg border border-[var(--border-hairline)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            >
              {isMobileMenuOpen ? (
                <X className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
              )}
            </button>

            {isMobileMenuOpen && (
              <div
                role="menu"
                aria-label="Terminal actions"
                className="absolute right-0 top-full mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-popover)] overflow-hidden z-50 origin-top-right divide-y divide-[var(--border-hairline-subtle)]"
              >
                {/* Compact India Macro Snapshot */}
                <div className="p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                      <Globe2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" strokeWidth={1.6} aria-hidden="true" />
                      <span>India macro</span>
                    </span>
                    <span className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                      {macroSnapshot?.source || 'Baseline'}
                    </span>
                  </div>
                  {macroSnapshot && macroSnapshot.indicators.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {macroSnapshot.indicators.slice(0, 4).map((ind) => (
                        <div
                          key={ind.id}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)]"
                        >
                          <div className="text-[11px] text-[var(--text-muted)] truncate">
                            {MACRO_SHORT_LABELS[ind.id] || ind.label}
                          </div>
                          <div className="text-xs font-semibold font-mono text-[var(--text-primary)] tabular-nums">
                            {ind.value !== null && Number.isFinite(ind.value)
                              ? `${ind.value.toFixed(2).replace(/\.00$/, '.0')}${ind.unit}`
                              : 'N/A'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Action Links */}
                <div className="p-1.5 space-y-1">
                  {onOpenComparison && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        onOpenComparison();
                      }}
                      title="Open peer workbench"
                      aria-label="Open peer workbench"
                      className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] flex items-center gap-2.5 cursor-pointer"
                    >
                      <GitCompareArrows className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} aria-hidden="true" />
                      <span>Peer workbench</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      void handleShare();
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] flex items-center gap-2.5 cursor-pointer"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-[var(--status-positive)]" strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <Share2 className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} aria-hidden="true" />
                    )}
                    <span>{copied ? 'Link copied' : 'Share terminal link'}</span>
                  </button>

                  {currentCompanyTicker && onExportReport && (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isExporting}
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        onExportReport();
                      }}
                      className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] flex items-center gap-2.5 disabled:opacity-50 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} aria-hidden="true" />
                      <span>{isExporting ? 'Exporting PDF' : 'Export PDF Report'}</span>
                    </button>
                  )}
                </div>

                {/* Auth Footer */}
                <div className="p-2.5">
                  {user ? (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[11px] font-mono text-[var(--text-primary)] shrink-0">
                          {user.displayName?.charAt(0) || 'U'}
                        </div>
                        <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {user.displayName || 'Signed in'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--status-negative)] bg-[var(--status-negative-bg)] border border-[var(--status-negative-border)] cursor-pointer shrink-0"
                      >
                        Sign Out
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        void handleSignIn();
                      }}
                      disabled={isAuthLoading}
                      className="w-full inline-flex items-center justify-center gap-2 h-9 px-3 text-xs font-medium bg-[var(--bg-surface-active)] text-[var(--text-on-active)] rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                      <span>{isAuthLoading ? 'Signing in' : 'Sign In'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
