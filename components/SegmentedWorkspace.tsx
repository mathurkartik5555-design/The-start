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
  Activity,
  Printer,
  Link2,
  Check,
} from 'lucide-react';

export type WorkspaceTab =
  | 'snapshot'
  | 'financials'
  | 'business'
  | 'governance'
  | 'research'
  | 'sentiment';

export interface SegmentedWorkspaceProps {
  analysis: CompanyAnalysis;
  onSearchCompany?: (ticker: string) => void;
  onSelectCompany?: (ticker: string) => void;
  onComparePeer?: (peerTicker: string) => void;
  onOpenCopilot?: () => void;
  onOpenSourcesModal?: () => void;
}

const TABS: {
  id: WorkspaceTab;
  sectionId: string;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'snapshot',
    sectionId: 'section-snapshot',
    label: 'Executive Snapshot',
    shortLabel: 'Snapshot',
    icon: <LayoutDashboard className="w-3.5 h-3.5" strokeWidth={1.6} />,
  },
  {
    id: 'financials',
    sectionId: 'section-financials',
    label: 'Financials & Valuation',
    shortLabel: 'Financials',
    icon: <BarChart3 className="w-3.5 h-3.5" strokeWidth={1.6} />,
  },
  {
    id: 'business',
    sectionId: 'section-business',
    label: 'Business & Moats',
    shortLabel: 'Moats',
    icon: <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.6} />,
  },
  {
    id: 'governance',
    sectionId: 'section-governance',
    label: 'Governance & Risks',
    shortLabel: 'Risks',
    icon: <Briefcase className="w-3.5 h-3.5" strokeWidth={1.6} />,
  },
  {
    id: 'research',
    sectionId: 'section-research',
    label: 'Filing Copilot',
    shortLabel: 'Copilot',
    icon: <Bot className="w-3.5 h-3.5" strokeWidth={1.6} />,
  },
  {
    id: 'sentiment',
    sectionId: 'section-sentiment',
    label: 'Market Sentiment',
    shortLabel: 'Sentiment',
    icon: <Activity className="w-3.5 h-3.5" strokeWidth={1.6} />,
  },
];

export default function SegmentedWorkspace({
  analysis,
  onSearchCompany,
  onSelectCompany,
  onComparePeer,
}: SegmentedWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('snapshot');
  const [copied, setCopied] = useState(false);

  const selectCompanyHandler = onSelectCompany ?? onSearchCompany;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in non-secure contexts
    }
  };

  // Read ?tab= query param on mount asynchronously to avoid synchronous setState in effect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as WorkspaceTab | null;
    if (tabParam && TABS.some((t) => t.id === tabParam)) {
      const raf = window.requestAnimationFrame(() => {
        setActiveTab(tabParam);
        const targetTab = TABS.find((t) => t.id === tabParam);
        if (targetTab) {
          const el = document.getElementById(targetTab.sectionId);
          if (el) {
            const y = el.getBoundingClientRect().top + window.pageYOffset - 140;
            window.scrollTo({ top: y, behavior: 'smooth' });
          }
        }
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, []);

  // Scrollspy
  useEffect(() => {
    const handleScroll = () => {
      for (let i = TABS.length - 1; i >= 0; i--) {
        const el = document.getElementById(TABS[i].sectionId);
        if (el && el.getBoundingClientRect().top <= 180) {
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
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tabId);
    window.history.replaceState(null, '', url.toString());

    const targetTab = TABS.find((t) => t.id === tabId);
    if (targetTab) {
      const el = document.getElementById(targetTab.sectionId);
      if (el) {
        const yOffset = -140;
        const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const currentIndex = TABS.findIndex((t) => t.id === activeTab);
    if (currentIndex === -1) return;
    const nextIndex =
      e.key === 'ArrowRight'
        ? (currentIndex + 1) % TABS.length
        : (currentIndex - 1 + TABS.length) % TABS.length;
    const nextTab = TABS[nextIndex];
    scrollToTab(nextTab.id);
    const buttons = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons[nextIndex]?.focus();
  };

  return (
    <div className="w-full space-y-8">
      {/* Sticky Segmented Quick Jump Bar */}
      <div className="sticky top-14 z-20 py-2 bg-[var(--bg-canvas)]/95 backdrop-blur-md border-b border-[var(--border-hairline)] -mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
          <div
            role="tablist"
            aria-label="Workspace sections"
            onKeyDown={handleTabKeyDown}
            className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] min-w-max"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => scrollToTab(tab.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--bg-surface-active)] text-[var(--text-on-active)] border border-[var(--border-hairline-strong)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] border border-transparent'
                  }`}
                >
                  <span className={isActive ? 'text-[var(--text-on-active)]' : 'text-[var(--text-muted)]'}>
                    {tab.icon}
                  </span>
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Quiet Workspace Actions */}
          <div className="flex items-center gap-2 shrink-0 print:hidden">
            <button
              type="button"
              onClick={handleCopyLink}
              title="Copy link to current section"
              className="px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center gap-2 transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[var(--status-positive)]" strokeWidth={1.6} />
                  <span className="hidden md:inline text-[var(--status-positive)]">Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span className="hidden md:inline">Copy link</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              title="Print or save as PDF"
              className="px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center gap-2 transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span className="hidden md:inline">Print / PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Continuous Scroll Sections */}
      <div className="space-y-12">
        {/* Section 1: Executive Snapshot */}
        <section id="section-snapshot" className="scroll-mt-36 space-y-5">
          <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-[var(--border-hairline)]">
            <h2 className="text-base sm:text-lg font-semibold tracking-[-0.015em] text-[var(--text-primary)] font-sans">
              Executive snapshot &amp; business anatomy
            </h2>
            <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
              Core investment thesis
            </span>
          </div>
          <SnapshotTab analysis={analysis} onSelectTab={scrollToTab} />
        </section>

        {/* Section 2: Financial Performance, P&L & Cash Flow Waterfall */}
        <section id="section-financials" className="scroll-mt-36 space-y-5">
          <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-[var(--border-hairline)]">
            <h2 className="text-base sm:text-lg font-semibold tracking-[-0.015em] text-[var(--text-primary)] font-sans">
              Financial health, P&amp;L statement &amp; free cash flow
            </h2>
            <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
              Audited financial breakdown
            </span>
          </div>
          <FinancialsTab analysis={analysis} />
        </section>

        {/* Section 3: Business Engines, Moats & Peer Rivalry */}
        <section id="section-business" className="scroll-mt-36 space-y-5">
          <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-[var(--border-hairline)]">
            <h2 className="text-base sm:text-lg font-semibold tracking-[-0.015em] text-[var(--text-primary)] font-sans">
              Competitive moats, segment mix &amp; NSE/BSE peer rivalry
            </h2>
            <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
              Structural advantages
            </span>
          </div>
          <BusinessTab
            analysis={analysis}
            onSelectCompany={selectCompanyHandler}
            onSelectPeer={selectCompanyHandler}
            onComparePeer={onComparePeer}
          />
        </section>

        {/* Section 4: Governance, Management Capex & Downside Risks */}
        <section id="section-governance" className="scroll-mt-36 space-y-5">
          <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-[var(--border-hairline)]">
            <h2 className="text-base sm:text-lg font-semibold tracking-[-0.015em] text-[var(--text-primary)] font-sans">
              Governance, capex pipeline &amp; forensic risk factors
            </h2>
            <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
              Management &amp; headwinds
            </span>
          </div>
          <GovernanceTab analysis={analysis} />
        </section>

        {/* Section 5: Filing Copilot & Primary Filings */}
        <section id="section-research" className="scroll-mt-36 space-y-5">
          <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-[var(--border-hairline)]">
            <h2 className="text-base sm:text-lg font-semibold tracking-[-0.015em] text-[var(--text-primary)] font-sans">
              Filing copilot &amp; grounded citations
            </h2>
            <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
              Primary filings
            </span>
          </div>
          <ResearchTab analysis={analysis} />
        </section>

        {/* Section 6: Multi-Platform Market Sentiment & Social Intelligence */}
        <section id="section-sentiment" className="scroll-mt-36 space-y-5">
          <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-[var(--border-hairline)]">
            <h2 className="text-base sm:text-lg font-semibold tracking-[-0.015em] text-[var(--text-primary)] font-sans">
              Multi-platform market sentiment &amp; social intelligence
            </h2>
            <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
              30-day signal radar
            </span>
          </div>
          <SentimentTab analysis={analysis} />
        </section>
      </div>
    </div>
  );
}
