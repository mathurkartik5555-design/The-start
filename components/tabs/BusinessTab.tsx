'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import Section4Strengths from '@/components/Section4Strengths';
import Section6Rivalry from '@/components/Section6Rivalry';

interface BusinessTabProps {
  analysis: CompanyAnalysis;
}

export default function BusinessTab({ analysis }: BusinessTabProps) {
  return (
    <div className="space-y-6 animate-fadeIn font-sans">
      <Section4Strengths section4={analysis.section4} />
      <Section6Rivalry section6={analysis.section6} />
    </div>
  );
}
