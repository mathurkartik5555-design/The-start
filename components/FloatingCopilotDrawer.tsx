'use client';

import React, { useState } from 'react';
import { X, Sparkles, Send, Bot, User } from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

interface FloatingCopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: CompanyAnalysis | null;
}

export default function FloatingCopilotDrawer({
  isOpen,
  onClose,
  analysis,
}: FloatingCopilotDrawerProps) {
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: `Hello! I am your Financialist AI Copilot. Ask me any research question regarding ${
        analysis ? analysis.companyName : 'Indian equities'
      }.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMsg = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: userMsg }]);
    setIsLoading(true);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: userMsg, companyContext: analysis }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: data.answer || 'Could not retrieve answer.' },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Error connecting to research copilot.' },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-[#0d0d12] border-l border-zinc-800 shadow-2xl flex flex-col font-sans animate-fadeIn">
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-purple-400" />
          <span className="text-sm font-bold text-white">AI Research Copilot</span>
        </div>
        <button onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 p-4 overflow-y-auto space-y-3">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`p-3 rounded-xl text-xs ${
              m.role === 'user'
                ? 'bg-emerald-500/10 border border-emerald-500/20 text-zinc-100 ml-6'
                : 'bg-zinc-900/80 border border-zinc-800 text-zinc-300 mr-6'
            }`}
          >
            <div className="font-bold text-[10px] uppercase font-mono text-zinc-500 mb-1">
              {m.role === 'user' ? 'You' : 'Copilot AI'}
            </div>
            <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
          </div>
        ))}
        {isLoading && (
          <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-400 animate-pulse">
            Analyzing filings & synthesizing reply...
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="p-3 border-t border-zinc-800 flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question..."
          className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-purple-500"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="p-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-40 cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
