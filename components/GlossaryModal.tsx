'use client';

import React, { useState, useEffect } from 'react';
import { X, Search, BookOpen } from 'lucide-react';

interface GlossaryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GLOSSARY_TERMS = [
  {
    term: 'ROCE (Return on Capital Employed)',
    formula: 'EBIT / Total Capital Employed',
    explanation:
      'Measures how efficiently a company generates operating profits from all capital invested (debt + equity). In India, quality compounders often sustain ROCE above 20%.',
  },
  {
    term: 'ROE (Return on Equity)',
    formula: 'Net Income / Shareholders’ Equity',
    explanation:
      'Measures the rate of return shareholders receive on their equity investment. High ROE without excessive financial leverage indicates durable compounding.',
  },
  {
    term: 'EBITDA Margin (%)',
    formula: '(EBITDA / Total Revenue) × 100',
    explanation:
      'Operating profitability before interest, tax, depreciation, and amortization. Essential for benchmarking cash generation across FMCG, IT, and manufacturing.',
  },
  {
    term: 'Debt-to-Equity (D/E)',
    formula: 'Total Debt / Shareholders’ Equity',
    explanation:
      'A ratio below 0.5 indicates conservative leverage. Companies with zero debt or net cash carry stronger resilience through credit tightening cycles.',
  },
  {
    term: 'P/E (Price-to-Earnings Ratio)',
    formula: 'Current Stock Price / Earnings Per Share (EPS)',
    explanation:
      'How many Rupees investors pay for ₹1 of annual net profit. Higher P/E multiples generally reflect earnings durability, brand moat, or growth runway.',
  },
  {
    term: 'EV / EBITDA',
    formula: '(Market Cap + Net Debt) / EBITDA',
    explanation:
      'Enterprise valuation multiple unaffected by capital structure differences. Widely used to value capital goods, telecom, and cyclical industries.',
  },
  {
    term: 'TTM (Trailing Twelve Months)',
    formula: 'Sum of past 4 reported financial quarters',
    explanation:
      'Reflects the most recent 12-month operational track record between annual audited filings.',
  },
  {
    term: 'FCFF / FCFE (Free Cash Flow)',
    formula: 'CFO − Capex (and −/+ Net Borrowing for FCFE)',
    explanation:
      'Cash remaining after operating costs and capital expenditure required to maintain or expand the asset base.',
  },
  {
    term: 'PLI (Production Linked Incentive) Scheme',
    formula: 'Government incentives tied to incremental domestic output',
    explanation:
      'Central government framework offering 4–6% cash incentives on incremental domestic manufacturing sales in electronics, pharma, auto components, and defense.',
  },
];

export default function GlossaryModal({ isOpen, onClose }: GlossaryModalProps) {
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = search.trim().toLowerCase();
  const filtered = GLOSSARY_TERMS.filter(
    (item) =>
      !q ||
      item.term.toLowerCase().includes(q) ||
      item.formula.toLowerCase().includes(q) ||
      item.explanation.toLowerCase().includes(q)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="glossary-modal-title"
    >
      <div
        className="w-full max-w-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl shadow-[var(--shadow-popover)] p-6 space-y-5 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary-muted)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--accent-primary)]">
              <BookOpen className="w-4 h-4" strokeWidth={1.6} />
            </div>
            <div>
              <h3
                id="glossary-modal-title"
                className="text-base font-semibold text-[var(--text-primary)] tracking-[-0.01em]"
              >
                Indian Equities Financial Glossary
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Valuation multiples, capital efficiency, and NSE/BSE terminology
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close glossary"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search
            className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5 pointer-events-none"
            strokeWidth={1.6}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search financial terms (e.g., ROCE, P/E, EBITDA, FCFF, PLI)"
            className="w-full pl-9 pr-4 py-2 bg-[var(--bg-surface-subtle)] text-xs sm:text-sm rounded-lg border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hairline-strong)] transition-[border-color] duration-150"
          />
        </div>

        {/* Terms list */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)] border border-[var(--border-hairline)] rounded-xl bg-[var(--bg-surface-subtle)]">
              No glossary entries match &ldquo;{search}&rdquo;
            </div>
          ) : (
            filtered.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-semibold text-xs sm:text-sm text-[var(--text-primary)]">
                    {item.term}
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-[var(--border-hairline)]">
                    {item.formula}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {item.explanation}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Close Button */}
        <div className="pt-2 border-t border-[var(--border-hairline-subtle)] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-medium transition-[transform,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer"
          >
            Close Glossary
          </button>
        </div>
      </div>
    </div>
  );
}
