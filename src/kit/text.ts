export const dollars = (n: number) =>
  `${n < -0.5 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 0 })}`
/** Short enough for a calendar square: $96, $1.7k, $12k. */
export const shortDollars = (n: number) => (n < 999.5 ? `$${Math.round(n)}` : `$${(n / 1000).toFixed(n < 9950 ? 1 : 0).replace('.0', '')}k`)
export const plural = (n: number, one: string) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`

let count = 0
/** Good enough to tell your own things apart. Not for anything secret. */
export const newId = () => `${Date.now().toString(36)}${(count++).toString(36)}${Math.random().toString(36).slice(2, 8)}`
/** To the cent, with a plus for money coming in. */
export const cents = (n: number) => `${n > 0 ? '+' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
/** The same in Canadian dollars. */
export const canadian = (n: number) => cents(n).replace('$', 'C$')
