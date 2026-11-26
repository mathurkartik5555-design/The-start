import { StockLookupItem } from './types';

export const POPULAR_INDIAN_STOCKS: StockLookupItem[] = [
  // FMCG & Consumer
  { name: 'ITC Limited', symbol: 'ITC', sector: 'FMCG', industry: 'Cigarettes, FMCG & Agri', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Hindustan Unilever Ltd', symbol: 'HINDUNILVR', sector: 'FMCG', industry: 'Personal & Home Care', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Britannia Industries Ltd', symbol: 'BRITANNIA', sector: 'FMCG', industry: 'Food & Biscuits', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Nestle India Ltd', symbol: 'NESTLEIND', sector: 'FMCG', industry: 'Packaged Foods & Dairy', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Tata Consumer Products Ltd', symbol: 'TATACONSUM', sector: 'FMCG', industry: 'Beverages & Foods', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Dabur India Ltd', symbol: 'DABUR', sector: 'FMCG', industry: 'Ayurveda & Personal Care', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Godrej Consumer Products Ltd', symbol: 'GODREJCP', sector: 'FMCG', industry: 'Household & Personal Care', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Varun Beverages Ltd', symbol: 'VBL', sector: 'FMCG', industry: 'Bottling & Beverages (PepsiCo)', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Marico Ltd', symbol: 'MARICO', sector: 'FMCG', industry: 'Hair Care & Edible Oils', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  
  // Banking & Financial Services
  { name: 'HDFC Bank Ltd', symbol: 'HDFCBANK', sector: 'Banking & Financials', industry: 'Private Sector Bank', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'ICICI Bank Ltd', symbol: 'ICICIBANK', sector: 'Banking & Financials', industry: 'Private Sector Bank', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'State Bank of India', symbol: 'SBIN', sector: 'Banking & Financials', industry: 'Public Sector Bank', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Kotak Mahindra Bank Ltd', symbol: 'KOTAKBANK', sector: 'Banking & Financials', industry: 'Private Sector Bank', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Axis Bank Ltd', symbol: 'AXISBANK', sector: 'Banking & Financials', industry: 'Private Sector Bank', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Bajaj Finance Ltd', symbol: 'BAJFINANCE', sector: 'Banking & Financials', industry: 'NBFC & Consumer Lending', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Bajaj Finserv Ltd', symbol: 'BAJAJFINSV', sector: 'Banking & Financials', industry: 'Financial Services & Insurance', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Central Depository Services Ltd', symbol: 'CDSL', sector: 'Banking & Financials', industry: 'Capital Markets & Depository', popular: true, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'BSE Limited', symbol: 'BSE', sector: 'Banking & Financials', industry: 'Stock Exchange', popular: true, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'Jio Financial Services Ltd', symbol: 'JIOFIN', sector: 'Banking & Financials', industry: 'FinTech & NBFC', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Poonawalla Fincorp Ltd', symbol: 'POONAWALLA', sector: 'Banking & Financials', industry: 'NBFC', popular: false, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },

  // IT & Technology
  { name: 'Tata Consultancy Services Ltd', symbol: 'TCS', sector: 'Information Technology', industry: 'IT Services & Consulting', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Infosys Ltd', symbol: 'INFY', sector: 'Information Technology', industry: 'IT Services & Consulting', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'HCL Technologies Ltd', symbol: 'HCLTECH', sector: 'Information Technology', industry: 'IT & Engineering Services', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Wipro Ltd', symbol: 'WIPRO', sector: 'Information Technology', industry: 'IT Services', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Tech Mahindra Ltd', symbol: 'TECHM', sector: 'Information Technology', industry: 'Telecom IT & Enterprise Services', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'LTIMindtree Ltd', symbol: 'LTIM', sector: 'Information Technology', industry: 'Digital IT & Cloud', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Persistent Systems Ltd', symbol: 'PERSISTENT', sector: 'Information Technology', industry: 'Software & Product Engineering', popular: true, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'Tata Elxsi Ltd', symbol: 'TATAELXSI', sector: 'Information Technology', industry: 'Design & ER&D', popular: true, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'KPIT Technologies Ltd', symbol: 'KPITTECH', sector: 'Information Technology', industry: 'Automotive Software & Mobility', popular: true, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'Zomato Ltd / Eternal', symbol: 'ZOMATO', sector: 'New Age Tech', industry: 'Quick Commerce & Food Delivery', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Swiggy Ltd', symbol: 'SWIGGY', sector: 'New Age Tech', industry: 'Food Delivery & Instamart', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'One97 Communications (Paytm)', symbol: 'PAYTM', sector: 'New Age Tech', industry: 'FinTech & Digital Payments', popular: true, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'FSN E-Commerce (Nykaa)', symbol: 'NYKAA', sector: 'New Age Tech', industry: 'Beauty & Fashion E-Commerce', popular: false, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },

  // Automobiles & Mobility
  { name: 'Tata Motors Ltd', symbol: 'TATAMOTORS', sector: 'Automotive', industry: 'EVs, Commercial & Luxury (JLR)', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Mahindra & Mahindra Ltd', symbol: 'M&M', sector: 'Automotive', industry: 'SUVs, Tractors & Farm Equipment', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Maruti Suzuki India Ltd', symbol: 'MARUTI', sector: 'Automotive', industry: 'Passenger Vehicles', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Bajaj Auto Ltd', symbol: 'BAJAJ-AUTO', sector: 'Automotive', industry: '2-Wheelers & 3-Wheelers', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Hero MotoCorp Ltd', symbol: 'HEROMOTOCO', sector: 'Automotive', industry: 'Motorcycles & Scooters', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Eicher Motors Ltd', symbol: 'EICHERMOT', sector: 'Automotive', industry: 'Royal Enfield & Commercial', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'TVS Motor Company Ltd', symbol: 'TVSMOTOR', sector: 'Automotive', industry: '2-Wheelers & 3-Wheelers', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Samvardhana Motherson International', symbol: 'MOTHERSON', sector: 'Automotive', industry: 'Auto Ancillary & Wiring', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Sona BLW Precision Forgings', symbol: 'SONACOMS', sector: 'Automotive', industry: 'EV Drivetrains & Gears', popular: false, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },

  // Retail, Consumer Discretionary & Lifestyle
  { name: 'Trent Ltd', symbol: 'TRENT', sector: 'Retail', industry: 'Fast Fashion (Zudio & Westside)', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Titan Company Ltd', symbol: 'TITAN', sector: 'Consumer Discretionary', industry: 'Jewellery (Tanishq), Watches & EyeCare', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Asian Paints Ltd', symbol: 'ASIANPAINT', sector: 'Consumer Discretionary', industry: 'Decorative Paints & Home Decor', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Berger Paints India Ltd', symbol: 'BERGEPAINT', sector: 'Consumer Discretionary', industry: 'Paints & Coatings', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Avenue Supermarts Ltd (DMart)', symbol: 'DMART', sector: 'Retail', industry: 'Value Grocery & Hypermarkets', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Devyani International Ltd', symbol: 'DEVYANI', sector: 'Consumer Discretionary', industry: 'QSR (KFC, Pizza Hut, Costa)', popular: false, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'Jubilant FoodWorks Ltd', symbol: 'JUBLFOOD', sector: 'Consumer Discretionary', industry: 'QSR (Domino\'s, Popeyes)', popular: true, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'Kalyan Jewellers India Ltd', symbol: 'KALYANKJIL', sector: 'Consumer Discretionary', industry: 'Jewellery Retailing', popular: true, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },

  // Energy, Conglomerates & Oil/Gas
  { name: 'Reliance Industries Ltd', symbol: 'RELIANCE', sector: 'Energy & Conglomerate', industry: 'Oil-to-Chemicals, Jio & Retail', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Oil & Natural Gas Corp Ltd', symbol: 'ONGC', sector: 'Energy', industry: 'Oil & Gas Exploration', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'NTPC Ltd', symbol: 'NTPC', sector: 'Energy & Power', industry: 'Power Generation & Renewables', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Power Grid Corporation of India', symbol: 'POWERGRID', sector: 'Energy & Power', industry: 'Electricity Transmission', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Coal India Ltd', symbol: 'COALINDIA', sector: 'Mining & Energy', industry: 'Coal Mining & Utilities', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Tata Power Company Ltd', symbol: 'TATAPOWER', sector: 'Energy & Power', industry: 'Renewables, EV Charging & Power', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Adani Green Energy Ltd', symbol: 'ADANIGREEN', sector: 'Energy & Power', industry: 'Solar & Wind Energy', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Adani Ports & SEZ Ltd', symbol: 'ADANIPORTS', sector: 'Infrastructure', industry: 'Ports & Logistics', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },

  // Capital Goods, Defense & Infrastructure
  { name: 'Larsen & Toubro Ltd', symbol: 'LT', sector: 'Capital Goods & Infra', industry: 'Engineering, Procurement & Construction', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Hindustan Aeronautics Ltd', symbol: 'HAL', sector: 'Defense & Aerospace', industry: 'Fighter Jets, Helicopters & Avionics', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Bharat Electronics Ltd', symbol: 'BEL', sector: 'Defense & Electronics', industry: 'Radars, Defense Systems & Avionics', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Mazagon Dock Shipbuilders', symbol: 'MAZDOCK', sector: 'Defense & Shipbuilding', industry: 'Submarines & Warships', popular: true, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'Siemens Ltd', symbol: 'SIEMENS', sector: 'Capital Goods', industry: 'Industrial Automation & Electrification', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'ABB India Ltd', symbol: 'ABB', sector: 'Capital Goods', industry: 'Robotics, Automation & Power', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'BHEL', symbol: 'BHEL', sector: 'Capital Goods', industry: 'Heavy Electrical Equipment', popular: true, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'Polycab India Ltd', symbol: 'POLYCAB', sector: 'Capital Goods', industry: 'Wires, Cables & Fast Moving Electricals', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },

  // Healthcare & Pharmaceuticals
  { name: 'Sun Pharmaceutical Industries Ltd', symbol: 'SUNPHARMA', sector: 'Healthcare & Pharma', industry: 'Specialty Generics & Formulations', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Dr. Reddy\'s Laboratories Ltd', symbol: 'DRREDDY', sector: 'Healthcare & Pharma', industry: 'Generics, Biosimilars & APIs', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Cipla Ltd', symbol: 'CIPLA', sector: 'Healthcare & Pharma', industry: 'Respiratory & Formulation Medicines', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Divi\'s Laboratories Ltd', symbol: 'DIVISLAB', sector: 'Healthcare & Pharma', industry: 'Custom Synthesis & Active Pharma Ingredients', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Apollo Hospitals Enterprise Ltd', symbol: 'APOLLOHOSP', sector: 'Healthcare & Pharma', industry: 'Hospitals, Pharmacies & 24/7 Digital', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Mankind Pharma Ltd', symbol: 'MANKIND', sector: 'Healthcare & Pharma', industry: 'Domestic Formulations & OTC (Manforce, PregaNews)', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Max Healthcare Institute Ltd', symbol: 'MAXHEALTH', sector: 'Healthcare & Pharma', industry: 'Super Specialty Hospital Network', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },

  // Metals & Mining
  { name: 'Tata Steel Ltd', symbol: 'TATASTEEL', sector: 'Metals & Mining', industry: 'Steel Manufacturing', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'JSW Steel Ltd', symbol: 'JSWSTEEL', sector: 'Metals & Mining', industry: 'Steel Manufacturing', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Hindalco Industries Ltd', symbol: 'HINDALCO', sector: 'Metals & Mining', industry: 'Aluminium (Novelis) & Copper', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Vedanta Ltd', symbol: 'VEDL', sector: 'Metals & Mining', industry: 'Diversified Natural Resources', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },

  // Telecom & Media
  { name: 'Bharti Airtel Ltd', symbol: 'BHARTIARTL', sector: 'Telecommunications', industry: '5G Telecom, Airtel Africa & Homes', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Vodafone Idea Ltd', symbol: 'IDEA', sector: 'Telecommunications', industry: 'Cellular Mobile Services', popular: false, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'Indus Towers Ltd', symbol: 'INDUSTOWER', sector: 'Telecommunications', industry: 'Passive Telecom Infrastructure', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },

  // Chemicals & Specialty
  { name: 'Pidilite Industries Ltd', symbol: 'PIDILITIND', sector: 'Chemicals', industry: 'Adhesives (Fevicol), Sealants (M-Seal)', popular: true, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'SRF Ltd', symbol: 'SRF', sector: 'Chemicals', industry: 'Fluorochemicals & Packaging Films', popular: false, marketCap: 'Large Cap', exchange: 'NSE/BSE' },
  { name: 'Gujarat Fluorochemicals Ltd', symbol: 'FLUOROCHEM', sector: 'Chemicals', industry: 'Fluoropolymers & Specialty Chemicals', popular: false, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },
  { name: 'Deepak Nitrite Ltd', symbol: 'DEEPAKNTR', sector: 'Chemicals', industry: 'Phenolics & Basic Chemicals', popular: false, marketCap: 'Mid Cap', exchange: 'NSE/BSE' },

  // Logistics & Transportation
  { name: 'VRL Logistics Ltd', symbol: 'VRLLOG', sector: 'Logistics', industry: 'Goods Transport & Parcel Delivery', popular: true, marketCap: 'Small Cap', exchange: 'NSE/BSE' },
];

export const SECTOR_FILTERS = [
  'All',
  'FMCG',
  'Banking & Financials',
  'Information Technology',
  'Automotive',
  'Energy & Power',
  'Capital Goods & Infra',
  'Healthcare & Pharma',
  'Defense & Aerospace',
  'Retail',
  'Chemicals',
  'Metals & Mining',
  'New Age Tech',
  'Logistics',
];
