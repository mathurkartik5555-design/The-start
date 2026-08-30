'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import CompanyQnAPanel from '@/components/CompanyQnAPanel';
import Section7Macro from '@/components/Section7Macro';
import Section8Touchpoints from '@/components/Section8Touchpoints';

interface ResearchTabProps {
  analysis: CompanyAnalysis;
}

export default function ResearchTab({ analysis }: ResearchTabProps) {
  return (
    <div className="space-y-6 animate-fadeIn font-sans">
      <CompanyQnAPanel analysis={analysis} />
      <Section7Macro section7={analysis.section7} />
      <Section8Touchpoints section8={analysis.section8} />
    </div>
  );
}
