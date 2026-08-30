'use client';

import React from 'react';
import {
  TrendingUp,
  Layers,
  HelpCircle,
  Bookmark,
  Sparkles,
  Command,
  Activity,
} from 'lucide-react';

interface NavbarProps {
  onOpenGlossary: () => void;
  onOpenCompare: () => void;
  onOpenWatchlist: () => void;
  onOpenCopilot: () => void;
  onOpenCommandPalette: () => void;
  watchlistCount: number;
}

export default function Navbar({
  onOpenGlossary,
  onOpenCompare,
  onOpenWatchlist,
  onOpenCopilot,
  onOpenCommandPalette,
  watchlistCount,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-800/80 bg-[#09090b]/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-emerald-500 flex items-center justify-center font-black text-zinc-950 text-base shadow-sm">
            F
          </div>
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-base tracking-tight text-white font-sans">
              Financialist
            </span>
            <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-zinc-900 text-zinc-400 border border-zinc-800">
              NSE &bull; BSE
            </span>
          </div>
        </div>

        {/* Center: Command Palette Trigger */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden md:flex items-center justify-between w-64 lg:w-80 px-3 py-1.5 rounded-xl bg-zinc-900/90 hover:bg-zinc-850 border border-zinc-800 hover:border-zinc-700 text-xs text-zinc-400 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <span>Search equities, actions...</span>
          </span>
          <kbd className="px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-[10px] font-mono text-zinc-400">
            ⌘K
          </kbd>
        </button>

        {/* Right action links */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenCopilot}
            className="px-2.5 py-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-mono font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            <span className="hidden sm:inline">Copilot</span>
            <kbd className="text-[9px] opacity-70 bg-purple-950/80 px-1 rounded">⌘J</kbd>
          </button>

          <button
            type="button"
            onClick={onOpenGlossary}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden sm:inline">Glossary</span>
          </button>

          <button
            type="button"
            onClick={onOpenCompare}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden sm:inline">Compare</span>
          </button>

          <button
            type="button"
            onClick={onOpenWatchlist}
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer relative"
          >
            <Bookmark className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden sm:inline">Watchlist</span>
            {watchlistCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-emerald-500 text-zinc-950 font-mono text-[9px] font-bold flex items-center justify-center">
                {watchlistCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
