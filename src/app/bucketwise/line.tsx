import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Columns } from '../../apps/bucketwise/Columns'
import { addMonths } from '../../apps/bucketwise/core/plan'
import { monthOf } from '../../apps/bucketwise/core/sort'
import { CATEGORIES, INCOME, NOT_COUNTED } from '../../apps/bucketwise/core/spending'
import { useSpending } from '../../apps/bucketwise/spending'
import { deleteLine, nameLine, setBudget, store } from '../../apps/bucketwise/store'
import { Transactions } from '../../apps/bucketwise/Transactions'
import { confirm } from '../../kit/confirm'
import { longMonth, useToday } from '../../kit/date'
import { closeSheet, SheetHeader } from '../../kit/nav'
import { dollars, newId } from '../../kit/text'
import { ActionRow, Notice, NumberRow, Screen, Section, TextRow } from '../../kit/ui'

export default function LineScreen() {
  const { id, month } = useLocalSearchParams<{ id?: string; month?: string }>()
  return id ? <Line id={id} start={month} /> : <NewLine />
}

/** One line of the budget: its plan, its last months and what is in it. Also used for income and moved money, which have no plan. */
function Line({ id, start }: { id: string; start?: string }) {
  const { sorted, summary, names } = useSpending()
  const today = useToday()
  const [month, setMonth] = useState(start ?? today.slice(0, 7))
  const line = summary.categories.find((c) => c.id === id)
  const title = names[id] ?? INCOME[id] ?? NOT_COUNTED[id] ?? 'Line'
  const [name, setName] = useState(title)
  const first = sorted.at(-1)?.date.slice(0, 7) ?? today.slice(0, 7)
  const months = [5, 4, 3, 2, 1, 0].map((back) => addMonths(today.slice(0, 7), -back)).filter((m) => m >= first)
  const own = !(id in CATEGORIES)
  return (
    <>
      <Screen>
        {line && (
          <Section>
            <TextRow
              label="Name"
              value={name}
              onChangeText={(text) => {
                setName(text)
                if (text.trim()) store.set(nameLine(id, text.trim()))
              }}
            />
            <NumberRow
              label="Planned each month"
              hint={summary.months > 0 ? `Usually about ${dollars(line.average)}` : undefined}
              prefix="$"
              value={line.planned}
              placeholder={summary.months > 0 ? Math.round(line.average).toLocaleString('en-US') : '0'}
              onChange={(n) => store.set(setBudget(id, n))}
              onClear={() => store.set(setBudget(id, null))}
            />
          </Section>
        )}
        {months.length > 1 && <Columns months={months.map((m) => ({ month: m, spent: Math.abs(monthOf(sorted, m).totals[id] ?? 0) }))} picked={month} today={today} onPick={setMonth} />}
        {sorted.length > 0 && <Transactions key={month} title={longMonth(month, today)} list={sorted.filter((t) => t.category === id && !t.question && t.date.startsWith(month))} names={names} lines={false} />}
        {line && own && (
          <Section>
            <ActionRow
              danger
              label="Delete this line"
              onPress={() =>
                confirm(`Delete “${title}”?`, 'What was in it is sorted automatically again.', 'Delete', () => {
                  store.set(deleteLine(id))
                  closeSheet()
                })
              }
            />
          </Section>
        )}
      </Screen>
      <SheetHeader title={title} />
    </>
  )
}

function NewLine() {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState(0)
  const [problem, setProblem] = useState('')
  const save = () => {
    if (!name.trim()) return setProblem('Give the line a name.')
    const id = `own-${newId()}`
    store.set((d) => setBudget(id, amount)(nameLine(id, name.trim())(d)))
    closeSheet()
  }
  return (
    <>
      <Screen>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        <Section footer="To fill it from your bank, open a payment and choose this line.">
          <TextRow label="Name" placeholder="Kids' lessons" value={name} onChangeText={setName} />
          <NumberRow label="Planned each month" prefix="$" value={amount} onChange={setAmount} />
        </Section>
      </Screen>
      <SheetHeader title="New line" onSave={save} />
    </>
  )
}
