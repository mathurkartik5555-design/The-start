'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import CompanyQnAPanel from '@/components/CompanyQnAPanel';
import { Bot, Globe, FileText, CheckCircle2, ExternalLink } from 'lucide-react';

interface ResearchTabProps {
  analysis: CompanyAnalysis;
}

export default function ResearchTab({ analysis }: ResearchTabProps) {
  const sources = analysis.sources || [];

  return (
    <div className="space-y-6">
      {/* Grounded Filing Copilot Embedded Terminal */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Filing copilot &amp; document inspector
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
            Search grounded
          </span>
        </div>

        <CompanyQnAPanel analysis={analysis} />
      </div>

      {/* Verified Sources & Regulatory Filings */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Grounded web citations &amp; regulatory references
            </span>
          </div>
          <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
            {sources.length} grounded citations
          </span>
        </div>

        {sources.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sources.map((src, i) => (
              <a
                key={i}
                href={src.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] hover:border-[var(--border-hairline-strong)] hover:bg-[var(--bg-surface-hover)] transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.98] flex flex-col justify-between space-y-2 group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <FileText
                      className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] flex-shrink-0 mt-0.5 transition-colors duration-150"
                      strokeWidth={1.6}
                    />
                    <span className="text-xs font-medium text-[var(--text-primary)] line-clamp-2">
                      {src.title}
                    </span>
                  </div>
                  <ExternalLink
                    className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0 mt-0.5"
                    strokeWidth={1.6}
                  />
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)] truncate pt-1.5 border-t border-[var(--border-hairline-subtle)]">
                  {src.uri}
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="p-6 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] text-center space-y-1.5">
            <CheckCircle2
              className="w-5 h-5 text-[var(--status-positive)] mx-auto"
              strokeWidth={1.6}
            />
            <p className="text-xs text-[var(--text-primary)] font-medium">
              Grounded via Live Exchange &amp; Search Registry
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Financial figures and corporate disclosures synthesized from verified NSE / BSE public filings.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
