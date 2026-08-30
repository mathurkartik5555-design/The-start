export interface StockMeta {
  symbol: string;
  name: string;
  sector: string;
  category: string;
  exchange: string;
}

export const INDIAN_STOCKS_DB: StockMeta[] = [
  { symbol: 'ITC', name: 'ITC Limited', sector: 'FMCG & Cigarettes', category: 'Large Cap', exchange: 'NSE' },
  { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Energy & Retail', category: 'Large Cap', exchange: 'NSE' },
  { symbol: 'TRENT', name: 'Trent Limited', sector: 'Retail & Fashion', category: 'Large Cap', exchange: 'NSE' },
  { symbol: 'HDFCBANK', name: 'HDFC Bank', sector: 'Banking & Financials', category: 'Large Cap', exchange: 'NSE' },
  { symbol: 'TATAMOTORS', name: 'Tata Motors', sector: 'Automotive & EVs', category: 'Large Cap', exchange: 'NSE' },
  { symbol: 'CDSL', name: 'Central Depository Services', sector: 'Market Infrastructure', category: 'Mid Cap', exchange: 'NSE' },
  { symbol: 'HAL', name: 'Hindustan Aeronautics', sector: 'Defense & Aerospace', category: 'Large Cap', exchange: 'NSE' },
  { symbol: 'HINDUNILVR', name: 'Hindustan Unilever', sector: 'FMCG', category: 'Large Cap', exchange: 'NSE' },
  { symbol: 'INFY', name: 'Infosys Limited', sector: 'IT Services', category: 'Large Cap', exchange: 'NSE' },
  { symbol: 'TCS', name: 'Tata Consultancy Services', sector: 'IT Services', category: 'Large Cap', exchange: 'NSE' },
];
