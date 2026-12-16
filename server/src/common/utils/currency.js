const CURRENCY_LOCALE_MAP = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'en-IE',
  GBP: 'en-GB',
  AED: 'en-US',
  JPY: 'ja-JP',
  AUD: 'en-AU',
  CAD: 'en-CA',
  SGD: 'en-SG',
  KWD: 'en-US',
  BHD: 'en-US',
  OMR: 'en-US',
};

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitWords(n) {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one ? `${TENS[ten]} ${ONES[one]}` : TENS[ten];
}

function threeDigitWords(n) {
  if (n === 0) return '';
  const hundred = Math.floor(n / 100);
  const rem = n % 100;
  const parts = [];
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (rem) parts.push(twoDigitWords(rem));
  return parts.join(' ');
}

function integerToIndianWords(num) {
  if (num === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const rest = num % 1000;

  if (crore) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitWords(thousand)} Thousand`);
  if (rest) parts.push(threeDigitWords(rest));
  return parts.join(' ').trim();
}

function integerToInternationalWords(num) {
  if (num === 0) return 'Zero';
  const scales = ['', 'Thousand', 'Million', 'Billion', 'Trillion'];
  const parts = [];
  let remaining = num;
  let scaleIdx = 0;

  while (remaining > 0 && scaleIdx < scales.length) {
    const chunk = remaining % 1000;
    if (chunk > 0) {
      const words = threeDigitWords(chunk);
      parts.unshift(scales[scaleIdx] ? `${words} ${scales[scaleIdx]}` : words);
    }
    remaining = Math.floor(remaining / 1000);
    scaleIdx += 1;
  }
  return parts.join(' ').trim();
}

const CURRENCY_WORDS_CONFIG = {
  INR: { major: 'Rupees', minor: 'Paise', system: 'INDIAN', prefixMajor: true },
  USD: { major: 'US Dollars', minor: 'Cents', system: 'INTL', prefixMajor: false },
  EUR: { major: 'Euros', minor: 'Cents', system: 'INTL', prefixMajor: false },
  GBP: { major: 'British Pounds', minor: 'Pence', system: 'INTL', prefixMajor: false },
  AED: { major: 'UAE Dirhams', minor: 'Fils', system: 'INTL', prefixMajor: false },
};

/**
 * Formats a numeric amount using ISO currency rules and appropriate locale grouping.
 * Preserves ISO decimal places (e.g. 0 for JPY, 2 for INR/USD, 3 for KWD/BHD/OMR).
 */
export function formatCurrency(amount, currencyCode = 'INR') {
  const num = Number(amount || 0);
  const safeNum = Number.isFinite(num) ? num : 0;
  const code = String(currencyCode || 'INR').trim().toUpperCase();
  const locale = CURRENCY_LOCALE_MAP[code] || 'en-US';

  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
    }).format(safeNum);
  } catch {
    return `${code || 'CUR'} ${safeNum.toFixed(2)}`;
  }
}

/**
 * Converts a monetary amount into words for supported currencies.
 * Returns null when the currency is unsupported so callers can omit the line safely.
 */
export function amountInWords(amount, currencyCode = 'INR') {
  const code = String(currencyCode || '').trim().toUpperCase();
  const cfg = CURRENCY_WORDS_CONFIG[code];
  if (!cfg) return null;

  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num < 0) return null;

  const roundedCents = Math.round(num * 100);
  const whole = Math.floor(roundedCents / 100);
  const fraction = roundedCents % 100;

  if (whole > 999999999999) return null;

  const toWords = cfg.system === 'INDIAN' ? integerToIndianWords : integerToInternationalWords;
  const wholeWords = toWords(whole);

  if (cfg.prefixMajor) {
    if (fraction > 0) {
      return `${cfg.major} ${wholeWords} and ${twoDigitWords(fraction)} ${cfg.minor} Only`;
    }
    return `${cfg.major} ${wholeWords} Only`;
  }

  if (fraction > 0) {
    return `${wholeWords} ${cfg.major} and ${twoDigitWords(fraction)} ${cfg.minor} Only`;
  }
  return `${wholeWords} ${cfg.major} Only`;
}
