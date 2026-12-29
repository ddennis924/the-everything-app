import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import type { Job } from '../../apps/bucketwise/core/types'
import { setProfile, store } from '../../apps/bucketwise/store'
import { confirm } from '../../kit/confirm'
import { MONTHS } from '../../kit/date'
import { closeSheet, SheetHeader } from '../../kit/nav'
import { newId } from '../../kit/text'
import { ActionRow, Notice, NumberRow, PickerRow, Screen, Section, Segments, SwitchRow, TextRow } from '../../kit/ui'
import { useStore } from '../../kit/store'

const newJob = (who: Job['who']): Job => ({
  id: newId(),
  name: '',
  who,
  kind: 'w2',
  amount: 0,
  unit: 'year',
  hoursPerWeek: 40,
  bonus: 0,
  bonusMonth: 12,
  retirementPct: 0,
  retirementRoth: false,
  matchPct: 0,
  healthMonthly: 0,
  hsaMonthly: 0,
  afterTaxMonthly: 0,
})
const setJobs = (change: (jobs: Job[]) => Job[]) => store.set((d) => setProfile({ ...d.profile, jobs: change(d.profile.jobs) })(d))

export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const { status, jobs } = useStore(store).profile
  const existing = jobs.find((j) => j.id === id)
  const [job, setJob] = useState<Job>(() => existing ?? newJob(status === 'joint' && jobs.length ? 'spouse' : 'you'))
  const [problem, setProblem] = useState('')
  const set = (change: Partial<Job>) => setJob((old) => ({ ...old, ...change }))
  const self = job.kind === 'self'

  const save = () => {
    if (!job.amount) return setProblem(self ? 'Enter your profit.' : 'Enter your pay.')
    if (job.retirementPct > 100 || job.matchPct > 100) return setProblem('A share of pay cannot be over 100%.')
    if (job.unit === 'hour' && job.hoursPerWeek > 168) return setProblem('A week has 168 hours.')
    const tidy = { ...job, name: job.name.trim() || 'Job' }
    setJobs((all) => (existing ? all.map((j) => (j.id === tidy.id ? tidy : j)) : [...all, tidy]))
    closeSheet()
  }

  return (
    <>
      <Screen>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        <Segments
          label="Type of job"
          value={job.kind}
          options={[
            ['w2', 'Employee'],
            ['self', 'Self-employed'],
          ]}
          onChange={(kind) => set({ kind })}
        />
        <Section>
          <TextRow label="Name" placeholder="Day job" value={job.name} onChangeText={(name) => set({ name })} />
          {status === 'joint' && (
            <PickerRow
              label="Whose job"
              value={job.who}
              options={[
                ['you', 'Yours'],
                ['spouse', "Your spouse's"],
              ]}
              onChange={(who) => set({ who })}
            />
          )}
        </Section>
        <Segments
          label="Pay is per"
          value={job.unit}
          options={[
            ['year', 'Per year'],
            ['hour', 'Per hour'],
          ]}
          onChange={(unit) => set({ unit })}
        />
        <Section>
          <NumberRow label={self ? 'Profit' : 'Pay before tax'} hint={self ? 'After business costs' : undefined} prefix="$" value={job.amount} onChange={(amount) => set({ amount })} />
          {job.unit === 'hour' && <NumberRow label="Hours per week" value={job.hoursPerWeek} onChange={(hoursPerWeek) => set({ hoursPerWeek })} />}
        </Section>
        {!self && (
          <>
            <Section title="Retirement, as a share of pay">
              <NumberRow label="You put in" suffix="%" value={job.retirementPct} onChange={(retirementPct) => set({ retirementPct })} />
              <NumberRow label="Your employer puts in" suffix="%" value={job.matchPct} onChange={(matchPct) => set({ matchPct })} />
              {job.retirementPct > 0 && (
                <SwitchRow label="Mine is Roth" hint="Taxed now instead of when you retire." value={job.retirementRoth} onChange={(retirementRoth) => set({ retirementRoth })} />
              )}
            </Section>
            <Section title="Taken from pay each month">
              <NumberRow label="Health, dental and vision" prefix="$" value={job.healthMonthly} onChange={(healthMonthly) => set({ healthMonthly })} />
              <NumberRow label="HSA" prefix="$" value={job.hsaMonthly} onChange={(hsaMonthly) => set({ hsaMonthly })} />
              <NumberRow label="Other, after tax" prefix="$" value={job.afterTaxMonthly} onChange={(afterTaxMonthly) => set({ afterTaxMonthly })} />
            </Section>
            <Section title="Bonus">
              <NumberRow label="Each year, before tax" prefix="$" value={job.bonus} onChange={(bonus) => set({ bonus })} />
              {job.bonus > 0 && <PickerRow label="Paid in" value={job.bonusMonth} options={MONTHS.map((m, i) => [i + 1, m] as const)} onChange={(bonusMonth) => set({ bonusMonth })} />}
            </Section>
          </>
        )}
        {existing && (
          <Section>
            <ActionRow
              danger
              label="Remove this job"
              onPress={() =>
                confirm(`Remove “${existing.name}”?`, 'This cannot be undone.', 'Remove', () => {
                  setJobs((all) => all.filter((j) => j.id !== existing.id))
                  closeSheet()
                })
              }
            />
          </Section>
        )}
      </Screen>
      <SheetHeader title={existing ? 'Edit job' : 'New job'} onSave={save} />
    </>
  )
}
