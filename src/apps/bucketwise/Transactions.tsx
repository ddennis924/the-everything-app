import { router } from 'expo-router'
import { Fragment, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { shortDay, weekdayName } from '../../kit/date'
import { useStore } from '../../kit/store'
import { cents } from '../../kit/text'
import { ActionRow, Body, Row, Section } from '../../kit/ui'
import { accountName } from './core/accounts'
import { tidy, type Question, type Sorted } from './core/sort'
import { INCOME, NOT_COUNTED } from './core/spending'
import { store } from './store'

export const ASK: Record<Question, (out: boolean) => string> = {
  person: (out) => (out ? 'What did you pay for?' : 'What was this for?'),
  out: () => 'Where did this go?',
  in: () => 'Where did this come from?',
  card: () => "This card isn't connected, so its purchases are missing",
  unsure: () => 'What was this?',
}

/** Payments, newest first. Each row says which account it was paid from. Tap one to see all of it, or to move it. */
export function Transactions({ title, footer, list, names, days = false, dates = !days, lines = true, from = true }: {
  title: string
  footer?: string
  list: Sorted[]
  names: Record<string, string>
  /** Puts a heading above each day. */ days?: boolean
  /** Puts the date in each row. */ dates?: boolean
  /** Says which group each one is in. */ lines?: boolean
  /** Says which account each one is from. */ from?: boolean
}) {
  const { accounts } = useStore(store)
  const [limit, setLimit] = useState(40)
  const account = useMemo(() => new Map(accounts.map((a) => [a.id, accountName(a).replace(' ••', '\u00a0••')])), [accounts])
  const label = (t: Sorted) => (t.question ? ASK[t.question](t.amount > 0) : (names[t.category] ?? INCOME[t.category] ?? NOT_COUNTED[t.category] ?? 'Other'))
  return (
    <Section title={title} footer={footer}>
      {list.slice(0, limit).map((t, i) => (
        <Fragment key={t.id}>
          {days && t.date !== list[i - 1]?.date && (
            <View style={s.day}>
              <Body small bold soft>{`${weekdayName(t.date)}, ${shortDay(t.date)}`}</Body>
            </View>
          )}
          <Row
            label={tidy(t.name)}
            hint={[dates && shortDay(t.date), (lines || t.question) && label(t), from && account.get(t.accountId), t.pending && 'pending'].filter(Boolean).join(' · ')}
            value={cents(-t.amount)}
            onPress={() => router.push({ pathname: '/bucketwise/transaction', params: { id: t.id } })}
          />
        </Fragment>
      ))}
      {list.length === 0 && <Row label="Nothing here" />}
      {list.length > limit && <ActionRow label={`Show ${list.length - limit > 80 ? 'more' : `all ${list.length}`}`} onPress={() => setLimit(limit + 80)} />}
    </Section>
  )
}

const s = StyleSheet.create({ day: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 2 } })
