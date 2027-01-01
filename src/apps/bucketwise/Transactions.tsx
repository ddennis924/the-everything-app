import { router } from 'expo-router'
import { Fragment, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { shortDay, weekdayName } from '../../kit/date'
import { useStore } from '../../kit/store'
import { cents, dollars } from '../../kit/text'
import { useColors } from '../../kit/theme'
import { ActionRow, Body, Row, Section } from '../../kit/ui'
import { accountName } from './core/accounts'
import { byDay, type Day } from './core/list'
import { tidy, type Question, type Sorted } from './core/sort'
import { INCOME, NOT_COUNTED } from './core/spending'
import { Face } from './Face'
import { store } from './store'

export const ASK: Record<Question, (out: boolean) => string> = {
  person: (out) => (out ? 'What did you pay for?' : 'What was this for?'),
  out: () => 'Where did this go?',
  in: () => 'Where did this come from?',
  card: () => "What you bought with this card isn't here",
  unsure: () => 'What was this?',
}

/** What to call the account a payment is from, and the place it is counted in, with its picture. */
export function usePlaces(names: Record<string, string>) {
  const { accounts, groups } = useStore(store)
  return useMemo(() => {
    const account = new Map(accounts.map((a) => [a.id, accountName(a).replace(' ••', '\u00a0••')])), looks = new Map(groups.map((g) => [g.id, g.look]))
    return {
      account: (t: Sorted) => account.get(t.accountId) ?? '',
      place: (t: Sorted) => names[t.category] ?? INCOME[t.category] ?? NOT_COUNTED[t.category] ?? 'Other',
      look: (t: Sorted) => (t.question ? 'other' : (looks.get(t.category) ?? t.category)),
    }
  }, [accounts, groups, names])
}
export type Places = ReturnType<typeof usePlaces>

/** One payment. Its name takes as many lines as it needs, so nothing is cut off. Tap it to see all of it, or to move it. */
export function Payment({ t, places, date = false, place = true, from = true }: {
  t: Sorted
  places: Places
  /** Puts the date in it. */ date?: boolean
  /** Says what it is counted in, with a picture. */ place?: boolean
  /** Says which account it is from. */ from?: boolean
}) {
  const c = useColors()
  const where = t.question ? ASK[t.question](t.amount > 0) : place && places.place(t)
  const more = [date && shortDay(t.date), from && places.account(t), t.pending && 'Pending'].filter(Boolean).join(' · ')
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/bucketwise/transaction', params: { id: t.id } })} style={({ pressed }) => [s.row, pressed && { backgroundColor: c.fill }]}>
      {place && <View style={s.face}><Face id={places.look(t)} height={42} /></View>}
      <View style={s.text}>
        <View style={s.top}>
          <Body bold style={s.name}>{tidy(t.name)}</Body>
          {/* Green came in, grey only moved. */}
          <Text style={[s.amount, { color: t.flow === 'moved' ? c.soft : t.amount < 0 ? c.good : c.ink }]}>{cents(-t.amount)}</Text>
        </View>
        {where && <Body small style={t.question ? { color: c.tint, fontWeight: '600' } : undefined}>{where}</Body>}
        {more !== '' && <Body small soft>{more}</Body>}
      </View>
    </Pressable>
  )
}

/** The name of a day, and what you spent on it. */
export function DayLine({ day }: { day: Pick<Day, 'date' | 'spent'> }) {
  return (
    <View style={s.day}>
      <Body small bold soft>{`${weekdayName(day.date)}, ${shortDay(day.date)}`}</Body>
      {day.spent >= 0.5 && <Body small soft>{`${dollars(day.spent)} spent`}</Body>}
    </View>
  )
}

/** Payments, newest first. Each row says which account it was paid from. */
export function Transactions({ title, footer, list, names, days = false, dates = !days, lines = true, from = true, first = 40, onAll }: {
  title: string
  footer?: string
  list: Sorted[]
  names: Record<string, string>
  /** Puts a heading above each day. */ days?: boolean
  /** Puts the date in each row. */ dates?: boolean
  /** Says which group each one is in. */ lines?: boolean
  /** Says which account each one is from. */ from?: boolean
  /** How many it shows before you ask for more. */ first?: number
  /** Opens the list of every payment. */ onAll?: () => void
}) {
  const places = usePlaces(names)
  const [limit, setLimit] = useState(first)
  // A day's total is for the whole day, also when only some of it shows.
  const spent = useMemo(() => new Map(days ? byDay(list).map((d) => [d.date, d.spent]) : []), [days, list])
  return (
    <Section title={title} footer={footer}>
      {list.slice(0, limit).map((t, i) => (
        <Fragment key={t.id}>
          {days && t.date !== list[i - 1]?.date && <DayLine day={{ date: t.date, spent: spent.get(t.date) ?? 0 }} />}
          <Payment t={t} places={places} date={dates} place={lines} from={from} />
        </Fragment>
      ))}
      {list.length === 0 && <Row label="Nothing here" />}
      {list.length > limit && <ActionRow label={`Show ${list.length - limit > 80 ? 'more' : `all ${list.length}`}`} onPress={() => setLimit(limit + 80)} />}
      {onAll && <ActionRow label="See every month" onPress={onAll} />}
    </Section>
  )
}

const s = StyleSheet.create({
  day: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 11, paddingHorizontal: 16 },
  // Pictures differ in width. The names beside them all start at the same place.
  face: { width: 32, alignItems: 'center' },
  text: { flex: 1, gap: 1 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  name: { flex: 1 },
  amount: { fontSize: 17, lineHeight: 22, fontWeight: '600', fontVariant: ['tabular-nums'] },
})
