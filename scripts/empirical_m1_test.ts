import { 
  formatIndianCurrency, 
  parseDelta, 
  formatMultiplier, 
  formatIndianNumber 
} from '../lib/formatters';
import { POPULAR_INDIAN_STOCKS } from '../lib/stock-database';

let passCount = 0;
let failCount = 0;
const failures: string[] = [];

function assert(condition: boolean, testName: string, actual?: any, expected?: any) {
  if (condition) {
    passCount++;
    console.log(`  ✓ PASS: ${testName}`);
  } else {
    failCount++;
    const msg = `  ✗ FAIL: ${testName} | Actual: ${JSON.stringify(actual)} | Expected: ${JSON.stringify(expected)}`;
    console.error(msg);
    failures.push(msg);
  }
}

console.log('\n======================================================');
console.log('1. STRESS TESTING `lib/formatters.ts`');
console.log('======================================================\n');

console.log('--- formatIndianCurrency ---');

// Standard numeric
assert(formatIndianCurrency(6184000000000) === '₹6,18,400 Cr', 'Raw 6.184T -> ₹6,18,400 Cr', formatIndianCurrency(6184000000000), '₹6,18,400 Cr');
assert(formatIndianCurrency(10000000) === '₹1 Cr', 'Raw 1 Cr -> ₹1 Cr', formatIndianCurrency(10000000), '₹1 Cr');
assert(formatIndianCurrency(450000) === '₹4.50 Lakh', 'Raw 4.5 Lakh -> ₹4.50 Lakh', formatIndianCurrency(450000), '₹4.50 Lakh');
assert(formatIndianCurrency(100000) === '₹1 Lakh', 'Raw 1 Lakh -> ₹1 Lakh', formatIndianCurrency(100000), '₹1 Lakh');
assert(formatIndianCurrency(99999) === '₹99,999', 'Raw 99,999 -> ₹99,999', formatIndianCurrency(99999), '₹99,999');
assert(formatIndianCurrency(5000) === '₹5,000', 'Raw 5,000 -> ₹5,000', formatIndianCurrency(5000), '₹5,000');
assert(formatIndianCurrency(0) === '₹0', 'Raw 0 -> ₹0', formatIndianCurrency(0), '₹0');
assert(formatIndianCurrency(-0) === '₹0', 'Raw -0 -> ₹0', formatIndianCurrency(-0), '₹0');

// Negative numeric
assert(formatIndianCurrency(-50000000) === '-₹5 Cr', 'Negative -5 Cr -> -₹5 Cr', formatIndianCurrency(-50000000), '-₹5 Cr');
assert(formatIndianCurrency(-125000) === '-₹1.25 Lakh', 'Negative -1.25 Lakh -> -₹1.25 Lakh', formatIndianCurrency(-125000), '-₹1.25 Lakh');
assert(formatIndianCurrency(-5000) === '-₹5,000', 'Negative -5000 -> -₹5,000', formatIndianCurrency(-5000), '-₹5,000');

// Decimal amounts
assert(formatIndianCurrency(12345678.9) === '₹1.23 Cr', 'Decimal Cr -> ₹1.23 Cr', formatIndianCurrency(12345678.9), '₹1.23 Cr');
assert(formatIndianCurrency(456789.12) === '₹4.57 Lakh', 'Decimal Lakh -> ₹4.57 Lakh', formatIndianCurrency(456789.12), '₹4.57 Lakh');

// Options: showSymbol, fallback, maxDecimals
assert(formatIndianCurrency(10000000, { showSymbol: false }) === '1 Cr', 'showSymbol: false -> 1 Cr', formatIndianCurrency(10000000, { showSymbol: false }), '1 Cr');
assert(formatIndianCurrency(-10000000, { showSymbol: false }) === '-1 Cr', 'showSymbol: false with negative -> -1 Cr', formatIndianCurrency(-10000000, { showSymbol: false }), '-1 Cr');
assert(formatIndianCurrency(null, { fallback: 'TBD' }) === 'TBD', 'null with custom fallback -> TBD', formatIndianCurrency(null, { fallback: 'TBD' }), 'TBD');
assert(formatIndianCurrency(undefined, { fallback: '—' }) === '—', 'undefined with fallback -> —', formatIndianCurrency(undefined, { fallback: '—' }), '—');
assert(formatIndianCurrency('', { fallback: 'Empty' }) === 'Empty', 'empty string with fallback -> Empty', formatIndianCurrency('', { fallback: 'Empty' }), 'Empty');
assert(formatIndianCurrency(12345678, { maxDecimals: 4 }) === '₹1.2346 Cr', 'maxDecimals: 4 -> ₹1.2346 Cr', formatIndianCurrency(12345678, { maxDecimals: 4 }), '₹1.2346 Cr');
assert(formatIndianCurrency(12345678, { maxDecimals: 0 }) === '₹1 Cr', 'maxDecimals: 0 -> ₹1 Cr', formatIndianCurrency(12345678, { maxDecimals: 0 }), '₹1 Cr');

// Pre-formatted string inputs
assert(formatIndianCurrency('₹ 6,18,400 Cr') === '₹6,18,400 Cr', 'Pre-formatted "₹ 6,18,400 Cr"', formatIndianCurrency('₹ 6,18,400 Cr'), '₹6,18,400 Cr');
assert(formatIndianCurrency('6,18,400 Cr') === '₹6,18,400 Cr', 'Pre-formatted "6,18,400 Cr"', formatIndianCurrency('6,18,400 Cr'), '₹6,18,400 Cr');
assert(formatIndianCurrency('45.2 Lakh') === '₹45.2 Lakh', 'Pre-formatted "45.2 Lakh"', formatIndianCurrency('45.2 Lakh'), '₹45.2 Lakh');
assert(formatIndianCurrency('₹45.2 Lakh') === '₹45.2 Lakh', 'Pre-formatted "₹45.2 Lakh"', formatIndianCurrency('₹45.2 Lakh'), '₹45.2 Lakh');
assert(formatIndianCurrency('12.5 crore') === '₹12.5 crore', 'Pre-formatted "12.5 crore"', formatIndianCurrency('12.5 crore'), '₹12.5 crore');
assert(formatIndianCurrency('₹ 12.5 crore', { showSymbol: false }) === '12.5 crore', 'Pre-formatted with showSymbol: false', formatIndianCurrency('₹ 12.5 crore', { showSymbol: false }), '12.5 crore');

// Malformed / extreme strings
assert(formatIndianCurrency('N/A') === 'N/A', '"N/A" returns "N/A"', formatIndianCurrency('N/A'), 'N/A');
assert(formatIndianCurrency('NaN') === 'NaN', '"NaN" string returns "NaN"', formatIndianCurrency('NaN'), 'NaN');
assert(formatIndianCurrency('   ') === 'N/A', 'Whitespace string returns fallback "N/A"', formatIndianCurrency('   '), 'N/A');
assert(formatIndianCurrency(NaN) === 'NaN', 'Numeric NaN returns "NaN"', formatIndianCurrency(NaN), 'NaN');


console.log('\n--- parseDelta ---');

// Number inputs
const d1 = parseDelta(7.8);
assert(d1.isPositive && !d1.isNegative && !d1.isNeutral && d1.text === '+7.80%', 'Number 7.8 -> +7.80%', d1);

const d2 = parseDelta(-3.2);
assert(!d2.isPositive && d2.isNegative && !d2.isNeutral && d2.text === '-3.20%', 'Number -3.2 -> -3.20%', d2);

const d3 = parseDelta(0);
assert(!d3.isPositive && !d3.isNegative && d3.isNeutral && d3.text === '0.00%', 'Number 0 -> 0.00%', d3);

// String positive inputs
const d4 = parseDelta('+7.8%');
assert(d4.isPositive && !d4.isNegative && !d4.isNeutral && d4.text === '+7.8%', 'String "+7.8%" -> isPositive', d4);

const d5 = parseDelta('7.8%');
assert(d5.isPositive && !d5.isNegative && !d5.isNeutral && d5.text === '+7.8%', 'String "7.8%" -> isPositive, adds +', d5);

const d6 = parseDelta('+14.2% YoY');
assert(d6.isPositive && !d6.isNegative && !d6.isNeutral && d6.text === '+14.2% YoY', 'String "+14.2% YoY"', d6);

const d7 = parseDelta('14.2% YoY');
assert(d7.isPositive && !d7.isNegative && !d7.isNeutral && d7.text === '+14.2% YoY', 'String "14.2% YoY" adds +', d7);

// String negative inputs
const d8 = parseDelta('-3.2%');
assert(!d8.isPositive && d8.isNegative && !d8.isNeutral && d8.text === '-3.2%', 'String "-3.2%"', d8);

const d9 = parseDelta('(1.5%)');
assert(!d9.isPositive && d9.isNegative && !d9.isNeutral && d9.text === '-1.5%', 'String "(1.5%)" -> "-1.5%"', d9);

const d10 = parseDelta('(14.2%) YoY');
assert(!d10.isPositive && d10.isNegative && !d10.isNeutral, 'String "(14.2%) YoY" -> isNegative', d10);

const d11 = parseDelta('-14.2% YoY');
assert(!d11.isPositive && d11.isNegative && !d11.isNeutral && d11.text === '-14.2% YoY', 'String "-14.2% YoY"', d11);

// Neutral / Edge cases
const d12 = parseDelta('0.0%');
assert(!d12.isPositive && !d12.isNegative && d12.isNeutral, 'String "0.0%" isNeutral', d12);

const d13 = parseDelta('0%');
assert(!d13.isPositive && !d13.isNegative && d13.isNeutral, 'String "0%" isNeutral', d13);

const d14 = parseDelta(null);
assert(!d14.isPositive && !d14.isNegative && d14.isNeutral && d14.text === '—', 'null isNeutral with —', d14);

const d15 = parseDelta(undefined);
assert(!d15.isPositive && !d15.isNegative && d15.isNeutral && d15.text === '—', 'undefined isNeutral with —', d15);

const d16 = parseDelta('');
assert(!d16.isPositive && !d16.isNegative && d16.isNeutral && d16.text === '—', '"" isNeutral with —', d16);

const d17 = parseDelta('—');
assert(!d17.isPositive && !d17.isNegative && d17.isNeutral && d17.text === '—', '"—" isNeutral with —', d17);

const d18 = parseDelta('N/A');
assert(!d18.isPositive && !d18.isNegative && d18.isNeutral && d18.text === '—', '"N/A" isNeutral with —', d18);

const d19 = parseDelta('nil');
assert(!d19.isPositive && !d19.isNegative && d19.isNeutral && d19.text === '—', '"nil" isNeutral with —', d19);

const d20 = parseDelta('flat');
assert(!d20.isPositive && !d20.isNegative && d20.isNeutral && d20.text === 'flat', '"flat" isNeutral with "flat"', d20);


console.log('\n--- formatMultiplier ---');

assert(formatMultiplier(28.4) === '28.4x', 'Number 28.4 -> "28.4x"', formatMultiplier(28.4), '28.4x');
assert(formatMultiplier('28.4') === '28.4x', 'String "28.4" -> "28.4x"', formatMultiplier('28.4'), '28.4x');
assert(formatMultiplier('28.4x') === '28.4x', 'String "28.4x" -> "28.4x"', formatMultiplier('28.4x'), '28.4x');
assert(formatMultiplier('28.4X') === '28.4X', 'String "28.4X" -> "28.4X"', formatMultiplier('28.4X'), '28.4X');
assert(formatMultiplier(0) === '0.0x', 'Number 0 -> "0.0x"', formatMultiplier(0), '0.0x');
assert(formatMultiplier(-5.2) === '-5.2x', 'Number -5.2 -> "-5.2x"', formatMultiplier(-5.2), '-5.2x');
assert(formatMultiplier(null) === '—', 'null -> "—"', formatMultiplier(null), '—');
assert(formatMultiplier(undefined) === '—', 'undefined -> "—"', formatMultiplier(undefined), '—');
assert(formatMultiplier('') === '—', '"" -> "—"', formatMultiplier(''), '—');
assert(formatMultiplier('—') === '—', '"—" -> "—"', formatMultiplier('—'), '—');
assert(formatMultiplier('N/A') === '—', '"N/A" -> "—"', formatMultiplier('N/A'), '—');


console.log('\n--- formatIndianNumber ---');

assert(formatIndianNumber(12345678) === '1,23,45,678', 'Number 12345678 -> "1,23,45,678"', formatIndianNumber(12345678), '1,23,45,678');
assert(formatIndianNumber('12345678') === '1,23,45,678', 'String "12345678" -> "1,23,45,678"', formatIndianNumber('12345678'), '1,23,45,678');
assert(formatIndianNumber('1,23,45,678') === '1,23,45,678', 'Already grouped -> "1,23,45,678"', formatIndianNumber('1,23,45,678'), '1,23,45,678');
assert(formatIndianNumber(0) === '0', 'Number 0 -> "0"', formatIndianNumber(0), '0');
assert(formatIndianNumber(-1234567) === '-12,34,567', 'Number -1234567 -> "-12,34,567"', formatIndianNumber(-1234567), '-12,34,567');
assert(formatIndianNumber(null) === '—', 'null -> "—"', formatIndianNumber(null), '—');
assert(formatIndianNumber(undefined) === '—', 'undefined -> "—"', formatIndianNumber(undefined), '—');
assert(formatIndianNumber('') === '—', '"" -> "—"', formatIndianNumber(''), '—');


console.log('\n======================================================');
console.log('2. STRESS TESTING COMMAND PALETTE FILTERING & LOGIC');
console.log('======================================================\n');

function buildPaletteActions(query: string, currentTicker = 'ITC') {
  const q = query.trim().toLowerCase();
  const actions: any[] = [];

  const workspaceTabs = [
    { id: 'snapshot', title: 'Executive Snapshot', subtitle: 'Key thesis, solvency, and touchpoints' },
    { id: 'financials', title: 'Financials & Valuation', subtitle: 'Balance sheet, margins, and multiples' },
    { id: 'business', title: 'Business & Moats', subtitle: 'Revenue mix, customer segments, and advantages' },
    { id: 'governance', title: 'Governance & Risks', subtitle: 'Capex outlook, vulnerabilities, and macro' },
    { id: 'research', title: 'AI Research Terminal', subtitle: 'Grounded NSE/BSE filing inquiries & Q&A' },
  ];

  workspaceTabs.forEach((tab) => {
    if (!q || tab.title.toLowerCase().includes(q) || tab.subtitle.toLowerCase().includes(q) || 'tab'.includes(q) || 'workspace'.includes(q)) {
      actions.push({
        id: `tab-${tab.id}`,
        category: 'Workspace Tabs',
        title: `Jump to ${tab.title}`,
      });
    }
  });

  const tools = [
    { id: 'tool-copilot', title: `Ask AI Copilot (${currentTicker})`, subtitle: 'Contextual research' },
    { id: 'tool-watchlist', title: 'Open Watchlist', subtitle: 'Manage tracked tickers' },
    { id: 'tool-compare', title: 'Compare Direct Peers', subtitle: 'Benchmarking' },
    { id: 'tool-pdf', title: 'Export Institutional PDF', subtitle: 'Printable dossier' },
    { id: 'tool-markdown', title: 'Copy Markdown Report', subtitle: 'Clipboard export' },
    { id: 'tool-glossary', title: 'Financial Terminology Glossary', subtitle: 'Definitions' },
  ];

  tools.forEach((tool) => {
    if (!q || tool.title.toLowerCase().includes(q) || tool.subtitle.toLowerCase().includes(q)) {
      actions.push({
        id: tool.id,
        category: 'Actions & Tools',
        title: tool.title,
      });
    }
  });

  const matchingStocks = POPULAR_INDIAN_STOCKS.filter((stock) => {
    if (!q) return stock.popular;
    return (
      stock.symbol.toLowerCase().includes(q) ||
      stock.name.toLowerCase().includes(q) ||
      stock.sector.toLowerCase().includes(q) ||
      stock.industry.toLowerCase().includes(q)
    );
  });

  matchingStocks.slice(0, q ? 15 : 8).forEach((stock) => {
    actions.push({
      id: `stock-${stock.symbol}`,
      category: 'Equities',
      title: `${stock.name} (${stock.symbol})`,
    });
  });

  if (q && !POPULAR_INDIAN_STOCKS.some((s) => s.symbol.toLowerCase() === q)) {
    actions.unshift({
      id: `stock-custom-${q.toUpperCase()}`,
      category: 'Equities',
      title: `Search & Audit "${q.toUpperCase()}"`,
    });
  }

  return actions;
}

// Test empty query
const emptyActions = buildPaletteActions('');
assert(emptyActions.length > 10, 'Empty query returns tab navigation, tools, and popular stocks', emptyActions.length);
assert(emptyActions.some(a => a.category === 'Workspace Tabs'), 'Contains Workspace Tabs category');
assert(emptyActions.some(a => a.category === 'Actions & Tools'), 'Contains Actions & Tools category');
assert(emptyActions.some(a => a.category === 'Equities'), 'Contains Equities category');

// Test stock search by ticker
const tcsActions = buildPaletteActions('TCS');
assert(tcsActions.some(a => a.id === 'stock-TCS'), 'Query "TCS" matches stock-TCS');

// Test stock search by name
const relActions = buildPaletteActions('Reliance');
assert(relActions.some(a => a.id === 'stock-RELIANCE'), 'Query "Reliance" matches stock-RELIANCE');

// Test sector search
const bankActions = buildPaletteActions('Banking');
assert(bankActions.some(a => a.id.includes('stock-HDFCBANK') || a.id.includes('stock-ICICIBANK') || a.id.includes('stock-SBIN')), 'Query "Banking" matches Indian banks');

// Test custom unlisted ticker
const customActions = buildPaletteActions('ZOMATO_NEW_CORP');
assert(customActions[0].id === 'stock-custom-ZOMATO_NEW_CORP', 'Unlisted ticker creates LIVE search action at index 0');

// Test regex special characters query
const regexSpecialActions = buildPaletteActions('.*+?^${}()|[]\\');
assert(regexSpecialActions.length > 0 && regexSpecialActions[0].id.includes('stock-custom'), 'Regex special characters in query do not crash search');

// Test script tag query
const scriptActions = buildPaletteActions('<script>alert("XSS")</script>');
assert(scriptActions.length > 0 && scriptActions[0].id.includes('stock-custom'), 'HTML script tags in query do not crash search');

// Test extremely long query (10,000 chars)
const longQuery = 'A'.repeat(10000);
const longActions = buildPaletteActions(longQuery);
assert(longActions.length === 1 && longActions[0].category === 'Equities', '10,000 char query handled safely without crash');


console.log('\n======================================================');
console.log('3. SUMMARY OF TEST RESULTS');
console.log('======================================================\n');
console.log(`Total tests run: ${passCount + failCount}`);
console.log(`Passed: ${passCount}`);
console.log(`Failed: ${failCount}`);

if (failCount > 0) {
  console.log('\nFailed Test Details:');
  failures.forEach(f => console.log(f));
  process.exit(1);
} else {
  console.log('\nAll tests PASSED successfully!');
  process.exit(0);
}
