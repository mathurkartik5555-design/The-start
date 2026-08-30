'use client';

import React from 'react';
import { CompanyAnalysis } from '@/lib/types';
import DetailedFinancialTable from '@/components/DetailedFinancialTable';
import FinancialWaterfallBridge from '@/components/charts/FinancialWaterfallBridge';

interface FinancialsTabProps {
  analysis: CompanyAnalysis;
}

export default function FinancialsTab({ analysis }: FinancialsTabProps) {
  return (
    <div className="space-y-6 animate-fadeIn font-sans">
      {analysis.section2.detailedStatement && (
        <FinancialWaterfallBridge statement={analysis.section2.detailedStatement} />
      )}
      <DetailedFinancialTable analysis={analysis} />
    </div>
  );
}
