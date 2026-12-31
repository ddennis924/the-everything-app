import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated'
import { shortDay } from '../../kit/date'
import { useStore } from '../../kit/store'
import { cents, plural } from '../../kit/text'
import { done, tick } from '../../kit/feel'
import { ActionRow, Body, GlassTile, Heading, Section, TextButton } from '../../kit/ui'
import { canRepeat, tidy, type Question, type Sorted } from './core/sort'
import { INCOME, NOT_COUNTED } from './core/spending'
import type { Data } from './core/types'
import { Face } from './Face'
import { useSpending } from './spending'
import { restoreChoices, setCategory, store } from './store'
import { ASK } from './Transactions'

interface Answer { id: string; name: string; label: string; category: string; before: Data; /** Null when the name could be anyone. */ always: boolean | null }

/** Answers that aren't one of your groups, where they are likely. */
const ALSO: Record<Question, [out: string[], into: string[]]> = {
  person: [[], ['moneyin']], out: [['saving', 'invest', 'transfer'], []], in: [[], ['income', 'moneyin', 'transfer']], card: [['card'], []], unsure: [[], []],
}

const open = (id: string) => router.push({ pathname: '/bucketwise/transaction', params: { id } })

/** Asks about one unclear payment at a time: who drank it? One tap files it and brings up the next. */
export function Sorter({ list, earlier, onEarlier }: { list: Sorted[]; earlier: { month: string; label: string } | null; onEarlier: (month: string) => void }) {
  const { accounts, groups } = useStore(store)
  const { names } = useSpending()
  // Passed to the buttons as a value: reading it inside them would make the compiler read it while it is still null.
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [skipped, setSkipped] = useState<string[]>([])
  const t = list.find((x) => !skipped.includes(x.id)) ?? list[0]
  const label = (id: string) => names[id] ?? INCOME[id] ?? NOT_COUNTED[id] ?? 'Other'
  const undo = (a: Answer) => {
    tick()
    store.set(restoreChoices(a.before))
    setSkipped([])
    setAnswer(null)
  }
  const always = (a: Answer) => {
    tick()
    store.set(setCategory(a.id, a.category, true))
    setAnswer({ ...a, always: true })
  }
  const last = answer && (
    <Animated.View key={answer.id} entering={FadeIn.duration(250)} style={s.answer}>
      <Body small style={s.grow}>{`${answer.name} ${answer.always ? 'always goes' : 'went'} to ${answer.label}.`}</Body>
      {answer.always === false && <TextButton label="Always" onPress={() => always(answer)} />}
      <TextButton label="Undo" onPress={() => undo(answer)} />
    </Animated.View>
  )

  if (!t) {
    if (!answer && !earlier) return null
    return (
      <Section title={answer ? 'All sorted' : undefined}>
        {last}
        {earlier && <ActionRow label={earlier.label} onPress={() => onEarlier(earlier.month)} />}
      </Section>
    )
  }

  const name = tidy(t.name)
  const also = ALSO[t.question!][t.amount > 0 ? 0 : 1]
  const mine = t.question === 'in' ? [] : groups
  // Four in a row where three would leave one on its own.
  const four = (mine.length + also.length) % 3 === 1
  const choose = (category: string) => {
    setAnswer({ id: t.id, name, label: label(category), category, before: store.get(), always: canRepeat(t.name) ? false : null })
    store.set(setCategory(t.id, category))
    if (list.length > 1) tick()
    else done()
  }
  const skip = () => setSkipped((old) => (list.every((x) => x.id === t.id || old.includes(x.id)) ? [t.id] : [...old, t.id]))
  return (
    <View style={s.block}>
      <Heading>{`${plural(list.length, 'payment')} to sort`}</Heading>
      <Animated.View key={t.id} entering={FadeInRight.duration(280)} style={s.payment}>
        <View style={s.top}>
          <Body bold style={s.name}>{name}</Body>
          <Body bold style={s.name}>{cents(-t.amount)}</Body>
        </View>
        <Body soft>{[shortDay(t.date), accounts.find((a) => a.id === t.accountId)?.name, t.pending && 'pending'].filter(Boolean).join(' · ')}</Body>
        <Body style={s.ask}>{t.amount < 0 && t.question === 'person' ? 'Did they pay you back for something?' : `${ASK[t.question!](t.amount > 0)}${t.question === 'card' ? '.' : ''}`}</Body>
      </Animated.View>
      {/* Made anew when the width changes: iOS keeps the old one to decide where a row ends. */}
      <View key={four ? 'four' : 'three'} style={s.choices}>
        {/* The same characters in the same order as at the pipe. */}
        {mine.map((g) => <Choice key={g.id} four={four} look={g.look} label={g.name} onPress={() => choose(g.id)} />)}
        {also.map((id) => <Choice key={id} four={four} look={id} label={t.question === 'person' ? 'No' : label(id)} onPress={() => choose(id)} />)}
      </View>
      <View style={s.skip}>
        <TextButton label="Something else" onPress={() => open(t.id)} />
        {list.length > 1 && <TextButton label="Skip for now" onPress={skip} />}
      </View>
      {last && <Section>{last}</Section>}
    </View>
  )
}

const Choice = ({ four, look, label, onPress }: { four: boolean; look: string; label: string; onPress: () => void }) => (
  <GlassTile label={label} onPress={onPress} style={four ? s.quarter : s.choice}>
    <View style={s.face}>
      <Face id={look} height={66} />
    </View>
    <Body small bold oneLine>{label}</Body>
  </GlassTile>
)

const s = StyleSheet.create({
  grow: { flex: 1 },
  block: { gap: 14 },
  payment: { gap: 2, paddingHorizontal: 4 },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  name: { flexShrink: 1, fontSize: 20, lineHeight: 26 },
  ask: { paddingTop: 8 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choice: { flexBasis: '30%', flexGrow: 1, maxWidth: '32%' },
  quarter: { flexBasis: '21%', flexGrow: 1, maxWidth: '23.2%' },
  face: { height: 66, justifyContent: 'center' },
  skip: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  answer: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: 16, paddingVertical: 13 },
})
