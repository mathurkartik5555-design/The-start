'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  Bot,
  Globe,
  ExternalLink,
  X,
  Copy,
  Check,
  ArrowRight,
  TrendingUp,
  ShieldAlert,
  Sliders,
  Building2,
  FileText,
  Loader2,
} from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

export interface FloatingCopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  analysis?: CompanyAnalysis;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  sources?: { title: string; uri: string }[];
  timestamp: string;
}

export default function FloatingCopilotDrawer({
  isOpen,
  onClose,
  analysis,
}: FloatingCopilotDrawerProps) {
  const [question, setQuestion] = useState('');
  const [loadingTicker, setLoadingTicker] = useState<string | null>(null);
  const [messagesByTicker, setMessagesByTicker] = useState<Record<string, ChatMessage[]>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const askAbortRef = useRef<AbortController | null>(null);

  const ticker = analysis?.tickerSymbol || 'EQUITY';
  const companyName = analysis?.companyName || 'Indian Listed Company';
  const messages = messagesByTicker[ticker] || [];
  const isLoading = loadingTicker === ticker;

  const presetChips = [
    {
      label: 'Audit Q3 margin drivers',
      icon: <TrendingUp className="w-3 h-3 text-[var(--status-positive)]" strokeWidth={1.6} />,
    },
    {
      label: 'Evaluate capex guidance',
      icon: <Building2 className="w-3 h-3 text-[var(--chart-series-2)]" strokeWidth={1.6} />,
    },
    {
      label: 'Check debt & liquidity',
      icon: <Sliders className="w-3 h-3 text-[var(--status-warning)]" strokeWidth={1.6} />,
    },
    {
      label: 'Moat analysis vs peers',
      icon: <ShieldAlert className="w-3 h-3 text-[var(--accent-primary)]" strokeWidth={1.6} />,
    },
    {
      label: 'Management track record',
      icon: <FileText className="w-3 h-3 text-[var(--text-muted)]" strokeWidth={1.6} />,
    },
  ];

  // Abort any in-flight /api/ask request when active ticker changes or component unmounts
  useEffect(() => {
    return () => {
      askAbortRef.current?.abort();
      askAbortRef.current = null;
    };
  }, [ticker]);

  // Escape key closes drawer
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Focus input when opened
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  // Scroll chat to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  const handleAsk = async (queryText: string) => {
    const cleanQuery = queryText.trim();
    if (!cleanQuery || isLoading) return;

    askAbortRef.current?.abort();
    const controller = new AbortController();
    askAbortRef.current = controller;

    const requestTicker = ticker;
    const requestCompanyName = companyName;
    const userMessageId = `user-${Date.now()}`;

    setMessagesByTicker((prev) => ({
      ...prev,
      [requestTicker]: [
        ...(prev[requestTicker] || []),
        {
          id: userMessageId,
          sender: 'user',
          text: cleanQuery,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ],
    }));
    setQuestion('');
    setLoadingTicker(requestTicker);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          companyName: requestCompanyName,
          ticker: requestTicker,
          question: cleanQuery,
          analysisContext: analysis
            ? {
                revenue: analysis.section2?.keyMetrics?.revenueLatest,
                pat: analysis.section2?.keyMetrics?.netProfitPAT,
                ebitdaMargin: analysis.section2?.keyMetrics?.ebitdaMargin,
                roce: analysis.section2?.keyMetrics?.roce,
                debtToEquity: analysis.section2?.keyMetrics?.debtToEquity,
                peRatio: analysis.section2?.keyMetrics?.peRatio,
                sectors: analysis.section1?.sectorsList,
                strengths: analysis.section4?.strengths?.map((s) => s.title),
                weaknesses: analysis.section5?.weaknesses?.map((w) => w.title),
              }
            : undefined,
        }),
      });

      const data = await res.json();
      if (controller.signal.aborted || askAbortRef.current !== controller) return;

      const aiMessageId = `ai-${Date.now()}`;
      setMessagesByTicker((prev) => ({
        ...prev,
        [requestTicker]: [
          ...(prev[requestTicker] || []),
          data.answer
            ? {
                id: aiMessageId,
                sender: 'ai',
                text: data.answer,
                sources: data.sources || [],
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              }
            : {
                id: aiMessageId,
                sender: 'ai',
                text: data.error || 'Failed to retrieve grounded equity filing answer.',
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
        ],
      }));
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      if (askAbortRef.current !== controller) return;
      const errMsg = err instanceof Error ? err.message : 'Network failure';
      setMessagesByTicker((prev) => ({
        ...prev,
        [requestTicker]: [
          ...(prev[requestTicker] || []),
          {
            id: `ai-err-${Date.now()}`,
            sender: 'ai',
            text: `Error connecting to research engine: ${errMsg}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ],
      }));
    } finally {
      if (askAbortRef.current === controller || askAbortRef.current === null) {
        setLoadingTicker((curr) => (curr === requestTicker ? null : curr));
      }
    }
  };

  const handleCopyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error('Failed to copy message:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Research Copilot"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm transition-opacity duration-[220ms] ease-[var(--ease-drawer)] starting:opacity-0"
        onClick={onClose}
      />

      {/* Slide-over Drawer Panel */}
      <div className="fixed inset-y-0 right-0 w-full sm:w-[500px] lg:w-[560px] bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] shadow-[var(--shadow-popover)] flex flex-col z-50 transition-[transform,opacity] duration-[220ms] ease-[var(--ease-drawer)] starting:translate-x-4 starting:opacity-0 motion-reduce:transition-none">
        {/* Top Header */}
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary-muted)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--accent-primary)] shrink-0">
              <Bot className="w-4 h-4" strokeWidth={1.6} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  Research Copilot
                </span>
                <span className="px-1.5 py-0.5 rounded-md text-[11px] font-mono font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]">
                  {ticker}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] font-mono truncate max-w-[280px]">
                {companyName} • Live grounding
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <kbd className="hidden sm:inline-flex px-1.5 py-0.5 text-[11px] font-mono font-medium text-[var(--text-muted)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-md">
              ⌘J
            </kbd>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close research copilot"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Preset Prompt Chips Bar */}
        <div className="px-4 py-2.5 border-b border-[var(--border-hairline-subtle)] bg-[var(--bg-surface)] overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 min-w-max">
            {presetChips.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleAsk(`${chip.label} for ${ticker}`)}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] text-[11px] font-medium transition-[background-color,color] duration-150 cursor-pointer disabled:opacity-50"
              >
                {chip.icon}
                <span>{chip.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 font-sans text-xs sm:text-sm">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--accent-primary)]">
                <Sparkles className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Financial &amp; Filing Copilot
                </h4>
                <p className="text-xs text-[var(--text-secondary)] max-w-sm leading-relaxed">
                  Query live BSE / NSE quarterly filings, management transcripts, capex timelines, and solvency ratios for{' '}
                  <span className="text-[var(--text-primary)] font-medium">{companyName}</span>.
                </p>
              </div>
              <div className="pt-2 w-full max-w-sm space-y-2">
                <p className="text-[11px] font-mono font-medium text-[var(--text-muted)] text-left">
                  Sample inquiries
                </p>
                {presetChips.slice(0, 3).map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAsk(`${chip.label} for ${ticker}`)}
                    className="w-full p-2.5 rounded-xl bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-between group transition-[background-color,color] duration-150 cursor-pointer"
                  >
                    <span className="truncate">{chip.label} for {ticker}</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0"
                      strokeWidth={1.6}
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col space-y-1 ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                {msg.sender === 'user' ? (
                  <div className="max-w-[85%] bg-[var(--bg-surface-active)] text-[var(--text-on-active)] px-3.5 py-2.5 rounded-2xl rounded-tr-sm font-medium text-xs sm:text-sm">
                    {msg.text}
                  </div>
                ) : (
                  <div className="w-full bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] rounded-2xl p-4 space-y-3">
                    {/* Header with Timestamp and Copy */}
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline-subtle)] text-[11px] font-mono text-[var(--text-muted)]">
                      <span className="flex items-center gap-1.5 text-[var(--accent-primary)] font-semibold">
                        <Bot className="w-3.5 h-3.5" strokeWidth={1.6} />
                        <span>AI Grounded Synthesis</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums">{msg.timestamp}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(msg.text, msg.id)}
                          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                          title="Copy text"
                          aria-label="Copy response text"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3 h-3 text-[var(--status-positive)]" strokeWidth={1.6} />
                          ) : (
                            <Copy className="w-3 h-3" strokeWidth={1.6} />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Formatted Answer */}
                    <div className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed space-y-2 whitespace-pre-wrap">
                      {msg.text}
                    </div>

                    {/* Sources Citations */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-2.5 border-t border-[var(--border-hairline-subtle)] space-y-1.5">
                        <span className="text-[11px] font-mono font-medium text-[var(--status-positive)] flex items-center gap-1">
                          <Globe className="w-3 h-3" strokeWidth={1.6} />
                          BSE / NSE Disclosures &amp; Filings ({msg.sources.length}):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((src, sIdx) => (
                            <a
                              key={sIdx}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent-primary)] border border-[var(--border-hairline)] truncate max-w-[220px] transition-colors"
                            >
                              <span className="truncate">{src.title}</span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0" strokeWidth={1.6} />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {isLoading && (
            <div className="w-full bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] rounded-2xl p-4 flex items-start gap-3">
              <Loader2
                className="w-4 h-4 text-[var(--accent-primary)] animate-spin shrink-0 mt-0.5"
                strokeWidth={1.6}
              />
              <div className="flex-1 min-w-0 space-y-2">
                <div className="text-xs text-[var(--accent-primary)] font-mono">
                  Auditing NSE/BSE disclosures &amp; live reports for {ticker}...
                </div>
                <div className="space-y-1.5">
                  <div className="h-2.5 w-3/4 rounded animate-shimmer" />
                  <div className="h-2.5 w-5/6 rounded animate-shimmer" />
                  <div className="h-2.5 w-2/3 rounded animate-shimmer" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(question);
            }}
            className="relative flex items-center"
          >
            <input
              ref={inputRef}
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={`Ask anything about ${ticker} filings, debt, margins...`}
              disabled={isLoading}
              className="w-full pl-3.5 pr-20 py-2.5 bg-[var(--bg-surface)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] rounded-xl border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--border-hairline-strong)] font-sans transition-colors"
            />
            <button
              type="submit"
              disabled={isLoading || !question.trim()}
              className="absolute right-1.5 px-3 py-1.5 bg-[var(--bg-surface-active)] hover:opacity-90 text-[var(--text-on-active)] font-medium text-xs rounded-lg flex items-center gap-1 transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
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
          <div className="mt-1.5 px-1 flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
            <span>Live NSE/BSE filing grounding</span>
            <span>Press ↵ to send</span>
          </div>
        </div>
      </div>
    </div>
  );
}
