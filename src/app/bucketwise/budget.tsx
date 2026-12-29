import { router } from 'expo-router'
import { MOST_GROUPS } from '../../apps/bucketwise/core/groups'
import { monthlySpending } from '../../apps/bucketwise/core/plan'
import { CATEGORIES } from '../../apps/bucketwise/core/spending'
import { Face } from '../../apps/bucketwise/Face'
import { useSpending } from '../../apps/bucketwise/spending'
import { setBudget, store } from '../../apps/bucketwise/store'
import { SheetHeader } from '../../kit/nav'
import { dollars } from '../../kit/text'
import { ActionRow, NumberRow, Row, Screen, Section } from '../../kit/ui'
import { useStore } from '../../kit/store'

/** Your groups with their monthly amounts. Amounts are saved as you type; tap a name to change the group itself. */
export default function BudgetScreen() {
  const { groups } = useStore(store)
  const { summary } = useSpending()
  const known = summary.months > 0
  return (
    <>
      <Screen>
        <Section footer={known ? 'Tap a group to change it. Leave an amount empty and your plan uses what you usually spend, shown in gray.' : 'What you expect to spend in a normal month. Tap a group to change it.'}>
          <Row bold label="Total each month" value={dollars(monthlySpending(summary))} />
          {groups.map((g) => {
            const line = summary.categories.find((c) => c.id === g.id)
            return (
              <NumberRow
                key={g.id}
                lead={<Face id={g.look} />}
                label={g.name}
                hint={g.holds.map((kind) => CATEGORIES[kind]).join(', ') || 'Only what you put in it'}
                onPress={() => router.push({ pathname: '/bucketwise/group', params: { id: g.id } })}
                prefix="$"
                value={line?.planned ?? null}
                placeholder={known ? Math.round(line?.average ?? 0).toLocaleString('en-US') : '0'}
                onChange={(n) => store.set(setBudget(g.id, n))}
                onClear={() => store.set(setBudget(g.id, null))}
              />
            )
          })}
          {groups.length < MOST_GROUPS && <ActionRow label="Add a group" onPress={() => router.push('/bucketwise/group')} />}
        </Section>
      </Screen>
      <SheetHeader title="Your groups" />
    </>
  )
}
