'use client';

import React, { useEffect, useState } from 'react';
import { CompanyAnalysis } from '@/lib/types';
import SnapshotTab from '@/components/tabs/SnapshotTab';
import FinancialsTab from '@/components/tabs/FinancialsTab';
import BusinessTab from '@/components/tabs/BusinessTab';
import GovernanceTab from '@/components/tabs/GovernanceTab';
import ResearchTab from '@/components/tabs/ResearchTab';
import SentimentTab from '@/components/tabs/SentimentTab';
import {
  LayoutDashboard,
  BarChart3,
  ShieldCheck,
  Briefcase,
  Bot,
  Layers,
  Activity,
} from 'lucide-react';

export type WorkspaceTab = 'snapshot' | 'financials' | 'business' | 'governance' | 'research' | 'sentiment';

export interface SegmentedWorkspaceProps {
  analysis: CompanyAnalysis;
  onSearchCompany?: (ticker: string) => void;
  onOpenCopilot?: () => void;
  onOpenSourcesModal?: () => void;
}

const TABS: { id: WorkspaceTab; sectionId: string; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  {
    id: 'snapshot',
    sectionId: 'section-snapshot',
    label: '1. Executive Snapshot',
    shortLabel: '1. Snapshot',
    icon: <LayoutDashboard className="w-3.5 h-3.5" />,
  },
  {
    id: 'financials',
    sectionId: 'section-financials',
    label: '2. Financials & Valuation',
    shortLabel: '2. Financials',
    icon: <BarChart3 className="w-3.5 h-3.5" />,
  },
  {
    id: 'business',
    sectionId: 'section-business',
    label: '3. Business & Moats',
    shortLabel: '3. Moats',
    icon: <ShieldCheck className="w-3.5 h-3.5" />,
  },
  {
    id: 'governance',
    sectionId: 'section-governance',
    label: '4. Governance & Risks',
    shortLabel: '4. Risks',
    icon: <Briefcase className="w-3.5 h-3.5" />,
  },
  {
    id: 'research',
    sectionId: 'section-research',
    label: '5. AI Research Terminal',
    shortLabel: '5. AI Copilot',
    icon: <Bot className="w-3.5 h-3.5" />,
  },
  {
    id: 'sentiment',
    sectionId: 'section-sentiment',
    label: '6. Sentiment Analysis',
    shortLabel: '6. Sentiment',
    icon: <Activity className="w-3.5 h-3.5" />,
  },
];

export default function SegmentedWorkspace({
  analysis,
  onSearchCompany,
  onOpenCopilot,
  onOpenSourcesModal,
}: SegmentedWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('snapshot');

  // Scrollspy via IntersectionObserver
  useEffect(() => {
    const handleScroll = () => {
      const scrollPos = window.scrollY + 180;
      for (let i = TABS.length - 1; i >= 0; i--) {
        const el = document.getElementById(TABS[i].sectionId);
        if (el && el.offsetTop <= scrollPos) {
          setActiveTab(TABS[i].id);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTab = (tabId: WorkspaceTab) => {
    setActiveTab(tabId);
    const targetTab = TABS.find((t) => t.id === tabId);
    if (targetTab) {
      const el = document.getElementById(targetTab.sectionId);
      if (el) {
        const yOffset = -140; // Offset for sticky navbar & tab strip
        const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
    }
  };

  return (
    <div className="w-full space-y-8">
      {/* Sticky Segmented Quick Jump Bar */}
      <div className="sticky top-14 z-20 py-2.5 bg-[#09090b]/95 backdrop-blur-md border-b border-zinc-800/80 -mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900/90 border border-zinc-800/80 min-w-max">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => scrollToTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-zinc-800 text-white shadow-sm border border-zinc-700/60'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40 border border-transparent'
                  }`}
                >
                  <span className={isActive ? 'text-emerald-400' : 'text-zinc-500'}>
                    {tab.icon}
                  </span>
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-zinc-400 font-mono flex-shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Continuous Smooth Flow</span>
          </div>
        </div>
      </div>

      {/* 5 Continuous Smooth Scroll Sections */}
      <div className="space-y-12">
        {/* Section 1: Executive Snapshot */}
        <section id="section-snapshot" className="scroll-mt-36 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800/80">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                01
              </span>
              <h2 className="text-base font-bold text-white uppercase tracking-wider font-sans">
                Executive Snapshot &amp; Business Anatomy
              </h2>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">Core Investment Thesis</span>
          </div>
          <SnapshotTab analysis={analysis} onSelectTab={scrollToTab} />
        </section>

        {/* Section 2: Financial Performance, P&L & Cash Flow Waterfall */}
        <section id="section-financials" className="scroll-mt-36 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800/80">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                02
              </span>
              <h2 className="text-base font-bold text-white uppercase tracking-wider font-sans">
                Financial Health, P&amp;L Statement &amp; Free Cash Flow (FCFF/FCFE)
              </h2>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">Audited Financial Breakdown</span>
          </div>
          <FinancialsTab analysis={analysis} />
        </section>

        {/* Section 3: Business Engines, Moats & Peer Rivalry */}
        <section id="section-business" className="scroll-mt-36 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800/80">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                03
              </span>
              <h2 className="text-base font-bold text-white uppercase tracking-wider font-sans">
                Competitive Moats, Segment Mix &amp; NSE/BSE Peer Rivalry
              </h2>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">Structural Advantages</span>
          </div>
          <BusinessTab analysis={analysis} />
        </section>

        {/* Section 4: Governance, Management Capex & Downside Risks */}
        <section id="section-governance" className="scroll-mt-36 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800/80">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                04
              </span>
              <h2 className="text-base font-bold text-white uppercase tracking-wider font-sans">
                Governance, Capex Pipeline &amp; Forensic Risk Factors
              </h2>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">Management &amp; Headwinds</span>
          </div>
          <GovernanceTab analysis={analysis} />
        </section>

        {/* Section 5: AI Research Terminal & Primary Filings */}
        <section id="section-research" className="scroll-mt-36 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800/80">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                05
              </span>
              <h2 className="text-base font-bold text-white uppercase tracking-wider font-sans">
                AI Fundamental Research Terminal &amp; Grounded Citations
              </h2>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">Filing Copilot</span>
          </div>
          <ResearchTab analysis={analysis} />
        </section>

        {/* Section 6: Multi-Platform Market Sentiment & Social Intelligence */}
        <section id="section-sentiment" className="scroll-mt-36 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800/80">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                06
              </span>
              <h2 className="text-base font-bold text-white uppercase tracking-wider font-sans">
                Multi-Platform Market Sentiment &amp; Social Intelligence
              </h2>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">30-Day Signal Radar</span>
          </div>
          <SentimentTab analysis={analysis} />
        </section>
      </div>
    </div>
  );
}
