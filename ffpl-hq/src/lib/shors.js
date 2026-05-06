// shors.js — FFPL display helpers for QRL amounts.
// Backend stores raw Shor (uint64). All UI display uses SHORS.

const QRL_PER_SHOR = 1_000_000_000;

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
