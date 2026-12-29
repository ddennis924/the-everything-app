let zone: string | undefined
/** For a server, which is rarely where you are: whose day it is. */
export const setZone = (name: string | undefined) => void (zone = name)

export function today(date?: Date): string {
  if (!date && zone) return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  const now = date ?? new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const monthName = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1].slice(0, 3)} ${ym.slice(0, 4)}`
export const shortDay = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1].slice(0, 3)} ${Number(d.slice(8))}`
/** December, or December 2025 when it is not this year. */
export const longMonth = (ym: string, today: string) => MONTHS[Number(ym.slice(5, 7)) - 1] + (ym.slice(0, 4) === today.slice(0, 4) ? '' : ` ${ym.slice(0, 4)}`)
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const weekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay()
export const weekdayName = (d: string) => WEEKDAYS[weekday(d)]
export const longDay = (d: string) => `${WEEKDAYS[weekday(d)]}, ${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8))}`
