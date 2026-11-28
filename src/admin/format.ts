const lkr = new Intl.NumberFormat('en-LK', { maximumFractionDigits: 0 })

/** LKR 4,875,000 */
export const formatLkr = (n: number) => `LKR ${lkr.format(n)}`

/** 750K / 1.0M — for chart axes. */
export function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`
  return String(n)
}

const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
/** Nov 30 */
export const formatShortDate = (iso: string) => shortDate.format(new Date(`${iso}T00:00:00`))
