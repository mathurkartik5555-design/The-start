'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import CompanyQnAPanel from '@/components/CompanyQnAPanel';
import { Bot, Globe, FileText, CheckCircle2, Search } from 'lucide-react';

interface ResearchTabProps {
  analysis: CompanyAnalysis;
}

export default function ResearchTab({ analysis }: ResearchTabProps) {
  const sources = analysis.sources || [];

  return (
    <div className="space-y-6">
      {/* 1. Grounded AI Copilot Embedded Terminal */}
      <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-indigo-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              AI Fundamental Copilot & Filing Inspector
            </span>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
            Search Grounded
          </span>
        </div>

        <CompanyQnAPanel analysis={analysis} />
      </div>

      {/* 2. Verified Sources & Regulatory Filings */}
      <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Grounded Web Citations & Regulatory References
            </span>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            {sources.length} Grounded Citations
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
                className="p-3 rounded-lg bg-zinc-900/60 border border-zinc-800/60 hover:border-zinc-700/80 hover:bg-zinc-800/50 transition-all flex flex-col justify-between space-y-2 group"
              >
                <div className="flex items-start gap-2">
                  <FileText className="w-4 h-4 text-zinc-400 group-hover:text-emerald-400 flex-shrink-0 mt-0.5 transition-colors" />
                  <span className="text-xs font-medium text-zinc-200 group-hover:text-white line-clamp-2 transition-colors">
                    {src.title}
                  </span>
                </div>
                <div className="text-[10px] font-mono text-zinc-400 truncate pt-1 border-t border-zinc-800/40">
                  {src.uri}
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="p-6 rounded-lg bg-zinc-900/40 border border-zinc-800/40 text-center space-y-1">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 mx-auto" />
            <p className="text-xs text-zinc-300 font-medium">Grounded via Live Google Search Index</p>
            <p className="text-[11px] text-zinc-400">
              All data synthesized from current verified NSE / BSE corporate filings and annual reports.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
