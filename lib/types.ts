export interface KeyMetrics {
  revenueLatest?: string;
  revenueGrowthYoY?: string;
  ebitdaMargin?: string;
  netProfitPAT?: string;
  patGrowthYoY?: string;
  roce?: string;
  roe?: string;
  debtToEquity?: string;
  peRatio?: string;
  pbRatio?: string;
  evEbitda?: string;
  dividendYield?: string;
}

export interface DetailedStatementItem {
  line: string;
  values: string[];
  yoyGrowth?: string;
  margin?: string;
  pctOfRev?: string;
  effectiveTaxRate?: string;
  cashConversionRate?: string;
  reinvestmentRate?: string;
  formula?: string;
  note?: string;
}

export interface DetailedStatement {
  periods: string[];
  revenue: DetailedStatementItem;
  cogs?: DetailedStatementItem;
  grossProfit?: DetailedStatementItem;
  opex?: DetailedStatementItem;
  ebitda: DetailedStatementItem;
  depreciation?: DetailedStatementItem;
  ebit?: DetailedStatementItem;
  financeCosts?: DetailedStatementItem;
  otherIncome?: DetailedStatementItem;
  pbt?: DetailedStatementItem;
  taxExpense?: DetailedStatementItem;
  pat: DetailedStatementItem;
  eps?: DetailedStatementItem;
  cfo?: DetailedStatementItem;
  capex?: DetailedStatementItem;
  fcff?: DetailedStatementItem;
  fcfe?: DetailedStatementItem;
}

export interface CompanyAnalysis {
  tickerSymbol: string;
  companyName: string;
  exchange: 'NSE' | 'BSE' | 'NSE/BSE';
  sector: string;
  industry: string;
  marketCapCategory: string;
  currentPriceApprox?: string;
  lastUpdated?: string;

  section1: {
    title: string;
    whatDoesCompanyDo: string[];
    numberOfSectorsOperated: number;
    sectorsList: string[];
    whereDoesRevenueComeFrom: string;
    revenueMix: Array<{ segment: string; percentage: string; value?: string }>;
    customerMix?: Array<{ category: string; share: string }>;
    geographyMix?: Array<{ region: string; percentage: string }>;
    marketShareEstimates?: string[];
  };

  section2: {
    title: string;
    keyMetrics: KeyMetrics;
    detailedStatement?: DetailedStatement;
    financialHealthBullets: string[];
    balanceSheetStrength?: string[];
    quarterlyHighlights?: string[];
  };

  section3: {
    title: string;
    managementVision: string[];
    growthGuidance: string[];
    capexAndExpansionPlans?: string[];
    strategicPivots?: string[];
  };

  section4: {
    title: string;
    strengths: Array<{
      title: string;
      bulletPoints: string[];
      moatType?: string;
    }>;
  };

  section5: {
    title: string;
    weaknesses: Array<{
      title: string;
      bulletPoints: string[];
      riskCategory?: string;
    }>;
  };

  section6: {
    title: string;
    directPeersNSEBSE: Array<{
      peerName: string;
      peerTicker?: string;
      marketPosition?: string;
      keyDifference?: string;
    }>;
    rivalryDynamics?: string[];
    pricingPowerAndMoatAssessment?: string[];
  };

  section7: {
    title: string;
    sectorCorrelationAndExternalDependencies: string;
    macroHeadwinds: string[];
    macroTailwinds: string[];
  };

  section8: {
    title: string;
    realWorldCaseNarrative: string;
    relatableTouchpoints: Array<{
      actionOrProduct: string;
      brandOrDivision: string;
      dailyLifeContext: string;
    }>;
  };

  sources?: Array<{
    title: string;
    uri: string;
  }>;
  searchQueriesUsed?: string[];
}
