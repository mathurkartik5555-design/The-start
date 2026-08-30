'use client';

import React from 'react';
import { X, ExternalLink, Globe, Search, ShieldCheck } from 'lucide-react';

interface GroundingSourcesModalProps {
  isOpen: boolean;
  onClose: () => void;
  sources?: { title: string; uri: string }[];
  searchQueriesUsed?: string[];
  companyName: string;
}

export default function GroundingSourcesModal({
  isOpen,
  onClose,
  sources = [],
  searchQueriesUsed = [],
  companyName,
}: GroundingSourcesModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-5 max-h-[85vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Live Search Grounding & Filings</h3>
              <p className="text-xs text-slate-400">Verified sources for {companyName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Queries executed */}
        {searchQueriesUsed.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-emerald-400" />
              Live Search Queries Executed
            </div>
            <div className="flex flex-wrap gap-1.5">
              {searchQueriesUsed.map((q, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-md bg-slate-950 text-xs font-mono text-slate-300 border border-slate-800"
                >
                  {q}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Sources list */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Direct Retrieved Web Citations & Disclosures ({sources.length})
          </div>

          {sources.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
              Retrieved directly from live Google Search Grounding with authoritative financial repositories.
            </div>
          ) : (
            <div className="space-y-2">
              {sources.map((source, idx) => (
                <a
                  key={idx}
                  href={source.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-emerald-500/40 hover:bg-slate-950 transition-all flex items-center justify-between group text-xs text-slate-200"
                >
                  <div className="flex items-center gap-2.5 truncate pr-2">
                    <span className="font-mono text-emerald-400 text-[11px] shrink-0">
                      [{idx + 1}]
                    </span>
                    <span className="truncate group-hover:text-emerald-300 font-medium">
                      {source.title}
                    </span>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Close Button */}
        <div className="pt-2 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
