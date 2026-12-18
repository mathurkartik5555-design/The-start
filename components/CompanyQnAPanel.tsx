'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Send, Bot, Globe, ExternalLink, ArrowRight, Loader2 } from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

interface CompanyQnAPanelProps {
  analysis: CompanyAnalysis;
}

interface QnaEntry {
  q: string;
  a: string;
  sources?: { title: string; uri: string }[];
}

export default function CompanyQnAPanel({ analysis }: CompanyQnAPanelProps) {
  const [question, setQuestion] = useState('');
  const [loadingTicker, setLoadingTicker] = useState<string | null>(null);
  const [historyByTicker, setHistoryByTicker] = useState<Record<string, QnaEntry[]>>({});
  const askAbortRef = useRef<AbortController | null>(null);

  const ticker = analysis.tickerSymbol;
  const chatHistory = historyByTicker[ticker] || [];
  const isLoading = loadingTicker === ticker;

  // Abort any in-flight /api/ask request when active equity changes or component unmounts
  useEffect(() => {
    return () => {
      askAbortRef.current?.abort();
      askAbortRef.current = null;
    };
  }, [ticker]);

  const sampleQuestions = [
    `What are ${ticker}'s latest quarterly margins & growth drivers?`,
    `What is the dividend payout history and yield for ${ticker}?`,
    `Who is the current Managing Director / CEO and leadership team?`,
    `What are the key upcoming capex milestones and growth outlook?`,
  ];

  const handleAsk = async (queryText: string) => {
    if (!queryText.trim() || isLoading) return;
    const currentQ = queryText.trim();
    const requestTicker = ticker;

    askAbortRef.current?.abort();
    const controller = new AbortController();
    askAbortRef.current = controller;

    setQuestion('');
    setLoadingTicker(requestTicker);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          companyName: analysis.companyName,
          ticker: requestTicker,
          question: currentQ,
          analysisContext: {
            revenue: analysis.section2?.keyMetrics?.revenueLatest,
            pat: analysis.section2?.keyMetrics?.netProfitPAT,
            sectors: analysis.section1?.sectorsList,
            strengths: analysis.section4?.strengths?.map((s) => s.title),
          },
        }),
      });

      const data = await res.json();
      if (controller.signal.aborted || askAbortRef.current !== controller) return;

      setHistoryByTicker((prev) => ({
        ...prev,
        [requestTicker]: [
          ...(prev[requestTicker] || []),
          {
            q: currentQ,
            a: data.answer || data.error || 'Unable to retrieve grounded answer.',
            sources: data.sources,
          },
        ],
      }));
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      if (askAbortRef.current !== controller) return;
      const errMsg =
        err instanceof Error ? err.message : 'Network error while querying filing copilot.';
      setHistoryByTicker((prev) => ({
        ...prev,
        [requestTicker]: [
          ...(prev[requestTicker] || []),
          { q: currentQ, a: errMsg },
        ],
      }));
    } finally {
      if (askAbortRef.current === controller || askAbortRef.current === null) {
        setLoadingTicker((curr) => (curr === requestTicker ? null : curr));
      }
    }
  };

  return (
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4 flex flex-col relative">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
          <h3 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
            Grounding Q&amp;A Assistant
          </h3>
        </div>
        <span className="text-[11px] bg-[var(--accent-primary-muted)] text-[var(--accent-primary)] px-2 py-0.5 rounded-md border border-[var(--border-hairline)] font-mono font-medium flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
          {ticker} Live
        </span>
      </div>

      {/* Suggested prompts */}
      <div className="space-y-2">
        <div className="text-[11px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" strokeWidth={1.6} />
          <span>Suggested financial inquiries</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {sampleQuestions.map((sq, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleAsk(sq)}
              disabled={isLoading}
              className="p-2.5 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] hover:bg-[var(--bg-surface-hover)] text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-[background-color,border-color,color] duration-150 flex items-center justify-between group cursor-pointer disabled:opacity-50"
            >
              <span className="truncate pr-2">{sq}</span>
              <ArrowRight
                className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] shrink-0"
                strokeWidth={1.6}
              />
            </button>
          ))}
        </div>
      </div>

      {/* Conversation stream */}
      {chatHistory.length > 0 && (
        <div className="space-y-4 pt-2">
          {chatHistory.map((item, idx) => (
            <div key={idx} className="space-y-2.5">
              {/* Question */}
              <div className="flex items-start gap-2.5">
                <div className="w-6 h-6 rounded-md bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-xs text-[var(--text-secondary)] font-mono font-semibold shrink-0">
                  Q
                </div>
                <div className="text-xs sm:text-sm font-medium text-[var(--text-primary)] bg-[var(--bg-surface-subtle)] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)]">
                  {item.q}
                </div>
              </div>

              {/* Answer */}
              <div className="flex items-start gap-2.5">
                <div className="w-6 h-6 rounded-md bg-[var(--accent-primary-muted)] border border-[var(--border-hairline)] flex items-center justify-center text-[11px] text-[var(--accent-primary)] font-mono font-semibold shrink-0">
                  AI
                </div>
                <div className="p-4 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed space-y-2.5 flex-1 min-w-0 break-words">
                  <div className="whitespace-pre-line">{item.a}</div>

                  {item.sources && item.sources.length > 0 && (
                    <div className="pt-2 border-t border-[var(--border-hairline-subtle)] flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                      <span className="flex items-center gap-1 font-medium text-[var(--status-positive)]">
                        <Globe className="w-3 h-3" strokeWidth={1.6} />
                        Grounded Sources:
                      </span>
                      {item.sources.map((s, sIdx) => (
                        <a
                          key={sIdx}
                          href={s.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-0.5 rounded-md bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--accent-primary)] border border-[var(--border-hairline)] truncate max-w-[180px] flex items-center gap-1 transition-colors"
                        >
                          <span className="truncate">{s.title}</span>
                          <ExternalLink className="w-2.5 h-2.5 shrink-0" strokeWidth={1.6} />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {isLoading && (
        <div className="p-4 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] flex items-start gap-3">
          <Loader2
            className="w-4 h-4 text-[var(--accent-primary)] animate-spin shrink-0 mt-0.5"
            strokeWidth={1.6}
          />
          <div className="flex-1 min-w-0 space-y-1.5">
            <p className="text-xs font-mono font-medium text-[var(--accent-primary)]">
              Searching NSE/BSE disclosures &amp; grounded filings for {ticker}...
            </p>
            <div className="h-2.5 w-4/5 rounded animate-shimmer" />
            <div className="h-2.5 w-3/5 rounded animate-shimmer" />
          </div>
        </div>
      )}

      {/* Input box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk(question);
        }}
        className="relative flex items-center"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={`Ask any specific question about ${analysis.companyName} financials, filings, or management...`}
          disabled={isLoading}
          className="w-full pl-4 pr-24 py-3 bg-[var(--bg-surface-subtle)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] rounded-xl border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--border-hairline-strong)] transition-colors"
        />
        <button
          type="submit"
          disabled={isLoading || !question.trim()}
          className="absolute right-2 px-3 py-1.5 bg-[var(--bg-surface-active)] hover:opacity-90 text-[var(--text-on-active)] font-medium text-xs rounded-lg flex items-center gap-1 transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.6} />
          ) : (
            <>
              <span>Ask</span>
              <Send className="w-3 h-3" strokeWidth={1.6} />
            </>
          )}
        </button>
      </form>
    </section>
  );
}
