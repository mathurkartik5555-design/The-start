'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import SegmentDonutChart from '@/components/charts/SegmentDonutChart';
import PeerBenchmarkChart from '@/components/charts/PeerBenchmarkChart';
import DisclosureSection from '@/components/ui/DisclosureSection';
import { ShieldCheck, Globe2, ShoppingBag } from 'lucide-react';

interface BusinessTabProps {
  analysis: CompanyAnalysis;
  onSelectCompany?: (ticker: string) => void;
  onSelectPeer?: (ticker: string) => void;
  onComparePeer?: (peerTicker: string) => void;
}

export default function BusinessTab({
  analysis,
  onSelectCompany,
  onSelectPeer,
  onComparePeer,
}: BusinessTabProps) {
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
        <div className="lg:col-span-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
            <div className="flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Customer &amp; geographic exposure
              </span>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
              {customerMix.length} customer segments
            </span>
          </div>

          {/* Customer Mix */}
          <div className="space-y-2">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
              Customer classification
            </span>
            {customerMix.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-2">
                Not disclosed in available filings.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {customerMix.map((cust, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {cust.category}
                      </span>
                      {cust.share && (
                        <span className="text-[11px] font-mono text-[var(--status-positive)] tabular-nums">
                          {cust.share}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1 line-clamp-2">
                      {cust.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Geographic Mix */}
          <div className="space-y-2.5 pt-3 border-t border-[var(--border-hairline-subtle)]">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
              Geographic revenue distribution
            </span>
            {geographyMix.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-1">
                Not disclosed in available filings.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {geographyMix.map((geo, i) => {
                  const pct = Number.isFinite(Number(geo.percentage))
                    ? Math.min(100, Math.max(0, Number(geo.percentage)))
                    : 0;
                  return (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {geo.region}
                        </span>
                        <span className="text-xs font-mono font-semibold text-[var(--accent-primary)] tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent-primary)]"
                          style={{ width: `${Math.max(3, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Top Moats & Competitive Strengths */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--status-positive)]" strokeWidth={1.6} />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Detailed competitive moats &amp; structural advantages
            </span>
          </div>
          <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
            {strengths.length} core moats
          </span>
        </div>

        {strengths.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">Not disclosed in available filings.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {strengths.map((st, idx) => (
              <div
                key={idx}
                className="p-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {st.title}
                  </span>
                  {st.moatType && (
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-[var(--border-hairline)]">
                      {st.moatType}
                    </span>
                  )}
                </div>
                <ul className="space-y-2 pt-1">
                  {(st.bulletPoints || []).map((bp, i) => (
                    <li
                      key={i}
                      className="text-xs text-[var(--text-secondary)] flex items-start gap-2"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-positive)] mt-1.5 flex-shrink-0" />
                      <span className="leading-relaxed">{bp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Peer Rivalry & Benchmarking */}
      <PeerBenchmarkChart
        currentTicker={analysis.tickerSymbol}
        currentCompanyName={analysis.companyName}
        peers={peers}
        pricingPowerNotes={pricingNotes}
        onSelectPeer={onSelectPeer ?? onSelectCompany}
        onComparePeer={onComparePeer}
      />

      {/* Real-World Consumer Touchpoints */}
      <DisclosureSection
        title="Real-world consumer touchpoints & daily brand presence"
        subtitle={s8.realWorldCaseNarrative}
        badge={`${touchpoints.length} brands`}
        icon={<ShoppingBag className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />}
        defaultOpen={true}
      >
        {touchpoints.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] pt-1">
            Not disclosed in available filings.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {touchpoints.map((tp, idx) => (
              <div
                key={idx}
                className="p-4 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {tp.brandOrDivision}
                  </span>
                  <span className="text-[11px] font-mono text-[var(--text-muted)] px-2 py-0.5 rounded-md bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)]">
                    Consumer
                  </span>
                </div>
                <div className="text-xs font-medium text-[var(--accent-primary)]">
                  {tp.actionOrProduct}
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {tp.dailyLifeContext}
                </p>
              </div>
            ))}
          </div>
        )}
      </DisclosureSection>
    </div>
  );
}
