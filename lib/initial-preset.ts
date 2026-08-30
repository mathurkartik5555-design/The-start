import { CompanyAnalysis } from './types';

export const ITC_INITIAL_ANALYSIS: CompanyAnalysis = {
  companyName: 'ITC Limited',
  tickerSymbol: 'ITC',
  exchange: 'NSE/BSE',
  sector: 'FMCG & Conglomerate',
  industry: 'Cigarettes, Branded Foods, Hotels, Paperboards & Agri',
  marketCapCategory: 'Large Cap',
  currentPriceApprox: '₹480 - ₹510',
  currency: 'INR',
  lastUpdated: 'August 2026',
  searchGroundedDate: 'Latest BSE/NSE Q4/Annual Filings Grounded',

  section1: {
    title: '1. Company Profile & Business Anatomy',
    whatDoesCompanyDo: [
      'India\'s dominant legal cigarette manufacturer and diversified FMCG, hospitality, paperboards, and agricultural conglomerate.',
      'Operates a world-class supply chain spanning 7+ million retail outlets across rural, semi-urban, and metro India.',
      'Pioneered the e-Choupal rural digital ecosystem empowering over 4 million Indian farmers in 35,000+ villages.'
    ],
    numberOfSectorsOperated: 5,
    sectorsList: [
      'FMCG Cigarettes',
      'FMCG Others (Branded Packaged Foods & Personal Care)',
      'Agri-Business (Leaf Tobacco, Wheat, Soya, Spices)',
      'Paperboards, Paper & Packaging',
      'Hotels & Luxury Hospitality'
    ],
    revenueSources: [
      'Cigarette sales (high cash generator delivering ~75% of total segment EBIT)',
      'Branded packaged staples & snacks (Aashirvaad, Sunfeast, Bingo!, YiPPee!)',
      'Agro-commodities export and value-added agricultural supply chains',
      'Eco-friendly packaging boards and specialty papers for pharma and consumer goods'
    ],
    revenueMix: [
      { segment: 'Cigarettes (Core Cash Engine)', percentage: 41, description: 'High margin, pricing inelastic monopoly' },
      { segment: 'FMCG - Others (Foods & Care)', percentage: 28, description: 'Rapidly scaling food & personal brands' },
      { segment: 'Agri-Business', percentage: 17, description: 'Direct farmer procurement & exports' },
      { segment: 'Paperboards & Packaging', percentage: 14, description: 'Sustainable packaging materials' }
    ],
    customerMix: [
      { category: 'Everyday Retail Shoppers (B2C)', share: '~68%', description: 'Purchasing daily staples, cigarettes, biscuits, and notebooks via mom-and-pop stores and quick commerce.' },
      { category: 'Institutional & Corporate (B2B)', share: '~24%', description: 'Supplying packaging boxes to pharma/FMCG, bulk wheat/spices to food processors.' },
      { category: 'Global Export Buyers', share: '~8%', description: 'Unmanufactured tobacco, organic coffee, and marine products exported across 50+ countries.' }
    ],
    geographyMix: [
      { region: 'Domestic (India Pan-Country)', percentage: 89, description: 'Deep penetration across Tier 1 to Tier 6 towns.' },
      { region: 'International Exports', percentage: 11, description: 'Key export hubs in Middle East, SE Asia, and Europe.' }
    ],
    marketShare: [
      'Cigarettes: ~75% to 80% legal organized market share in India (near-monopoly pricing power).',
      'Branded Packaged Atta: Aashirvaad is #1 with >30% organized market share in India.',
      'Student Stationery: Classmate is India\'s #1 notebooks and stationery brand.',
      'Instant Noodles: Sunfeast YiPPee! is the #2 brand in India after Maggi.'
    ]
  },

  section2: {
    title: '2. Financial Performance Overview & Financial Health',
    keyMetrics: {
      revenueLatest: '₹76,800+ Cr (TTM)',
      revenueGrowthYoY: '+7.8%',
      ebitdaMargin: '37.4%',
      netProfitPAT: '₹20,400+ Cr',
      patGrowthYoY: '+6.9%',
      roce: '38.2%',
      roe: '28.6%',
      debtToEquity: '0.00 (Zero Debt / Net Cash Surplus)',
      peRatio: '28.4',
      pbRatio: '7.6',
      evEbitda: '19.8',
      dividendYield: '3.1%'
    },
    detailedStatement: {
      periods: ['FY22', 'FY23', 'FY24', 'LTM / FY25 (E)'],
      revenue: {
        line: 'Gross Revenue from Operations',
        values: ['₹59,101 Cr', '₹69,480 Cr', '₹74,482 Cr', '₹76,820 Cr'],
        yoyGrowth: '+7.8%',
        pctOfRev: '100.0%'
      },
      cogs: {
        line: 'Cost of Goods Sold (Raw Materials & Inventory)',
        values: ['₹25,420 Cr', '₹29,880 Cr', '₹31,650 Cr', '₹32,260 Cr'],
        yoyGrowth: '+1.9%',
        pctOfRev: '42.0%',
        note: 'Agri commodity sourcing efficiencies & paperboard pulp integration'
      },
      grossProfit: {
        line: 'Gross Profit (GP)',
        values: ['₹33,681 Cr', '₹39,600 Cr', '₹42,832 Cr', '₹44,560 Cr'],
        margin: '58.0%',
        yoyGrowth: '+4.0%'
      },
      opex: {
        line: 'Operating & Admin Opex (Employee + Other Expenses)',
        values: ['₹12,980 Cr', '₹14,880 Cr', '₹15,220 Cr', '₹15,830 Cr'],
        yoyGrowth: '+4.0%',
        pctOfRev: '20.6%'
      },
      ebitda: {
        line: 'Operating EBITDA',
        values: ['₹20,701 Cr', '₹24,720 Cr', '₹27,612 Cr', '₹28,730 Cr'],
        margin: '37.4%',
        yoyGrowth: '+4.1%'
      },
      depreciation: {
        line: 'Depreciation & Amortization (D&A)',
        values: ['₹1,652 Cr', '₹1,760 Cr', '₹1,820 Cr', '₹1,880 Cr'],
        pctOfRev: '2.4%'
      },
      ebit: {
        line: 'Operating Profit (EBIT)',
        values: ['₹19,049 Cr', '₹22,960 Cr', '₹25,792 Cr', '₹26,850 Cr'],
        margin: '35.0%',
        yoyGrowth: '+4.1%'
      },
      financeCosts: {
        line: 'Finance Costs / Interest Expense',
        values: ['₹42 Cr', '₹47 Cr', '₹49 Cr', '₹52 Cr'],
        note: 'Virtually zero debt (0.07% of Rev)'
      },
      otherIncome: {
        line: 'Other Income (Treasury & Cash Yields)',
        values: ['₹2,590 Cr', '₹2,440 Cr', '₹2,960 Cr', '₹3,120 Cr']
      },
      pbt: {
        line: 'Profit Before Tax (PBT)',
        values: ['₹21,597 Cr', '₹25,353 Cr', '₹28,703 Cr', '₹29,918 Cr'],
        margin: '38.9%',
        yoyGrowth: '+4.2%'
      },
      taxExpense: {
        line: 'Income Tax Expense',
        values: ['₹5,547 Cr', '₹6,450 Cr', '₹7,240 Cr', '₹7,518 Cr'],
        effectiveTaxRate: '25.1%'
      },
      pat: {
        line: 'Profit After Tax (PAT / Net Profit)',
        values: ['₹15,050 Cr', '₹18,903 Cr', '₹21,463 Cr', '₹22,400 Cr'],
        margin: '29.2%',
        yoyGrowth: '+6.9%'
      },
      eps: {
        line: 'Earnings Per Share (Diluted EPS)',
        values: ['₹12.22', '₹15.30', '₹17.20', '₹17.95'],
        yoyGrowth: '+6.8%'
      },
      cfo: {
        line: 'Cash Flow from Operations (CFO)',
        values: ['₹14,810 Cr', '₹17,920 Cr', '₹19,650 Cr', '₹20,840 Cr'],
        cashConversionRate: '93.0% of PAT'
      },
      capex: {
        line: 'Capital Expenditure (Capex)',
        values: ['₹2,420 Cr', '₹2,980 Cr', '₹3,140 Cr', '₹3,250 Cr'],
        reinvestmentRate: '15.6% of CFO'
      },
      fcff: {
        line: 'Free Cash Flow to Firm (FCFF)',
        values: ['₹12,421 Cr', '₹14,975 Cr', '₹16,547 Cr', '₹17,629 Cr'],
        margin: '22.9%',
        formula: 'CFO + Interest × (1 - TaxRate) - Capex'
      },
      fcfe: {
        line: 'Free Cash Flow to Equity (FCFE)',
        values: ['₹12,390 Cr', '₹14,940 Cr', '₹16,510 Cr', '₹17,590 Cr'],
        margin: '22.9%',
        formula: 'CFO - Capex + Net Debt Issued'
      }
    },
    financialHealthBullets: [
      'Fortress zero-debt balance sheet with massive liquid treasury reserves exceeding ₹18,000 Crores.',
      'Exceptional Free Cash Flow (FCF) conversion rate exceeding 90% of Net Profits annually.',
      'Disciplined working capital cycle powered by negative working capital in consumer goods and fast inventory turnover.'
    ],
    balanceSheetStrength: [
      'Generous capital return policy maintaining a high dividend payout ratio of 80%–85% of PAT.',
      'High internal accruals comfortably funding FMCG factory expansion and de-merger capital.'
    ],
    quarterlyHighlights: [
      'Cigarette volume growth steady at ~4-6% YoY with stable taxation policy in recent Union Budgets.',
      'Non-cigarette FMCG EBITDA margins expanding progressively toward double digits.'
    ]
  },

  section3: {
    title: '3. Management Discussion & Future Outlook',
    managementVision: [
      'ITC-Next Strategy: Transforming from a tobacco giant into a diversified consumer powerhouse driven by digital and sustainable vectors.',
      'Focusing on high-margin value-added packaged foods, natural wellness products, and global spice value chains.'
    ],
    growthGuidance: [
      'Targeting sustainable double-digit revenue growth in FMCG-Others while defending core tobacco cash flows.',
      'Scaling quick-commerce distribution partnerships (Blinkit, Zepto, Swiggy Instamart) to capture urban convenience trends.'
    ],
    capexAndExpansionPlans: [
      'Annual capital expenditure of ₹3,000–₹3,500 Crores allocated for Integrated Consumer Goods Manufacturing and Logistics (ICML) facilities.',
      'De-merger and separate listing of the Hotels Business (ITC Hotels) completed to unlock capital and enhance ROCE.'
    ],
    strategicPivots: [
      'Premiumization across categories: Launching Aashirvaad Organic/Millet ranges, Fiama luxury body washes, and Dark Fantasy dessert collections.',
      'Acquisitions of fast-growing D2C health brands (e.g. Yoga Bar, Mother\'s Sparsh) to tap Gen-Z consumers.'
    ]
  },

  section4: {
    title: '4. Top Strengths & Moats',
    strengths: [
      {
        title: 'Unmatched Kirana Distribution Reach',
        bulletPoints: [
          'Direct coverage of 2.6+ million retail outlets and indirect reach to 7+ million points of sale across India.',
          'High frequency of replenishment creating an unbreachable logistical moat against competitors.'
        ],
        moatType: 'Distribution'
      },
      {
        title: 'Formidable Pricing Power in Legal Tobacco',
        bulletPoints: [
          'Inelastic consumer demand allows ITC to pass through excise duty and tax increases effortlessly.',
          'Generates ~₹15,000+ Crore annual operating profit from cigarettes alone.'
        ],
        moatType: 'Brand'
      },
      {
        title: 'Unrivaled Agri-Sourcing Synergy (e-Choupal)',
        bulletPoints: [
          'Direct farm-gate sourcing provides lower raw material costs and superior wheat/spice quality control for Aashirvaad.',
          'Insulates company from volatile middleman markups during commodity spikes.'
        ],
        moatType: 'Cost Advantage'
      },
      {
        title: 'Pristine Zero-Debt Balance Sheet & Dividend Compounder',
        bulletPoints: [
          'Industry-leading ROCE of ~38% with consistent 3%+ dividend yield.',
          'Sovereign-grade balance sheet resilience capable of self-funding all expansions.'
        ],
        moatType: 'Scale'
      }
    ]
  },

  section5: {
    title: '5. Top Weaknesses & Vulnerabilities',
    weaknesses: [
      {
        title: 'Regulatory & Sin-Tax Vulnerability',
        bulletPoints: [
          'Constant overhang of sudden GST rate revisions, National Calamity Contingent Duty (NCCD), or state tobacco curbs.',
          'Strict ban on advertising and mandatory pictorial health warnings limiting brand creation in tobacco.'
        ],
        riskCategory: 'Regulatory'
      },
      {
        title: 'Lower Operating Margins in Non-Cigarette FMCG',
        bulletPoints: [
          'FMCG-Others operating EBITDA margin (~8-10%) remains significantly lower than pure-play peers like Nestle (24%) or HUL (23%).',
          'Heavy promotional spending and advertising required to fight regional unorganized brands.'
        ],
        riskCategory: 'Margin Pressure'
      },
      {
        title: 'Agro-Commodity & Packaging Volatility',
        bulletPoints: [
          'Paperboards and agri segments are exposed to global pulp cycles, wood-chip inflation, and erratic rainfall.',
          'Export bans on specific agro-commodities (like wheat/sugar) by the Indian government can temporarily hit agri turnover.'
        ],
        riskCategory: 'Cyclicality'
      }
    ]
  },

  section6: {
    title: '6. Competitive Rivalry & Peer Benchmarking',
    directPeersNSEBSE: [
      {
        peerName: 'Godfrey Phillips India Ltd',
        peerTicker: 'GODFRYPHLP',
        marketPosition: '#2 in Tobacco / Cigarettes (Marlboro license in India)',
        keyDifference: 'Focused almost solely on tobacco/tea; lacks ITC\'s massive non-cigarette consumer ecosystem.'
      },
      {
        peerName: 'Hindustan Unilever Ltd',
        peerTicker: 'HINDUNILVR',
        marketPosition: 'Market Leader in Personal & Home Care FMCG',
        keyDifference: 'Higher pure-play FMCG operating margin (>23%) and global parent R&D backing.'
      },
      {
        peerName: 'Britannia Industries Ltd',
        peerTicker: 'BRITANNIA',
        marketPosition: '#1 in Packaged Biscuits & Bakery',
        keyDifference: 'Deep bakery specialization fighting directly against ITC\'s Sunfeast & Dark Fantasy.'
      },
      {
        peerName: 'Tata Consumer Products Ltd',
        peerTicker: 'TATACONSUM',
        marketPosition: 'Aggressive Challenger in Branded Staples & Salt',
        keyDifference: 'Tata Sampann competing fiercely against ITC\'s Aashirvaad in pulses, spices, and staples.'
      }
    ],
    rivalryDynamics: [
      'In biscuits and snacks, intense rivalry with Britannia, Parle, and PepsiCo (Lay\'s vs Bingo!) for shelf space.',
      'Trade promotions and dealer margins are fiercely contested in mom-and-pop stores and supermarket chains.'
    ],
    pricingPowerAndMoatAssessment: [
      'Absolute pricing power in premium cigarettes (Classic, Gold Flake).',
      'Strong pricing power in branded staples (Aashirvaad), but moderate in mass confectioneries and soaps.'
    ]
  },

  section7: {
    title: '7. Sector Correlation, External Dependencies & Macro Climate',
    sectorCorrelationAndExternalDependencies: 'High correlation with Indian rural disposable income, monsoon rainfall, agro-commodity yields, and crude oil derived packaging costs. Direct dependence on Union Budget excise duties, state tobacco regulations, and domestic retail inflation.',
    macroHeadwinds: [
      'Erratic monsoon cycles or El Niño events driving up wheat, spice, and oilseed input costs.',
      'Illicit smuggling of contraband duty-evaded cigarettes eating into organized legal volumes.',
      'Persistent rural wage sluggishness intermittently affecting mass consumer snacking demand.'
    ],
    macroTailwinds: [
      'India\'s rising per-capita GDP driving rapid consumer transition from unbranded to branded packaged staples.',
      'Hyper-growth of Quick Commerce platforms (Blinkit, Zepto, Instamart) accelerating urban impulse food consumption.',
      'Stable direct taxation and government infrastructure investments lowering pan-India logistics freight costs.'
    ]
  },

  section8: {
    title: '8. Real-World Implementation & Everyday Consumer Touchpoints Case',
    realWorldCaseNarrative: 'If you wake up and make rotis with Aashirvaad Atta, snack on Bingo! Mad Angles, dunk Sunfeast Dark Fantasy biscuits with chai, use Classmate notebooks in school, smoke a Classic or Gold Flake cigarette, wash hands with Savlon soap, or attend a banquet at ITC Maurya, you are actively paying money into ITC\'s revenue engines every single day.',
    relatableTouchpoints: [
      {
        actionOrProduct: 'Morning Meals & Rotis',
        brandOrDivision: 'Aashirvaad Atta & Spices',
        dailyLifeContext: 'The staple whole wheat flour in tens of millions of Indian kitchens every day.'
      },
      {
        actionOrProduct: 'Evening Chai Snack',
        brandOrDivision: 'Sunfeast Dark Fantasy / Mom\'s Magic',
        dailyLifeContext: 'Premium choco-filled cookies and biscuits available at every corner tea stall.'
      },
      {
        actionOrProduct: 'College Munchies',
        brandOrDivision: 'Bingo! Mad Angles & Tedhe Medhe',
        dailyLifeContext: 'Triangle-shaped crunchy chips stocked in college canteens and grocery shelves.'
      },
      {
        actionOrProduct: 'Classroom Studies',
        brandOrDivision: 'Classmate Notebooks & Geometry Boxes',
        dailyLifeContext: 'The standard notebook used by millions of Indian school and university students.'
      },
      {
        actionOrProduct: 'Personal Hygiene',
        brandOrDivision: 'Savlon Antiseptic & Fiama Shower Gels',
        dailyLifeContext: 'Trusted germ protection soaps and premium personal fragrances in Indian homes.'
      },
      {
        actionOrProduct: 'Luxury Hospitality & Stays',
        brandOrDivision: 'ITC Hotels (Maurya, Grand Chola, Maratha)',
        dailyLifeContext: 'World-renowned 5-star luxury hotels, Bukhara fine dining, and diplomatic summits.'
      }
    ]
  },

  sources: [
    { title: 'BSE India Corporate Announcements & Filings - ITC Ltd', uri: 'https://www.bseindia.com' },
    { title: 'NSE India Equities - ITC Financial Statements', uri: 'https://www.nseindia.com' },
    { title: 'ITC Limited Annual Report & Investor Presentation', uri: 'https://www.itcportal.com' },
    { title: 'Screener.in Financial Analysis - ITC', uri: 'https://www.screener.in/company/ITC/' }
  ],
  searchQueriesUsed: ['ITC Ltd Q4 FY25 investor presentation', 'ITC revenue mix segmentation 2026', 'ITC legal market share cigarettes FMCG']
};
