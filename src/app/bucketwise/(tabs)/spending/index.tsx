import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { monthlySpending } from '../../../../apps/bucketwise/core/plan'
import { CATEGORIES, NOT_SPENDING } from '../../../../apps/bucketwise/core/spending'
import { useSpending } from '../../../../apps/bucketwise/spending'
import { setBudget, setSettings, store } from '../../../../apps/bucketwise/store'
import { shortDay } from '../../../../kit/date'
import { TabBar } from '../../../../kit/nav'
import { dollars } from '../../../../kit/text'
import { ActionRow, Body, NumberRow, PickerRow, Row, Screen, Section } from '../../../../kit/ui'
import { useStore } from '../../../../kit/store'

const LABELS: Record<string, string> = { ...CATEGORIES, ...NOT_SPENDING }
const PERIODS = [
  [1, 'Last full month'],
  [3, 'Last 3 months'],
  [6, 'Last 6 months'],
  [12, 'Last 12 months'],
] as const

export default function SpendingScreen() {
  const { settings, transactions, accounts } = useStore(store)
  const spending = useSpending()
  const [filter, setFilter] = useState('')
  const [limit, setLimit] = useState(40)
  const hasData = spending.months > 0
  const rows = hasData ? [...spending.categories].sort((a, b) => (b.planned ?? b.average) - (a.planned ?? a.average)) : spending.categories
  const shown = transactions.filter((t) => !filter || (t.ownCategory ?? t.category) === filter)

  return (
    <>
      <Screen>
        <View style={s.top}>
          <Body style={s.figure}>
            {dollars(monthlySpending(spending))}
            <Body soft> a month</Body>
          </Body>
          <Body soft>
            {hasData
              ? 'Your plan uses the average for each category. Type an amount to use that instead.'
              : 'Type what you spend in a normal month, or connect a bank under Accounts and it fills in by itself.'}
          </Body>
        </View>
        {hasData && (
          <Section footer={`${shortDay(spending.from!)} to ${shortDay(spending.to!)}${spending.months < settings.spendingMonths ? ', all the history there is' : ''}`}>
            <PickerRow label="Average over" value={settings.spendingMonths} options={PERIODS} onChange={(spendingMonths) => store.set(setSettings({ spendingMonths }))} />
          </Section>
        )}
        <Section title="Each month">
          {rows.map((c) => (
            <NumberRow
              key={c.id}
              late
              label={c.label}
              hint={hasData && c.planned !== null ? `Average ${dollars(c.average)}` : undefined}
              prefix="$"
              value={c.planned}
              placeholder={hasData ? Math.round(c.average).toLocaleString('en-US') : '0'}
              onChange={(n) => store.set(setBudget(c.id, n))}
              onClear={() => store.set(setBudget(c.id, null))}
            />
          ))}
        </Section>
        {transactions.length > 0 && (
          <Section title="Transactions" footer="Tap one to change its category. Set one-off costs you saved up for to Ignore, so they don't raise your average.">
            <PickerRow
              label="Show"
              value={filter}
              options={[['', 'All categories'], ...Object.entries(LABELS)]}
              onChange={(f) => {
                setFilter(f)
                setLimit(40)
              }}
            />
            {shown.slice(0, limit).map((t) => (
              <Row
                key={t.id}
                label={t.name}
                value={`${t.amount < 0 ? '+' : ''}$${Math.abs(t.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                hint={[shortDay(t.date), LABELS[t.ownCategory ?? t.category], accounts.find((a) => a.id === t.accountId)?.name, t.pending && 'pending'].filter(Boolean).join(' · ')}
                onPress={() => router.push({ pathname: '/bucketwise/transaction', params: { id: t.id } })}
              />
            ))}
            {shown.length === 0 && <Row label="Nothing in this category" />}
            {shown.length > limit && <ActionRow label="Show more" onPress={() => setLimit(limit + 80)} />}
          </Section>
        )}
      </Screen>
      <TabBar />
    </>
  )
}

const s = StyleSheet.create({ top: { gap: 4 }, figure: { fontSize: 40, lineHeight: 48, fontWeight: '700', letterSpacing: -0.5 } })
