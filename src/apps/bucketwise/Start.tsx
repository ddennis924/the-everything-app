import { router } from 'expo-router'
import { plural } from '../../kit/text'
import { ActionRow, Body, Row, Screen, Section } from '../../kit/ui'
import { useStore } from '../../kit/store'
import { exampleData } from './example'
import { store } from './store'

/** What you see before there is anything to show. */
export function Start() {
  const goals = useStore(store).goals.length
  return (
    <Screen>
      <Body>See what each month really costs, what you keep, and whether that is enough for your goals.</Body>
      <Section title="Start here">
        <Row label="Add your income" hint="Works out your taxes and take-home pay" onPress={() => router.navigate('/bucketwise/income')} />
        <Row label="Connect a bank" hint="Fills in what you spend" onPress={() => router.navigate('/bucketwise/accounts')} />
        <Row label="Plan your spending" hint="Or type it in yourself" onPress={() => router.push('/bucketwise/budget')} />
        <Row label="Add a goal" hint={goals ? `${plural(goals, 'goal')} so far` : 'A rainy day, a vacation, a house, retirement'} onPress={() => router.push('/bucketwise/goal')} />
      </Section>
      {!goals && (
        <Section>
          <ActionRow label="See an example first" onPress={() => store.set(exampleData)} />
        </Section>
      )}
    </Screen>
  )
}
