import { router, useLocalSearchParams } from 'expo-router'
import { monthOf } from '../../apps/bucketwise/core/sort'
import { INCOME } from '../../apps/bucketwise/core/spending'
import { useSea } from '../../apps/bucketwise/Deep'
import { useSpending } from '../../apps/bucketwise/spending'
import { Transactions } from '../../apps/bucketwise/Transactions'
import { longMonth, useToday } from '../../kit/date'
import { SheetHeader } from '../../kit/nav'
import { dollars } from '../../kit/text'
import { Look } from '../../kit/theme'
import { MeterRow, Row, Screen, Section } from '../../kit/ui'

/** What one character at the pipe drank: its lines, then every payment in them. */
export default function ExpensesScreen() {
  const { lines = '', month: asked, title = '' } = useLocalSearchParams<{ lines?: string; month?: string; title?: string }>()
  const { sorted, summary, names } = useSpending()
  const sea = useSea()
  const today = useToday()
  const month = asked ?? today.slice(0, 7)
  const ids = lines.split(',')
  const { totals, list } = monthOf(sorted, month)
  const open = (id: string) => router.push({ pathname: '/bucketwise/line', params: { id, month } })
  return (
    <Look.Provider value={sea}>
      <Screen onGlass>
        <Section>
          {ids.filter((id) => ids.length === 1 || Math.abs(totals[id] ?? 0) > 0.5).map((id) => {
            const amount = totals[id] ?? 0, label = names[id] ?? INCOME[id] ?? id
            const planned = summary.categories.find((c) => c.id === id)?.planned
            if (planned == null) return <Row key={id} label={label} value={dollars(amount)} onPress={() => open(id)} />
            const left = planned - amount
            return <MeterRow key={id} label={label} value={dollars(amount)} share={planned ? amount / planned : 2} hint={left < -0.5 ? `${dollars(-left)} over ${dollars(planned)}` : `${dollars(Math.max(0, left))} left of ${dollars(planned)}`} onPress={() => open(id)} />
          })}
        </Section>
        <Transactions title={longMonth(month, today)} list={list.filter((t) => ids.includes(t.category) && !t.question)} names={names} lines={ids.length > 1} />
      </Screen>
      <SheetHeader title={title} />
    </Look.Provider>
  )
}
