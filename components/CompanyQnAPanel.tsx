'use client';

import React, { useState } from 'react';
import { Sparkles, Send, HelpCircle, Bot, Globe, ExternalLink, ArrowRight } from 'lucide-react';
import { ThinkingOrb } from 'thinking-orbs';
import { CompanyAnalysis } from '@/lib/types';

interface CompanyQnAPanelProps {
  analysis: CompanyAnalysis;
}

export default function CompanyQnAPanel({ analysis }: CompanyQnAPanelProps) {
  const [question, setQuestion] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState<
    { q: string; a: string; sources?: { title: string; uri: string }[] }[]
  >([]);

  const sampleQuestions = [
    `What are ${analysis.tickerSymbol}'s latest quarterly margins & growth drivers?`,
    `What is the dividend payout history and yield for ${analysis.tickerSymbol}?`,
    `Who is the current Managing Director / CEO and leadership team?`,
    `What are the key upcoming capex milestones for FY25-FY27?`,
  ];

  const handleAsk = async (queryText: string) => {
    if (!queryText.trim() || isLoading) return;
    const currentQ = queryText.trim();
    setQuestion('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: analysis.companyName,
          ticker: analysis.tickerSymbol,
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
      if (data.answer) {
        setChatHistory((prev) => [
          ...prev,
          { q: currentQ, a: data.answer, sources: data.sources },
        ]);
      } else {
        setChatHistory((prev) => [
          ...prev,
          { q: currentQ, a: data.error || 'Unable to retrieve grounded answer.' },
        ]);
      }
    } catch (err: any) {
      console.error('Error asking question:', err);
      setChatHistory((prev) => [
        ...prev,
        { q: currentQ, a: err?.message || 'Network error while querying filing copilot.' },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4 shadow-lg flex flex-col relative">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <span className="text-xs uppercase tracking-widest font-black text-indigo-400">
            Grounding Q&amp;A Assistant
          </span>
        </div>
        <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-full border border-indigo-500/20 font-mono font-bold uppercase flex items-center gap-1">
          <Bot className="w-3 h-3" />
          {analysis.tickerSymbol} Live
        </span>
      </div>

      {/* Suggested prompts */}
      <div className="space-y-2">
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-indigo-400" />
          Suggested Financial Inquiries
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {sampleQuestions.map((sq, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleAsk(sq)}
              disabled={isLoading}
              className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/50 hover:border-indigo-500/40 text-left text-xs text-slate-300 hover:text-white transition-all flex items-center justify-between group cursor-pointer disabled:opacity-50"
            >
              <span className="truncate pr-2">{sq}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-indigo-400 shrink-0" />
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
                <div className="w-6 h-6 rounded-md bg-slate-800 flex items-center justify-center text-xs text-slate-300 font-bold shrink-0">
                  Q
                </div>
                <div className="text-xs sm:text-sm font-semibold text-white bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-700">
                  {item.q}
                </div>
              </div>

              {/* Answer */}
              <div className="flex items-start gap-2.5">
                <div className="w-6 h-6 rounded-md bg-indigo-950 border border-indigo-700/50 flex items-center justify-center text-xs text-indigo-400 font-bold shrink-0">
                  AI
                </div>
                <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800 text-xs sm:text-sm text-slate-200 leading-relaxed space-y-2.5 flex-1">
                  <div className="whitespace-pre-line">{item.a}</div>

                  {item.sources && item.sources.length > 0 && (
                    <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="flex items-center gap-1 font-medium text-emerald-400">
                        <Globe className="w-3 h-3" />
                        Grounded Sources:
                      </span>
                      {item.sources.map((s, sIdx) => (
                        <a
                          key={sIdx}
                          href={s.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-emerald-300 border border-slate-800 truncate max-w-[180px] flex items-center gap-1"
                        >
                          <span className="truncate">{s.title}</span>
                          <ExternalLink className="w-2.5 h-2.5 shrink-0" />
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
        <div className="p-4 rounded-xl bg-slate-950/90 border border-indigo-500/30 flex items-center gap-4">
          <div className="shrink-0">
            <ThinkingOrb
              state="searching"
              size={64}
              theme="dark"
              color="#818cf8"
              aria-label={`Searching disclosures for ${analysis.tickerSymbol}`}
            />
          </div>
          <div className="flex-1 min-w-0 space-y-1.5">
            <p className="text-xs font-mono font-semibold text-indigo-300">
              Searching NSE/BSE disclosures &amp; grounded filings for {analysis.tickerSymbol}...
            </p>
            <div className="h-2.5 w-4/5 rounded bg-slate-800/70 animate-pulse" />
            <div className="h-2.5 w-3/5 rounded bg-slate-800/70 animate-pulse" />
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
          className="w-full pl-4 pr-24 py-3 bg-slate-950 text-xs sm:text-sm text-white placeholder-slate-500 rounded-xl border border-slate-700 focus:outline-none focus:border-indigo-500 transition-colors"
        />
        <button
          type="submit"
          disabled={isLoading || !question.trim()}
          className="absolute right-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs rounded-lg flex items-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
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
    </section>
  );
}
