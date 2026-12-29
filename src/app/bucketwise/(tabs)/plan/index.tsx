import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { isOver, monthsBetween, overclaimed, type GoalPlan } from '../../../../apps/bucketwise/core/plan'
import { Start } from '../../../../apps/bucketwise/Start'
import { emptyData, moveGoal, saveGoal, setSettings, store } from '../../../../apps/bucketwise/store'
import { headline, usePlan } from '../../../../apps/bucketwise/usePlan'
import { monthName } from '../../../../kit/date'
import { useToday } from '../../../../kit/useToday'
import { TabBar } from '../../../../kit/nav'
import { dollars, plural } from '../../../../kit/text'
import { useColors } from '../../../../kit/theme'
import { ActionRow, Body, Hero, MenuButton, Meter, Notice, NumberRow, Row, Screen, Section, SwitchRow, TextButton } from '../../../../kit/ui'
import { useStore } from '../../../../kit/store'

const STATUS = { done: 'Saved', 'on-track': 'On track', late: 'Behind', short: 'Not funded' } as const

const addGoal = () => router.push('/bucketwise/goal')
const bar = <TabBar right={[{ icon: 'plus', label: 'Add a goal', onPress: addGoal }]} />

export default function PlanScreen() {
  const { profile, goals, accounts, settings, example } = useStore(store)
  const today = useToday()
  const { income, plan, spend, started } = usePlan()

  if (!started) {
    return (
      <>
        <Start />
        {bar}
      </>
    )
  }

  const { month } = income
  const behind = plan.goals.filter((g) => g.goal.mode === 'target' && (g.status === 'late' || g.status === 'short')).length
  const funded = plan.goals.reduce((sum, g) => sum + g.funded, 0)
  const benefits = month.retirement + month.health + month.hsa + month.afterTax
  const bonus = Object.values(income.bonuses).reduce((a, b) => a + b, 0)
  const grows = goals.some((g) => g.inflate)
  const {
    good,
    amount,
    long: [before, after],
  } = headline(plan)

  return (
    <>
      <Screen>
        <Hero label={before} value={dollars(amount)} bad={!good}>
          <Body>{`${after}.${behind > 0 && plan.available >= 0 ? ` ${behind} of ${plural(goals.length, 'goal')} would miss ${behind === 1 ? 'its' : 'their'} date.` : ''}`}</Body>
        </Hero>
        {example && (
          <Notice action="Start with mine" onPress={() => store.set(emptyData)}>
            This is an example with made-up numbers.
          </Notice>
        )}
        {spend === 0 && (
          <Notice warning action="Plan your spending" onPress={() => router.push('/bucketwise/budget')}>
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
              <GoalRow key={g.goal.id} plan={g} today={today} first={i === 0} last={i === goals.length - 1} bonusHelps={bonus > 0.5 && settings.bonusToGoals} />
            ))}
          </Section>
        ) : (
          <Section title="Goals">
            <ActionRow label="Add a goal" onPress={addGoal} />
          </Section>
        )}

        <Section
          title="Where a month's pay goes"
          footer={`An average month in ${profile.taxYear}.${bonus > 0.5 ? ` Your bonus adds about ${dollars(bonus)} after tax${settings.bonusToGoals ? ', which goes to unfinished goals in order' : ''}.` : ''}`}
        >
          <Row label="Pay before tax" value={dollars(month.gross)} />
          <Row label="Taxes" value={dollars(-month.taxes)} onPress={() => router.navigate('/bucketwise/income')} />
          {benefits > 0.5 && <Row label="Retirement and benefits" value={dollars(-benefits)} />}
          <Row bold label="Take-home pay" value={dollars(month.net)} />
          <Row label="Spending" value={dollars(-spend)} onPress={() => router.push('/bucketwise/budget')} />
          {funded > 0.5 && <Row label="Goals" value={dollars(-funded)} />}
          <Row bold label={plan.available - funded < -0.5 ? 'Short' : 'Left over'} value={dollars(plan.available - funded)} />
        </Section>
        {(bonus > 0.5 || grows) && (
          <Section>
            {bonus > 0.5 && <SwitchRow label="Put bonuses toward goals" value={settings.bonusToGoals} onChange={(bonusToGoals) => store.set(setSettings({ bonusToGoals }))} />}
            {grows && <NumberRow label="Inflation a year" suffix="%" value={settings.inflationPct} onChange={(n) => store.set(setSettings({ inflationPct: Math.min(20, n) }))} />}
          </Section>
        )}
      </Screen>
      {bar}
    </>
  )
}

function GoalRow({ plan: g, today, first, last, bonusHelps }: { plan: GoalPlan; today: string; first: boolean; last: boolean; bonusHelps: boolean }) {
  const c = useColors()
  const { goal, finish } = g
  const edit = () => router.push({ pathname: '/bucketwise/goal', params: { id: goal.id } })
  const missing = g.required - g.funded
  const late = finish ? monthsBetween(goal.targetDate, finish) : 0
  const share = g.target > 0 ? Math.min(1, g.saved / g.target) : 0
  const over = isOver(goal, today)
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
          <Text style={[s.status, { color: behind ? c.bad : c.good, backgroundColor: behind ? c.badBg : c.goodBg }]}>{over ? 'Ready' : STATUS[g.status]}</Text>
        </View>
        {goal.mode === 'target' && (
          <View accessibilityLabel={`${Math.round(share * 100)}% saved`}>
            <Meter share={share} color={c.tint} />
          </View>
        )}
        <Body small>
          {over ? `${dollars(g.saved)} to use. Pick a new month to save for it again.` : goal.mode === 'target' ? `${dollars(g.saved)} of ${dollars(g.target)} by ${monthName(goal.targetDate)}` : `${dollars(goal.monthlyAmount)} every month`}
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
  grow: { flex: 1 },
  goal: { padding: 16, gap: 8 },
  besideMenu: { paddingRight: 36 },
  menu: { position: 'absolute', top: 6, right: 6 },
  under: { paddingHorizontal: 16, paddingBottom: 12, marginTop: -6 },
  goalTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  status: { fontSize: 13, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7, overflow: 'hidden' },
})
