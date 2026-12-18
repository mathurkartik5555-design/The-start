/**
 * High-precision Indian financial formatters for the Financialist terminal.
 * Formats metrics in compliance with NSE/BSE conventions (₹ Cr, ₹ Lakh, tabular deltas, multiples).
 */

import React from 'react';

export interface CurrencyFormatOptions {
  fallback?: string;
  showSymbol?: boolean;
  maxDecimals?: number;
}

export interface DeltaInfo {
  text: string;
  isPositive: boolean;
  isNegative: boolean;
  isNeutral: boolean;
}

/**
 * Formats values into Indian Currency notation (₹ Cr / ₹ Lakh / ₹ Thousands).
 * Handles both raw numeric amounts and existing formatted metric strings.
 */
export function formatIndianCurrency(
  value: string | number | null | undefined,
  options?: CurrencyFormatOptions
): string {
  const fallback = options?.fallback ?? 'N/A';
  const showSymbol = options?.showSymbol !== false;
  const maxDecimals = options?.maxDecimals ?? 2;
  const symbol = showSymbol ? '₹' : '';

  if (value === null || value === undefined || value === '') {
    return fallback;
  }

  const str = String(value).trim();

  // If already formatted with Cr/Lakh/₹
  if (str.includes('Cr') || str.includes('Lakh') || str.includes('crore') || str.includes('lakh')) {
    if (!showSymbol && str.startsWith('₹')) {
      return str.replace(/^₹\s*/, '').replace(/\s+/g, ' ');
    }
    if (showSymbol && !str.startsWith('₹') && !str.startsWith('-₹')) {
      return `₹${str.replace(/\s+/g, ' ')}`;
    }
    return str.replace(/\s+/g, ' ');
  }

  // Parse pure number
  const cleanStr = str.replace(/,/g, '');
  const num = typeof value === 'number' ? value : parseFloat(cleanStr);

  if (!Number.isFinite(num)) {
    return fallback;
  }

  const sign = num < 0 ? '-' : '';
  const absNum = Math.abs(num);

  if (absNum >= 10000000) {
    // 1 Crore = 10,000,000
    const inCr = absNum / 10000000;
    const formatted = inCr.toLocaleString('en-IN', {
      maximumFractionDigits: maxDecimals,
      minimumFractionDigits: inCr % 1 === 0 ? 0 : Math.min(2, maxDecimals),
    });
    return `${sign}${symbol}${formatted} Cr`;
  }

  if (absNum >= 100000) {
    // 1 Lakh = 100,000
    const inLakh = absNum / 100000;
    const formatted = inLakh.toLocaleString('en-IN', {
      maximumFractionDigits: maxDecimals,
      minimumFractionDigits: inLakh % 1 === 0 ? 0 : Math.min(2, maxDecimals),
    });
    return `${sign}${symbol}${formatted} Lakh`;
  }

  const formatted = absNum.toLocaleString('en-IN', {
    maximumFractionDigits: maxDecimals,
  });
  return `${sign}${symbol}${formatted}`;
}

/**
 * Parses financial deltas, YoY growth figures, and price percentage changes.
 * Returns classification strictly mapped to sage green (positive) and soft coral (negative).
 */
export function parseDelta(value: string | number | null | undefined): DeltaInfo {
  if (value === null || value === undefined || value === '') {
    return { text: '—', isPositive: false, isNegative: false, isNeutral: true };
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return { text: '—', isPositive: false, isNegative: false, isNeutral: true };
    }
    if (value > 0) {
      return {
        text: `+${value.toFixed(2)}%`,
        isPositive: true,
        isNegative: false,
        isNeutral: false,
      };
    } else if (value < 0) {
      return {
        text: `${value.toFixed(2)}%`,
        isPositive: false,
        isNegative: true,
        isNeutral: false,
      };
    }
    return { text: '0.00%', isPositive: false, isNegative: false, isNeutral: true };
  }

  const str = String(value).trim();
  if (str === '—' || str === '-' || str === 'N/A' || str === '') {
    return { text: '—', isPositive: false, isNegative: false, isNeutral: true };
  }

  const isNeg = str.startsWith('-') || /^\([\d.]+%?\)$/.test(str);
  const numPart = parseFloat(str.replace(/[^0-9.-]/g, ''));

  if (isNaN(numPart) || numPart === 0) {
    return { text: str, isPositive: false, isNegative: false, isNeutral: true };
  }

  if (isNeg || numPart < 0) {
    const formattedText = str.startsWith('-') ? str : `-${str.replace(/[()]/g, '')}`;
    return {
      text: formattedText,
      isPositive: false,
      isNegative: true,
      isNeutral: false,
    };
  }

  // Positive
  const formattedText = str.startsWith('+') ? str : `+${str}`;
  return {
    text: formattedText,
    isPositive: true,
    isNegative: false,
    isNeutral: false,
  };
}

/**
 * Formats valuation multiples (e.g. P/E, P/B, EV/EBITDA) with standard 'x' suffix.
 */
export function formatMultiplier(val: string | number | null | undefined): string {
  if (val === null || val === undefined || val === '') return 'N/A';
  const str = String(val).trim();
  if (str === '' || str.toUpperCase() === 'N/A') return 'N/A';
  if (str === '—' || str === '-') return str;
  const firstMatch = str.match(/-?\d+(?:\.\d+)?/);
  if (!firstMatch) return str;
  const num = parseFloat(firstMatch[0]);
  if (isNaN(num)) return str;
  return `${num.toFixed(1)}x`;
}

/**
 * Formats numeric quantities using Indian comma separation (e.g. 1,23,45,678).
 */
export function formatIndianNumber(val: string | number | null | undefined): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'number') {
    return val.toLocaleString('en-IN');
  }
  const str = String(val).trim();
  const num = parseFloat(str.replace(/,/g, ''));
  if (isNaN(num)) return str;
  return num.toLocaleString('en-IN');
}

/**
 * Splits and formats text containing parenthetical annotations (e.g. "₹76,820 Cr (as of Aug 2024)")
 * rendering the parenthetical portion in a subtle, refined micro-font.
 */
export function formatParentheses(text: string | number | null | undefined): React.ReactNode {
  if (text === null || text === undefined || text === '') return '';
  const str = String(text);

  // Match pattern: "Main Text (parenthesized annotation) optional extra"
  const regex = /^(.*?)\s*(\([^)]+\))(.*)$/;
  const match = str.match(regex);

  if (!match) {
    return str;
  }

  return React.createElement(
    'span',
    null,
    match[1],
    ' ',
    React.createElement(
      'span',
      { className: 'text-[11px] font-normal text-[var(--text-muted)] font-mono' },
      match[2]
    ),
    match[3] ? React.createElement('span', null, match[3]) : null
  );
}
