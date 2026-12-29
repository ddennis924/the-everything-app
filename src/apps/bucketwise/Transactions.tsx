import { router } from 'expo-router'
import { useState } from 'react'
import { shortDay } from '../../kit/date'
import { cents } from '../../kit/text'
import { ActionRow, Row, Section } from '../../kit/ui'
import { tidy, type Question, type Sorted } from './core/sort'
import { INCOME, NOT_COUNTED } from './core/spending'

export const ASK: Record<Question, (out: boolean) => string> = {
  person: (out) => (out ? 'What did you pay for?' : 'What was this for?'),
  out: () => 'Where did this go?',
  in: () => 'Where did this come from?',
  card: () => "This card isn't connected, so its purchases are missing",
  unsure: () => 'What was this?',
}

/** Rows you can tap to say what something was. */
export function Transactions({ title, footer, list, names, first = 40, dates = true, lines = true }: { title: string; footer?: string; list: Sorted[]; names: Record<string, string>; first?: number; dates?: boolean; /** Says which line each one is in. */ lines?: boolean }) {
  const [limit, setLimit] = useState(first)
  const label = (t: Sorted) => (t.question ? ASK[t.question](t.amount > 0) : (names[t.category] ?? INCOME[t.category] ?? `${NOT_COUNTED[t.category] ?? 'Other'}, not counted`))
  return (
    <Section title={title} footer={footer}>
      {list.slice(0, limit).map((t) => (
        <Row
          key={t.id}
          label={tidy(t.name)}
          hint={[dates && shortDay(t.date), (lines || t.question) && label(t), t.pending && 'pending'].filter(Boolean).join(' · ')}
          value={cents(-t.amount)}
          onPress={() => router.push({ pathname: '/bucketwise/transaction', params: { id: t.id } })}
        />
      ))}
      {list.length === 0 && <Row label="Nothing here" />}
      {list.length > limit && <ActionRow label={`Show ${list.length - limit > 80 ? 'more' : `all ${list.length}`}`} onPress={() => setLimit(limit + 80)} />}
    </Section>
  )
}
