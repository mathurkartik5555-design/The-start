'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import SegmentDonutChart from '@/components/charts/SegmentDonutChart';
import PeerBenchmarkChart from '@/components/charts/PeerBenchmarkChart';
import DisclosureSection from '@/components/ui/DisclosureSection';
import {
  PieChart,
  ShieldCheck,
  Globe2,
  Users,
  Award,
  ShoppingBag,
  Layers,
} from 'lucide-react';

interface BusinessTabProps {
  analysis: CompanyAnalysis;
}

export default function BusinessTab({ analysis }: BusinessTabProps) {
  const s1 = analysis.section1 || ({} as CompanyAnalysis['section1']);
  const s4 = analysis.section4 || ({} as CompanyAnalysis['section4']);
  const s6 = analysis.section6 || ({} as CompanyAnalysis['section6']);
  const s8 = analysis.section8 || ({} as CompanyAnalysis['section8']);

  const revenueMix = s1.revenueMix || [];
  const customerMix = s1.customerMix || [];
  const geographyMix = s1.geographyMix || [];
  const strengths = s4.strengths || [];
  const peers = s6.directPeersNSEBSE || [];
  const pricingNotes = s6.pricingPowerAndMoatAssessment || [];
  const touchpoints = s8.relatableTouchpoints || [];

  return (
    <div className="space-y-6">
      {/* 1. Segment Revenue Breakdown & Geography/Customer Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6">
          <SegmentDonutChart revenueMix={revenueMix} />
        </div>

        {/* Customer & Geography Mix */}
        <div className="lg:col-span-6 rounded-xl bg-[#121217] border border-zinc-800/60 p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
            <div className="flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Customer & Geographic Exposure
              </span>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {customerMix.length} Customer Segments
            </span>
          </div>

          {/* Customer Mix */}
          <div className="space-y-2">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400">
              Customer Classification
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {customerMix.map((cust, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-zinc-900/40 border border-zinc-800/40">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-white">{cust.category}</span>
                    {cust.share && (
                      <span className="text-[10px] font-mono text-emerald-400">{cust.share}</span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-2">{cust.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Geographic Mix */}
          {geographyMix.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-zinc-800/40">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400">
                Geographic Revenue Distribution
              </span>
              <div className="grid grid-cols-2 gap-2">
                {geographyMix.map((geo, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-lg bg-zinc-900/40 border border-zinc-800/40 flex items-center justify-between"
                  >
                    <span className="text-xs font-medium text-zinc-200">{geo.region}</span>
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      {geo.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Top Moats & Competitive Strengths */}
      <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Detailed Competitive Moats & Structural Advantages
            </span>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            {strengths.length} Core Moats
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {strengths.map((st, idx) => (
            <div
              key={idx}
              className="p-4 rounded-lg bg-zinc-900/40 border border-zinc-800/40 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white">{st.title}</span>
                {st.moatType && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    {st.moatType}
                  </span>
                )}
              </div>
              <ul className="space-y-1.5 pt-1">
                {(st.bulletPoints || []).map((bp, i) => (
                  <li key={i} className="text-xs text-zinc-300 flex items-start gap-2">
                    <span className="text-emerald-400 font-bold mt-0.5">•</span>
                    <span className="leading-relaxed">{bp}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Peer Rivalry & Benchmarking */}
      <PeerBenchmarkChart
        currentTicker={analysis.tickerSymbol}
        currentCompanyName={analysis.companyName}
        peers={peers}
        pricingPowerNotes={pricingNotes}
      />

      {/* 4. Real-World Consumer Touchpoints */}
      <DisclosureSection
        title="Real-World Consumer Touchpoints & Daily Brand Presence"
        subtitle={s8.realWorldCaseNarrative}
        badge={`${touchpoints.length} Brands`}
        icon={<ShoppingBag className="w-4 h-4 text-emerald-400" />}
        defaultOpen={true}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
          {touchpoints.map((tp, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{tp.brandOrDivision}</span>
                <span className="text-[10px] font-mono text-zinc-400 px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700/40">
                  Consumer
                </span>
              </div>
              <div className="text-xs font-semibold text-emerald-400">{tp.actionOrProduct}</div>
              <p className="text-xs text-zinc-400 leading-relaxed">{tp.dailyLifeContext}</p>
            </div>
          ))}
        </div>
      </DisclosureSection>
    </div>
  );
}
