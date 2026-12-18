'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, Layers, Search, Loader2, ArrowLeftRight } from 'lucide-react';

interface EquitySearchItem {
  symbol: string;
  name: string;
  exchange: 'NSE' | 'BSE' | 'NSE/BSE';
  sector: string | null;
  bseScripCode: string | null;
}

export interface ComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentCompanyTicker?: string;
  initialPeerTicker?: string;
  onCompare: (stockA: string, stockB: string) => void;
}

interface EquityComboboxInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}

function EquityComboboxInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoFocus = false,
}: EquityComboboxInputProps) {
  const [results, setResults] = useState<EquitySearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = value.trim();
    if (!trimmed || !isFocused || (selectedSymbol && trimmed.toUpperCase() === selectedSymbol.toUpperCase())) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/stocks/search?q=${encodeURIComponent(trimmed)}&limit=6`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          setResults([]);
          return;
        }
        const data = await res.json();
        if (!controller.signal.aborted) {
          setResults(Array.isArray(data?.items) ? data.items : []);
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
    }, 160);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, isFocused, selectedSymbol]);

  const showDropdown = isFocused && value.trim().length > 0 && results.length > 0 &&
    (!selectedSymbol || value.trim().toUpperCase() !== selectedSymbol.toUpperCase());

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-[var(--text-secondary)]">
        {label}
      </label>
      <div className="relative flex items-center">
        {isSearching ? (
          <Loader2
            className="w-3.5 h-3.5 text-[var(--accent-primary)] animate-spin absolute left-3 pointer-events-none"
            strokeWidth={1.6}
          />
        ) : (
          <Search
            className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 pointer-events-none"
            strokeWidth={1.6}
          />
        )}
        <input
          id={id}
          type="text"
          value={value}
          autoFocus={autoFocus}
          onFocus={() => setIsFocused(true)}
          onChange={(e) => {
            setSelectedSymbol(null);
            onChange(e.target.value);
            if (!e.target.value.trim()) {
              setResults([]);
              setIsSearching(false);
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full pl-9 pr-8 py-2.5 bg-[var(--bg-surface-subtle)] text-xs sm:text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] placeholder:font-sans rounded-lg border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--border-hairline-strong)] transition-[border-color] duration-150"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              setSelectedSymbol(null);
              setResults([]);
              onChange('');
            }}
            aria-label={`Clear ${label}`}
            className="absolute right-2 p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.6} />
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="absolute z-20 left-0 right-0 mt-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-popover)] max-h-48 overflow-y-auto divide-y divide-[var(--border-hairline-subtle)]">
          {results.map((item) => (
            <button
              key={`${item.symbol}-${item.bseScripCode ?? item.exchange}`}
              type="button"
              onClick={() => {
                setSelectedSymbol(item.symbol);
                setResults([]);
                setIsFocused(false);
                onChange(item.symbol);
              }}
              className="w-full px-3 py-2 text-left hover:bg-[var(--bg-surface-hover)] flex items-center justify-between gap-2 cursor-pointer transition-colors duration-150"
            >
              <div className="min-w-0">
                <div className="text-xs font-mono font-semibold text-[var(--text-primary)] truncate">
                  {item.symbol}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate">{item.name}</div>
              </div>
              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border border-[var(--border-hairline)] shrink-0">
                {item.exchange}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ComparisonModal({
  isOpen,
  onClose,
  currentCompanyTicker,
  initialPeerTicker,
  onCompare,
}: ComparisonModalProps) {
  const [stockA, setStockA] = useState(currentCompanyTicker || '');
  const [stockB, setStockB] = useState(initialPeerTicker || '');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cleanA = stockA.trim().toUpperCase();
  const cleanB = stockB.trim().toUpperCase();
  const canCompare = Boolean(cleanA && cleanB && cleanA !== cleanB);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCompare) return;
    onCompare(cleanA, cleanB);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="peer-comparison-modal-title"
    >
      <div
        className="w-full max-w-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl shadow-[var(--shadow-popover)] p-6 space-y-5 overflow-visible"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary-muted)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--accent-primary)]">
              <Layers className="w-4 h-4" strokeWidth={1.6} />
            </div>
            <div>
              <h3
                id="peer-comparison-modal-title"
                className="text-base font-semibold text-[var(--text-primary)] tracking-[-0.01em]"
              >
                Peer Comparison
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Search any two NSE/BSE listed equities for side-by-side fundamental analysis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close peer comparison modal"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        {/* Dual Live Equity Search Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-end">
            <EquityComboboxInput
              id="comparison-company-a"
              label="Company A"
              value={stockA}
              onChange={setStockA}
              placeholder="Ticker or company name..."
              autoFocus={!currentCompanyTicker}
            />

            <button
              type="button"
              onClick={() => {
                setStockA(stockB);
                setStockB(stockA);
              }}
              title="Swap equities"
              aria-label="Swap Company A and Company B"
              className="hidden sm:flex p-2.5 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer mb-0.5"
            >
              <ArrowLeftRight className="w-4 h-4" strokeWidth={1.6} />
            </button>

            <EquityComboboxInput
              id="comparison-company-b"
              label="Company B"
              value={stockB}
              onChange={setStockB}
              placeholder="Peer ticker or company name..."
              autoFocus={Boolean(currentCompanyTicker)}
            />
          </div>

          {cleanA && cleanB && cleanA === cleanB && (
            <p className="text-xs text-[var(--status-negative)]">
              Select two distinct equities to compare.
            </p>
          )}

          <div className="pt-2 border-t border-[var(--border-hairline-subtle)] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canCompare}
              className="px-4 py-2.5 rounded-lg bg-[var(--bg-surface-active)] hover:opacity-90 text-[var(--text-on-active)] text-xs font-medium flex items-center justify-center gap-2 transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
            >
              <Layers className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{canCompare ? `Compare ${cleanA} vs ${cleanB}` : 'Compare'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
