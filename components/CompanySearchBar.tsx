'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Search, ChevronRight, X, Loader2, ArrowRight } from 'lucide-react';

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
  const [hasFetched, setHasFetched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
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
          setHasFetched(true);
        }
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const trimmedQuery = query.trim();
  const displayedResults = trimmedQuery ? results : [];
  const displayedIsSearching = trimmedQuery ? isSearching : false;
  const showDropdown =
    trimmedQuery.length > 0 &&
    (displayedIsSearching || displayedResults.length > 0 || hasFetched);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (trimmedQuery) {
      setIsOpen(false);
      onSearch(trimmedQuery, deepSearch);
    }
  };

  const handleSelectStock = (stock: EquitySearchItem) => {
    setQuery(`${stock.name} (${stock.symbol})`);
    setIsOpen(false);
    setActiveIndex(-1);
    onSearch(stock.symbol, deepSearch);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (displayedResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(0);
      } else {
        setActiveIndex((prev) => (prev + 1) % displayedResults.length);
      }
    } else if (e.key === 'ArrowUp') {
      if (!isOpen) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? displayedResults.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && isOpen && activeIndex >= 0 && activeIndex < displayedResults.length) {
      e.preventDefault();
      handleSelectStock(displayedResults[activeIndex]);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Search Console */}
      <div ref={wrapperRef} className="relative">
        <form
          onSubmit={handleSubmit}
          className="relative flex items-center gap-2 bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] focus-within:border-[var(--border-hairline-strong)] rounded-xl pl-3.5 pr-1.5 py-1.5 transition-[border-color] duration-150 ease-[var(--ease-out)]"
        >
          {/* Search Icon / Loading Spinner */}
          <div className="text-[var(--text-muted)] flex items-center pointer-events-none shrink-0">
            {displayedIsSearching ? (
              <Loader2 className="w-4 h-4 text-[var(--accent-primary)] animate-spin" strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <Search className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} aria-hidden="true" />
            )}
          </div>

          <input
            id="company-search-input"
            type="text"
            value={query}
            onChange={(e) => {
              const nextVal = e.target.value;
              setQuery(nextVal);
              setHasFetched(false);
              setActiveIndex(-1);
              setIsOpen(Boolean(nextVal.trim()));
            }}
            onFocus={() => {
              if (trimmedQuery) setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search NSE / BSE equity by name, ticker, ISIN, or code"
            disabled={isLoading}
            aria-label="Search NSE or BSE equity"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showDropdown && isOpen}
            aria-controls="company-search-results"
            className="min-w-0 flex-1 py-1.5 text-sm sm:text-base bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none font-sans"
          />

          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResults([]);
                setHasFetched(false);
                setActiveIndex(-1);
                setIsOpen(false);
              }}
              className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-surface-hover)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              title="Clear input"
              aria-label="Clear search input"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}

          {/* Hairline Primary Submit Control */}
          <button
            id="company-search-submit-btn"
            type="submit"
            disabled={isLoading || !trimmedQuery}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface-active)] text-[var(--text-on-active)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-medium transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span>Analyzing</span>
              </>
            ) : (
              <>
                <span>Analyze</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              </>
            )}
          </button>
        </form>

        {/* Live Autocomplete Dropdown (div.absolute child of form.parentElement) */}
        {showDropdown && (
          <div
            id="company-search-results"
            role="listbox"
            className={`absolute top-full left-0 right-0 mt-2 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl overflow-hidden z-50 divide-y divide-[var(--border-hairline-subtle)] max-h-80 overflow-y-auto origin-top shadow-[var(--shadow-popover)] transition-[opacity,transform] duration-150 ease-[var(--ease-out)] motion-reduce:transition-none ${
              isOpen
                ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto visible'
                : 'opacity-0 scale-[0.96] -translate-y-1 pointer-events-none invisible'
            }`}
            aria-hidden={!isOpen}
          >
            <div className="px-4 py-2 bg-[var(--bg-surface-subtle)] border-b border-[var(--border-hairline-subtle)] flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)] font-mono">
              <span>NSE / BSE listed equities</span>
              <span className="flex items-center gap-2">
                {displayedIsSearching && (
                  <Loader2 className="w-3 h-3 animate-spin text-[var(--text-muted)]" strokeWidth={1.6} aria-hidden="true" />
                )}
                <span>{displayedIsSearching ? 'Searching' : `${displayedResults.length} matched`}</span>
              </span>
            </div>

            {displayedResults.length === 0 && !displayedIsSearching ? (
              <div className="px-4 py-4 text-xs text-[var(--text-secondary)] text-left font-sans">
                No listed NSE or BSE equities matched <span className="font-mono text-[var(--text-primary)]">{trimmedQuery}</span>
              </div>
            ) : (
              displayedResults.map((stock, idx) => {
                const subtitleParts = [stock.exchange, stock.sector, stock.industry].filter(Boolean);
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={`${stock.symbol}-${stock.isin ?? stock.bseScripCode ?? stock.exchange}`}
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => handleSelectStock(stock)}
                    className={`w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-[var(--bg-surface-hover)] transition-[background-color,color] duration-150 ease-[var(--ease-out)] group cursor-pointer focus-visible:outline-none focus-visible:bg-[var(--bg-surface-hover)] ${
                      isActive ? 'bg-[var(--bg-surface-hover)]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[11px] font-medium text-[var(--text-secondary)] font-mono shrink-0">
                        {stock.symbol.slice(0, 3)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-[13px] font-medium text-[var(--text-primary)] truncate">
                            {stock.name}
                          </span>
                          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)] shrink-0">
                            {stock.symbol}
                          </span>
                          {stock.bseScripCode && stock.bseScripCode !== stock.symbol && (
                            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border border-[var(--border-hairline)] shrink-0">
                              BSE {stock.bseScripCode}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5 font-sans">
                          {subtitleParts.length > 0 ? subtitleParts.join(' • ') : 'Listed equity'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors shrink-0 ml-2"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
