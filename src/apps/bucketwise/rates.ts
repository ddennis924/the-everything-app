// Canadian accounts are counted in US dollars, at the Bank of Canada's rate for each day. Only a date is sent.

export const RATES = 'https://www.bankofcanada.ca/valet/observations/FXCADUSD/json'

/** What a Canadian dollar was worth in US dollars, oldest day first. Weekends and holidays have none. */
export type Rates = { day: string; rate: number }[]

/** Rates from `since` on. It starts a little earlier, so a weekend or holiday has a day before it to look at. */
export async function getRates(since: string, signal: AbortSignal, url = RATES): Promise<Rates> {
  const start = new Date(Date.parse(since) - 10 * 864e5).toISOString().slice(0, 10)
  const res = await fetch(`${url}?start_date=${start}`, { signal })
  const { observations = [] } = (await res.json()) as { observations?: { d: string; FXCADUSD?: { v: string } }[] }
  const rates = observations.map((o) => ({ day: o.d, rate: Number(o.FXCADUSD?.v) })).filter((r) => r.rate > 0).sort((a, b) => a.day.localeCompare(b.day))
  if (!rates.length) throw new Error('No rates')
  return rates
}

/** The rate on a day, or the last one before it. */
export const rateOn = (rates: Rates, day: string) => (rates.findLast((r) => r.day <= day) ?? rates[0]).rate

export const toUS = (canadian: number, rate: number) => Math.round(canadian * rate * 100) / 100
