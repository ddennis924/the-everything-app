import { router } from 'expo-router'
import { useState } from 'react'
import { monthlySpending } from '../../apps/bucketwise/core/plan'
import { useSpending } from '../../apps/bucketwise/spending'
import { setBudget, store } from '../../apps/bucketwise/store'
import { SheetHeader } from '../../kit/nav'
import { dollars } from '../../kit/text'
import { ActionRow, NumberRow, Row, Screen, Section } from '../../kit/ui'

/** Every planned amount in one place. Each one is saved as you type. */
export default function BudgetScreen() {
  const { summary } = useSpending()
  // Biggest first, but in the order they had when you opened this, so rows don't jump while you type.
  const [order] = useState(() => [...summary.categories].sort((a, b) => (b.planned ?? b.average) - (a.planned ?? a.average)).map((c) => c.id))
  const place = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length)
  const lines = [...summary.categories].sort((a, b) => place(a.id) - place(b.id))
  const known = summary.months > 0
  return (
    <>
      <Screen>
        <Section footer={known ? 'Where you leave a line empty, your plan uses what you usually spend, shown in gray.' : 'What you expect to spend in a normal month.'}>
          <Row bold label="Total each month" value={dollars(monthlySpending(summary))} />
          {lines.map((c) => (
            <NumberRow
              key={c.id}
              label={c.label}
              hint={known && c.planned !== null ? `Usually about ${dollars(c.average)}` : undefined}
              prefix="$"
              value={c.planned}
              placeholder={known ? Math.round(c.average).toLocaleString('en-US') : '0'}
              onChange={(n) => store.set(setBudget(c.id, n))}
              onClear={() => store.set(setBudget(c.id, null))}
            />
          ))}
          <ActionRow label="Add a line" onPress={() => router.push('/bucketwise/line')} />
        </Section>
      </Screen>
      <SheetHeader title="Planned amounts" />
    </>
  )
}
