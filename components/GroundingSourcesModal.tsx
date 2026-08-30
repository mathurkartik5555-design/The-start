'use client';

import React from 'react';
import { X, ExternalLink, ShieldCheck, Globe } from 'lucide-react';

interface GroundingSourcesModalProps {
  isOpen: boolean;
  onClose: () => void;
  sources: Array<{ title: string; uri: string }>;
  searchQueries: string[];
  companyName: string;
}

export default function GroundingSourcesModal({
  isOpen,
  onClose,
  sources,
  searchQueries,
  companyName,
}: GroundingSourcesModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#0f0f14] border border-zinc-800 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl space-y-4 p-6">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2 text-white font-bold">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <span>Audited Filing Citations & Grounding Sources</span>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-zinc-400">
          Sources ingested for <strong>{companyName}</strong> via BSE/NSE filings and research indexes:
        </p>

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {sources.length > 0 ? (
            sources.map((src, idx) => (
              <a
                key={idx}
                href={src.uri}
                target="_blank"
                rel="noreferrer"
                className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 flex items-center justify-between text-xs text-zinc-300 hover:text-emerald-400 hover:border-emerald-500/40 transition-colors"
              >
                <span className="truncate pr-2 font-medium">{src.title || src.uri}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" />
              </a>
            ))
          ) : (
            <p className="text-xs text-zinc-500">Official BSE/NSE filings, investor presentations, and annual reports.</p>
          )}
        </div>
      </div>
    </div>
  );
}
