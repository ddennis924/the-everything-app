import { useLocalSearchParams } from 'expo-router'
import { CATEGORIES, NOT_SPENDING } from '../../apps/bucketwise/core/spending'
import { setCategory, store } from '../../apps/bucketwise/store'
import { shortDay } from '../../kit/date'
import { closeSheet, SheetHeader } from '../../kit/nav'
import { Body, Row, Screen, Section } from '../../kit/ui'
import { useStore } from '../../kit/store'

export default function TransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const t = useStore(store).transactions.find((x) => x.id === id)
  const choose = (category: string) => {
    store.set(setCategory(id, category))
    closeSheet()
  }
  const list = (options: Record<string, string>) => Object.entries(options).map(([k, label]) => <Row key={k} label={label} picked={(t?.ownCategory ?? t?.category) === k} onPress={() => choose(k)} />)
  return (
    <>
      <Screen onGlass>
        <Body soft>{t ? `${t.name}, ${shortDay(t.date)}` : 'This transaction is gone.'}</Body>
        {t && <Section title="Spending">{list(CATEGORIES)}</Section>}
        {t && <Section title="Not spending">{list(NOT_SPENDING)}</Section>}
      </Screen>
      <SheetHeader title="Category" />
    </>
  )
}
