import { router } from 'expo-router'
import { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { FEDERAL, predictIncome, STATES, TAX_YEARS, type TaxResult } from '../../../../apps/bucketwise/core/tax'
import type { Profile } from '../../../../apps/bucketwise/core/types'
import { useSpending } from '../../../../apps/bucketwise/spending'
import { setProfile, store } from '../../../../apps/bucketwise/store'
import { TabBar } from '../../../../kit/nav'
import { dollars } from '../../../../kit/text'
import { ActionRow, Body, Card, Notice, NumberRow, PickerRow, Row, Screen, Section, SwitchRow } from '../../../../kit/ui'
import { useStore } from '../../../../kit/store'

const STATUSES = [
  ['single', 'Single'],
  ['joint', 'Married, together'],
  ['hoh', 'Head of household'],
] as const

export default function IncomeScreen() {
  const p = useStore(store).profile
  const deposits = useSpending().income
  const set = (change: Partial<Profile>) => store.set((d) => setProfile({ ...d.profile, ...change })(d))
  const { year, month } = useMemo(() => predictIncome(p), [p])

  return (
    <>
      <Screen>
        {year.gross > 0 && (
          <Card>
            <View>
              <Body soft>Take-home pay</Body>
              <Body style={s.figure}>
                {dollars(month.net)}
                <Body soft> a month</Body>
              </Body>
            </View>
            {year.gross > month.gross * 12 + 1 && (
              <Body small soft>
                Without your bonus. The yearly figures below include it.
              </Body>
            )}
            {deposits > 0 && (
              <Body small>
                {`Your bank shows about ${dollars(deposits)} a month in income deposits, ${Math.abs(deposits - month.net) < month.net * 0.03 ? 'which matches this closely.' : `${dollars(Math.abs(deposits - month.net))} ${deposits > month.net ? 'more' : 'less'} than predicted. Bonuses, a pay change or your W-4 can explain a gap.`}`}
              </Body>
            )}
          </Card>
        )}
        {year.retirementCapped && <Notice warning>{`Your retirement contribution is above the ${p.taxYear} legal limit, so it is capped here.`}</Notice>}

        <Section title="Jobs">
          {p.jobs.map((j) => (
            <Row
              key={j.id}
              label={j.name.trim() || 'Job'}
              hint={p.status === 'joint' && j.who === 'spouse' ? "Your spouse's" : undefined}
              value={`${dollars(j.amount)} ${j.unit === 'hour' ? 'an hour' : 'a year'}`}
              onPress={() => router.push({ pathname: '/bucketwise/job', params: { id: j.id } })}
            />
          ))}
          <ActionRow label={p.jobs.length ? 'Add another job' : 'Add a job'} onPress={() => router.push('/bucketwise/job')} />
        </Section>
        {p.status !== 'joint' && p.jobs.some((j) => j.who === 'spouse') && <Notice warning>A spouse's job only makes sense when you file together. All jobs here are taxed as yours.</Notice>}

        <Section title="Taxes">
          <PickerRow label="Tax year" value={p.taxYear} options={TAX_YEARS.map((y) => [y, String(y)] as const)} onChange={(taxYear) => set({ taxYear })} />
          <PickerRow label="State" value={p.state} options={Object.entries(STATES)} onChange={(state) => set({ state, nyc: false })} />
          {p.state === 'NY' && <SwitchRow label="I live in New York City" value={p.nyc} onChange={(nyc) => set({ nyc })} />}
          <PickerRow label="Filing" value={p.status} options={STATUSES} onChange={(status) => set({ status, kids: status === 'single' ? 0 : status === 'hoh' ? Math.max(1, p.kids) : p.kids })} />
          {p.status !== 'single' && (
            <PickerRow
              label="Children under 17"
              value={p.kids}
              options={[0, 1, 2, 3, 4, 5, 6, 7, 8].slice(p.status === 'hoh' ? 1 : 0).map((n) => [n, String(n)] as const)}
              onChange={(kids) => set({ kids })}
            />
          )}
          <SwitchRow label="I am 50 or older" hint="Raises the retirement contribution limit." value={p.over50You} onChange={(over50You) => set({ over50You })} />
          {p.status === 'joint' && <SwitchRow label="My spouse is 50 or older" value={p.over50Spouse} onChange={(over50Spouse) => set({ over50Spouse })} />}
        </Section>

        <Section
          title="Other income and deductions, per year"
          footer={`Deductions help only when they pass ${dollars(FEDERAL[p.taxYear].standard[p.status])} in all. State income tax is counted for you.`}
        >
          <NumberRow label="Interest, rent and similar" prefix="$" value={p.otherIncome} onChange={(otherIncome) => set({ otherIncome })} />
          <NumberRow label="Property tax" prefix="$" value={p.propertyTax} onChange={(propertyTax) => set({ propertyTax })} />
          <NumberRow label="Mortgage interest, giving, other" prefix="$" value={p.itemized} onChange={(itemized) => set({ itemized })} />
          <NumberRow label="City or county income tax" hint="Common in MD, IN, OH, PA and KY." suffix="%" value={p.localPct} onChange={(localPct) => set({ localPct })} />
        </Section>

        {year.gross > 0 && <Breakdown title={`Your year in ${p.taxYear}`} year={year} state={p.state} />}
      </Screen>
      <TabBar />
    </>
  )
}

function Breakdown({ title, year, state }: { title: string; year: TaxResult; state: string }) {
  const rows: [string, keyof TaxResult][] = [
    ['Federal income tax', 'federal'],
    ['Social Security', 'socialSecurity'],
    ['Medicare', 'medicare'],
    ['Self-employment tax', 'selfEmployment'],
    [`${STATES[state]} income tax`, 'state'],
    [`${STATES[state]} payroll taxes`, 'statePayroll'],
    ['Local tax', 'local'],
    ['Health premiums', 'health'],
    ['HSA', 'hsa'],
    ['Retirement', 'retirement'],
    ['After-tax deductions', 'afterTax'],
  ]
  return (
    <Section title={title} footer="This is the tax you owe for the year. Your paychecks can differ, and the difference comes back or falls due when you file. It is an estimate, not tax advice.">
      <Row label="Before tax" value={dollars(year.gross)} />
      {rows
        .filter(([, k]) => (year[k] as number) > 0.5)
        .map(([label, k]) => (
          <Row key={k} label={label} value={dollars(-(year[k] as number))} />
        ))}
      <Row bold label="Take-home" value={dollars(year.net)} />
    </Section>
  )
}

const s = StyleSheet.create({ figure: { fontSize: 40, lineHeight: 48, fontWeight: '700', letterSpacing: -0.5 } })
