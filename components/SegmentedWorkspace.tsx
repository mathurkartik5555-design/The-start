'use client';

import React, { useState, useEffect } from 'react';
import { CompanyAnalysis } from '@/lib/types';
import SnapshotTab from './tabs/SnapshotTab';
import FinancialsTab from './tabs/FinancialsTab';
import BusinessTab from './tabs/BusinessTab';
import GovernanceTab from './tabs/GovernanceTab';
import ResearchTab from './tabs/ResearchTab';
import {
  TrendingUp,
  FileSpreadsheet,
  Building2,
  ShieldCheck,
  Terminal,
  ChevronRight,
} from 'lucide-react';

interface SegmentedWorkspaceProps {
  analysis: CompanyAnalysis;
}

const SECTIONS = [
  { id: 'section-snapshot', label: '01. Executive Snapshot', icon: TrendingUp },
  { id: 'section-financials', label: '02. Financials & FCF', icon: FileSpreadsheet },
  { id: 'section-business', label: '03. Moats & Rivals', icon: Building2 },
  { id: 'section-governance', label: '04. Risks & Governance', icon: ShieldCheck },
  { id: 'section-research', label: '05. AI Research Terminal', icon: Terminal },
];

export default function SegmentedWorkspace({ analysis }: SegmentedWorkspaceProps) {
  const [activeSection, setActiveSection] = useState<string>('section-snapshot');

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveSection(id);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Sticky Quick Jump Header */}
      <div className="sticky top-14 z-30 bg-[#09090b]/90 backdrop-blur-md py-2 border-b border-zinc-800/80 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="max-w-7xl mx-auto flex items-center gap-2 overflow-x-auto no-scrollbar">
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => scrollToSection(sec.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-medium flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold shadow-sm'
                    : 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* All 5 Continuous Sections */}
      <div className="space-y-10">
        <section id="section-snapshot" className="scroll-mt-28 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 font-bold uppercase tracking-wider">
            <span>01 &bull; Executive Snapshot & Business Anatomy</span>
          </div>
          <SnapshotTab analysis={analysis} />
        </section>

        <section id="section-financials" className="scroll-mt-28 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 font-bold uppercase tracking-wider">
            <span>02 &bull; Financial Health, P&L Statement & Free Cash Flow</span>
          </div>
          <FinancialsTab analysis={analysis} />
        </section>

        <section id="section-business" className="scroll-mt-28 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 font-bold uppercase tracking-wider">
            <span>03 &bull; Competitive Moats, Segment Mix & Peer Rivalry</span>
          </div>
          <BusinessTab analysis={analysis} />
        </section>

        <section id="section-governance" className="scroll-mt-28 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 font-bold uppercase tracking-wider">
            <span>04 &bull; Governance, Capex Pipeline & Forensic Risk Factors</span>
          </div>
          <GovernanceTab analysis={analysis} />
        </section>

        <section id="section-research" className="scroll-mt-28 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 font-bold uppercase tracking-wider">
            <span>05 &bull; AI Fundamental Research Terminal & Relatable Touchpoints</span>
          </div>
          <ResearchTab analysis={analysis} />
        </section>
      </div>
    </div>
  );
}
