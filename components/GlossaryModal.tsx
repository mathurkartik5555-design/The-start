'use client';

import React, { useState } from 'react';
import { X, BookOpen, Search } from 'lucide-react';

interface GlossaryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GLOSSARY_TERMS = [
  { term: 'ROCE', full: 'Return on Capital Employed', desc: 'Measures how efficiently a company generates operating profit from its total capital.' },
  { term: 'FCFF', full: 'Free Cash Flow to Firm', desc: 'Cash generated from operations minus capex, available to both debt and equity providers.' },
  { term: 'FCFE', full: 'Free Cash Flow to Equity', desc: 'Cash remaining after operating costs, capex, and debt payments, available to equity shareholders.' },
  { term: 'EBITDA Margin', full: 'Operating Margin before D&A', desc: 'Operating profitability prior to depreciation, interest, and taxes.' },
  { term: 'Debt/Equity (D/E)', full: 'Solvency Ratio', desc: 'Proportion of debt relative to shareholder equity. D/E < 0.1 indicates a fortress balance sheet.' },
  { term: 'CASA Ratio', full: 'Current and Savings Account', desc: 'Share of low-cost deposits in a commercial bank (critical for Indian private banks).' },
];

export default function GlossaryModal({ isOpen, onClose }: GlossaryModalProps) {
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const filtered = GLOSSARY_TERMS.filter(
    (t) =>
      t.term.toLowerCase().includes(search.toLowerCase()) ||
      t.full.toLowerCase().includes(search.toLowerCase()) ||
      t.desc.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#0f0f14] border border-zinc-800 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl space-y-4 p-6">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2 text-white font-bold">
            <BookOpen className="w-5 h-5 text-emerald-400" />
            <span>Institutional Equity Glossary</span>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search metric definitions..."
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50"
        />

        <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
          {filtered.map((item, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800/80 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white font-mono">{item.term}</span>
                <span className="text-[10px] text-emerald-400 font-mono">{item.full}</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
