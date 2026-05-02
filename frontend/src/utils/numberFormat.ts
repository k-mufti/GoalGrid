const DISPLAY_DECIMAL_PRECISION = 6

export function sanitizeFloatingPoint(value: number, precision = DISPLAY_DECIMAL_PRECISION): number {
  if (!Number.isFinite(value)) return 0
  return Number.parseFloat(value.toFixed(precision))
}

export function formatDisplayNumber(value: number | null | undefined, precision = DISPLAY_DECIMAL_PRECISION): string {
  const numeric = typeof value === 'number' ? value : Number(value ?? 0)
  if (!Number.isFinite(numeric)) return '0'
  const rounded = sanitizeFloatingPoint(numeric, precision)
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: precision }).format(rounded)
}
