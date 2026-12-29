import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { monthsBetween, overclaimed, type GoalPlan } from '../../../../apps/bucketwise/core/plan'
import { exampleData } from '../../../../apps/bucketwise/example'
import { useSpending } from '../../../../apps/bucketwise/spending'
import { emptyData, moveGoal, saveGoal, store } from '../../../../apps/bucketwise/store'
import { headline, usePlan } from '../../../../apps/bucketwise/usePlan'
import { monthName, useToday } from '../../../../kit/date'
import { TabBar } from '../../../../kit/nav'
import { dollars, plural } from '../../../../kit/text'
import { useColors, useDark } from '../../../../kit/theme'
import { ActionRow, Body, Card, MenuButton, Notice, NumberRow, Row, Screen, Section, TextButton } from '../../../../kit/ui'
import { useStore } from '../../../../kit/store'

const STATUS = { done: 'Saved', 'on-track': 'On track', late: 'Late', short: 'Not funded' } as const
const LIGHT = { tax: '#f2a600', payroll: '#00b894', spend: '#f47230', goals: '#257de0', free: '#c5ccd6', track: '#d9e8fb' }
const DARK = { tax: '#d28e05', payroll: '#00a888', spend: '#e76624', goals: '#338ced', free: '#4a5565', track: '#1d3450' }

const addGoal = () => router.push('/bucketwise/goal')
const bar = <TabBar right={[{ icon: 'plus', label: 'Add a goal', onPress: addGoal }]} />

export default function PlanScreen() {
  const { profile, goals, accounts, settings, example } = useStore(store)
  const spending = useSpending()
  const today = useToday()
  const dark = useDark()
  const colors = dark ? DARK : LIGHT
  const [payChange, setPayChange] = useState(0)
  const [spendChange, setSpendChange] = useState(0)
  const trying = payChange !== 0 || spendChange !== 0

  const { income, plan, spend, started } = usePlan(payChange, spendChange)

  if (!started) {
    return (
      <>
        <Screen>
          <Body>Bucketwise works out your take-home pay, subtracts what you spend, and checks the rest against your goals.</Body>
          <Section title="Start here">
            <Row label="Add your income" hint="For your taxes and take-home pay" onPress={() => router.navigate('/bucketwise/income')} />
            <Row label="Add your spending" hint="Type it in, or connect a bank" onPress={() => router.navigate('/bucketwise/spending')} />
            <Row label="Add a goal" hint={goals.length ? `${plural(goals.length, 'goal')} so far` : 'A trip, a car, an emergency fund, retirement'} onPress={addGoal} />
          </Section>
          {!goals.length && (
            <Section>
              <ActionRow label="See an example first" onPress={() => store.set(exampleData)} />
            </Section>
          )}
        </Screen>
        {bar}
      </>
    )
  }

  const { month } = income
  const behind = plan.goals.filter((g) => g.goal.mode === 'target' && (g.status === 'late' || g.status === 'short')).length
  const funded = plan.goals.reduce((sum, g) => sum + g.funded, 0)
  const parts = [
    { key: 'tax', label: 'Taxes', value: month.taxes },
    { key: 'payroll', label: 'Retirement and benefits', value: month.retirement + month.health + month.hsa + month.afterTax },
    { key: 'spend', label: 'Spending', value: Math.min(spend, Math.max(0, month.net)) },
    { key: 'goals', label: 'Goals', value: funded },
    { key: 'free', label: 'Left over', value: Math.max(0, plan.available - funded) },
  ] as const
  const bonus = Object.values(income.bonuses).reduce((a, b) => a + b, 0)
  const {
    amount,
    long: [before, after],
  } = headline(plan)

  return (
    <>
      <Screen>
        {example && (
          <Notice action="Start with mine" onPress={() => store.set(emptyData)}>
            This is an example with made-up numbers.
          </Notice>
        )}
        <Card>
          {trying && (
            <Body small soft bold>
              With the changes you are trying
            </Body>
          )}
          <Body style={s.headline}>
            {before}
            <Text style={s.amount}>{dollars(amount)}</Text>
            {after}
          </Body>
          {behind > 0 && plan.available >= 0 && <Body>{`${behind} of ${plural(goals.length, 'goal')} would miss ${behind === 1 ? 'its' : 'their'} date.`}</Body>}
          <View accessible accessibilityRole="image" accessibilityLabel={parts.map((p) => `${p.label} ${dollars(p.value)}`).join(', ')} style={s.bar}>
            {parts
              .filter((p) => p.value > 0.5)
              .map((p) => (
                <View key={p.key} style={[s.part, { flexGrow: p.value, backgroundColor: colors[p.key] }]} />
              ))}
          </View>
          <View style={s.legend}>
            {parts.map((p) => (
              <View key={p.key} style={s.legendRow}>
                <View style={[s.dot, { backgroundColor: colors[p.key] }]} />
                <Body soft style={s.grow}>
                  {p.label}
                </Body>
                <Body bold style={s.figures}>
                  {dollars(p.value)}
                </Body>
              </View>
            ))}
          </View>
          <Body small soft>
            {`An average month in ${profile.taxYear}: ${dollars(month.gross)} before tax, ${dollars(month.net)} take-home.`}
            {bonus > 0.5 ? ` Your bonus adds about ${dollars(bonus)} after tax${settings.bonusToGoals ? ', which goes to unfinished goals in order' : ''}.` : ''}
          </Body>
        </Card>

        {spending.months === 0 && spend === 0 && (
          <Notice warning action="Add your spending" onPress={() => router.navigate('/bucketwise/spending')}>
            Your spending is still $0, so there looks to be more left over than there is.
          </Notice>
        )}
        {overclaimed(goals, accounts).map(({ account, claimed }) => (
          <Notice key={account.id} warning>
            {`Your goals count ${dollars(claimed)} in ${account.name}, but it holds ${dollars(account.balance)}. Lower the saved amount on one of them.`}
          </Notice>
        ))}

        {goals.length > 0 ? (
          <Section title="Goals, most important first">
            {plan.goals.map((g, i) => (
              <GoalRow
                key={g.goal.id}
                plan={g}
                today={today}
                first={i === 0}
                last={i === goals.length - 1}
                bonusHelps={bonus > 0.5 && settings.bonusToGoals}
                track={colors.track}
                fill={colors.goals}
              />
            ))}
          </Section>
        ) : (
          <Section title="Goals">
            <ActionRow label="Add a goal" onPress={addGoal} />
          </Section>
        )}

        <Section title="Try a change" footer="Nothing here is saved. Use a minus sign for less.">
          <NumberRow label="Pay goes up or down" suffix="%" signed value={payChange} onChange={(n) => setPayChange(Math.max(-100, n))} />
          <NumberRow label="Monthly spending changes" prefix="$" signed value={spendChange} onChange={setSpendChange} />
          {trying && (
            <ActionRow
              label="Clear changes"
              onPress={() => {
                setPayChange(0)
                setSpendChange(0)
              }}
            />
          )}
        </Section>
      </Screen>
      {bar}
    </>
  )
}

function GoalRow({ plan: g, today, first, last, bonusHelps, track, fill }: { plan: GoalPlan; today: string; first: boolean; last: boolean; bonusHelps: boolean; track: string; fill: string }) {
  const c = useColors()
  const { goal, finish } = g
  const edit = () => router.push({ pathname: '/bucketwise/goal', params: { id: goal.id } })
  const missing = g.required - g.funded
  const late = finish ? monthsBetween(goal.targetDate, finish) : 0
  const share = g.target > 0 ? Math.min(1, g.saved / g.target) : 0
  const behind = g.status === 'late' || g.status === 'short'
  const pace = !behind
    ? missing > 0.5 && g.status !== 'done'
      ? `Gets ${dollars(g.funded)} a month at first, then catches up as earlier goals finish${bonusHelps ? ' and bonuses arrive' : ''}.`
      : ''
    : [
        missing > 0.5 && `Gets ${dollars(g.funded)} of the ${dollars(g.required)} it needs each month.`,
        goal.mode === 'target' && (finish ? `At this pace it is ready in ${monthName(finish)}${late > 0 ? `, ${plural(late, 'month')} late` : ''}.` : 'At this pace it does not get there.'),
      ]
        .filter(Boolean)
        .join(' ')
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityHint="Edits this goal" onPress={edit} style={({ pressed }) => [s.goal, pressed && { backgroundColor: c.fill }]}>
        <View style={[s.goalTop, s.besideMenu]}>
          <Body bold style={s.grow}>
            {goal.name}
          </Body>
          <Text style={[s.status, { color: behind ? c.bad : c.good, backgroundColor: behind ? c.badBg : c.goodBg }]}>{STATUS[g.status]}</Text>
        </View>
        {goal.mode === 'target' && (
          <View accessibilityLabel={`${Math.round(share * 100)}% saved`} style={[s.meter, { backgroundColor: track }]}>
            <View style={[s.meterFill, { width: `${share * 100}%`, backgroundColor: fill }]} />
          </View>
        )}
        <Body small>
          {goal.mode === 'target' ? `${dollars(g.saved)} of ${dollars(g.target)} by ${monthName(goal.targetDate)}` : `${dollars(goal.monthlyAmount)} every month`}
          {goal.mode === 'target' && g.status !== 'done'
            ? ` · ${g.required > 0.5 ? `${dollars(g.required)} a month` : 'nothing more from take-home pay'}${g.fromPayroll > 0.5 ? `, plus ${dollars(g.fromPayroll)} from payroll` : ''}`
            : ''}
        </Body>
        {goal.inflate && goal.mode === 'target' && <Body small soft>{`${dollars(goal.target)} in today's money`}</Body>}
        {pace !== '' && (
          <Body small soft={!behind}>
            {pace}
          </Body>
        )}
      </Pressable>
      {behind && finish && late > 0 && goal.targetDate >= today.slice(0, 7) && (
        <View style={s.under}>
          <TextButton label={`Move the date to ${monthName(finish)}`} onPress={() => store.set(saveGoal({ ...goal, targetDate: finish }))} />
        </View>
      )}
      <View style={s.menu}>
        <MenuButton
          label={`More for ${goal.name}`}
          items={[
            { label: 'Edit', icon: 'pencil', onPress: edit },
            { label: 'Move up', icon: 'arrow.up', disabled: first, onPress: () => store.set(moveGoal(goal.id, -1)) },
            { label: 'Move down', icon: 'arrow.down', disabled: last, onPress: () => store.set(moveGoal(goal.id, 1)) },
          ]}
        />
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  headline: { fontSize: 27, lineHeight: 33, letterSpacing: -0.3 },
  amount: { fontWeight: '700' },
  bar: { flexDirection: 'row', gap: 2, height: 28 },
  part: { flexBasis: 0, minWidth: 4, borderRadius: 4 },
  legend: { gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 3 },
  grow: { flex: 1 },
  figures: { fontVariant: ['tabular-nums'] },
  goal: { padding: 16, gap: 8 },
  besideMenu: { paddingRight: 36 },
  menu: { position: 'absolute', top: 6, right: 6 },
  under: { paddingHorizontal: 16, paddingBottom: 12, marginTop: -6 },
  goalTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  status: { fontSize: 13, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7, overflow: 'hidden' },
  meter: { height: 8, borderRadius: 4, overflow: 'hidden' },
  meterFill: { height: 8, borderRadius: 4 },
})
