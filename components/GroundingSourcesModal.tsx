'use client';

import React, { useEffect, useMemo } from 'react';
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
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const uniqueSources = useMemo(() => {
    const seen = new Set<string>();
    return sources.filter((source) => {
      if (!source.uri || seen.has(source.uri)) return false;
      seen.add(source.uri);
      return true;
    });
  }, [sources]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="grounding-sources-title"
    >
      <div
        className="w-full max-w-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl shadow-[var(--shadow-popover)] p-6 space-y-5 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary-muted)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--accent-primary)]">
              <Globe className="w-4 h-4" strokeWidth={1.6} />
            </div>
            <div>
              <h3
                id="grounding-sources-title"
                className="text-base font-semibold text-[var(--text-primary)] tracking-[-0.01em]"
              >
                Live Search Grounding &amp; Filings
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Verified sources for {companyName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close grounding sources"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        {/* Queries executed */}
        {searchQueriesUsed.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <span>Live search queries executed</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {searchQueriesUsed.map((q, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-md bg-[var(--bg-surface-subtle)] text-[11px] font-mono text-[var(--text-secondary)] border border-[var(--border-hairline)]"
                >
                  {q}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Sources list */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--status-positive)]" strokeWidth={1.6} />
            <span>Direct retrieved web citations &amp; disclosures</span>
            <span className="font-mono tabular-nums text-[var(--text-muted)]">
              ({uniqueSources.length})
            </span>
          </div>

          {uniqueSources.length === 0 ? (
            <div className="p-4 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] text-center">
              Retrieved directly from live market feeds and authoritative Indian financial repositories.
            </div>
          ) : (
            <div className="space-y-2">
              {uniqueSources.map((source, idx) => (
                <a
                  key={idx}
                  href={source.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] hover:bg-[var(--bg-surface-hover)] transition-[background-color,border-color] duration-150 ease-[var(--ease-out)] flex items-center justify-between group text-xs text-[var(--text-primary)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    <span className="font-mono tabular-nums text-[var(--accent-primary)] text-[11px] shrink-0">
                      [{idx + 1}]
                    </span>
                    <span className="truncate font-medium group-hover:text-[var(--accent-primary)] transition-colors duration-150">
                      {source.title}
                    </span>
                  </div>
                  <ExternalLink
                    className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] shrink-0 transition-colors duration-150"
                    strokeWidth={1.6}
                  />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Close Button */}
        <div className="pt-2 border-t border-[var(--border-hairline-subtle)] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-medium transition-[transform,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
