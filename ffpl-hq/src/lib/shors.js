// shors.js — FFPL display helpers for CHIPS and QRL amounts.
// - CHIPS: earned competition currency (FFPL internal credits, stored as-is in UI)
// - SHORS/QRL: real-world sponsorship/prize rail (1 QRL = 1,000,000,000 Shor)

const QRL_PER_SHOR = 1_000_000_000;

/**
 * Format a CHIPS integer for display.
 * e.g. 500 → "500 CHIPS" (competition earn currency)
 * @param {number} chips
 * @returns {string}
 */
export function formatChips(chips) {
  const n = Number(chips ?? 0);
  return n.toLocaleString() + ' CHIPS';
}

/**
 * Format a Shor integer for display.
 * e.g. 1_500_000_000 → "1,500,000,000 SHORS"
 * @param {number|bigint|string} shor
 * @returns {string}
 */
export function formatShors(shor) {
  const n = Number(shor ?? 0);
  return n.toLocaleString() + ' SHORS';
}

/**
 * Convert CHIPS to display-equivalent SHOR value (1 CHIPS displays as 10,000 SHORS).
 * @param {number} chips
 * @returns {string} "N,000,000,000 SHORS" formatted
 */
export function chipsToShors(chips) {
  return formatShors(chips * 10000);
}

/**
 * Format Shor as fractional QRL (for secondary display only).
 * e.g. 1_500_000_000 → "1.500 QRL"
 * @param {number|bigint|string} shor
 * @param {number} decimals
 * @returns {string}
 */
export function shorToQRL(shor, decimals = 3) {
  const n = Number(shor ?? 0);
  return (n / QRL_PER_SHOR).toFixed(decimals) + ' QRL';
}

/**
 * Determine currency type from value.
 * @param {number|string} value - amount or formatted string like "500 CHIPS"
 * @returns {'chips'|'shors'|'qrl'} - currency unit detected
 */
export function detectCurrencyUnit(value) {
  const str = typeof value === 'string' ? value : formatChips(Number(value));
  if (str.includes('CHIPS')) return 'chips';
  if (str.toLowerCase().includes('qrl')) return 'qrl';
  if (String(Number(value)).toLocaleString().includes(',')) {
    // Thousands separator likely means SHORS for real money display
    return 'shors';
  }
  // Default to CHIPS for small numeric values (earned currency)
  return 'chips';
}

/**
 * Format a numeric value with appropriate unit based on amount.
 * Small amounts (< 100M SHORS) → CHIPS; larger → SHORS/QRL display.
 * @param {number} n - raw number (assumed to be CHIPS units unless otherwise specified)
 * @returns {string} formatted string
 */
export function formatCurrency(n) {
  const val = Number(n ?? 0);
  if (val <= 100) {
    return formatChips(val); // Very small, keep as CHIPS
  }
  if (val < 1_000_000) {
    return formatShors(val * 10000); // Scale up to SHOR display
  }
  if (val >= 1_000_000 && val < QRL_PER_SHOR / 100) {
    return formatShors(val * 10000); // Continue scaled display
  }
  // At QRL threshold, show as QRL for large amounts
  return shorToQRL(val * 10000);
}

/**
 * Create a formatted string value object for UI rendering.
 * @param {number} n - raw number
 * @returns {{ display: string, unit: 'chips' | 'shors' | 'qrl', raw: number }}
 */
export function toCurrencyString(n) {
  const val = Number(n ?? 0);
  if (val <= 100) return { display: formatChips(val), unit: 'chips', raw: val };
  
  const scaled = val * 10000;
  if (scaled >= QRL_PER_SHOR) {
    return { display: shorToQRL(scaled, 3), unit: 'qrl', raw: scaled };
  }
  return { display: formatShors(scaled), unit: 'shors', raw: scaled };
}
