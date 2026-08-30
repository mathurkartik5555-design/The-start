'use client';

import React, { useState } from 'react';
import { X, Layers, ArrowRight, Sparkles, Building, TrendingUp } from 'lucide-react';
import { POPULAR_INDIAN_STOCKS } from '@/lib/stock-database';

interface ComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentCompanyTicker?: string;
  onCompare: (stockA: string, stockB: string) => void;
}

export default function ComparisonModal({
  isOpen,
  onClose,
  currentCompanyTicker,
  onCompare,
}: ComparisonModalProps) {
  const [stockA, setStockA] = useState(currentCompanyTicker || 'ITC');
  const [stockB, setStockB] = useState('HINDUNILVR');

  if (!isOpen) return null;

  const popularComparisons = [
    { a: 'ITC', b: 'HINDUNILVR', label: 'ITC vs Hindustan Unilever (FMCG Titans)' },
    { a: 'BRITANNIA', b: 'NESTLEIND', label: 'Britannia vs Nestle India (Packaged Foods)' },
    { a: 'TCS', b: 'INFY', label: 'TCS vs Infosys (Indian IT Duopoly)' },
    { a: 'TATAMOTORS', b: 'MARUTI', label: 'Tata Motors vs Maruti Suzuki (Auto Battle)' },
    { a: 'HDFCBANK', b: 'ICICIBANK', label: 'HDFC Bank vs ICICI Bank (Private Banking)' },
    { a: 'ZOMATO', b: 'SWIGGY', label: 'Zomato vs Swiggy (Food & Quick Commerce)' },
    { a: 'TRENT', b: 'DMART', label: 'Trent vs Avenue Supermarts (Retail Models)' },
  ];

  const handleExecute = (tickerA: string, tickerB: string) => {
    onCompare(tickerA, tickerB);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-5 max-h-[85vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">NSE / BSE Peer Comparison</h3>
              <p className="text-xs text-slate-400">Audit two companies across 8 fundamental dimensions</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Popular Pairs */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            Popular Rivalry Duels
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {popularComparisons.map((pair, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleExecute(pair.a, pair.b)}
                className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-indigo-500/40 hover:bg-slate-950 text-left text-xs transition-all flex items-center justify-between group cursor-pointer"
              >
                <div>
                  <div className="font-bold text-white group-hover:text-indigo-300">
                    {pair.a} <span className="text-indigo-400">vs</span> {pair.b}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{pair.label}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-indigo-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* Custom selectors */}
        <div className="space-y-3 pt-2 border-t border-slate-800">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Custom Two-Stock Duel
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-400">Company A (NSE/BSE)</label>
              <select
                value={stockA}
                onChange={(e) => setStockA(e.target.value)}
                className="w-full p-2.5 bg-slate-950 text-xs text-white rounded-xl border border-slate-700 focus:outline-none focus:border-indigo-500"
              >
                {POPULAR_INDIAN_STOCKS.map((s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.symbol} - {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-slate-400">Company B (NSE/BSE)</label>
              <select
                value={stockB}
                onChange={(e) => setStockB(e.target.value)}
                className="w-full p-2.5 bg-slate-950 text-xs text-white rounded-xl border border-slate-700 focus:outline-none focus:border-indigo-500"
              >
                {POPULAR_INDIAN_STOCKS.map((s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.symbol} - {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleExecute(stockA, stockB)}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            <span>Audit &amp; Compare {stockA} vs {stockB}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
