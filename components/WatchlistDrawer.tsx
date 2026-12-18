'use client';

import React, { useState, useEffect } from 'react';
import { X, Trash2, Edit3, Check, Bookmark, ArrowRight, AlertCircle } from 'lucide-react';
import { WatchlistItem } from '@/lib/types';
import { User, saveToWatchlist, removeFromWatchlist } from '@/lib/firebase';

export interface WatchlistDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  watchlist: WatchlistItem[];
  user: User | null;
  onSelectCompany: (ticker: string) => void;
  onRefreshWatchlist: () => void;
}

export default function WatchlistDrawer({
  isOpen,
  onClose,
  watchlist,
  user,
  onSelectCompany,
  onRefreshWatchlist,
}: WatchlistDrawerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');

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

  const handleStartEdit = (item: WatchlistItem) => {
    setEditingId(item.id);
    setNoteText(item.notes || '');
  };

  const handleSaveNote = async (item: WatchlistItem) => {
    try {
      await saveToWatchlist(user, {
        ticker: item.ticker,
        companyName: item.companyName,
        sector: item.sector,
        marketCapCategory: item.marketCapCategory,
        addedAt: item.addedAt,
        notes: noteText,
        analysisSnapshot: item.analysisSnapshot,
      });
      setEditingId(null);
      onRefreshWatchlist();
    } catch (err) {
      console.error('Error saving note:', err);
    }
  };

  const handleDelete = async (itemId: string) => {
    try {
      await removeFromWatchlist(user, itemId);
      onRefreshWatchlist();
    } catch (err) {
      console.error('Error deleting watchlist item:', err);
    }
  };

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="watchlist-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-[var(--backdrop-scrim)] backdrop-blur-sm transition-opacity duration-[220ms] ease-[var(--ease-drawer)] starting:opacity-0 motion-reduce:transition-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] shadow-[var(--shadow-popover)] h-full p-6 flex flex-col justify-between overflow-y-auto transition-[opacity,transform] duration-[220ms] ease-[var(--ease-drawer)] starting:opacity-0 starting:translate-x-4 motion-reduce:transition-none"
      >
        {/* Header */}
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-2.5">
              <Bookmark className="w-4 h-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <h3
                id="watchlist-drawer-title"
                className="text-base font-semibold text-[var(--text-primary)] tracking-[-0.01em]"
              >
                Your Stock Watchlist
              </h3>
              <span className="px-2 py-0.5 rounded-md text-xs font-mono tabular-nums bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                {watchlist.length}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close watchlist"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.6} />
            </button>
          </div>

          {!user && (
            <div className="p-3 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] flex items-start gap-2">
              <AlertCircle
                className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5"
                strokeWidth={1.6}
              />
              <span>
                Items are saved locally in your browser. Sign in with Google to synchronize across devices.
              </span>
            </div>
          )}

          {/* List */}
          <div className="space-y-3">
            {watchlist.length === 0 ? (
              <div className="py-12 text-center text-[var(--text-muted)] space-y-2 border border-[var(--border-hairline)] rounded-xl bg-[var(--bg-surface-subtle)]">
                <Bookmark
                  className="w-8 h-8 mx-auto text-[var(--text-muted)] opacity-60"
                  strokeWidth={1.2}
                />
                <p className="text-xs text-[var(--text-secondary)]">
                  No companies in your watchlist yet.
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Save any analyzed stock report to track it here.
                </p>
              </div>
            ) : (
              watchlist.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] transition-[border-color] duration-150 ease-[var(--ease-out)] space-y-3 group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[var(--text-primary)] text-sm font-mono tabular-nums">
                          {item.ticker}
                        </span>
                        <span className="text-xs text-[var(--text-secondary)] truncate max-w-[150px]">
                          {item.companyName}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] font-medium mt-0.5 truncate">
                        {item.sector || 'NSE / BSE Equity'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCompany(item.ticker);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] border border-[var(--border-hairline)] text-xs flex items-center gap-1 font-medium transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
                        title="Load Analysis"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3 h-3" strokeWidth={1.6} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="p-1.5 rounded-lg hover:bg-[var(--status-negative-bg)] text-[var(--text-muted)] hover:text-[var(--status-negative)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
                        title="Remove from Watchlist"
                        aria-label={`Remove ${item.ticker} from watchlist`}
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>

                  {/* Notes Section */}
                  {editingId === item.id ? (
                    <div className="space-y-2 pt-2 border-t border-[var(--border-hairline-subtle)]">
                      <textarea
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Add your thesis, target price, or key risks..."
                        className="w-full text-xs p-2.5 bg-[var(--bg-surface)] rounded-lg border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hairline-strong)] resize-none h-16"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-md transition-colors duration-150 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveNote(item)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-[var(--bg-surface-active)] hover:opacity-90 text-[var(--text-on-active)] rounded-md flex items-center gap-1 transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
                        >
                          <Check className="w-3 h-3" strokeWidth={1.6} />
                          Save Note
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item)}
                      className="w-full pt-2 border-t border-[var(--border-hairline-subtle)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer flex items-center justify-between text-left transition-colors duration-150"
                    >
                      <span className="italic truncate pr-2">
                        {item.notes ? `Note: "${item.notes}"` : '+ Add custom thesis / note'}
                      </span>
                      <Edit3 className="w-3 h-3 opacity-70 shrink-0" strokeWidth={1.6} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-[var(--border-hairline)] text-center">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-semibold transition-[transform,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
