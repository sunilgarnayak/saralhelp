// Builds data/finance/universe.v1.json: Nifty 500 (NSE official CSV) + major global equities + indices + ETFs.
// Run: node agent/finance/build-universe.mjs (defaults output to data/finance/universe.v1.json).
import fs from 'node:fs';
import path from 'node:path';

export const NSE_LIST_URL = 'https://archives.nseindia.com/content/indices/ind_nifty500list.csv';

export const GLOBAL_EQUITIES = [
  ['AAPL', 'Apple Inc.', 'NASDAQ', ['Apple']],
  ['MSFT', 'Microsoft Corporation', 'NASDAQ', ['Microsoft']],
  ['GOOGL', 'Alphabet Inc. Class A', 'NASDAQ', ['Google', 'Alphabet']],
  ['AMZN', 'Amazon.com Inc.', 'NASDAQ', ['Amazon']],
  ['NVDA', 'NVIDIA Corporation', 'NASDAQ', ['Nvidia', 'NVIDIA']],
  ['META', 'Meta Platforms Inc.', 'NASDAQ', ['Meta', 'Facebook']],
  ['TSLA', 'Tesla Inc.', 'NASDAQ', ['Tesla']],
  ['BRK-B', 'Berkshire Hathaway Inc. Class B', 'NYSE', ['Berkshire Hathaway', 'Berkshire']],
  ['JPM', 'JPMorgan Chase & Co.', 'NYSE', ['JPMorgan', 'JP Morgan']],
  ['V', 'Visa Inc.', 'NYSE', ['Visa']],
  ['JNJ', 'Johnson & Johnson', 'NYSE', []],
  ['WMT', 'Walmart Inc.', 'NYSE', ['Walmart']],
  ['MA', 'Mastercard Incorporated', 'NYSE', ['Mastercard']],
  ['XOM', 'Exxon Mobil Corporation', 'NYSE', ['Exxon', 'ExxonMobil']],
  ['UNH', 'UnitedHealth Group Incorporated', 'NYSE', []],
  ['PG', 'Procter & Gamble Company', 'NYSE', ['Procter & Gamble', 'P&G']],
  ['HD', 'Home Depot Inc.', 'NYSE', ['Home Depot']],
  ['CVX', 'Chevron Corporation', 'NYSE', ['Chevron']],
  ['MRK', 'Merck & Co. Inc.', 'NYSE', ['Merck']],
  ['ABBV', 'AbbVie Inc.', 'NYSE', []],
  ['KO', 'Coca-Cola Company', 'NYSE', ['Coca-Cola', 'Coca Cola']],
  ['PEP', 'PepsiCo Inc.', 'NASDAQ', ['Pepsi', 'PepsiCo']],
  ['COST', 'Costco Wholesale Corporation', 'NASDAQ', ['Costco']],
  ['AVGO', 'Broadcom Inc.', 'NASDAQ', ['Broadcom']],
  ['LLY', 'Eli Lilly and Company', 'NYSE', ['Eli Lilly']],
  ['ORCL', 'Oracle Corporation', 'NYSE', ['Oracle']],
  ['CRM', 'Salesforce Inc.', 'NYSE', ['Salesforce']],
  ['ADBE', 'Adobe Inc.', 'NASDAQ', ['Adobe']],
  ['NFLX', 'Netflix Inc.', 'NASDAQ', ['Netflix']],
  ['AMD', 'Advanced Micro Devices Inc.', 'NASDAQ', ['AMD']],
  ['INTC', 'Intel Corporation', 'NASDAQ', ['Intel']],
  ['CSCO', 'Cisco Systems Inc.', 'NASDAQ', ['Cisco']],
  ['QCOM', 'Qualcomm Incorporated', 'NASDAQ', ['Qualcomm']],
  ['TXN', 'Texas Instruments Incorporated', 'NASDAQ', ['Texas Instruments']],
  ['IBM', 'International Business Machines Corporation', 'NYSE', ['IBM']],
  ['BAC', 'Bank of America Corporation', 'NYSE', ['Bank of America']],
  ['WFC', 'Wells Fargo & Company', 'NYSE', ['Wells Fargo']],
  ['GS', 'Goldman Sachs Group Inc.', 'NYSE', ['Goldman Sachs']],
  ['MS', 'Morgan Stanley', 'NYSE', []],
  ['C', 'Citigroup Inc.', 'NYSE', ['Citigroup', 'Citi']],
  ['AXP', 'American Express Company', 'NYSE', ['American Express', 'Amex']],
  ['DIS', 'Walt Disney Company', 'NYSE', ['Disney']],
  ['CMCSA', 'Comcast Corporation', 'NASDAQ', ['Comcast']],
  ['T', 'AT&T Inc.', 'NYSE', ['AT&T']],
  ['VZ', 'Verizon Communications Inc.', 'NYSE', ['Verizon']],
  ['PFE', 'Pfizer Inc.', 'NYSE', ['Pfizer']],
  ['TMO', 'Thermo Fisher Scientific Inc.', 'NYSE', []],
  ['ABT', 'Abbott Laboratories', 'NYSE', ['Abbott']],
  ['NKE', 'NIKE Inc.', 'NYSE', ['Nike']],
  ['MCD', "McDonald's Corporation", 'NYSE', ["McDonald's", 'McDonalds']],
  ['SBUX', 'Starbucks Corporation', 'NASDAQ', ['Starbucks']],
  ['BA', 'Boeing Company', 'NYSE', ['Boeing']],
  ['CAT', 'Caterpillar Inc.', 'NYSE', ['Caterpillar']],
  ['GE', 'GE Aerospace', 'NYSE', ['General Electric']],
  ['HON', 'Honeywell International Inc.', 'NASDAQ', ['Honeywell']],
  ['UPS', 'United Parcel Service Inc.', 'NYSE', ['UPS']],
  ['LMT', 'Lockheed Martin Corporation', 'NYSE', ['Lockheed Martin']],
  ['RTX', 'RTX Corporation', 'NYSE', ['Raytheon']],
  ['PLTR', 'Palantir Technologies Inc.', 'NASDAQ', ['Palantir']],
  ['UBER', 'Uber Technologies Inc.', 'NYSE', ['Uber']],
  ['SHOP', 'Shopify Inc.', 'NYSE', ['Shopify']],
  ['TSM', 'Taiwan Semiconductor Manufacturing Company', 'NYSE', ['TSMC', 'Taiwan Semiconductor']],
  ['ASML', 'ASML Holding N.V.', 'NASDAQ', ['ASML']],
  ['SAP', 'SAP SE', 'NYSE', ['SAP']],
  ['SHEL', 'Shell plc', 'NYSE', ['Shell']],
  ['BP', 'BP p.l.c.', 'NYSE', ['BP']],
  ['HSBC', 'HSBC Holdings plc', 'NYSE', ['HSBC']],
];

export const INDICES = [
  ['^NSEI', 'NIFTY 50', 'NSE', 'India', ['Nifty', 'Nifty 50']],
  ['^BSESN', 'BSE Sensex', 'BSE', 'India', ['Sensex', 'BSE Sensex']],
  ['^NSEBANK', 'NIFTY Bank', 'NSE', 'India', ['Bank Nifty', 'BankNifty']],
  ['^CNXIT', 'NIFTY IT', 'NSE', 'India', ['Nifty IT']],
  ['^NSMIDCP', 'NIFTY Next 50', 'NSE', 'India', ['Nifty Next 50']],
  ['^INDIAVIX', 'India VIX', 'NSE', 'India', ['VIX', 'India VIX']],
  ['^GSPC', 'S&P 500', 'Index', 'United States', ['SPX', 'S&P 500']],
  ['^DJI', 'Dow Jones Industrial Average', 'Index', 'United States', ['Dow Jones', 'DJIA']],
  ['^IXIC', 'NASDAQ Composite', 'NASDAQ', 'United States', ['Nasdaq Composite']],
  ['^RUT', 'Russell 2000', 'Index', 'United States', ['Russell 2000']],
  ['^FTSE', 'FTSE 100', 'LSE', 'United Kingdom', ['FTSE 100', 'FTSE']],
  ['^GDAXI', 'DAX', 'XETRA', 'Germany', ['DAX 40', 'DAX']],
  ['^FCHI', 'CAC 40', 'Euronext', 'France', ['CAC 40']],
  ['^STOXX50E', 'EURO STOXX 50', 'Index', 'Europe', ['Euro Stoxx 50']],
  ['^N225', 'Nikkei 225', 'TSE', 'Japan', ['Nikkei', 'Nikkei 225']],
  ['^HSI', 'Hang Seng Index', 'HKEX', 'Hong Kong', ['Hang Seng']],
  ['^KS11', 'KOSPI Composite', 'KRX', 'South Korea', ['KOSPI']],
  ['^AXJO', 'S&P/ASX 200', 'ASX', 'Australia', ['ASX 200']],
];

export const ETFS = [
  ['NIFTYBEES.NS', 'Nippon India Nifty 50 ETF', 'NSE', ['NIFTYBEES', 'Nifty Bees']],
  ['GOLDBEES.NS', 'Nippon India Gold BeES', 'NSE', ['GOLDBEES', 'Gold Bees']],
  ['BANKBEES.NS', 'Nippon India Bank BeES', 'NSE', ['BANKBEES']],
  ['JUNIORBEES.NS', 'Nippon India Nifty Next 50 ETF', 'NSE', ['JUNIORBEES']],
  ['ITBEES.NS', 'Nippon India Nifty IT ETF', 'NSE', ['ITBEES']],
  ['MON100.NS', 'Motilal Oswal Nasdaq 100 ETF', 'NSE', ['MON100']],
  ['SPY', 'SPDR S&P 500 ETF Trust', 'NYSE', ['SPY', 'S&P 500 ETF']],
  ['QQQ', 'Invesco QQQ Trust', 'NASDAQ', ['QQQ', 'Nasdaq 100 ETF']],
  ['VOO', 'Vanguard S&P 500 ETF', 'NYSE', ['VOO']],
  ['GLD', 'SPDR Gold Shares', 'NYSE', ['GLD', 'Gold ETF']],
  ['IWM', 'iShares Russell 2000 ETF', 'NYSE', ['IWM']],
  ['EEM', 'iShares MSCI Emerging Markets ETF', 'NYSE', ['EEM']],
];

// Curated, factual short names / former names people actually type. Keys are NSE tickers.
const NSE_ALIASES = {
  RELIANCE: ['RIL', 'Reliance Industries'], TCS: ['Tata Consultancy Services', 'Tata Consultancy'],
  INFY: ['Infosys'], HDFCBANK: ['HDFC Bank'], ICICIBANK: ['ICICI Bank'], SBIN: ['SBI', 'State Bank of India'],
  LT: ['L&T', 'Larsen & Toubro', 'Larsen and Toubro'], ITC: ['ITC'], BHARTIARTL: ['Airtel', 'Bharti Airtel'],
  AXISBANK: ['Axis Bank'], KOTAKBANK: ['Kotak Mahindra Bank', 'Kotak Bank'], BAJFINANCE: ['Bajaj Finance'],
  HINDUNILVR: ['HUL', 'Hindustan Unilever'], MARUTI: ['Maruti Suzuki'], SUNPHARMA: ['Sun Pharma'],
  TITAN: ['Titan Company'], NTPC: ['NTPC'], ONGC: ['ONGC'], COALINDIA: ['Coal India'],
  TATAMOTORS: ['Tata Motors'], TATASTEEL: ['Tata Steel'], WIPRO: ['Wipro'], HCLTECH: ['HCL Technologies', 'HCL Tech'],
  ADANIENT: ['Adani Enterprises'], ADANIPORTS: ['Adani Ports'], POWERGRID: ['Power Grid'],
  NESTLEIND: ['Nestle India'], ASIANPAINT: ['Asian Paints'], ULTRACEMCO: ['UltraTech Cement'],
  DMART: ['Avenue Supermarts', 'D-Mart'], IRCTC: ['IRCTC'], ETERNAL: ['Zomato'],
  PAYTM: ['One97 Communications', 'Paytm'], 'M&M': ['Mahindra', 'Mahindra & Mahindra'],
  'BAJAJ-AUTO': ['Bajaj Auto'], HEROMOTOCO: ['Hero MotoCorp'], EICHERMOT: ['Eicher Motors'],
  DRREDDY: ["Dr Reddy's", 'Dr Reddys'], CIPLA: ['Cipla'], DIVISLAB: ["Divi's Laboratories"],
  APOLLOHOSP: ['Apollo Hospitals'], BAJAJFINSV: ['Bajaj Finserv'], INDUSINDBK: ['IndusInd Bank'],
  TATACONSUM: ['Tata Consumer'], BRITANNIA: ['Britannia'], GODREJCP: ['Godrej Consumer'],
  PIDILITIND: ['Pidilite'], HAVELLS: ['Havells'], SIEMENS: ['Siemens'], ABB: ['ABB India'],
  TRENT: ['Trent', 'Westside'], ZYDUSLIFE: ['Zydus Lifesciences'], LUPIN: ['Lupin'],
  TORNTPHARM: ['Torrent Pharma'], ALKEM: ['Alkem Laboratories'], MOTHERSON: ['Samvardhana Motherson'],
  BEL: ['Bharat Electronics'], HAL: ['Hindustan Aeronautics'], BDL: ['Bharat Dynamics'],
  MAZDOCK: ['Mazagon Dock'], COCHINSHIP: ['Cochin Shipyard'], IRFC: ['IRFC'], RVNL: ['RVNL'],
  VEDL: ['Vedanta'], JSWSTEEL: ['JSW Steel'], HINDALCO: ['Hindalco'], GRASIM: ['Grasim'],
  SHREECEM: ['Shree Cement'], AMBUJACEM: ['Ambuja Cements'], ACC: ['ACC'], DALBHARAT: ['Dalmia Bharat'],
  INDIGO: ['IndiGo', 'InterGlobe Aviation'], CONCOR: ['Container Corporation'], NAUKRI: ['Info Edge', 'Naukri'],
  POLICYBZR: ['PolicyBazaar', 'PB Fintech'], NYKAA: ['Nykaa', 'FSN E-Commerce'], SWIGGY: ['Swiggy'],
  VBL: ['Varun Beverages'], UNITDSPR: ['United Spirits'], RADICO: ['Radico Khaitan'],
  BERGEPAINT: ['Berger Paints'], JUBLFOOD: ['Jubilant FoodWorks', 'Dominos India'],
};

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(x => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); if (row.some(x => x.trim() !== '')) rows.push(row); }
  return rows;
}

function autoAliases(name, ticker) {
  const out = new Set();
  const clean = name.replace(/\s+(Ltd\.?|Limited|Inc\.?|Incorporated|Corporation|Corp\.?|Company|Co\.?|plc|N\.V\.|SE)\s*$/i, '').trim();
  if (clean && clean.toLowerCase() !== ticker.toLowerCase()) out.add(clean);
  const noPunct = clean.replace(/[&.]/g, ' ').replace(/\s+/g, ' ').trim();
  if (noPunct && noPunct.toLowerCase() !== clean.toLowerCase()) out.add(noPunct);
  if (ticker.includes('&')) out.add(ticker.replace(/&/g, ' and '));
  return [...out];
}

export function buildUniverse(csvText) {
  const rows = parseCsv(csvText);
  const header = rows.shift().map(h => h.trim().toLowerCase());
  const ix = (k) => header.findIndex(h => h.includes(k));
  const iName = ix('company'), iInd = ix('industry'), iSym = ix('symbol'), iIsin = ix('isin');
  const items = [];
  const seen = new Set();
  for (const r of rows) {
    const ticker = (r[iSym] || '').trim().toUpperCase();
    const name = (r[iName] || '').trim();
    if (!ticker || !name) continue;
    const symbol = ticker + '.NS';
    if (seen.has(symbol)) continue;
    seen.add(symbol);
    const aliases = [...new Set([...(NSE_ALIASES[ticker] || []), ...autoAliases(name, ticker)])].filter(a => a && a.toLowerCase() !== ticker.toLowerCase());
    items.push({ symbol, ticker, name, exchange: 'NSE', exchangeLabel: 'NSE', isin: (r[iIsin] || '').trim() || null, type: 'equity', currency: 'INR', industry: (r[iInd] || '').trim() || null, aliases });
  }
  const nseCount = items.length;
  for (const [ticker, name, exchangeLabel, aliases] of GLOBAL_EQUITIES) {
    const symbol = ticker;
    if (seen.has(symbol)) continue;
    seen.add(symbol);
    items.push({ symbol, ticker, name, exchange: exchangeLabel, exchangeLabel, isin: null, type: 'equity', currency: 'USD', industry: null, aliases: aliases.filter(a => a.toLowerCase() !== ticker.toLowerCase()) });
  }
  for (const [symbol, name, exchangeLabel, region, aliases] of INDICES) {
    if (seen.has(symbol)) continue;
    seen.add(symbol);
    const ticker = symbol.replace(/^\^/, '');
    items.push({ symbol, ticker, name, exchange: exchangeLabel, exchangeLabel, isin: null, type: 'index', currency: symbol === '^INDIAVIX' ? 'INR' : (['^NSEI', '^BSESN', '^NSEBANK', '^CNXIT', '^NSMIDCP'].includes(symbol) ? 'INR' : ''), industry: null, aliases: [...new Set([...aliases, ticker])].filter(a => a.toLowerCase() !== ticker.toLowerCase() || true), region });
  }
  for (const [symbol, name, exchangeLabel, aliases] of ETFS) {
    if (seen.has(symbol)) continue;
    seen.add(symbol);
    const ticker = symbol.replace(/\.NS$/, '');
    items.push({ symbol, ticker, name, exchange: exchangeLabel, exchangeLabel, isin: null, type: 'etf', currency: symbol.endsWith('.NS') ? 'INR' : 'USD', industry: null, aliases: aliases.filter(a => a.toLowerCase() !== ticker.toLowerCase()) });
  }
  return { generatedAt: new Date().toISOString(), sources: ['NSE ind_nifty500list.csv (archives.nseindia.com)', 'Curated global large caps, indices and ETFs'], counts: { nse: nseCount, total: items.length }, items };
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('build-universe.mjs')) {
  const outPath = process.argv[2] || 'data/finance/universe.v1.json';
  const r = await fetch(NSE_LIST_URL, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error('NSE list HTTP ' + r.status);
  const u = buildUniverse(await r.text());
  if (u.counts.nse < 450) throw new Error('NSE list suspicious: ' + u.counts.nse);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(u, null, 1) + '\n');
  console.log('wrote', outPath, JSON.stringify(u.counts));
}
