'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import { formatParentheses } from '@/lib/formatters';
import MetricCard from '@/components/ui/MetricCard';
import DisclosureSection from '@/components/ui/DisclosureSection';
import {
  TrendingUp,
  Building2,
  PieChart,
  ShieldCheck,
  Award,
  Globe,
  Coins,
} from 'lucide-react';

interface SnapshotTabProps {
  analysis: CompanyAnalysis;
}

export default function SnapshotTab({ analysis }: SnapshotTabProps) {
  const s1 = analysis.section1;
  const s2 = analysis.section2;
  const km = s2.keyMetrics;

  return (
    <div className="space-y-6 animate-fadeIn font-sans">
      <div className="rounded-2xl bg-[#0d0d12] border border-zinc-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 text-white font-bold">
          <Building2 className="w-4 h-4 text-emerald-400" />
          <span>Core Operational Anatomy</span>
        </div>

        <div className="space-y-2">
          {s1.whatDoesCompanyDo.map((bullet, idx) => (
            <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-zinc-300">
              <span className="text-emerald-400 font-bold mt-0.5">•</span>
              <span>{formatParentheses(bullet)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
