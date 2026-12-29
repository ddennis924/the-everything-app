import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Columns } from '../../apps/bucketwise/Columns'
import { addMonths } from '../../apps/bucketwise/core/plan'
import { monthOf } from '../../apps/bucketwise/core/sort'
import { INCOME, NOT_COUNTED } from '../../apps/bucketwise/core/spending'
import { Face } from '../../apps/bucketwise/Face'
import { useSpending } from '../../apps/bucketwise/spending'
import { store } from '../../apps/bucketwise/store'
import { Transactions } from '../../apps/bucketwise/Transactions'
import { longMonth } from '../../kit/date'
import { useToday } from '../../kit/useToday'
import { SheetHeader } from '../../kit/nav'
import { dollars } from '../../kit/text'
import { ActionRow, MeterRow, Row, Screen, Section } from '../../kit/ui'
import { useStore } from '../../kit/store'

/** What is in one group, or in some kinds of money in or moved: how much, month by month, and every payment. */
export default function ExpensesScreen() {
  const { ids: asked = '', month: start, title = '' } = useLocalSearchParams<{ ids?: string; month?: string; title?: string }>()
  const { groups } = useStore(store)
  const { sorted, summary, names } = useSpending()
  const today = useToday()
  const now = today.slice(0, 7)
  const [month, setMonth] = useState(start ?? now)
  const ids = asked.split(',')
  const { totals, list } = monthOf(sorted, month)
  const group = groups.find((g) => g.id === ids[0])
  const first = sorted.at(-1)?.date.slice(0, 7) ?? now
  const months = [5, 4, 3, 2, 1, 0].map((back) => addMonths(now, -back)).filter((m) => m >= first)
  const sum = (m: string) => { const t = monthOf(sorted, m).totals; return Math.abs(ids.reduce((n, id) => n + (t[id] ?? 0), 0)) }
  const row = (id: string) => {
    const amount = totals[id] ?? 0, planned = summary.categories.find((c) => c.id === id)?.planned, lead = <Face id={group?.look ?? id} />
    if (planned == null) return <Row key={id} lead={lead} label={names[id] ?? INCOME[id] ?? NOT_COUNTED[id] ?? title} value={dollars(Math.abs(amount))} />
    const left = planned - amount
    return <MeterRow key={id} lead={lead} label={names[id]} value={dollars(amount)} share={planned ? amount / planned : 2} hint={left < -0.5 ? `${dollars(-left)} over ${dollars(planned)}` : `${dollars(Math.max(0, left))} left of ${dollars(planned)}`} />
  }
  return (
    <>
      <Screen onGlass>
        <Section>
          {ids.filter((id) => ids.length === 1 || Math.abs(totals[id] ?? 0) > 0.5).map(row)}
          {group && <ActionRow label="Edit this group" onPress={() => router.push({ pathname: '/bucketwise/group', params: { id: group.id } })} />}
        </Section>
        <Transactions key={month} title={longMonth(month, today)} list={list.filter((t) => ids.includes(t.category) && !t.question)} names={names} lines={ids.length > 1} footer={ids.length > 1 && !(ids[0] in INCOME) ? 'Investing, saving and paying your card never count as spending. Card purchases count on the day you make them.' : undefined} />
        {months.length > 1 && <Columns months={months.map((m) => ({ month: m, spent: sum(m) }))} picked={month} today={today} onPick={setMonth} />}
      </Screen>
      <SheetHeader title={ids.length > 1 ? title : (names[ids[0]] ?? title)} />
    </>
  )
}
