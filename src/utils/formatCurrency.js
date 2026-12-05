/**
 * Formats a signed rupee amount with explicit sign and Indian grouping:
 * - Positive: "+₹1,167"
 * - Negative: "−₹1,000" (Unicode minus U+2212)
 * - Zero: "₹0"
 */
export function formatSignedRupees(n) {
  const num = Number(n)
  if (!Number.isFinite(num) || num === 0) return '₹0'
  const absFormatted = Math.round(Math.abs(num)).toLocaleString('en-IN')
  if (num > 0) return `+₹${absFormatted}`
  return `\u2212₹${absFormatted}`
}
