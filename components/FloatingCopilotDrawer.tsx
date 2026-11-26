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
  FileText
} from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';
import { ThinkingOrb } from 'thinking-orbs';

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
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Active ticker context
  const ticker = analysis?.tickerSymbol || 'EQUITY';
  const companyName = analysis?.companyName || 'Indian Listed Company';

  // Preset Financial Research Chips
  const presetChips = [
    { label: 'Audit Q3 margin drivers', icon: <TrendingUp className="w-3 h-3 text-emerald-400" /> },
    { label: 'Evaluate capex guidance', icon: <Building2 className="w-3 h-3 text-blue-400" /> },
    { label: 'Check debt & liquidity', icon: <Sliders className="w-3 h-3 text-amber-400" /> },
    { label: 'Moat analysis vs peers', icon: <ShieldAlert className="w-3 h-3 text-purple-400" /> },
    { label: 'Management track record', icon: <FileText className="w-3 h-3 text-zinc-400" /> },
  ];

  // Global Keyboard Listener for ⌘J / Ctrl+J
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        if (isOpen) {
          onClose();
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
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  // Scroll chat to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleAsk = async (queryText: string) => {
    const cleanQuery = queryText.trim();
    if (!cleanQuery || isLoading) return;

    const userMessageId = `user-${Date.now()}`;
    const newMessages: ChatMessage[] = [
      ...messages,
      {
        id: userMessageId,
        sender: 'user',
        text: cleanQuery,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];

    setMessages(newMessages);
    setQuestion('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName,
          ticker,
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
      const aiMessageId = `ai-${Date.now()}`;

      if (data.answer) {
        setMessages((prev) => [
          ...prev,
          {
            id: aiMessageId,
            sender: 'ai',
            text: data.answer,
            sources: data.sources || [],
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: aiMessageId,
            sender: 'ai',
            text: data.error || 'Failed to retrieve grounded equity filing answer.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch (err: any) {
      console.error('Copilot Ask Error:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          sender: 'ai',
          text: `Error connecting to research engine: ${err?.message || 'Network failure'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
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
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Slide-over Drawer Panel */}
      <div className="fixed inset-y-0 right-0 w-full sm:w-[500px] lg:w-[560px] bg-[#121217] border-l border-zinc-800/90 shadow-2xl flex flex-col z-50 animate-in slide-in-from-right duration-200">
        {/* Top Header */}
        <div className="px-4 py-3.5 border-b border-zinc-800/80 bg-[#09090b] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center text-zinc-100">
              <Bot className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-zinc-100">
                  AI Research Copilot
                </span>
                <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  {ticker}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 font-mono truncate max-w-[280px]">
                {companyName} • Live Grounding
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <kbd className="hidden sm:inline-flex px-1.5 py-0.5 text-[10px] font-mono font-medium text-zinc-400 bg-zinc-900 border border-zinc-800 rounded">
              ⌘J
            </kbd>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preset Prompt Chips Bar */}
        <div className="px-4 py-2.5 border-b border-zinc-800/60 bg-[#121217] overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 min-w-max">
            {presetChips.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleAsk(`${chip.label} for ${ticker}`)}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-zinc-100 border border-zinc-800/80 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50"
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
              <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-purple-400" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-zinc-200">
                  Side-by-Side Financial &amp; Filing Copilot
                </h4>
                <p className="text-xs text-zinc-400 max-w-sm leading-relaxed">
                  Query real-time BSE / NSE quarterly filings, management transcripts, capex timelines, and solvency ratios for <span className="text-zinc-100 font-semibold">{companyName}</span>.
                </p>
              </div>
              <div className="pt-2 w-full max-w-sm space-y-1.5">
                <p className="text-[10px] font-mono font-semibold uppercase tracking-wider text-zinc-500 text-left">
                  Sample Inquiries:
                </p>
                {presetChips.slice(0, 3).map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAsk(`${chip.label} for ${ticker}`)}
                    className="w-full p-2 rounded-xl bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800/80 text-left text-xs text-zinc-300 hover:text-zinc-100 flex items-center justify-between group transition-all"
                  >
                    <span className="truncate">{chip.label} for {ticker}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-600 group-hover:text-purple-400 shrink-0" />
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
                  <div className="max-w-[85%] bg-zinc-800 text-zinc-100 px-3.5 py-2.5 rounded-2xl rounded-tr-sm border border-zinc-700 font-medium">
                    {msg.text}
                  </div>
                ) : (
                  <div className="w-full bg-[#09090b] border border-zinc-800/90 rounded-2xl p-4 space-y-3 shadow-lg">
                    {/* Header with Timestamp and Copy */}
                    <div className="flex items-center justify-between pb-2 border-b border-zinc-800/60 text-[10px] font-mono text-zinc-500">
                      <span className="flex items-center gap-1 text-purple-400 font-semibold">
                        <Bot className="w-3 h-3" />
                        Grounded Synthesis
                      </span>
                      <div className="flex items-center gap-2">
                        <span>{msg.timestamp}</span>
                        <button
                          onClick={() => handleCopyText(msg.text, msg.id)}
                          className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
                          title="Copy text"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Formatted Answer */}
                    <div className="text-xs sm:text-sm text-zinc-200 leading-relaxed space-y-2 whitespace-pre-wrap">
                      {msg.text}
                    </div>

                    {/* Sources Citations */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-2.5 border-t border-zinc-800/60 space-y-1.5">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                          <Globe className="w-3 h-3" />
                          BSE / NSE Disclosures &amp; Filings ({msg.sources.length}):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((src, sIdx) => (
                            <a
                              key={sIdx}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-[11px] text-zinc-300 hover:text-emerald-300 border border-zinc-800 truncate max-w-[220px] transition-colors"
                            >
                              <span className="truncate">{src.title}</span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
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
            <div className="w-full bg-[#09090b] border border-zinc-800/90 rounded-2xl p-4 flex items-center gap-4">
              <div className="shrink-0">
                <ThinkingOrb
                  state="searching"
                  size={64}
                  theme="dark"
                  color="#c084fc"
                  aria-label="Auditing NSE and BSE disclosures"
                />
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="text-xs text-purple-400 font-mono">
                  Auditing NSE/BSE disclosures &amp; live reports...
                </div>
                <div className="space-y-1.5">
                  <div className="h-2.5 w-3/4 rounded bg-zinc-800/60 animate-pulse" />
                  <div className="h-2.5 w-5/6 rounded bg-zinc-800/60 animate-pulse" />
                  <div className="h-2.5 w-2/3 rounded bg-zinc-800/60 animate-pulse" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-3 border-t border-zinc-800/80 bg-[#09090b]">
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
              className="w-full pl-3.5 pr-20 py-2.5 bg-[#121217] text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 rounded-xl border border-zinc-700/80 focus:outline-none focus:border-purple-500 font-sans transition-colors"
            />
            <button
              type="submit"
              disabled={isLoading || !question.trim()}
              className="absolute right-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white font-medium text-xs rounded-lg flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
            >
              {isLoading ? (
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Ask</span>
                  <Send className="w-3 h-3" />
                </>
              )}
            </button>
          </form>
          <div className="mt-1.5 px-1 flex items-center justify-between text-[10px] font-mono text-zinc-500">
            <span>Powered by Gemini 2.5 Flash Grounding</span>
            <span>Press ↵ to send</span>
          </div>
        </div>
      </div>
    </div>
  );
}
