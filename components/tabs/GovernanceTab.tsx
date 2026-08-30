'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import Section3Management from '@/components/Section3Management';
import Section5Weaknesses from '@/components/Section5Weaknesses';

interface GovernanceTabProps {
  analysis: CompanyAnalysis;
}

export default function GovernanceTab({ analysis }: GovernanceTabProps) {
  return (
    <div className="space-y-6 animate-fadeIn font-sans">
      <Section3Management section3={analysis.section3} />
      <Section5Weaknesses section5={analysis.section5} />
    </div>
  );
}
