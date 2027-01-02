/** How many days ahead iOS gets. They are made again each time the app starts, and when the data changes. */
export const AHEAD = 14

/** When a reminder comes that stays away once it is done: each day at that hour, from today, or from tomorrow when it is done or the hour is past. */
export function timesOf(hour: number, done: boolean, now: Date): Date[] {
  const at = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour), first = done || at(0) <= now ? 1 : 0
  return Array.from({ length: AHEAD }, (_, i) => at(first + i))
}
