'use client';

import React, { useState } from 'react';
import { X, Layers, ArrowRight } from 'lucide-react';
import { CompanyAnalysis } from '@/lib/types';

interface ComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAnalysis: CompanyAnalysis | null;
}

export default function ComparisonModal({
  isOpen,
  onClose,
  currentAnalysis,
}: ComparisonModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#0f0f14] border border-zinc-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl space-y-4 p-6">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2 text-white font-bold">
            <Layers className="w-5 h-5 text-emerald-400" />
            <span>Peer Comparison Matrix</span>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="text-sm text-zinc-300">
          {currentAnalysis ? (
            <div className="space-y-4">
              <p className="text-xs text-zinc-400">
                Benchmarking <strong>{currentAnalysis.companyName}</strong> against sector peers:
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                  <div className="text-xs text-zinc-400">Current P/E</div>
                  <div className="text-base font-mono font-bold text-emerald-400">
                    {currentAnalysis.section2.keyMetrics.peRatio || 'N/A'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                  <div className="text-xs text-zinc-400">ROCE</div>
                  <div className="text-base font-mono font-bold text-teal-400">
                    {currentAnalysis.section2.keyMetrics.roce || 'N/A'}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-zinc-500 text-xs">Load an equity to enable peer comparisons.</p>
          )}
        </div>
      </div>
    </div>
  );
}
