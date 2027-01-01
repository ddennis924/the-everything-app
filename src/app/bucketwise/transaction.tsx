import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { accountName } from '../../apps/bucketwise/core/accounts'
import { canRepeat, tidy, type Sorted } from '../../apps/bucketwise/core/sort'
import { CATEGORIES, INCOME, NOT_COUNTED } from '../../apps/bucketwise/core/spending'
import { Face } from '../../apps/bucketwise/Face'
import { useSpending } from '../../apps/bucketwise/spending'
import { setCategory, store } from '../../apps/bucketwise/store'
import { longDay } from '../../kit/date'
import { tick } from '../../kit/feel'
import { closeSheet, SheetHeader } from '../../kit/nav'
import { canadian, cents } from '../../kit/text'
import { ActionRow, Body, Row, Screen, Section, SwitchRow } from '../../kit/ui'
import { useStore } from '../../kit/store'

/** Goal buckets are left out: the app sees those moves by itself. */
const { bucket: _, ...KINDS } = NOT_COUNTED

/** Why the app put a payment where it is. */
function reason(t: Sorted, place: string): string {
  if (t.question) return "Your bank's label doesn't say enough"
  if (t.always) return 'You chose this for every one with this name'
  if (t.chosen) return 'You chose this'
  if (t.other) return 'Both ends of the transfer are your accounts'
  const kind = { ...CATEGORIES, ...INCOME, ...NOT_COUNTED }[t.bankSays]
  return !kind || kind === place ? 'From your bank\'s label' : `Your bank calls it ${kind}`
}

/** One payment: which account it came from, why it is where it is, and somewhere else to put it. */
export default function TransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { accounts, items, groups } = useStore(store)
  const { sorted, names } = useSpending()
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
  const name = tidy(t.name), text = t.text ?? t.name
  const incoming = t.amount < 0
  const account = accounts.find((a) => a.id === t.accountId), other = accounts.find((a) => a.id === t.other)
  const bank = items.find((i) => i.id === account?.itemId)?.institution
  const place = names[t.category] ?? INCOME[t.category] ?? NOT_COUNTED[t.category] ?? 'Other'
  const choose = (category: string | null) => {
    tick()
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
          {t.question === 'card' && <Body style={{ paddingTop: 8 }}>What you bought with this card isn't here. Either the card isn't connected, or its bank doesn't go back this far. Connect it, or choose a group to count this payment as spending.</Body>}
        </View>
        <Section>
          {/* Under the label and not beside it, so a long name fits. */}
          <Row label={incoming ? 'Paid into' : 'Paid from'} hint={[accountName(account), bank].filter(Boolean).join(' · ')} />
          {other && <Row label={incoming ? 'Came from' : 'Went to'} hint={accountName(other)} />}
          {text !== name && <Row label="Bank's text" hint={text} />}
          {t.canadian !== undefined && <Row label="In Canadian dollars" hint="Counted in US dollars at the Bank of Canada's rate for that day." value={canadian(-t.canadian)} />}
          {t.where && <Row label="Where" value={t.where} />}
          {t.pending && <Row label="Still pending" hint="The amount can change." />}
          <Row label={t.question ? 'Not sorted yet' : `Counted in ${place}`} hint={reason(t, place)} />
        </Section>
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
      <SheetHeader title="Payment" />
    </>
  )
}
