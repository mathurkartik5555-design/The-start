'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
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
} from 'lucide-react';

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
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [stockResults, setStockResults] = useState<EquitySearchItem[]>([]);
  const [isSearchingStocks, setIsSearchingStocks] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Global Keyboard Listener for ⌘K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          // Open
          setQuery('');
          setSelectedIndex(0);
        }
      }
      if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Focus input when opened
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
    const workspaceTabs: { id: string; title: string; subtitle: string; label?: string; description?: string; icon: React.ReactNode }[] = [
      { id: 'snapshot', title: 'Executive Snapshot', subtitle: 'Key thesis, solvency, and touchpoints', label: '1. Executive Snapshot', description: 'Key thesis, solvency, and touchpoints', icon: <TrendingUp className="w-4 h-4 text-emerald-400" /> },
      { id: 'financials', title: 'Financials & Valuation', subtitle: 'Balance sheet, margins, and multiples', label: '2. Financials & Valuation', description: 'Balance sheet, margins, and multiples', icon: <Sliders className="w-4 h-4 text-blue-400" /> },
      { id: 'business', title: 'Business & Moats', subtitle: 'Revenue mix, customer segments, and advantages', label: '3. Business & Moats', description: 'Revenue mix, customer segments, and advantages', icon: <Building2 className="w-4 h-4 text-indigo-400" /> },
      { id: 'governance', title: 'Governance & Risks', subtitle: 'Capex outlook, vulnerabilities, and macro', label: '4. Governance & Risks', description: 'Capex outlook, vulnerabilities, and macro', icon: <ShieldAlert className="w-4 h-4 text-rose-400" /> },
      { id: 'research', title: 'AI Research Terminal', subtitle: 'Grounded NSE/BSE filing inquiries & Q&A', label: '5. AI Research Terminal', description: 'Grounded NSE/BSE filing inquiries & Q&A', icon: <Bot className="w-4 h-4 text-purple-400" /> },
      { id: 'sentiment', title: '6. Sentiment Analysis', subtitle: 'Multi-platform social & market sentiment', label: '6. Sentiment Analysis', description: 'Multi-platform social & market sentiment', icon: <Activity className="w-4 h-4 text-cyan-400" /> },
    ];

    workspaceTabs.forEach((tab) => {
      if (!q || tab.title.toLowerCase().includes(q) || tab.subtitle.toLowerCase().includes(q) || 'tab'.includes(q) || 'workspace'.includes(q)) {
        actions.push({
          id: `tab-${tab.id}`,
          category: 'Workspace Tabs',
          title: `Jump to ${tab.title}`,
          subtitle: tab.subtitle,
          badge: 'TAB',
          icon: tab.icon,
          handler: () => {
            onNavigateTab?.(tab.id);
            onClose();
          },
        });
      }
    });

    // 2. Actions & Tools
    const tools: { id: string; title: string; subtitle: string; badge?: string; icon: React.ReactNode; handler: () => void }[] = [
      {
        id: 'tool-copilot',
        title: currentTicker ? `Ask AI Copilot (${currentTicker})` : 'Ask AI Copilot',
        subtitle: 'Contextual side-by-side filings research & margin inquiry',
        badge: '⌘J',
        icon: <Sparkles className="w-4 h-4 text-purple-400" />,
        handler: () => {
          onOpenCopilot?.();
          onClose();
        },
      },
      {
        id: 'tool-watchlist',
        title: 'Open Watchlist',
        subtitle: 'View and manage tracked NSE/BSE tickers',
        badge: 'LIST',
        icon: <Bookmark className="w-4 h-4 text-amber-400" />,
        handler: () => {
          onOpenWatchlist?.();
          onClose();
        },
      },
      {
        id: 'tool-compare',
        title: 'Compare Direct Peers',
        subtitle: 'Multi-stock valuation and margin benchmarking',
        badge: 'DUEL',
        icon: <Layers className="w-4 h-4 text-indigo-400" />,
        handler: () => {
          onOpenComparison?.();
          onClose();
        },
      },
      {
        id: 'tool-pdf',
        title: 'Export Institutional PDF',
        subtitle: 'Generate clean 8-section printable equity dossier',
        badge: 'PDF',
        icon: <Download className="w-4 h-4 text-emerald-400" />,
        handler: () => {
          onExportPdf?.();
          onClose();
        },
      },
      {
        id: 'tool-markdown',
        title: 'Copy Markdown Report',
        subtitle: 'Export full structured analysis to clipboard',
        badge: 'MD',
        icon: <Copy className="w-4 h-4 text-zinc-300" />,
        handler: () => {
          onCopyMarkdown?.();
          onClose();
        },
      },
      {
        id: 'tool-glossary',
        title: 'Financial Terminology Glossary',
        subtitle: 'Definitions of ROCE, EV/EBITDA, P/E, Solvency Ratios',
        badge: 'DOCS',
        icon: <HelpCircle className="w-4 h-4 text-zinc-400" />,
        handler: () => {
          onOpenGlossary?.();
          onClose();
        },
      },
    ];

    tools.forEach((tool) => {
      if (!q || tool.title.toLowerCase().includes(q) || tool.subtitle.toLowerCase().includes(q) || tool.badge?.toLowerCase().includes(q)) {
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

    // 3. Equities (Live NSE/BSE Search Results)
    effectiveStockResults.slice(0, 15).forEach((stock) => {
      const subtitleParts = [stock.exchange, stock.sector, stock.industry].filter(Boolean);
      actions.push({
        id: `stock-${stock.symbol}-${stock.isin ?? stock.bseScripCode ?? stock.exchange}`,
        category: 'Equities',
        title: `${stock.name} (${stock.symbol})`,
        subtitle: subtitleParts.length > 0 ? subtitleParts.join(' • ') : 'Listed Equity',
        badge: stock.marketCapCr ? `₹${Math.round(stock.marketCapCr)} Cr` : stock.exchange || 'NSE/BSE',
        icon: <Building2 className="w-4 h-4 text-zinc-400" />,
        handler: () => {
          onSelectStock(stock.symbol);
          onClose();
        },
      });
    });

    // If query is non-empty and not an exact symbol match in live results, add custom live audit action
    if (q && !effectiveStockResults.some((s) => s.symbol.toLowerCase() === q)) {
      actions.unshift({
        id: `stock-custom-${q.toUpperCase()}`,
        category: 'Equities',
        title: `Search & Audit "${q.toUpperCase()}"`,
        subtitle: 'Live Search Grounded Analysis across NSE & BSE',
        badge: 'LIVE',
        icon: <Search className="w-4 h-4 text-emerald-400" />,
        handler: () => {
          onSelectStock(q.toUpperCase());
          onClose();
        },
      });
    }

    return actions;
  }, [query, currentTicker, effectiveStockResults, onNavigateTab, onOpenCopilot, onOpenWatchlist, onOpenComparison, onExportPdf, onCopyMarkdown, onOpenGlossary, onSelectStock, onClose]);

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

  // Group items by category for rendering
  const categories = Array.from(new Set(items.map((i) => i.category)));

  return (
    <div 
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/75 backdrop-blur-sm transition-opacity"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-2xl bg-[#121217] border border-zinc-800/90 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh] divide-y divide-zinc-800/80 animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Header Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 bg-[#121217]">
          {effectiveIsSearching ? (
            <Loader2 className="w-5 h-5 text-cyan-400 animate-spin shrink-0" />
          ) : (
            <Search className="w-5 h-5 text-zinc-400 shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search NSE/BSE ticker, company name, sector, or command..."
            className="w-full bg-transparent text-sm sm:text-base text-zinc-100 placeholder-zinc-500 focus:outline-none font-sans"
          />
          {query && (
            <button
              onClick={() => {
                setQuery('');
                setSelectedIndex(0);
              }}
              className="p-1 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-medium text-zinc-400 bg-zinc-900 border border-zinc-700/80 rounded">
            ESC
          </kbd>
        </div>

        {/* Action / Result List */}
        <div ref={listRef} className="overflow-y-auto p-2 divide-y divide-zinc-900 space-y-3">
          {items.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm text-zinc-400">
                No equities or commands matching &quot;<span className="text-zinc-200">{query}</span>&quot;
              </p>
              <p className="text-xs text-zinc-500">
                Try searching by NSE symbol (e.g. <span className="text-emerald-400 font-mono">RELIANCE</span>, <span className="text-emerald-400 font-mono">TCS</span>, <span className="text-emerald-400 font-mono">HDFCBANK</span>)
              </p>
            </div>
          ) : (
            categories.map((category) => {
              const categoryItems = items.filter((item) => item.category === category);
              return (
                <div key={category} className="pt-1.5 first:pt-0">
                  <div className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-500">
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
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-zinc-800 text-zinc-50 border-l-2 border-zinc-200'
                              : 'text-zinc-300 hover:bg-zinc-900/80 hover:text-zinc-100'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`p-1.5 rounded-lg shrink-0 ${isSelected ? 'bg-zinc-900' : 'bg-zinc-900/60'}`}>
                              {item.icon}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-semibold truncate text-zinc-100">
                                {item.title}
                              </div>
                              {item.subtitle && (
                                <div className="text-[11px] text-zinc-400 truncate">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.badge && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-zinc-900 text-zinc-400 border border-zinc-800">
                                {item.badge}
                              </span>
                            )}
                            {isSelected && (
                              <CornerDownLeft className="w-3.5 h-3.5 text-zinc-400 hidden sm:block" />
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
        <div className="px-4 py-2.5 bg-[#09090b] flex items-center justify-between text-[11px] font-mono text-zinc-500">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">↑</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">↓</kbd>
              navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">↵</kbd>
              select
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">esc</kbd>
              close
            </span>
          </div>
          <span className="hidden sm:inline text-zinc-600">
            Financialist Terminal v2.0
          </span>
        </div>
      </div>
    </div>
  );
}
