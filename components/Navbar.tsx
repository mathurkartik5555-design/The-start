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
    <header className="sticky top-0 z-40 w-full border-b border-zinc-800/60 bg-[#09090b]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* Brand Logo & Tag */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center font-mono font-black text-zinc-100 text-sm shadow-sm">
            F
          </div>
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold tracking-tight text-zinc-100 flex items-center gap-1.5 font-sans">
              Financialist
              <span className="text-[10px] uppercase font-mono tracking-wider px-1.5 py-0.2 rounded bg-zinc-900 text-zinc-400 border border-zinc-800 font-semibold">
                NSE • BSE
              </span>
            </span>
          </div>
        </div>

        {/* Center: Command Palette Trigger Button */}
        {onOpenCommandPalette && (
          <button
            id="nav-search-palette-btn"
            onClick={onOpenCommandPalette}
            className="hidden md:flex items-center justify-between gap-3 px-3 py-1.5 w-64 lg:w-80 rounded-lg bg-[#121217] border border-zinc-800 text-xs text-zinc-400 hover:text-zinc-200 hover:border-zinc-700 transition-all cursor-pointer font-sans"
            title="Search Equities or Trigger Actions (⌘K)"
          >
            <div className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-zinc-500" />
              <span>Search equities, actions...</span>
            </div>
            <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-400">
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
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-purple-300 hover:text-purple-200 bg-purple-950/30 hover:bg-purple-900/40 rounded-lg border border-purple-800/40 transition-colors cursor-pointer"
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
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200 bg-zinc-900/80 hover:bg-zinc-800 rounded-lg border border-zinc-800 transition-colors cursor-pointer"
            title="Financial Terminology Glossary"
          >
            <HelpCircle className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden md:inline">Glossary</span>
          </button>

          {/* Peer Comparison */}
          <button
            id="nav-compare-btn"
            onClick={onOpenComparison}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900/80 hover:bg-zinc-800 rounded-lg border border-zinc-800 transition-colors cursor-pointer"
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
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:text-white bg-zinc-900/80 hover:bg-zinc-800 rounded-lg border border-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-zinc-400" />
              <span className="hidden sm:inline">{isExporting ? 'Exporting...' : 'Export'}</span>
            </button>
          )}

          {/* Watchlist Button */}
          <button
            id="nav-watchlist-btn"
            onClick={onOpenWatchlist}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900/80 hover:bg-zinc-800 rounded-lg border border-zinc-800 transition-colors relative cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Watchlist</span>
            {watchlistCount > 0 && (
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                {watchlistCount}
              </span>
            )}
          </button>

          {/* Share Link */}
          <button
            id="nav-share-btn"
            onClick={handleShare}
            className="p-1.5 text-zinc-400 hover:text-zinc-200 bg-zinc-900/80 hover:bg-zinc-800 rounded-lg border border-zinc-800 transition-colors cursor-pointer"
            title="Copy app link"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
          </button>

          {/* Auth Profile / Login */}
          {user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-zinc-800">
              <div className="flex items-center gap-2">
                {user.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-6 h-6 rounded-full border border-zinc-700 object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-[10px] text-zinc-200 font-bold font-mono">
                    {user.displayName?.charAt(0) || 'U'}
                  </div>
                )}
                <span className="text-xs font-medium text-zinc-300 hidden xl:inline max-w-[90px] truncate">
                  {user.displayName?.split(' ')[0]}
                </span>
              </div>
              <button
                onClick={handleSignOut}
                className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer"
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
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-950 bg-zinc-100 hover:bg-white rounded-lg transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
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
