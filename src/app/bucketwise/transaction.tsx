import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { canRepeat, tidy } from '../../apps/bucketwise/core/sort'
import { INCOME, NOT_COUNTED } from '../../apps/bucketwise/core/spending'
import { Face } from '../../apps/bucketwise/Face'
import { useSpending } from '../../apps/bucketwise/spending'
import { setCategory, store } from '../../apps/bucketwise/store'
import { longDay } from '../../kit/date'
import { closeSheet, SheetHeader } from '../../kit/nav'
import { cents } from '../../kit/text'
import { ActionRow, Body, Row, Screen, Section, SwitchRow } from '../../kit/ui'
import { useStore } from '../../kit/store'

/** Says what a payment was, or changes what the app thought it was. */
/** Goal buckets are left out: the app sees those moves by itself. */
const { bucket: _, ...KINDS } = NOT_COUNTED

export default function TransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { accounts, groups } = useStore(store)
  const { sorted } = useSpending()
  const t = sorted.find((x) => x.id === id)
  const [every, setEvery] = useState(false)
  if (!t) {
    return (
      <>
        <Screen onGlass>
          <Body soft>This payment is gone. Your bank may have replaced it.</Body>
        </Screen>
        <SheetHeader title="Payment" />
      </>
    )
  }
  const name = tidy(t.name)
  const incoming = t.amount < 0
  const choose = (category: string | null) => {
    store.set(setCategory(id, category, every))
    closeSheet()
  }
  const group = (title: string, options: Record<string, string>, footer?: string) => (
    <Section key={title} title={title} footer={footer}>
      {Object.entries(options).map(([k, label]) => (
        <Row key={k} lead={<Face id={groups.find((g) => g.id === k)?.look ?? k} height={46} />} label={label} picked={!t.question && t.category === k} onPress={() => choose(k)} />
      ))}
    </Section>
  )
  const spending = group(incoming ? 'It paid me back for' : 'Your groups', Object.fromEntries(groups.map((g) => [g.id, g.name])), incoming ? 'Takes the amount off that group.' : undefined)
  const income = group('Money in', INCOME)
  return (
    <>
      <Screen onGlass>
        <View style={{ gap: 2, paddingHorizontal: 4 }}>
          <Body bold style={{ fontSize: 22, lineHeight: 28 }}>
            {name}
          </Body>
          <Body>{`${cents(-t.amount)} on ${longDay(t.date)}`}</Body>
          <Body small soft>
            {[accounts.find((a) => a.id === t.accountId)?.name, t.name !== name && t.name, t.pending && 'Still pending'].filter(Boolean).join(' · ')}
          </Body>
          {t.question === 'card' && <Body style={{ paddingTop: 8 }}>This card isn't connected, so the app can't see what you bought with it. Connect it, or choose a group to count this payment as spending.</Body>}
        </View>
        {canRepeat(t.name) && (
          <Section>
            <SwitchRow label="Do this for every one" hint={`All payments named ${name}, now and later.`} value={every} onChange={setEvery} />
          </Section>
        )}
        {incoming ? [income, spending] : spending}
        {group('Not counted', KINDS, 'For money you only moved, or a one-off you had saved up for.')}
        {!incoming && income}
        {t.chosen && (
          <Section>
            <ActionRow label="Undo my choice" onPress={() => choose(null)} />
          </Section>
        )}
      </Screen>
      <SheetHeader title="What was this?" />
    </>
  )
}
