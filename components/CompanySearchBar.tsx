'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Search, Sparkles, Globe, ChevronRight, X } from 'lucide-react';
import { POPULAR_INDIAN_STOCKS } from '@/lib/stock-database';
import { StockLookupItem } from '@/lib/types';

interface CompanySearchBarProps {
  onSearch: (companyQuery: string, deepSearch?: boolean) => void;
  isLoading: boolean;
  selectedTicker?: string;
}

export default function CompanySearchBar({ onSearch, isLoading, selectedTicker }: CompanySearchBarProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [deepSearch, setDeepSearch] = useState(true);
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

  const filteredStocks = POPULAR_INDIAN_STOCKS.filter((stock) => {
    const q = query.trim().toLowerCase();
    if (!q) return false;
    return (
      stock.name.toLowerCase().includes(q) ||
      stock.symbol.toLowerCase().includes(q) ||
      stock.industry.toLowerCase().includes(q)
    );
  }).slice(0, 6);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setIsOpen(false);
      onSearch(query.trim(), deepSearch);
    }
  };

  const handleSelectStock = (stock: StockLookupItem) => {
    setQuery(`${stock.name} (${stock.symbol})`);
    setIsOpen(false);
    onSearch(`${stock.name} ${stock.symbol}`, deepSearch);
  };

  const quickPillStocks = [
    { symbol: 'ITC', name: 'ITC Ltd' },
    { symbol: 'RELIANCE', name: 'Reliance' },
    { symbol: 'HDFCBANK', name: 'HDFC Bank' },
    { symbol: 'TATAMOTORS', name: 'Tata Motors' },
    { symbol: 'TRENT', name: 'Trent' },
    { symbol: 'HINDUNILVR', name: 'HUL' },
    { symbol: 'HAL', name: 'HAL' },
    { symbol: 'CDSL', name: 'CDSL' },
  ];

  return (
    <div className="w-full max-w-3xl mx-auto space-y-3">
      {/* Search Input Box */}
      <div ref={wrapperRef} className="relative">
        <form onSubmit={handleSubmit} className="relative flex items-center shadow-lg">
          <div className="absolute left-4 pointer-events-none text-zinc-400 flex items-center">
            <Search className="w-4 h-4 text-emerald-400" />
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
            placeholder="Search any NSE / BSE stock (e.g. ITC, Reliance, HUL, Tata Motors, Trent)..."
            disabled={isLoading}
            className="w-full pl-11 pr-28 py-3 text-sm sm:text-base bg-[#121217] text-white placeholder-zinc-500 rounded-xl border border-zinc-800 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 focus:border-emerald-500/80 transition-all font-sans"
          />

          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-24 p-1 text-zinc-400 hover:text-white rounded-md hover:bg-zinc-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            id="company-search-submit-btn"
            type="submit"
            disabled={isLoading || !query.trim()}
            className="absolute right-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs flex items-center gap-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isLoading ? (
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" />
                Auditing...
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 fill-zinc-950" />
                Analyze
              </span>
            )}
          </button>
        </form>

        {/* Autocomplete Dropdown */}
        {isOpen && filteredStocks.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1.5 bg-[#121217]/98 backdrop-blur-xl border border-zinc-700/80 rounded-xl shadow-2xl overflow-hidden z-50 divide-y divide-zinc-800/80 max-h-80 overflow-y-auto">
            <div className="px-3.5 py-2 bg-zinc-950/80 flex items-center justify-between text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
              <span>NSE / BSE Listed Equities</span>
              <span>Click to Analyze</span>
            </div>
            {filteredStocks.map((stock) => (
              <button
                key={stock.symbol}
                type="button"
                onClick={() => handleSelectStock(stock)}
                className="w-full px-3.5 py-2.5 text-left flex items-center justify-between hover:bg-zinc-800/80 transition-colors group cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center text-[10px] font-bold text-emerald-400 font-mono flex-shrink-0">
                    {stock.symbol.slice(0, 3)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-white group-hover:text-emerald-300 transition-colors truncate">
                        {stock.name}
                      </span>
                      <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                        {stock.symbol}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                      {stock.sector} • {stock.industry}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-emerald-400 transform group-hover:translate-x-0.5 transition-all flex-shrink-0 ml-2" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Subtle Trending Tickers Bar */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
        <span className="text-[10px] uppercase font-mono text-zinc-400 whitespace-nowrap">
          Quick Lookups:
        </span>
        <div className="flex items-center gap-1.5">
          {quickPillStocks.map((stock) => (
            <button
              key={stock.symbol}
              type="button"
              onClick={() => {
                setQuery(`${stock.name} (${stock.symbol})`);
                onSearch(`${stock.name} ${stock.symbol}`, deepSearch);
              }}
              disabled={isLoading}
              className={`px-2 py-0.5 rounded-md text-[11px] font-mono transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                selectedTicker === stock.symbol
                  ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold'
                  : 'bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {stock.symbol}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
