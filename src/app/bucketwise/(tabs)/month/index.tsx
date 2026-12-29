import { Stack, router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { banks, refresh } from '../../../../apps/bucketwise/banks'
import { Bars } from '../../../../apps/bucketwise/Bars'
import { Calendar } from '../../../../apps/bucketwise/Calendar'
import { Columns } from '../../../../apps/bucketwise/Columns'
import { drinkers, netSavings } from '../../../../apps/bucketwise/core/groups'
import { addMonths, bucketAccounts, monthsBetween } from '../../../../apps/bucketwise/core/plan'
import { monthOf } from '../../../../apps/bucketwise/core/sort'
import { INCOME, NOT_COUNTED } from '../../../../apps/bucketwise/core/spending'
import { Face } from '../../../../apps/bucketwise/Face'
import { Pipe } from '../../../../apps/bucketwise/Pipe'
import { paint } from '../../../../apps/bucketwise/pipeArt'
import { useSpending } from '../../../../apps/bucketwise/spending'
import { Sorter } from '../../../../apps/bucketwise/Sorter'
import { Start } from '../../../../apps/bucketwise/Start'
import { Deep, Floor, Swim } from '../../../../apps/bucketwise/Deep'
import { emptyData, store } from '../../../../apps/bucketwise/store'
import { Transactions } from '../../../../apps/bucketwise/Transactions'
import { usePlan } from '../../../../apps/bucketwise/usePlan'
import { longDay, longMonth, monthName, shortDay, useToday } from '../../../../kit/date'
import { TabBar } from '../../../../kit/nav'
import { dollars, plural } from '../../../../kit/text'
import { useDark } from '../../../../kit/theme'
import { ActionRow, Body, Heading, Hero, MeterRow, Notice, Row, Screen, Section, Segments } from '../../../../kit/ui'
import { useStore } from '../../../../kit/store'

const budget = () => router.push('/bucketwise/budget')
const openLine = (id: string, month: string, title = '') => router.push({ pathname: '/bucketwise/expenses', params: { ids: id, month, title } })

export default function MonthScreen() {
  const { example, accounts, groups, goals } = useStore(store)
  const { keys } = useStore(banks)
  const { sorted, summary, names } = useSpending()
  const { income, plan, spend, started } = usePlan()
  const water = paint(useDark())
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
            <ActionRow label={spend ? 'Change your groups' : 'Plan your spending'} onPress={budget} />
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
  const put = m.totals.bucket ?? 0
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

  const waiting = sorted.filter((t) => t.question && t.date.slice(0, 7) < month)
  const earlierMonth = waiting.reduce((max, t) => (t.date > max ? t.date : max), '').slice(0, 7)
  const earlier = earlierMonth ? { month: earlierMonth, label: `${plural(waiting.filter((t) => t.date.startsWith(earlierMonth)).length, 'payment')} to sort in ${longMonth(earlierMonth, today)}` } : null

  // Your groups, in your order, then what is in none of them yet.
  const lines = summary.categories.map((c) => ({ ...c, spent: m.totals[c.id] ?? 0 })).filter((c) => c.id !== 'other' || c.spent > 0.5)
  const moved = Object.entries(NOT_COUNTED).filter(([id]) => Math.abs(m.totals[id] ?? 0) > 0.5)
  const words = (c: (typeof lines)[number]) => {
    if (c.planned === null) return c.average > 0.5 ? `Usually about ${dollars(c.average)}` : 'Not planned'
    const left = c.planned - c.spent
    return left < -0.5 ? `${dollars(-left)} over ${dollars(c.planned)}` : `${dollars(Math.max(0, left))} left of ${dollars(c.planned)}`
  }

  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <Screen color={water.hillMid} onRefresh={keys && !example ? refresh : undefined}>
        <Deep />
        <Pipe list={drinkers(m.totals, groups, summary.categories)} income={m.income} kept={m.kept} saved={accounts.length ? netSavings(accounts, bucketAccounts(goals)) : null} month={month} when={`${now ? 'so far ' : ''}in ${name}${put > 0.5 ? `,\nafter ${dollars(put)} for buckets` : put < -0.5 ? `,\nwith ${dollars(-put)} from buckets` : ''}`} />
        <Sorter key={`sort-${month}`} list={m.questions} earlier={earlier} onEarlier={go} />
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
        <Bars
          done={!now}
          groups={[
            ...(started ? [{ title: 'Money in', actual: m.income, planned: pay }] : [{ title: 'Money in', actual: m.income }]),
            { title: 'Money out', actual: m.spent, planned: spend },
          ]}
        />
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
              {lines.map((c) =>
                c.id === 'other' ? (
                  <Row key={c.id} label={c.label} hint="Sort these at the top of the page" value={dollars(c.spent)} />
                ) : (
                  <MeterRow key={c.id} lead={<Face id={groups.find((g) => g.id === c.id)?.look ?? 'other'} />} label={c.label} hint={words(c)} value={dollars(c.spent)} share={c.planned ? c.spent / c.planned : null} onPress={() => openLine(c.id, month, c.label)} />
                ),
              )}
              <Row bold label="Total" value={dollars(m.spent)} />
              <ActionRow label="Change your groups" onPress={budget} />
            </Section>
            <Section title="Money in">
              {Object.entries(INCOME)
                .filter(([id]) => id === 'income' || Math.abs(m.totals[id] ?? 0) > 0.5)
                .map(([id, label]) => (
                  <Row key={id} label={label} hint={id === 'income' && started ? `${dollars(pay)} expected after tax` : undefined} value={dollars(m.totals[id] ?? 0)} onPress={() => openLine(id, month, label)} />
                ))}
              {!started && <ActionRow label="Add your income to see what to expect" onPress={() => router.navigate('/bucketwise/income')} />}
            </Section>
            {moved.length > 0 && (
              <Section title="Moved, not spent" footer="Investing, saving and paying your card never count as spending. Card purchases count on the day you make them.">
                {moved.map(([id, label]) => {
                  const amount = m.totals[id]
                  const back = amount < 0 && (id === 'invest' || id === 'saving' || id === 'bucket')
                  return <Row key={id} label={back ? `Taken out of ${label.toLowerCase()}` : label} value={dollars(Math.abs(amount))} onPress={() => openLine(id, month, label)} />
                })}
              </Section>
            )}
          </>
        )}
        {recent.length > 1 && (
          <View style={{ gap: 10 }}>
            <Heading>Month by month</Heading>
            <Columns months={recent} picked={month} today={today} onPick={go} />
          </View>
        )}
        <Swim />
        <Floor />
      </Screen>
      <TabBar
        right={[
          { icon: 'chevron.left', label: 'Earlier month', disabled: month <= firstMonth, onPress: () => go(addMonths(month, -1)) },
          { icon: 'chevron.right', label: 'Later month', disabled: now, onPress: () => go(addMonths(month, 1)) },
        ]}
      />
    </>
  )
}
