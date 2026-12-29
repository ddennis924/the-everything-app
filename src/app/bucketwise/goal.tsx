import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { addMonths, isBucket } from '../../apps/bucketwise/core/plan'
import { isSavings } from '../../apps/bucketwise/core/sort'
import type { Goal } from '../../apps/bucketwise/core/types'
import { deleteGoal, saveGoal, store } from '../../apps/bucketwise/store'
import { confirm } from '../../kit/confirm'
import { MONTHS, useToday } from '../../kit/date'
import { closeSheet, SheetHeader } from '../../kit/nav'
import { dollars, newId } from '../../kit/text'
import { ActionRow, Notice, NumberRow, PickerRow, Screen, Section, Segments, SwitchRow, TextRow } from '../../kit/ui'
import { useStore } from '../../kit/store'

const newGoal = (today: string): Goal => ({
  id: newId(),
  name: '',
  kind: 'bucket',
  mode: 'target',
  target: 0,
  targetDate: addMonths(today.slice(0, 7), 12),
  monthlyAmount: 0,
  saved: 0,
  accountId: null,
  wholeAccount: false,
  returnPct: 0,
  inflate: false,
  payroll: false,
})

export default function GoalScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const { goals, accounts, settings } = useStore(store)
  const today = useToday()
  const existing = goals.find((x) => x.id === id)
  const [g, setG] = useState<Goal>(() => existing ?? newGoal(today))
  const [problem, setProblem] = useState('')
  const set = (change: Partial<Goal>) => setG((old) => ({ ...old, ...change }))

  const holders = accounts.filter((a) => a.type !== 'credit' && a.type !== 'loan')
  const account = holders.find((a) => a.id === g.accountId)
  const [year, month] = g.targetDate.split('-').map(Number)
  const thisYear = Number(today.slice(0, 4))
  const firstYear = Math.min(thisYear, year)
  const years = Array.from({ length: Math.max(thisYear + 60, year) - firstYear + 1 }, (_, i) => [firstYear + i, String(firstYear + i)] as const)
  const setDate = (y: number, m: number) => set({ targetDate: `${y}-${String(m).padStart(2, '0')}` })

  const save = () => {
    if (!g.name.trim()) return setProblem('Give the goal a name.')
    if (g.mode === 'target' && !g.target) return setProblem('Enter how much you need.')
    if (g.mode === 'target' && g.targetDate !== existing?.targetDate && g.targetDate < today.slice(0, 7)) return setProblem('Pick a month that has not passed.')
    if (g.mode === 'monthly' && !g.monthlyAmount) return setProblem('Enter how much to put away each month.')
    if (g.mode === 'target' && g.returnPct > 20) return setProblem('Enter a yearly return of 20% or less.')
    store.set(saveGoal({ ...g, name: g.name.trim(), wholeAccount: Boolean(account) && g.wholeAccount }))
    closeSheet()
  }

  return (
    <>
      <Screen>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        <Section>
          <TextRow label="Name" placeholder="Vacation" value={g.name} onChangeText={(name) => set({ name })} />
        </Section>
        <Segments
          label="Type of goal"
          value={g.kind}
          options={[
            ['bucket', 'Bucket'],
            ['long', 'Long-term'],
          ]}
          onChange={(kind) => set(kind === 'long' ? { kind, returnPct: g.returnPct || 5 } : { kind, returnPct: 0, inflate: false, payroll: false })}
        />
        <Segments
          label="How to save"
          value={g.mode}
          options={[
            ['target', 'Amount by a date'],
            ['monthly', 'Fixed amount monthly'],
          ]}
          onChange={(mode) => set({ mode })}
        />
        {g.mode === 'target' ? (
          <Section>
            <NumberRow label="Amount needed" prefix="$" value={g.target} onChange={(target) => set({ target })} />
            <PickerRow label="Month" value={month} options={MONTHS.map((m, i) => [i + 1, m] as const)} onChange={(m) => setDate(year, m)} />
            <PickerRow label="Year" value={year} options={years} onChange={(y) => setDate(y, month)} />
          </Section>
        ) : (
          <Section>
            <NumberRow label="Amount each month" prefix="$" value={g.monthlyAmount} onChange={(monthlyAmount) => set({ monthlyAmount })} />
          </Section>
        )}
        <Section title="Saved so far" footer={isBucket(g) ? "This account is only for this goal, so what happens in it isn't spending or income, and it isn't in your net savings. Move money back out whenever you want to use it." : account && !g.wholeAccount ? 'Part of an account can go to each goal. Update this when you move money.' : undefined}>
          {holders.length > 0 && (
            <PickerRow
              label="Account"
              value={account?.id ?? ''}
              onChange={(a) => set({ accountId: a || null, wholeAccount: isSavings(holders.find((x) => x.id === a)) && !goals.some((x) => x.id !== g.id && x.accountId === a) })}
              options={[['', 'None'], ...holders.map((a) => [a.id, `${a.name}${a.mask ? ` ••${a.mask}` : ''} (${dollars(a.balance)})`] as const)]}
            />
          )}
          {account && <SwitchRow label="Use the whole balance" hint="The saved amount then follows the account." value={g.wholeAccount} onChange={(wholeAccount) => set({ wholeAccount })} />}
          {!(account && g.wholeAccount) && <NumberRow label="Amount" prefix="$" value={g.saved} onChange={(saved) => set({ saved })} />}
        </Section>
        {g.mode === 'target' && (
          <Section title="Growth" footer="Use 0 for cash and about 3 to 4 for a savings account. Long-term investments vary a lot from year to year.">
            <NumberRow label="Expected yearly return" suffix="%" value={g.returnPct} onChange={(returnPct) => set({ returnPct })} />
            {g.kind === 'long' && (
              <SwitchRow label="Amount is in today's money" hint={`Raises it by ${settings.inflationPct}% a year for inflation.`} value={g.inflate} onChange={(inflate) => set({ inflate })} />
            )}
            {g.kind === 'long' && (
              <SwitchRow label="Count my workplace retirement" hint="Adds what you and your employer put in from payroll." value={g.payroll} onChange={(payroll) => set({ payroll })} />
            )}
          </Section>
        )}
        {existing && (
          <Section>
            <ActionRow
              danger
              label="Delete goal"
              onPress={() =>
                confirm(`Delete “${existing.name}”?`, 'This cannot be undone.', 'Delete', () => {
                  store.set(deleteGoal(existing.id))
                  closeSheet()
                })
              }
            />
          </Section>
        )}
      </Screen>
      <SheetHeader title={existing ? 'Edit goal' : 'New goal'} onSave={save} />
    </>
  )
}
