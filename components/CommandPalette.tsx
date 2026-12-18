'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Search,
  TrendingUp,
  Layers,
  Bookmark,
  HelpCircle,
  Sparkles,
  Copy,
  Download,
  Building2,
  X,
  CornerDownLeft,
  Sliders,
  ShieldAlert,
  Bot,
  Activity,
  Loader2,
  Sun,
  Moon,
} from 'lucide-react';
import { useTheme } from '@/lib/theme';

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

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectStock: (ticker: string) => void;
  onNavigateTab?: (tab: string) => void;
  onOpenWatchlist?: () => void;
  onOpenComparison?: () => void;
  onOpenGlossary?: () => void;
  onOpenCopilot?: () => void;
  onExportPdf?: () => void;
  onCopyMarkdown?: () => void;
  currentTicker?: string;
}

interface PaletteAction {
  id: string;
  category: 'Workspace Tabs' | 'Actions & Tools' | 'Equities';
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ReactNode;
  handler: () => void;
}

export default function CommandPalette({
  isOpen,
  onClose,
  onSelectStock,
  onNavigateTab,
  onOpenWatchlist,
  onOpenComparison,
  onOpenGlossary,
  onOpenCopilot,
  onExportPdf,
  onCopyMarkdown,
  currentTicker,
}: CommandPaletteProps) {
  const { theme, mounted, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [stockResults, setStockResults] = useState<EquitySearchItem[]>([]);
  const [isSearchingStocks, setIsSearchingStocks] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const handleClose = useCallback(() => {
    setQuery('');
    setSelectedIndex(0);
    setStockResults([]);
    setIsSearchingStocks(false);
    onClose();
  }, [onClose]);

  // Global Keyboard Listener for Escape when open
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  // Instant focus input when opened (0ms animation)
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  // Live debounced equity search via /api/stocks/search
  useEffect(() => {
    const trimmed = query.trim();
    if (!isOpen || !trimmed) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearchingStocks(true);
      try {
        const res = await fetch(
          `/api/stocks/search?q=${encodeURIComponent(trimmed)}&limit=12`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          setStockResults([]);
          return;
        }
        const data = await res.json();
        if (Array.isArray(data?.items)) {
          setStockResults(data.items);
        } else {
          setStockResults([]);
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setStockResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingStocks(false);
        }
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, query]);

  const effectiveStockResults = useMemo(
    () => (isOpen && query.trim() ? stockResults : []),
    [isOpen, query, stockResults]
  );
  const effectiveIsSearching = Boolean(isOpen && query.trim() && isSearchingStocks);

  // Build searchable items
  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const actions: PaletteAction[] = [];

    // 1. Workspace Navigation Actions
    const workspaceTabs: {
      id: string;
      title: string;
      subtitle: string;
      icon: React.ReactNode;
    }[] = [
      {
        id: 'snapshot',
        title: 'Executive Snapshot',
        subtitle: 'Key thesis, solvency, and touchpoints',
        icon: <TrendingUp className="w-4 h-4 text-[var(--status-positive)]" strokeWidth={1.6} />,
      },
      {
        id: 'financials',
        title: 'Financials & Valuation',
        subtitle: 'Balance sheet, margins, and multiples',
        icon: <Sliders className="w-4 h-4 text-[var(--chart-series-2)]" strokeWidth={1.6} />,
      },
      {
        id: 'business',
        title: 'Business & Moats',
        subtitle: 'Revenue mix, customer segments, and advantages',
        icon: <Building2 className="w-4 h-4 text-[var(--accent-primary)]" strokeWidth={1.6} />,
      },
      {
        id: 'governance',
        title: 'Governance & Risks',
        subtitle: 'Capex outlook, vulnerabilities, and macro',
        icon: <ShieldAlert className="w-4 h-4 text-[var(--status-negative)]" strokeWidth={1.6} />,
      },
      {
        id: 'research',
        title: 'Filing Copilot & Research',
        subtitle: 'Grounded NSE/BSE filing inquiries & Q&A',
        icon: <Bot className="w-4 h-4 text-[var(--accent-primary)]" strokeWidth={1.6} />,
      },
      {
        id: 'sentiment',
        title: 'Sentiment Analysis',
        subtitle: 'Multi-platform social & market sentiment',
        icon: <Activity className="w-4 h-4 text-[var(--status-warning)]" strokeWidth={1.6} />,
      },
    ];

    workspaceTabs.forEach((tab) => {
      if (
        !q ||
        tab.title.toLowerCase().includes(q) ||
        tab.subtitle.toLowerCase().includes(q) ||
        'tab'.includes(q) ||
        'workspace'.includes(q)
      ) {
        actions.push({
          id: `tab-${tab.id}`,
          category: 'Workspace Tabs',
          title: `Jump to ${tab.title}`,
          subtitle: tab.subtitle,
          badge: 'TAB',
          icon: tab.icon,
          handler: () => {
            onNavigateTab?.(tab.id);
            handleClose();
          },
        });
      }
    });

    // 2. Actions & Tools
    const isDark = mounted ? theme === 'dark' : true;
    const tools: {
      id: string;
      title: string;
      subtitle: string;
      badge?: string;
      icon: React.ReactNode;
      handler: () => void;
    }[] = [
      {
        id: 'tool-theme',
        title: 'Toggle Light/Dark Theme',
        subtitle: isDark
          ? 'Switch to Warm Alabaster Light Theme'
          : 'Switch to Deep Carbon Dark Theme',
        badge: '⌘⇧L',
        icon: isDark ? (
          <Sun className="w-4 h-4 text-[var(--status-warning)]" strokeWidth={1.6} />
        ) : (
          <Moon className="w-4 h-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
        ),
        handler: () => {
          toggleTheme();
          handleClose();
        },
      },
      {
        id: 'tool-copilot',
        title: currentTicker ? `Ask AI Copilot (${currentTicker})` : 'Ask AI Copilot',
        subtitle: 'Contextual side-by-side filings research & margin inquiry',
        badge: '⌘J',
        icon: <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" strokeWidth={1.6} />,
        handler: () => {
          onOpenCopilot?.();
          handleClose();
        },
      },
      {
        id: 'tool-watchlist',
        title: 'Open Watchlist',
        subtitle: 'View and manage tracked NSE/BSE tickers',
        badge: 'LIST',
        icon: <Bookmark className="w-4 h-4 text-[var(--status-warning)]" strokeWidth={1.6} />,
        handler: () => {
          onOpenWatchlist?.();
          handleClose();
        },
      },
      {
        id: 'tool-compare',
        title: 'Compare Direct Peers',
        subtitle: 'Multi-stock valuation and margin benchmarking',
        badge: 'PEER',
        icon: <Layers className="w-4 h-4 text-[var(--chart-series-2)]" strokeWidth={1.6} />,
        handler: () => {
          onOpenComparison?.();
          handleClose();
        },
      },
      {
        id: 'tool-pdf',
        title: 'Export Institutional PDF',
        subtitle: 'Generate clean 8-section printable equity dossier',
        badge: 'PDF',
        icon: <Download className="w-4 h-4 text-[var(--status-positive)]" strokeWidth={1.6} />,
        handler: () => {
          onExportPdf?.();
          handleClose();
        },
      },
      {
        id: 'tool-markdown',
        title: 'Copy Markdown Report',
        subtitle: 'Export full structured analysis to clipboard',
        badge: 'MD',
        icon: <Copy className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.6} />,
        handler: () => {
          onCopyMarkdown?.();
          handleClose();
        },
      },
      {
        id: 'tool-glossary',
        title: 'Financial Terminology Glossary',
        subtitle: 'Definitions of ROCE, EV/EBITDA, P/E, Solvency Ratios',
        badge: 'DOCS',
        icon: <HelpCircle className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />,
        handler: () => {
          onOpenGlossary?.();
          handleClose();
        },
      },
    ];

    tools.forEach((tool) => {
      if (
        !q ||
        tool.title.toLowerCase().includes(q) ||
        tool.subtitle.toLowerCase().includes(q) ||
        tool.badge?.toLowerCase().includes(q)
      ) {
        actions.push({
          id: tool.id,
          category: 'Actions & Tools',
          title: tool.title,
          subtitle: tool.subtitle,
          badge: tool.badge,
          icon: tool.icon,
          handler: tool.handler,
        });
      }
    });

    // 3. Equities (Live NSE/BSE Search Results — never populated when query is empty)
    if (q) {
      effectiveStockResults.slice(0, 12).forEach((stock) => {
        const subtitleParts = [stock.exchange, stock.sector, stock.industry].filter(Boolean);
        actions.push({
          id: `stock-${stock.symbol}-${stock.isin ?? stock.bseScripCode ?? stock.exchange}`,
          category: 'Equities',
          title: `${stock.name} (${stock.symbol})`,
          subtitle: subtitleParts.length > 0 ? subtitleParts.join(' • ') : 'Listed Equity',
          badge: stock.marketCapCr
            ? `₹${Math.round(stock.marketCapCr)} Cr`
            : stock.exchange || 'NSE/BSE',
          icon: <Building2 className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />,
          handler: () => {
            onSelectStock(stock.symbol);
            handleClose();
          },
        });
      });

      if (!effectiveStockResults.some((s) => s.symbol.toLowerCase() === q)) {
        actions.unshift({
          id: `stock-custom-${q.toUpperCase()}`,
          category: 'Equities',
          title: `Search & Audit "${q.toUpperCase()}"`,
          subtitle: 'Live Search Grounded Analysis across NSE & BSE',
          badge: 'LIVE',
          icon: <Search className="w-4 h-4 text-[var(--accent-primary)]" strokeWidth={1.6} />,
          handler: () => {
            onSelectStock(q.toUpperCase());
            handleClose();
          },
        });
      }
    }

    return actions;
  }, [
    query,
    currentTicker,
    effectiveStockResults,
    mounted,
    theme,
    toggleTheme,
    onNavigateTab,
    onOpenCopilot,
    onOpenWatchlist,
    onOpenComparison,
    onExportPdf,
    onCopyMarkdown,
    onOpenGlossary,
    onSelectStock,
    handleClose,
  ]);

  // Handle arrow key navigation and enter
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < items.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : items.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items[selectedIndex]) {
        items[selectedIndex].handler();
      }
    }
  };

  // Auto-scroll selected element into view
  useEffect(() => {
    if (listRef.current) {
      const selectedElement = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  const categories = Array.from(new Set(items.map((i) => i.category)));

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl shadow-[var(--shadow-popover)] overflow-hidden flex flex-col max-h-[80vh] divide-y divide-[var(--border-hairline-subtle)]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Header Bar */}
        <div className="flex items-center gap-3 px-4 py-3 bg-[var(--bg-surface)]">
          {effectiveIsSearching ? (
            <Loader2
              className="w-4 h-4 text-[var(--accent-primary)] animate-spin shrink-0"
              strokeWidth={1.6}
            />
          ) : (
            <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" strokeWidth={1.6} />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              const next = e.target.value;
              setQuery(next);
              setSelectedIndex(0);
              if (!next.trim()) {
                setStockResults([]);
                setIsSearchingStocks(false);
              }
            }}
            placeholder="Search NSE/BSE ticker, company name, sector, or command..."
            className="w-full bg-transparent text-sm sm:text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none font-sans"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedIndex(0);
                setStockResults([]);
                setIsSearchingStocks(false);
              }}
              aria-label="Clear command query"
              className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.6} />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-medium text-[var(--text-muted)] bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] rounded-md">
            ESC
          </kbd>
        </div>

        {/* Action / Result List */}
        <div
          ref={listRef}
          className="overflow-y-auto p-2 divide-y divide-[var(--border-hairline-subtle)] space-y-3"
        >
          {items.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm text-[var(--text-secondary)]">
                No equities or commands matching &quot;
                <span className="text-[var(--text-primary)] font-medium">{query}</span>&quot;
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Search any listed NSE/BSE company name, ticker symbol, ISIN, or BSE scrip code.
              </p>
            </div>
          ) : (
            categories.map((category) => {
              const categoryItems = items.filter((item) => item.category === category);
              return (
                <div key={category} className="pt-1.5 first:pt-0">
                  <div className="px-3 py-1.5 text-[11px] font-mono font-medium text-[var(--text-muted)]">
                    {category}
                  </div>
                  <div className="space-y-0.5">
                    {categoryItems.map((item) => {
                      const itemIndex = items.indexOf(item);
                      const isSelected = itemIndex === selectedIndex;
                      return (
                        <button
                          key={item.id}
                          data-index={itemIndex}
                          type="button"
                          onClick={item.handler}
                          onMouseEnter={() => setSelectedIndex(itemIndex)}
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--bg-surface-hover)] text-[var(--text-primary)] border-l-2 border-[var(--accent-primary)]'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] border-l-2 border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-1.5 rounded-lg shrink-0 bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)]">
                              {item.icon}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-medium truncate text-[var(--text-primary)]">
                                {item.title}
                              </div>
                              {item.subtitle && (
                                <div className="text-[11px] text-[var(--text-secondary)] truncate">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.badge && (
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                                {item.badge}
                              </span>
                            )}
                            {isSelected && (
                              <CornerDownLeft
                                className="w-3.5 h-3.5 text-[var(--text-muted)] hidden sm:block"
                                strokeWidth={1.6}
                              />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Terminal Keyboard Footer */}
        <div className="px-4 py-2.5 bg-[var(--bg-surface-subtle)] flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                ↑
              </kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                ↓
              </kbd>
              navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                ↵
              </kbd>
              select
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                esc
              </kbd>
              close
            </span>
          </div>
          <span className="hidden sm:inline text-[var(--text-muted)]">
            Financialist Terminal
          </span>
        </div>
      </div>
    </div>
  );
}
