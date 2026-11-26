'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Search, ChevronRight, X, Loader2 } from 'lucide-react';
import { GenerateButton } from "@/components/ui/generate-button";

interface EquitySearchItem {
  symbol: string;
  name: string;
  nseSymbol: string | null;
  bseScripCode: string | null;
  bseScripId: string | null;
  isin: string | null;
  exchange: 'NSE' | 'BSE' | 'NSE/BSE';
  sector: string | null;
  industry: string | null;
  marketCapCr: number | null;
  screenerUrl: string | null;
}

interface CompanySearchBarProps {
  onSearch: (companyQuery: string, deepSearch?: boolean) => void;
  isLoading: boolean;
  selectedTicker?: string;
}

export default function CompanySearchBar({
  onSearch,
  isLoading,
}: CompanySearchBarProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [deepSearch] = useState(true);
  const [results, setResults] = useState<EquitySearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/stocks/search?q=${encodeURIComponent(trimmed)}&limit=8`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          setResults([]);
          return;
        }
        const data = await res.json();
        if (Array.isArray(data?.items)) {
          setResults(data.items);
        } else {
          setResults([]);
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const displayedResults = query.trim() ? results : [];
  const displayedIsSearching = query.trim() ? isSearching : false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setIsOpen(false);
      onSearch(query.trim(), deepSearch);
    }
  };

  const handleSelectStock = (stock: EquitySearchItem) => {
    setQuery(`${stock.name} (${stock.symbol})`);
    setIsOpen(false);
    onSearch(stock.symbol, deepSearch);
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      {/* Ultra-Clean Terminal Glass Search Capsule */}
      <div ref={wrapperRef} className="relative">
        <form
          onSubmit={handleSubmit}
          className="relative flex items-center bg-zinc-950/70 backdrop-blur-2xl border border-white/10 hover:border-white/20 focus-within:border-cyan-500/40 rounded-full pl-4 pr-1.5 py-1.5 transition-all duration-300 shadow-[0_15px_40px_-10px_rgba(0,0,0,0.8),inset_0_1px_1px_rgba(255,255,255,0.12)] focus-within:ring-2 focus-within:ring-cyan-500/15"
        >
          {/* Search Icon with Specular Cyan Accent */}
          <div className="text-zinc-400 flex items-center pointer-events-none pl-1 pr-2">
            <Search className="w-4 h-4 text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.4)]" />
          </div>

          <input
            id="company-search-input"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => {
              if (query.trim()) setIsOpen(true);
            }}
            placeholder="Search any NSE / BSE equity by name or ticker..."
            disabled={isLoading}
            className="w-full py-2.5 text-sm sm:text-base bg-transparent text-white placeholder-zinc-500 focus:outline-none font-sans selection:bg-cyan-500/20"
          />

          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResults([]);
                setIsOpen(false);
              }}
              className="p-1.5 text-zinc-400 hover:text-white rounded-md hover:bg-white/10 transition-colors mr-2 cursor-pointer"
              title="Clear input"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Vengeance UI GenerateButton as Analyze Button */}
          <div className="flex-shrink-0">
            <GenerateButton
              id="company-search-submit-btn"
              type="submit"
              hue={210}
              label="Analyze"
              generatingLabel="Auditing"
              isGenerating={isLoading}
              disabled={isLoading || !query.trim()}
              className="scale-90 sm:scale-95 origin-right disabled:opacity-40 disabled:cursor-not-allowed"
            />
          </div>
        </form>

        {/* Glassmorphic Live Autocomplete Dropdown */}
        {isOpen && query.trim().length > 0 && (displayedIsSearching || displayedResults.length > 0) && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-zinc-950/85 backdrop-blur-3xl border border-white/15 rounded-2xl shadow-[0_30px_80px_rgba(0,0,0,0.95)] overflow-hidden z-50 divide-y divide-white/5 max-h-80 overflow-y-auto">
            <div className="px-4 py-2.5 bg-white/[0.02] border-b border-white/5 flex items-center justify-between text-[10px] font-semibold text-zinc-400 uppercase tracking-wider font-mono">
              <span>NSE / BSE Listed Equities</span>
              <span className="flex items-center gap-1.5">
                {displayedIsSearching && <Loader2 className="w-3 h-3 animate-spin text-cyan-400" />}
                <span>{displayedIsSearching ? 'Searching...' : 'Live Catalog'}</span>
              </span>
            </div>
            {displayedResults.map((stock) => {
              const subtitleParts = [stock.exchange, stock.sector, stock.industry].filter(Boolean);
              return (
                <button
                  key={`${stock.symbol}-${stock.isin ?? stock.bseScripCode ?? stock.exchange}`}
                  type="button"
                  onClick={() => handleSelectStock(stock)}
                  className="w-full px-4 py-3 text-left flex items-center justify-between hover:bg-white/[0.06] transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-[10px] font-bold text-emerald-400 font-mono flex-shrink-0 shadow-sm">
                      {stock.symbol.slice(0, 3)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white group-hover:text-emerald-300 transition-colors truncate">
                          {stock.name}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/5 text-zinc-300 border border-white/10">
                          {stock.symbol}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 truncate mt-0.5 font-sans">
                        {subtitleParts.length > 0 ? subtitleParts.join(' • ') : 'Listed Equity'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-emerald-400 transform group-hover:translate-x-1 transition-all flex-shrink-0 ml-2" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
