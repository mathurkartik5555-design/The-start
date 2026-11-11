'use client';

import React, { useState, useEffect } from 'react';
import { User, auth, googleProvider, signInWithPopup, signOut, onAuthStateChanged } from '@/lib/firebase';
import { 
  Bookmark, 
  Search, 
  Share2, 
  Sparkles, 
  LogOut, 
  LogIn, 
  FileText,
  Layers,
  HelpCircle,
  Check,
  Bot
} from 'lucide-react';

import { GooeyTextReveal } from '@/components/ui/gooey-text-reveal';

export interface NavbarProps {
  onOpenWatchlist: () => void;
  watchlistCount: number;
  onOpenGlossary: () => void;
  onOpenComparison: () => void;
  currentCompanyTicker?: string;
  onExportReport?: () => void;
  isExporting?: boolean;
  onOpenCommandPalette?: () => void;
  onOpenCopilot?: () => void;
}

export default function Navbar({
  onOpenWatchlist,
  watchlistCount,
  onOpenGlossary,
  onOpenComparison,
  currentCompanyTicker,
  onExportReport,
  isExporting = false,
  onOpenCommandPalette,
  onOpenCopilot,
}: NavbarProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const handleSignIn = async () => {
    if (!auth) return;
    try {
      setIsAuthLoading(true);
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      console.error('Sign-in error:', err);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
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

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-zinc-950/40 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* Brand Logo & Tag */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-b from-white/20 to-white/5 border border-white/20 flex items-center justify-center font-mono font-black text-white text-sm shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] backdrop-blur-md">
            F
          </div>
          <div className="flex items-center gap-2 font-sans">
            <span className="text-lg font-bold tracking-tight text-white liquid-metal-text">
              Financialist
            </span>
            <span className="text-[10px] uppercase font-mono tracking-wider px-1.5 py-0.2 rounded bg-white/[0.05] text-zinc-400 border border-white/10 font-semibold backdrop-blur-sm">
              NSE • BSE
            </span>
          </div>
        </div>

        {/* Center: Command Palette Trigger Button */}
        {onOpenCommandPalette && (
          <button
            id="nav-search-palette-btn"
            onClick={onOpenCommandPalette}
            className="hidden md:flex items-center justify-between gap-3 px-3 py-1.5 w-64 lg:w-80 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-white/20 text-xs text-zinc-400 hover:text-zinc-200 transition-all cursor-pointer font-sans backdrop-blur-xl shadow-sm"
            title="Search Equities or Trigger Actions (⌘K)"
          >
            <div className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-emerald-400" />
              <span>Search equities, actions...</span>
            </div>
            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[10px] font-mono text-zinc-400">
              ⌘K
            </kbd>
          </button>
        )}

        {/* Right Nav Actions & Shortcut Badges */}
        <div className="flex items-center gap-2">
          {/* AI Copilot Drawer Trigger Button */}
          {onOpenCopilot && (
            <button
              id="nav-copilot-btn"
              onClick={onOpenCopilot}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-purple-300 hover:text-purple-200 bg-purple-950/40 hover:bg-purple-900/50 rounded-xl border border-purple-700/40 backdrop-blur-xl transition-all cursor-pointer shadow-sm"
              title="Open AI Research Copilot (⌘J)"
            >
              <Bot className="w-3.5 h-3.5 text-purple-400" />
              <span className="hidden sm:inline">Copilot</span>
              <kbd className="hidden lg:inline-flex px-1 py-0.2 rounded bg-purple-900/60 border border-purple-700/50 text-[9px] font-mono text-purple-300">
                ⌘J
              </kbd>
            </button>
          )}

          {/* Quick Glossary */}
          <button
            id="nav-glossary-btn"
            onClick={onOpenGlossary}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] rounded-xl border border-white/10 backdrop-blur-xl transition-all cursor-pointer shadow-sm"
            title="Financial Terminology Glossary"
          >
            <HelpCircle className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden md:inline">Glossary</span>
          </button>

          {/* Peer Comparison */}
          <button
            id="nav-compare-btn"
            onClick={onOpenComparison}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] rounded-xl border border-white/10 backdrop-blur-xl transition-all cursor-pointer shadow-sm"
          >
            <Layers className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden md:inline">Compare</span>
          </button>

          {/* Export PDF */}
          {currentCompanyTicker && onExportReport && (
            <button
              id="nav-export-btn"
              onClick={onExportReport}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] rounded-xl border border-white/10 backdrop-blur-xl transition-all disabled:opacity-50 cursor-pointer shadow-sm"
            >
              <FileText className="w-3.5 h-3.5 text-zinc-400" />
              <span className="hidden sm:inline">{isExporting ? 'Exporting...' : 'Export'}</span>
            </button>
          )}

          {/* Watchlist Button */}
          <button
            id="nav-watchlist-btn"
            onClick={onOpenWatchlist}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 bg-white/[0.04] hover:bg-white/[0.08] rounded-xl border border-white/10 backdrop-blur-xl transition-all relative cursor-pointer shadow-sm"
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Watchlist</span>
            {watchlistCount > 0 && (
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                {watchlistCount}
              </span>
            )}
          </button>

          {/* Share Link */}
          <button
            id="nav-share-btn"
            onClick={handleShare}
            className="p-1.5 text-zinc-400 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] rounded-xl border border-white/10 backdrop-blur-xl transition-all cursor-pointer shadow-sm"
            title="Copy app link"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
          </button>

          {/* Auth Profile / Login */}
          {user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-white/10">
              <div className="flex items-center gap-2">
                {user.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-6 h-6 rounded-full border border-white/20 object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-[10px] text-zinc-200 font-bold font-mono">
                    {user.displayName?.charAt(0) || 'U'}
                  </div>
                )}
                <span className="text-xs font-medium text-zinc-300 hidden xl:inline max-w-[90px] truncate">
                  {user.displayName?.split(' ')[0]}
                </span>
              </div>
              <button
                onClick={handleSignOut}
                className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-950/30 rounded-xl transition-colors cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              id="nav-signin-btn"
              onClick={handleSignIn}
              disabled={isAuthLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-zinc-950 bg-gradient-to-r from-zinc-100 to-zinc-200 hover:from-white hover:to-zinc-100 rounded-xl transition-all shadow-[0_2px_12px_rgba(255,255,255,0.15)] disabled:opacity-50 cursor-pointer active:scale-[0.98]"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isAuthLoading ? '...' : 'Sign In'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
