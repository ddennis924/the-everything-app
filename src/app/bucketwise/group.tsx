import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { CATEGORIES } from '../../apps/bucketwise/core/spending'
import type { Group } from '../../apps/bucketwise/core/types'
import { Face } from '../../apps/bucketwise/Face'
import { LOOKS } from '../../apps/bucketwise/pipeArt'
import { useSpending } from '../../apps/bucketwise/spending'
import { deleteGroup, saveGroup, store } from '../../apps/bucketwise/store'
import { confirm } from '../../kit/confirm'
import { closeSheet, SheetHeader } from '../../kit/nav'
import { dollars, newId } from '../../kit/text'
import { useColors } from '../../kit/theme'
import { ActionRow, Heading, Notice, NumberRow, Row, Screen, Section, TextRow } from '../../kit/ui'
import { useStore } from '../../kit/store'

/** One of your groups: its name, its character, its monthly amount and what goes in it. */
export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const { groups, budgets } = useStore(store)
  const { summary } = useSpending()
  const c = useColors()
  const old = groups.find((g) => g.id === id)
  const [group, setGroup] = useState<Group>(() => old ?? { id: `g-${newId()}`, name: '', look: Object.keys(LOOKS).find((look) => !groups.some((g) => g.look === look)) ?? 'housing', holds: [] })
  const [amount, setAmount] = useState<number | null>(old ? (budgets[old.id] ?? null) : null)
  const [problem, setProblem] = useState('')
  const usual = summary.months > 0 && old ? (summary.categories.find((c) => c.id === old.id)?.average ?? 0) : null
  const change = (part: Partial<Group>) => {
    setProblem('')
    setGroup({ ...group, ...part })
  }
  const save = () => {
    if (!group.name.trim()) return setProblem('Give the group a name.')
    store.set(saveGroup({ ...group, name: group.name.trim() }, amount))
    closeSheet()
  }
  const remove = () =>
    confirm(`Delete “${group.name}”?`, 'Its payments will wait under your net savings until you sort them again.', 'Delete', () => {
      store.set(deleteGroup(group.id))
      closeSheet()
    })
  return (
    <>
      <Screen>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        <Section>
          <TextRow label="Name" placeholder="Kids" value={group.name} onChangeText={(name) => change({ name })} />
          <NumberRow
            label="Planned each month"
            hint={usual ? `Usually about ${dollars(usual)}` : undefined}
            prefix="$"
            value={amount}
            placeholder={usual ? Math.round(usual).toLocaleString('en-US') : '0'}
            onChange={setAmount}
            onClear={() => setAmount(null)}
          />
        </Section>
        <View style={s.block}>
          <Heading>Character</Heading>
          <View style={s.looks}>
            {Object.keys(LOOKS).map((look, i) => (
              <Pressable
                key={look}
                accessibilityRole="button"
                accessibilityLabel={`Character ${i + 1}`}
                accessibilityState={{ selected: look === group.look }}
                onPress={() => change({ look })}
                style={[s.look, { backgroundColor: c.card, borderColor: look === group.look ? c.tint : 'transparent' }]}
              >
                <Face id={look} height={70} />
              </Pressable>
            ))}
          </View>
        </View>
        <Section title="What goes in" footer="Your bank labels most payments. The kinds you tick go in this group by themselves, and each kind can only be in one group.">
          {Object.entries(CATEGORIES).filter(([kind]) => kind !== 'other').map(([kind, label]) => {
            const here = group.holds.includes(kind), other = groups.find((g) => g.id !== group.id && g.holds.includes(kind))
            return <Row key={kind} label={label} hint={here ? undefined : other ? `Now in ${other.name}` : 'In no group, so you are asked'} picked={here} onPress={() => change({ holds: here ? group.holds.filter((k) => k !== kind) : [...group.holds, kind] })} />
          })}
        </Section>
        {old && groups.length > 1 && (
          <Section>
            <ActionRow danger label="Delete this group" onPress={remove} />
          </Section>
        )}
      </Screen>
      <SheetHeader title={old ? old.name : 'New group'} onSave={save} />
    </>
  )
}

const s = StyleSheet.create({
  block: { gap: 10 },
  looks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  look: { width: 64, height: 84, alignItems: 'center', justifyContent: 'center', borderRadius: 20, borderCurve: 'continuous', borderWidth: 2.5 },
})
