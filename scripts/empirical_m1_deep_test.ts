import { 
  formatIndianCurrency, 
  parseDelta, 
  formatMultiplier, 
  formatIndianNumber 
} from '../lib/formatters';

console.log('--- Deep Edge Case Testing ---');

console.log('1. formatIndianCurrency("-45.2 Lakh"):', JSON.stringify(formatIndianCurrency('-45.2 Lakh')));
console.log('2. formatIndianCurrency("-₹ 45.2 Lakh"):', JSON.stringify(formatIndianCurrency('-₹ 45.2 Lakh')));
console.log('3. formatIndianCurrency("   "):', JSON.stringify(formatIndianCurrency('   ')));
console.log('4. parseDelta("(14.2%) YoY"):', JSON.stringify(parseDelta('(14.2%) YoY')));
console.log('5. parseDelta("(5.4%)"):', JSON.stringify(parseDelta('(5.4%)')));
console.log('6. parseDelta("-(5.4%)"):', JSON.stringify(parseDelta('-(5.4%)')));
console.log('7. formatIndianNumber("   "):', JSON.stringify(formatIndianNumber('   ')));
console.log('8. formatMultiplier("   "):', JSON.stringify(formatMultiplier('   ')));
console.log('9. formatIndianCurrency(-0):', JSON.stringify(formatIndianCurrency(-0)));
console.log('10. formatIndianCurrency(10000000000000):', JSON.stringify(formatIndianCurrency(10000000000000)));
console.log('11. formatIndianCurrency(1e12):', JSON.stringify(formatIndianCurrency(1e12)));
