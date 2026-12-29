import { Stack, router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { banks, refresh } from '../../../../apps/bucketwise/banks'
import { Bars } from '../../../../apps/bucketwise/Bars'
import { Calendar } from '../../../../apps/bucketwise/Calendar'
import { Columns } from '../../../../apps/bucketwise/Columns'
import { drinkers, netSavings } from '../../../../apps/bucketwise/core/drinkers'
import { addMonths, monthsBetween } from '../../../../apps/bucketwise/core/plan'
import { monthOf } from '../../../../apps/bucketwise/core/sort'
import { INCOME, NOT_COUNTED } from '../../../../apps/bucketwise/core/spending'
import { Pipe } from '../../../../apps/bucketwise/Pipe'
import { useSpending } from '../../../../apps/bucketwise/spending'
import { Start } from '../../../../apps/bucketwise/Start'
import { Deep, Floor, Swim, useSea } from '../../../../apps/bucketwise/Deep'
import { emptyData, store } from '../../../../apps/bucketwise/store'
import { Transactions } from '../../../../apps/bucketwise/Transactions'
import { usePlan } from '../../../../apps/bucketwise/usePlan'
import { longDay, longMonth, monthName, shortDay, useToday } from '../../../../kit/date'
import { TabBar } from '../../../../kit/nav'
import { dollars, plural } from '../../../../kit/text'
import { Look } from '../../../../kit/theme'
import { ActionRow, Body, Heading, Hero, MeterRow, Notice, Row, Screen, Section, Segments } from '../../../../kit/ui'
import { useStore } from '../../../../kit/store'

const budget = () => router.push('/bucketwise/budget')
const openLine = (id: string, month: string) => router.push({ pathname: '/bucketwise/line', params: { id, month } })

export default function MonthScreen() {
  const { example, accounts } = useStore(store)
  const { keys } = useStore(banks)
  const { sorted, summary, names } = useSpending()
  const { income, plan, spend, started } = usePlan()
  const sea = useSea()
  const today = useToday()
  const thisMonth = today.slice(0, 7)
  const [chosen, setChosen] = useState<string | null>(null)
  const [view, setView] = useState<'budget' | 'calendar'>('budget')
  const [day, setDay] = useState<string | null>(null)

  if (!sorted.length && !started && !spend) {
    return (
      <>
        <Start />
        <TabBar />
      </>
    )
  }

  const madeUp = example && (
    <Notice action="Start with mine" onPress={() => store.set(emptyData)}>
      This is an example with made-up numbers.
    </Notice>
  )
  const pay = income.month.net

  if (!sorted.length) {
    const left = pay - spend
    return (
      <>
        <Screen>
          <Hero label={started ? 'Left to save each month' : 'Planned spending each month'} value={dollars(started ? left : spend)} bad={started && left < -0.5}>
            {started && <Body>{`${dollars(pay)} take-home pay, less ${dollars(spend)} you plan to spend.`}</Body>}
          </Hero>
          {madeUp}
          <Section title="Money out">
            {summary.categories.filter((c) => c.planned).map((c) => <Row key={c.id} label={c.label} value={dollars(c.planned!)} />)}
            <ActionRow label={spend ? 'Change planned amounts' : 'Plan your spending'} onPress={budget} />
          </Section>
          <Section footer="Then each month fills in by itself, day by day.">
            <Row label="Connect a bank" onPress={() => router.navigate('/bucketwise/accounts')} />
          </Section>
        </Screen>
        <TabBar />
      </>
    )
  }

  const firstDay = sorted.reduce((min, t) => (t.date < min ? t.date : min), today)
  const firstMonth = firstDay.slice(0, 7)
  const month = chosen && chosen >= firstMonth && chosen <= thisMonth ? chosen : thisMonth
  const now = month === thisMonth
  const m = monthOf(sorted, month)
  const kept = m.income - m.spent
  const name = longMonth(month, today)
  const go = (to: string) => {
    setChosen(to)
    setDay(null)
  }
  const partial = month === firstMonth && Number(firstDay.slice(8)) > 4

  // A month that history only partly covers would look cheaper than it was.
  const from = Number(firstDay.slice(8)) > 4 && firstMonth !== thisMonth ? addMonths(firstMonth, 1) : firstMonth
  const last = Math.max(0, monthsBetween(from, thisMonth))
  const recent = Array.from({ length: Math.min(6, last + 1) }, (_, i) => addMonths(thisMonth, i - Math.min(5, last))).map((x) => monthOf(sorted, x))

  const lines = summary.categories
    .map((c) => ({ ...c, spent: m.totals[c.id] ?? 0 }))
    .filter((c) => c.planned || Math.abs(c.spent) > 0.5 || c.average > 0.5)
    .sort((a, b) => (b.planned ?? b.average) - (a.planned ?? a.average) || b.spent - a.spent)
  const moved = Object.entries(NOT_COUNTED).filter(([id]) => Math.abs(m.totals[id] ?? 0) > 0.5)
  const words = (c: (typeof lines)[number]) => {
    if (c.planned === null) return c.average > 0.5 ? `Usually about ${dollars(c.average)}` : 'Not planned'
    const left = c.planned - c.spent
    return left < -0.5 ? `${dollars(-left)} over ${dollars(c.planned)}` : `${dollars(Math.max(0, left))} left of ${dollars(c.planned)}`
  }

  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <Look.Provider value={sea}>
        <Screen color={sea.bottom} onRefresh={keys && !example ? refresh : undefined}>
          <Deep />
          <Pipe list={drinkers(m.totals, summary.categories)} income={m.income} kept={kept} saved={accounts.length ? netSavings(accounts) : null} labels={names} month={month} when={`${now ? 'so far ' : ''}in ${name}`} />
          {partial && <Body small soft style={{ paddingHorizontal: 4 }}>{`Your bank's history starts on ${shortDay(firstDay)}, so this month is not complete.`}</Body>}
          {started && (
            <Section title="Goals">
              {plan.goals.map(({ goal, saved, target, status }) =>
                goal.mode === 'target' ? (
                  <MeterRow
                    key={goal.id}
                    label={goal.name}
                    value={dollars(saved)}
                    share={target > 0 ? Math.min(1, saved / target) : 0}
                    hint={`${status === 'done' ? 'Saved' : status === 'on-track' ? 'On track' : 'Behind'} · ${dollars(target)} by ${monthName(goal.targetDate)}`}
                    onPress={() => router.navigate('/bucketwise/plan')}
                  />
                ) : (
                  <Row key={goal.id} label={goal.name} hint="Every month" value={dollars(goal.monthlyAmount)} onPress={() => router.navigate('/bucketwise/plan')} />
                ),
              )}
              {plan.goals.length === 0 && <ActionRow label="Add a goal" onPress={() => router.push('/bucketwise/goal')} />}
            </Section>
          )}
          {madeUp}
          <Swim />
          <Bars
            done={!now}
            groups={[
              ...(started ? [{ title: 'Money in', actual: m.income, planned: pay }] : [{ title: 'Money in', actual: m.income }]),
              { title: 'Money out', actual: m.spent, planned: spend },
            ]}
          />
          {m.questions.length > 0 && (
            <Transactions
              title={plural(m.questions.length, 'quick question')}
              footer={`${m.questions.length === 1 ? 'This is' : 'These are'} not counted until you say what ${m.questions.length === 1 ? 'it was' : 'they were'}.`}
              list={m.questions}
              names={names}
              first={3}
            />
          )}
          <Segments
            label="Show as"
            value={view}
            options={[
              ['budget', 'Budget'],
              ['calendar', 'Calendar'],
            ]}
            onChange={setView}
          />

          {view === 'calendar' ? (
            <>
              <View style={{ gap: 10 }}>
                <Calendar month={month} days={m.days} today={today} picked={day} onPick={setDay} />
                <Body small soft style={{ paddingHorizontal: 4 }}>
                  The stronger the color, the more you spent. Money you only moved is left out.
                </Body>
              </View>
              <Transactions key={day ?? month} title={day ? longDay(day) : `All of ${name}`} list={day ? m.list.filter((t) => t.date === day) : m.list} names={names} dates={!day} />
            </>
          ) : (
            <>
              <Section title="Money out">
                {lines.map((c) => (
                  <MeterRow key={c.id} label={c.label} hint={words(c)} value={dollars(c.spent)} share={c.planned ? c.spent / c.planned : null} onPress={() => openLine(c.id, month)} />
                ))}
                <Row bold label="Total" value={dollars(m.spent)} />
                <ActionRow label="Change planned amounts" onPress={budget} />
              </Section>
              <Section title="Money in">
                {Object.entries(INCOME)
                  .filter(([id]) => id === 'income' || Math.abs(m.totals[id] ?? 0) > 0.5)
                  .map(([id, label]) => (
                    <Row key={id} label={label} hint={id === 'income' && started ? `${dollars(pay)} expected after tax` : undefined} value={dollars(m.totals[id] ?? 0)} onPress={() => openLine(id, month)} />
                  ))}
                {!started && <ActionRow label="Add your income to see what to expect" onPress={() => router.navigate('/bucketwise/income')} />}
              </Section>
              {moved.length > 0 && (
                <Section title="Moved, not spent" footer="Investing, saving and paying your card never count as spending. Card purchases count on the day you make them.">
                  {moved.map(([id, label]) => {
                    const amount = m.totals[id]
                    const back = amount < 0 && (id === 'invest' || id === 'saving')
                    return <Row key={id} label={back ? `Taken out of ${label.toLowerCase()}` : label} value={dollars(Math.abs(amount))} onPress={() => openLine(id, month)} />
                  })}
                </Section>
              )}
            </>
          )}
          <Swim back />
          {recent.length > 1 && (
            <View style={{ gap: 10 }}>
              <Heading>Month by month</Heading>
              <Columns months={recent} picked={month} today={today} onPick={go} />
            </View>
          )}
          <Floor />
        </Screen>
      </Look.Provider>
      <TabBar
        right={[
          { icon: 'chevron.left', label: 'Earlier month', disabled: month <= firstMonth, onPress: () => go(addMonths(month, -1)) },
          { icon: 'chevron.right', label: 'Later month', disabled: now, onPress: () => go(addMonths(month, 1)) },
        ]}
      />
    </>
  )
}
