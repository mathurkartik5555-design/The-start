'use client';

import React, { useState } from 'react';
import { X, HelpCircle, Search, BookOpen } from 'lucide-react';

interface GlossaryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GLOSSARY_TERMS = [
  {
    term: 'ROCE (Return on Capital Employed)',
    formula: 'EBIT / Total Capital Employed',
    explanation: 'Measures how efficiently a company generates operating profits from all capital invested (debt + equity). In India, quality companies often maintain ROCE > 20-25%.',
  },
  {
    term: 'ROE (Return on Equity)',
    formula: 'Net Income / Shareholders’ Equity',
    explanation: 'Measures the rate of return shareholders receive on their equity investment. High ROE without excessive financial leverage indicates superior compounding.',
  },
  {
    term: 'EBITDA Margin (%)',
    formula: '(EBITDA / Total Revenue) × 100',
    explanation: 'Operating profitability before interest, tax, depreciation, and amortization. Essential for benchmarking cash generation across FMCG, IT, and manufacturing.',
  },
  {
    term: 'Debt-to-Equity Ratio',
    formula: 'Total Debt / Shareholders’ Equity',
    explanation: 'A ratio below 0.5 indicates low financial risk. Companies with 0.00 debt or negative net debt (cash exceeds debt) are virtually fortress balance sheets.',
  },
  {
    term: 'P/E (Price-to-Earnings Ratio)',
    formula: 'Current Stock Price / Earnings Per Share (EPS)',
    explanation: 'How many Rupees investors are willing to pay for ₹1 of annual net profit. High P/E usually reflects high growth runway, brand moat, or market pricing power.',
  },
  {
    term: 'EV / EBITDA',
    formula: '(Market Cap + Net Debt) / EBITDA',
    explanation: 'Enterprise valuation multiple unaffected by capital structure differences. Standard metric used for valuing capital goods, telecom, and cyclical industries.',
  },
  {
    term: 'TTM (Trailing Twelve Months)',
    formula: 'Sum of past 4 reported financial quarters',
    explanation: 'Reflects the most recent 12-month operational track record rather than waiting for annual audited statements.',
  },
  {
    term: 'Kirana & FMCG Distribution Reach',
    formula: 'Number of direct/indirect retail touchpoints in India',
    explanation: 'The physical moat of FMCG titans (e.g. ITC, HUL) reaching 6M–9M mom-and-pop stores across rural and urban India.',
  },
  {
    term: 'PLI (Production Linked Incentive) Scheme',
    formula: 'Government subsidies linked to incremental domestic production',
    explanation: 'Flagship Indian central government initiative providing 4-6% cash incentives to scale manufacturing in electronics, pharma, auto components, and defense.',
  },
];

export default function GlossaryModal({ isOpen, onClose }: GlossaryModalProps) {
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const filtered = GLOSSARY_TERMS.filter(
    (item) =>
      item.term.toLowerCase().includes(search.toLowerCase()) ||
      item.explanation.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-5 max-h-[85vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Indian Equities Financial Glossary</h3>
              <p className="text-xs text-slate-400">Essential valuation ratios & operational terminology</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search financial terms (e.g., ROCE, P/E, EBITDA, PLI)..."
            className="w-full pl-9 pr-4 py-2 bg-slate-950 text-xs rounded-xl border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Terms list */}
        <div className="space-y-3">
          {filtered.map((item, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs sm:text-sm text-indigo-300">{item.term}</span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800">
                  {item.formula}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{item.explanation}</p>
            </div>
          ))}
        </div>

        {/* Close Button */}
        <div className="pt-2 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
          >
            Close Glossary
          </button>
        </div>
      </div>
    </div>
  );
}
