export interface StockCatalogMeta {
  symbol: string;
  companyName: string;
  sector: string;
  industry: string;
}

/**
 * Curated metadata mapping (Company Name, Sector, Industry) for prominent Indian NSE stocks.
 * Contains zero price or financial figures; live prices and full ~2,000+ NSE universe come from NSE Bhavcopy.
 */
export const STOCK_CATALOG_META: Record<string, StockCatalogMeta> = {
  RELIANCE: { symbol: 'RELIANCE', companyName: 'Reliance Industries Ltd', sector: 'Energy', industry: 'Oil, Gas & Petrochemicals' },
  TCS: { symbol: 'TCS', companyName: 'Tata Consultancy Services Ltd', sector: 'Information Technology', industry: 'IT Services & Consulting' },
  HDFCBANK: { symbol: 'HDFCBANK', companyName: 'HDFC Bank Ltd', sector: 'Financial Services', industry: 'Private Sector Bank' },
  BHARTIARTL: { symbol: 'BHARTIARTL', companyName: 'Bharti Airtel Ltd', sector: 'Telecommunication', industry: 'Telecom Services' },
  ICICIBANK: { symbol: 'ICICIBANK', companyName: 'ICICI Bank Ltd', sector: 'Financial Services', industry: 'Private Sector Bank' },
  SBIN: { symbol: 'SBIN', companyName: 'State Bank of India', sector: 'Financial Services', industry: 'Public Sector Bank' },
  INFY: { symbol: 'INFY', companyName: 'Infosys Ltd', sector: 'Information Technology', industry: 'IT Services & Consulting' },
  LICI: { symbol: 'LICI', companyName: 'Life Insurance Corporation of India', sector: 'Financial Services', industry: 'Life Insurance' },
  HINDUNILVR: { symbol: 'HINDUNILVR', companyName: 'Hindustan Unilever Ltd', sector: 'FMCG', industry: 'Personal & Household Products' },
  ITC: { symbol: 'ITC', companyName: 'ITC Ltd', sector: 'FMCG', industry: 'Diversified FMCG' },
  LT: { symbol: 'LT', companyName: 'Larsen & Toubro Ltd', sector: 'Capital Goods', industry: 'Engineering & Construction' },
  BAJFINANCE: { symbol: 'BAJFINANCE', companyName: 'Bajaj Finance Ltd', sector: 'Financial Services', industry: 'NBFC' },
  HCLTECH: { symbol: 'HCLTECH', companyName: 'HCL Technologies Ltd', sector: 'Information Technology', industry: 'IT Services & Consulting' },
  SUNPHARMA: { symbol: 'SUNPHARMA', companyName: 'Sun Pharmaceutical Industries Ltd', sector: 'Healthcare', industry: 'Pharmaceuticals' },
  MARUTI: { symbol: 'MARUTI', companyName: 'Maruti Suzuki India Ltd', sector: 'Automobile', industry: 'Passenger Vehicles' },
  KOTAKBANK: { symbol: 'KOTAKBANK', companyName: 'Kotak Mahindra Bank Ltd', sector: 'Financial Services', industry: 'Private Sector Bank' },
  AXISBANK: { symbol: 'AXISBANK', companyName: 'Axis Bank Ltd', sector: 'Financial Services', industry: 'Private Sector Bank' },
  ULTRACEMCO: { symbol: 'ULTRACEMCO', companyName: 'UltraTech Cement Ltd', sector: 'Construction Materials', industry: 'Cement' },
  TITAN: { symbol: 'TITAN', companyName: 'Titan Company Ltd', sector: 'Consumer Discretionary', industry: 'Jewellery & Watches' },
  NTPC: { symbol: 'NTPC', companyName: 'NTPC Ltd', sector: 'Utilities', industry: 'Power Generation' },
  ONGC: { symbol: 'ONGC', companyName: 'Oil & Natural Gas Corporation Ltd', sector: 'Energy', industry: 'Oil & Gas Exploration' },
  WIPRO: { symbol: 'WIPRO', companyName: 'Wipro Ltd', sector: 'Information Technology', industry: 'IT Services & Consulting' },
  ADANIENT: { symbol: 'ADANIENT', companyName: 'Adani Enterprises Ltd', sector: 'Diversified', industry: 'Infrastructure & Commodities' },
  ADANIPORTS: { symbol: 'ADANIPORTS', companyName: 'Adani Ports and Special Economic Zone Ltd', sector: 'Logistics', industry: 'Ports & Maritime' },
  ASIANPAINT: { symbol: 'ASIANPAINT', companyName: 'Asian Paints Ltd', sector: 'Consumer Discretionary', industry: 'Paints & Coatings' },
  M_M: { symbol: 'M&M', companyName: 'Mahindra & Mahindra Ltd', sector: 'Automobile', industry: 'Auto & Farm Equipment' },
  'M&M': { symbol: 'M&M', companyName: 'Mahindra & Mahindra Ltd', sector: 'Automobile', industry: 'Auto & Farm Equipment' },
  POWERGRID: { symbol: 'POWERGRID', companyName: 'Power Grid Corporation of India Ltd', sector: 'Utilities', industry: 'Power Transmission' },
  COALINDIA: { symbol: 'COALINDIA', companyName: 'Coal India Ltd', sector: 'Metals & Mining', industry: 'Coal Mining' },
  TATASTEEL: { symbol: 'TATASTEEL', companyName: 'Tata Steel Ltd', sector: 'Metals & Mining', industry: 'Steel' },
  JSWSTEEL: { symbol: 'JSWSTEEL', companyName: 'JSW Steel Ltd', sector: 'Metals & Mining', industry: 'Steel' },
  HINDALCO: { symbol: 'HINDALCO', companyName: 'Hindalco Industries Ltd', sector: 'Metals & Mining', industry: 'Aluminium & Copper' },
  BAJAJFINSV: { symbol: 'BAJAJFINSV', companyName: 'Bajaj Finserv Ltd', sector: 'Financial Services', industry: 'Financial Holding' },
  BAJAJ_AUTO: { symbol: 'BAJAJ-AUTO', companyName: 'Bajaj Auto Ltd', sector: 'Automobile', industry: 'Two & Three Wheelers' },
  'BAJAJ-AUTO': { symbol: 'BAJAJ-AUTO', companyName: 'Bajaj Auto Ltd', sector: 'Automobile', industry: 'Two & Three Wheelers' },
  TECHM: { symbol: 'TECHM', companyName: 'Tech Mahindra Ltd', sector: 'Information Technology', industry: 'IT Services & Consulting' },
  NESTLEIND: { symbol: 'NESTLEIND', companyName: 'Nestle India Ltd', sector: 'FMCG', industry: 'Packaged Foods' },
  DRREDDY: { symbol: 'DRREDDY', companyName: 'Dr. Reddys Laboratories Ltd', sector: 'Healthcare', industry: 'Pharmaceuticals' },
  CIPLA: { symbol: 'CIPLA', companyName: 'Cipla Ltd', sector: 'Healthcare', industry: 'Pharmaceuticals' },
  DIVISLAB: { symbol: 'DIVISLAB', companyName: 'Divis Laboratories Ltd', sector: 'Healthcare', industry: 'Pharmaceuticals & API' },
  GRASIM: { symbol: 'GRASIM', companyName: 'Grasim Industries Ltd', sector: 'Construction Materials', industry: 'Cement & Textiles' },
  INDUSINDBK: { symbol: 'INDUSINDBK', companyName: 'IndusInd Bank Ltd', sector: 'Financial Services', industry: 'Private Sector Bank' },
  TRENT: { symbol: 'TRENT', companyName: 'Trent Ltd', sector: 'Consumer Discretionary', industry: 'Apparel & Retail' },
  BEL: { symbol: 'BEL', companyName: 'Bharat Electronics Ltd', sector: 'Capital Goods', industry: 'Aerospace & Defence' },
  HAL: { symbol: 'HAL', companyName: 'Hindustan Aeronautics Ltd', sector: 'Capital Goods', industry: 'Aerospace & Defence' },
  ZOMATO: { symbol: 'ZOMATO', companyName: 'Zomato Ltd', sector: 'Consumer Services', industry: 'Food Delivery & Quick Commerce' },
  ETERNAL: { symbol: 'ETERNAL', companyName: 'Eternal Ltd (formerly Zomato)', sector: 'Consumer Services', industry: 'Food Delivery & Quick Commerce' },
  DMART: { symbol: 'DMART', companyName: 'Avenue Supermarts Ltd', sector: 'Consumer Discretionary', industry: 'Retail Supermarkets' },
  BPCL: { symbol: 'BPCL', companyName: 'Bharat Petroleum Corporation Ltd', sector: 'Energy', industry: 'Refining & Marketing' },
  IOC: { symbol: 'IOC', companyName: 'Indian Oil Corporation Ltd', sector: 'Energy', industry: 'Refining & Marketing' },
  BRITANNIA: { symbol: 'BRITANNIA', companyName: 'Britannia Industries Ltd', sector: 'FMCG', industry: 'Bakery & Dairy' },
  EICHERMOT: { symbol: 'EICHERMOT', companyName: 'Eicher Motors Ltd', sector: 'Automobile', industry: 'Motorcycles & Commercial Vehicles' },
  HEROMOTOCO: { symbol: 'HEROMOTOCO', companyName: 'Hero MotoCorp Ltd', sector: 'Automobile', industry: 'Two Wheelers' },
  APOLLOHOSP: { symbol: 'APOLLOHOSP', companyName: 'Apollo Hospitals Enterprise Ltd', sector: 'Healthcare', industry: 'Hospitals & Diagnostics' },
  SHRIRAMFIN: { symbol: 'SHRIRAMFIN', companyName: 'Shriram Finance Ltd', sector: 'Financial Services', industry: 'NBFC' },
  SBILIFE: { symbol: 'SBILIFE', companyName: 'SBI Life Insurance Company Ltd', sector: 'Financial Services', industry: 'Life Insurance' },
  HDFCLIFE: { symbol: 'HDFCLIFE', companyName: 'HDFC Life Insurance Company Ltd', sector: 'Financial Services', industry: 'Life Insurance' },
  JIOFIN: { symbol: 'JIOFIN', companyName: 'Jio Financial Services Ltd', sector: 'Financial Services', industry: 'NBFC & Financial Services' },
  TATACONSUM: { symbol: 'TATACONSUM', companyName: 'Tata Consumer Products Ltd', sector: 'FMCG', industry: 'Beverages & Foods' },
  TMPV: { symbol: 'TMPV', companyName: 'Tata Motors Passenger Vehicles Ltd', sector: 'Automobile', industry: 'Passenger Vehicles' },
  TATAMOTORS: { symbol: 'TATAMOTORS', companyName: 'Tata Motors Ltd', sector: 'Automobile', industry: 'Automobiles' },
};

export function resolveStockMeta(symbol: string): StockCatalogMeta {
  const upper = symbol.trim().toUpperCase();
  return (
    STOCK_CATALOG_META[upper] ?? {
      symbol: upper,
      companyName: upper,
      sector: 'Unclassified',
      industry: 'NSE Listed Equity',
    }
  );
}
