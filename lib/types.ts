export interface CompanyAnalysis {
  companyName: string;
  tickerSymbol: string;
  exchange: 'NSE' | 'BSE' | 'NSE/BSE';
  sector: string;
  industry: string;
  marketCapCategory: 'Large Cap' | 'Mid Cap' | 'Small Cap' | 'Micro Cap' | 'N/A';
  currentPriceApprox?: string;
  fiftyTwoWeekLow?: string | number;
  fiftyTwoWeekHigh?: string | number;
  dayChangePercent?: string | number;
  currency: string;
  lastUpdated: string;
  searchGroundedDate: string;

  // SECTION 1: Company Profile & Business Anatomy
  section1: {
    title: string;
    whatDoesCompanyDo: string[]; // short bullet points
    numberOfSectorsOperated: number;
    sectorsList: string[];
    revenueSources: string[]; // primary engines
    revenueMix: { segment: string; percentage: number; value?: string; description?: string }[];
    customerMix: { category: string; share?: string; description: string }[];
    geographyMix: { region: string; percentage: number; description?: string }[];
    marketShare: string[];
  };

  // SECTION 2: Financial Performance & Financial Health
  section2: {
    title: string;
    keyMetrics: {
      revenueLatest: string;
      revenueGrowthYoY: string;
      ebitdaMargin: string;
      netProfitPAT: string;
      patGrowthYoY: string;
      roce: string;
      roe: string;
      debtToEquity: string;
      peRatio: string;
      pbRatio: string;
      evEbitda?: string;
      dividendYield?: string;
    };
    // Detailed Line-Item Financial Statement & Free Cash Flow Breakdown
    detailedStatement?: {
      periods: string[]; // e.g. ['FY22', 'FY23', 'FY24', 'LTM / FY25 (E)']
      revenue: { line: string; values: string[]; yoyGrowth: string; pctOfRev: string };
      cogs?: { line: string; values: string[]; yoyGrowth?: string; pctOfRev?: string; note?: string };
      grossProfit?: { line: string; values: string[]; margin?: string; yoyGrowth?: string };
      opex?: { line: string; values: string[]; yoyGrowth?: string; pctOfRev?: string };
      ebitda: { line: string; values: string[]; margin: string; yoyGrowth: string };
      depreciation?: { line: string; values: string[]; pctOfRev?: string };
      ebit?: { line: string; values: string[]; margin?: string; yoyGrowth?: string };
      financeCosts?: { line: string; values: string[]; note?: string };
      otherIncome?: { line: string; values: string[] };
      pbt?: { line: string; values: string[]; margin?: string; yoyGrowth?: string };
      taxExpense?: { line: string; values: string[]; effectiveTaxRate?: string };
      pat: { line: string; values: string[]; margin: string; yoyGrowth: string };
      eps: { line: string; values: string[]; yoyGrowth: string };
      cfo?: { line: string; values: string[]; cashConversionRate?: string };
      capex?: { line: string; values: string[]; reinvestmentRate?: string };
      fcff?: { line: string; values: string[]; margin?: string; formula?: string };
      fcfe?: { line: string; values: string[]; margin?: string; formula?: string };
    };
    financialHealthBullets: string[];
    balanceSheetStrength: string[];
    quarterlyHighlights: string[];
  };

  // SECTION 3: Management Discussion & Future Outlook
  section3: {
    title: string;
    managementVision: string[];
    growthGuidance: string[];
    capexAndExpansionPlans: string[];
    strategicPivots: string[];
  };

  // SECTION 4: Top 3-4 Strengths
  section4: {
    title: string;
    strengths: {
      title: string;
      bulletPoints: string[];
      moatType?: 'Brand' | 'Network Effect' | 'Cost Advantage' | 'Regulatory / IP' | 'Distribution' | 'Scale';
    }[];
  };

  // SECTION 5: Top 3-4 Weaknesses
  section5: {
    title: string;
    weaknesses: {
      title: string;
      bulletPoints: string[];
      riskCategory?: 'Margin Pressure' | 'Concentration Risk' | 'Regulatory' | 'Cyclicality' | 'Leverage' | 'Competition';
    }[];
  };

  // SECTION 6: Competitive Rivalry & Peer Benchmarking
  section6: {
    title: string;
    directPeersNSEBSE: {
      peerName: string;
      peerTicker: string;
      marketPosition: string;
      keyDifference: string;
    }[];
    rivalryDynamics: string[];
    pricingPowerAndMoatAssessment: string[];
  };

  // SECTION 7: Sector Correlation, External Dependencies & Macro Factors
  section7: {
    title: string;
    sectorCorrelationAndExternalDependencies: string; // Under 60 words
    wordCountNote?: string;
    macroHeadwinds: string[]; // short bullets
    macroTailwinds: string[]; // short bullets
  };

  // SECTION 8: Real-World Implementation & Consumer Touchpoints Case
  section8: {
    title: string;
    realWorldCaseNarrative: string; // Under 100 words
    wordCountNote?: string;
    relatableTouchpoints: {
      actionOrProduct: string;
      brandOrDivision: string;
      dailyLifeContext: string;
    }[];
  };

  // Web search metadata
  sources?: {
    title: string;
    uri: string;
  }[];
  searchQueriesUsed?: string[];
}

export interface WatchlistItem {
  id: string;
  ticker: string;
  companyName: string;
  sector: string;
  marketCapCategory?: string;
  addedAt: string;
  notes?: string;
  analysisSnapshot?: Partial<CompanyAnalysis>;
}

export interface StockLookupItem {
  name: string;
  symbol: string;
  sector: string;
  industry: string;
  popular?: boolean;
  marketCap?: 'Large Cap' | 'Mid Cap' | 'Small Cap';
  exchange?: string;
}
