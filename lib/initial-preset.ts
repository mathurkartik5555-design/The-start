import { CompanyAnalysis } from './types';

export const INITIAL_ITC_ANALYSIS: CompanyAnalysis = {
  tickerSymbol: 'ITC',
  companyName: 'ITC Limited',
  exchange: 'NSE/BSE',
  sector: 'Fast Moving Consumer Goods (FMCG)',
  industry: 'Diversified FMCG, Cigarettes, Hotels, Paperboards & Agri',
  marketCapCategory: 'Large Cap',
  currentPriceApprox: '₹485.50 (NSE Live)',
  lastUpdated: 'August 2024 / Q3 FY25',

  section1: {
    title: '1. Executive Overview & Business Anatomy',
    whatDoesCompanyDo: [
      'Dominates Indian cigarette industry with ~75% legal market share, generating substantial free cash flow.',
      'Operates diverse packaged foods, personal care, education & stationery (Classmate) brands.',
      'Major agri-commodity exporter and sustainable paperboards manufacturer.',
      'De-merging hotel division into a separate listed vehicle (ITC Hotels).'
    ],
    numberOfSectorsOperated: 5,
    sectorsList: ['Cigarettes & Tobacco', 'Branded Packaged Foods', 'Paperboards & Packaging', 'Agri-Business', 'Hotels'],
    whereDoesRevenueComeFrom: 'Gross revenue is anchored by Cigarettes (41.5%), FMCG-Others (26.8%), Agri-Business (17.2%), and Paperboards (10.5%).',
    revenueMix: [
      { segment: 'Cigarettes & Tobacco', percentage: '41.5%', value: '₹31,500 Cr' },
      { segment: 'FMCG - Others (Foods & Care)', percentage: '26.8%', value: '₹20,300 Cr' },
      { segment: 'Agri-Business', percentage: '17.2%', value: '₹13,100 Cr' },
      { segment: 'Paperboards & Packaging', percentage: '10.5%', value: '₹8,000 Cr' },
      { segment: 'Hotels & Hospitality', percentage: '4.0%', value: '₹3,000 Cr' }
    ],
    customerMix: [
      { category: 'Retail Mass Consumers (B2C)', share: '68%' },
      { category: 'Institutional & Agri Trade (B2B)', share: '22%' },
      { category: 'Export Markets', share: '10%' }
    ],
    geographyMix: [
      { region: 'Domestic India (Rural & Urban)', percentage: '88%' },
      { region: 'International & Global Exports', percentage: '12%' }
    ],
    marketShareEstimates: [
      '~75% volume share in Indian legal cigarette market',
      '#1 in branded Atta (Aashirvaad with >30% organized share)',
      '#1 in Education & Stationery Notebooks (Classmate)'
    ]
  },

  section2: {
    title: '2. Financial Performance & Health Overview',
    keyMetrics: {
      revenueLatest: '₹76,820 Cr',
      revenueGrowthYoY: '+7.8%',
      ebitdaMargin: '37.4%',
      netProfitPAT: '₹20,422 Cr',
      patGrowthYoY: '+4.3%',
      roce: '38.2%',
      roe: '28.6%',
      debtToEquity: '0.00 (Zero Debt)',
      peRatio: '28.4x',
      pbRatio: '7.8x',
      evEbitda: '19.5x',
      dividendYield: '3.1%'
    },
    detailedStatement: {
      periods: ['FY22', 'FY23', 'FY24', 'LTM / FY25 (E)'],
      revenue: { line: 'Gross Revenue', values: ['₹59,101 Cr', '₹69,480 Cr', '₹74,482 Cr', '₹76,820 Cr'], yoyGrowth: '+7.8%', pctOfRev: '100.0%' },
      cogs: { line: 'Cost of Goods Sold (COGS)', values: ['₹25,420 Cr', '₹29,880 Cr', '₹31,650 Cr', '₹32,260 Cr'], yoyGrowth: '+1.9%', pctOfRev: '42.0%', note: 'Direct raw material & agri inputs' },
      grossProfit: { line: 'Gross Profit (GP)', values: ['₹33,681 Cr', '₹39,600 Cr', '₹42,832 Cr', '₹44,560 Cr'], margin: '58.0% GP Margin', yoyGrowth: '+4.0%' },
      opex: { line: 'Operating & Admin Opex', values: ['₹12,980 Cr', '₹14,880 Cr', '₹15,220 Cr', '₹15,830 Cr'], yoyGrowth: '+4.0%', pctOfRev: '20.6%' },
      ebitda: { line: 'Operating EBITDA', values: ['₹20,701 Cr', '₹24,720 Cr', '₹27,612 Cr', '₹28,730 Cr'], margin: '37.4% EBITDA Margin', yoyGrowth: '+4.1%' },
      depreciation: { line: 'Depreciation & Amortization (D&A)', values: ['₹1,652 Cr', '₹1,760 Cr', '₹1,820 Cr', '₹1,880 Cr'], pctOfRev: '2.4%' },
      ebit: { line: 'Operating Profit (EBIT)', values: ['₹19,049 Cr', '₹22,960 Cr', '₹25,792 Cr', '₹26,850 Cr'], margin: '35.0% EBIT Margin', yoyGrowth: '+4.1%' },
      financeCosts: { line: 'Finance Costs', values: ['₹42 Cr', '₹47 Cr', '₹49 Cr', '₹52 Cr'], note: 'Virtually zero debt obligations' },
      otherIncome: { line: 'Other Income & Treasury', values: ['₹2,590 Cr', '₹2,440 Cr', '₹2,960 Cr', '₹3,120 Cr'] },
      pbt: { line: 'Profit Before Tax (PBT)', values: ['₹21,597 Cr', '₹25,353 Cr', '₹28,703 Cr', '₹29,918 Cr'], margin: '38.9% PBT Margin', yoyGrowth: '+4.2%' },
      taxExpense: { line: 'Tax Expense', values: ['₹5,547 Cr', '₹6,450 Cr', '₹7,240 Cr', '₹7,518 Cr'], effectiveTaxRate: '25.1%' },
      pat: { line: 'Net Profit (PAT)', values: ['₹15,058 Cr', '₹18,753 Cr', '₹20,422 Cr', '₹22,400 Cr'], margin: '29.2% PAT Margin', yoyGrowth: '+4.3%' },
      eps: { line: 'Diluted EPS (₹ / share)', values: ['₹12.20', '₹15.10', '₹16.40', '₹17.95'], yoyGrowth: '+9.5%' },
      cfo: { line: 'Cash Flow from Operations (CFO)', values: ['₹15,800 Cr', '₹18,100 Cr', '₹19,850 Cr', '₹20,800 Cr'], cashConversionRate: '93% Cash Conversion' },
      capex: { line: 'Capital Expenditure (Capex)', values: ['₹2,450 Cr', '₹2,950 Cr', '₹3,100 Cr', '₹3,210 Cr'], reinvestmentRate: '4.2% of Rev' },
      fcff: { line: 'Free Cash Flow to Firm (FCFF)', values: ['₹13,382 Cr', '₹15,185 Cr', '₹16,787 Cr', '₹17,629 Cr'], margin: '22.9% FCF Margin', formula: 'CFO + Interest*(1-t) - Capex' },
      fcfe: { line: 'Free Cash Flow to Equity (FCFE)', values: ['₹13,350 Cr', '₹15,150 Cr', '₹16,750 Cr', '₹17,590 Cr'], margin: '80%+ Dividend Payout', formula: 'CFO - Capex + Net Debt' }
    },
    financialHealthBullets: [
      'Zero net debt fortress balance sheet with ₹19,000+ Cr treasury surplus.',
      'Industry-leading return ratios (ROCE >38%, ROE >28%).',
      'Over 80% free cash flow paid out consistently as dividends.'
    ],
    balanceSheetStrength: [
      'Total Cash & Liquid Treasury investments exceed ₹19,000+ Cr.',
      'Operating working capital cycle maintained below 25-30 days.'
    ],
    quarterlyHighlights: [
      'Steady mid-single digit volume growth in cigarettes.',
      'FMCG Others EBITDA margins expanded by 60 bps YoY.'
    ]
  },

  section3: {
    title: '3. Management Discussion & Future Outlook',
    managementVision: [
      'ITC Next strategy: Accelerate FMCG Others scale to drive long-term non-tobacco profitability.',
      'Capital-light hotel expansion model following the planned demerger.'
    ],
    growthGuidance: [
      'Targeting sustained double-digit EPS growth over medium term.',
      'Focusing on high-margin value-added spices, dairy, and premium biscuits.'
    ],
    capexAndExpansionPlans: [
      'Annual capex allocation of ₹3,000-₹3,500 Cr into ICML manufacturing hubs.',
      'Sustainable packaging capacity additions in Bhadrachalam plant.'
    ],
    strategicPivots: [
      'De-merging hotel division into separate entity to unlock return on capital.',
      'Acquisitions in health and D2C food segments (e.g., Yoga Bar).'
    ]
  },

  section4: {
    title: '4. Top Strengths & Competitive Moats',
    strengths: [
      {
        title: 'Unrivaled Distribution Reach (7M+ Outlets)',
        bulletPoints: [
          'Direct reach into over 2.5 million retail outlets in India.',
          'Deep rural penetration through e-Choupal and direct wholesale routes.'
        ],
        moatType: 'Distribution'
      },
      {
        title: 'Near-Monopoly Cigarette Pricing Power',
        bulletPoints: [
          'Extreme brand stickiness allowing periodic tax pass-throughs.',
          'Strict advertising bans creating virtually insurmountable entry barriers.'
        ],
        moatType: 'Brand'
      },
      {
        title: 'Fortress Zero-Debt Balance Sheet',
        bulletPoints: [
          'Self-funds all brand acquisitions and capex from operating cash flows.',
          'Zero interest rate risk.'
        ],
        moatType: 'Cost Advantage'
      }
    ]
  },

  section5: {
    title: '5. Top Weaknesses & Vulnerabilities',
    weaknesses: [
      {
        title: 'Taxation & Regulatory Risk',
        bulletPoints: [
          'Vulnerability to National Calamity Duty or GST rate increases on tobacco.',
          'Contraband and illicit cigarette trade.'
        ],
        riskCategory: 'Regulatory'
      },
      {
        title: 'FMCG Margin Competition',
        bulletPoints: [
          'High ad-spends required against HUL, Nestle, Britannia, and D2C brands.',
          'Lower overall margin profile in non-cigarette divisions.'
        ],
        riskCategory: 'Margin Pressure'
      }
    ]
  },

  section6: {
    title: '6. Competitive Rivalry & Peer Benchmarking',
    directPeersNSEBSE: [
      { peerName: 'Godfrey Phillips India', peerTicker: 'GODFRYPHLP', marketPosition: '2nd in Tobacco', keyDifference: 'Smaller national reach, regional focus' },
      { peerName: 'Hindustan Unilever', peerTicker: 'HINDUNILVR', marketPosition: '#1 in Pure FMCG', keyDifference: 'Higher margins in beauty/personal care' },
      { peerName: 'Britannia Industries', peerTicker: 'BRITANNIA', marketPosition: '#1 in Biscuits', keyDifference: 'Pure-play bakery specialist' },
      { peerName: 'Tata Consumer Products', peerTicker: 'TATACONSUM', marketPosition: 'Aggressive Challenger', keyDifference: 'Broad food & beverage portfolio' }
    ],
    rivalryDynamics: [
      'Intense competition for retail shelf space and quick commerce rankings.',
      'Aggressive promotional trade margins in consumer foods.'
    ],
    pricingPowerAndMoatAssessment: [
      'Exceptional pricing power in cigarettes; moderate pricing power in FMCG foods.'
    ]
  },

  section7: {
    title: '7. Sector Correlation & Macro Dynamics',
    sectorCorrelationAndExternalDependencies: 'High correlation with Indian domestic rural consumption, monsoon patterns, and indirect tax policies.',
    macroHeadwinds: [
      'Raw material inflation across agricultural commodities and pulp packaging.',
      'Rise of quick-commerce private labels.'
    ],
    macroTailwinds: [
      'Urban premiumization and rising per capita disposable income across India.',
      'Formalization of unorganized food retail.'
    ]
  },

  section8: {
    title: '8. Real-World Consumer Touchpoints',
    realWorldCaseNarrative: 'ITC products touch daily life across food, notebooks, hygiene, and hospitality.',
    relatableTouchpoints: [
      { actionOrProduct: 'Daily meals & rotis', brandOrDivision: 'Aashirvaad Atta', dailyLifeContext: 'Staple food in millions of Indian households daily' },
      { actionOrProduct: 'Tea-time snacks', brandOrDivision: 'Sunfeast Dark Fantasy', dailyLifeContext: 'Premium cookies in urban kitchens and offices' },
      { actionOrProduct: 'School notebooks', brandOrDivision: 'Classmate', dailyLifeContext: 'Dominant stationery brand in Indian schools & colleges' },
      { actionOrProduct: 'Antiseptic & hygiene', brandOrDivision: 'Savlon', dailyLifeContext: 'Essential first-aid and soap in Indian bathrooms' }
    ]
  }
};
