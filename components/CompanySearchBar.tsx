'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Search, Sparkles, TrendingUp, History, X, Command } from 'lucide-react';
import { INDIAN_STOCKS_DB, StockMeta } from '@/lib/stock-database';

interface CompanySearchBarProps {
  onSearch: (query: string, deepSearch?: boolean) => void;
  isLoading: boolean;
  initialQuery?: string;
}

export default function CompanySearchBar({
  onSearch,
  isLoading,
  initialQuery = '',
}: CompanySearchBarProps) {
  const [query, setQuery] = useState(initialQuery);
  const [isFocused, setIsFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<StockMeta[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('financialist_recent_searches');
      if (saved) setRecentSearches(JSON.parse(saved));
    } catch {}
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setSuggestions([]);
      return;
    }
    const q = query.toLowerCase().trim();
    const matches = INDIAN_STOCKS_DB.filter(
      (s) =>
        s.symbol.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.sector.toLowerCase().includes(q)
    ).slice(0, 5);
    setSuggestions(matches);
  }, [query]);

  const handleSubmit = (e: React.FormEvent, searchQuery?: string) => {
    e.preventDefault();
    const finalQuery = searchQuery || query;
    if (!finalQuery.trim() || isLoading) return;

    const updated = [finalQuery, ...recentSearches.filter((s) => s !== finalQuery)].slice(0, 5);
    setRecentSearches(updated);
    try {
      localStorage.setItem('financialist_recent_searches', JSON.stringify(updated));
    } catch {}

    setIsFocused(false);
    onSearch(finalQuery.trim(), true);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={(e) => handleSubmit(e)} className="relative flex items-center">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setIsFocused(true)}
          placeholder="Search any NSE / BSE equity (e.g. ITC, Reliance, Trent, HUL)..."
          className="w-full pl-10 pr-24 py-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 font-sans transition-all"
        />
        <button
          type="submit"
          disabled={isLoading || !query.trim()}
          className="absolute right-2 px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {isLoading ? 'Analyzing...' : 'Analyze'}
        </button>
      </form>
    </div>
  );
}
