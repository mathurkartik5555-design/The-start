'use client';

import React, { useState } from 'react';
import { X, Trash2, Edit3, Check, Bookmark, ArrowRight, Building, Plus, AlertCircle } from 'lucide-react';
import { WatchlistItem } from '@/lib/types';
import { User, saveToWatchlist, removeFromWatchlist } from '@/lib/firebase';

interface WatchlistDrawerProps {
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
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-md bg-slate-900 border-l border-slate-800 h-full p-6 flex flex-col justify-between shadow-2xl overflow-y-auto">
        {/* Header */}
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Bookmark className="w-5 h-5 text-amber-400" />
              <h3 className="text-base font-bold text-white">Your Stock Watchlist</h3>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {watchlist.length}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {!user && (
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Items are saved locally in your browser. Sign in with Google to synchronize across devices via Firestore.
              </span>
            </div>
          )}

          {/* List */}
          <div className="space-y-3">
            {watchlist.length === 0 ? (
              <div className="py-12 text-center text-slate-500 space-y-2">
                <Bookmark className="w-8 h-8 mx-auto stroke-1 text-slate-600" />
                <p className="text-xs">No companies in your watchlist yet.</p>
                <p className="text-[11px] text-slate-600">
                  Click &quot;Save to Watchlist&quot; on any analyzed stock report.
                </p>
              </div>
            ) : (
              watchlist.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-slate-700 transition-all space-y-3 group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white text-sm">{item.ticker}</span>
                        <span className="text-xs text-slate-400 truncate max-w-[140px]">
                          {item.companyName}
                        </span>
                      </div>
                      <div className="text-[11px] text-emerald-400 font-medium mt-0.5">
                        {item.sector}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          onSelectCompany(item.ticker);
                          onClose();
                        }}
                        className="p-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900 text-emerald-400 text-xs flex items-center gap-1 font-medium"
                        title="Load 8-Section Analysis"
                      >
                        <span>Audit</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="p-1.5 rounded-lg hover:bg-rose-950/60 text-slate-500 hover:text-rose-400"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Notes Section */}
                  {editingId === item.id ? (
                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      <textarea
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Add your thesis, target price, or key risks..."
                        className="w-full text-xs p-2 bg-slate-900 rounded-lg border border-slate-700 text-slate-200 focus:outline-none focus:border-amber-400 resize-none h-16"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => setEditingId(null)}
                          className="px-2 py-1 text-[11px] text-slate-400 hover:text-white"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleSaveNote(item)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-md flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          Save Note
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => handleStartEdit(item)}
                      className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer flex items-center justify-between"
                    >
                      <span className="italic truncate pr-2">
                        {item.notes ? `Note: "${item.notes}"` : '+ Add custom thesis / note'}
                      </span>
                      <Edit3 className="w-3 h-3 opacity-60 shrink-0" />
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-800 text-center">
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
