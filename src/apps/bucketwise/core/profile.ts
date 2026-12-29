import type { FilingStatus, Job, Profile } from './types'

export const newJob = (id: string, who: Job['who']): Job => ({
  id, name: '', who, kind: 'w2', amount: 0, unit: 'year', hoursPerWeek: 40, bonus: 0, bonusMonth: 12, retirementPct: 0, retirementRoth: false, matchPct: 0,
  healthMonthly: 0, hsaMonthly: 0, afterTaxMonthly: 0,
})
/** What still has to be filled in or put right before a job can be saved. */
export function jobProblem(job: Job): string {
  if (!(job.amount > 0)) return job.kind === 'self' ? 'Enter your profit.' : 'Enter your pay.'
  if (job.retirementPct > 100 || job.matchPct > 100) return 'A share of pay cannot be over 100%.'
  return job.unit === 'hour' && job.hoursPerWeek > 168 ? 'A week has 168 hours.' : ''
}

/** Filing alone means no children here, and a head of household has at least one. */
export const withStatus = (p: Profile, status: FilingStatus): Partial<Profile> => ({ status, kids: status === 'single' ? 0 : status === 'hoh' ? Math.max(1, p.kids) : p.kids })
export const STATUSES: readonly (readonly [FilingStatus, string])[] = [['single', 'Single'], ['joint', 'Married, together'], ['hoh', 'Head of household']]
