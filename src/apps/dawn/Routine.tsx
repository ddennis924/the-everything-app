import { useState } from 'react'
import { Linking, Pressable, StyleSheet, TextInput, View } from 'react-native'
import { tick } from '../../kit/feel'
import { Sheet } from '../../kit/Sheet'
import { useStore } from '../../kit/store'
import { Look, useColors } from '../../kit/theme'
import { ActionRow, Body, Glyph, PickerRow, Section, SwitchRow, TextButton } from '../../kit/ui'
import { mayCall } from './calls'
import { addStep, doneOn, editStep, keepStep, MOST, moveStep, removeStep, startOver, stepsOf, type Step } from './core'
import { useSheetLook } from './look'
import { store } from './store'

const clock = (wake: number) => new Date(2027, 0, 1, 0, wake).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const TIMES = Array.from({ length: 33 }, (_, i) => 240 + i * 15)

function StepRow({ step, place }: { step: Step; place: number }) {
  const c = useColors(), [name, setName] = useState(step.name), [note, setNote] = useState(step.note)
  return (
    <View style={s.row}>
      <View style={s.words}>
        <TextInput
          accessibilityLabel="Name" value={name} placeholder="What to do" placeholderTextColor={c.faint} multiline submitBehavior="blurAndSubmit" returnKeyType="done" maxLength={60}
          onChangeText={(v) => { setName(v); if (v.trim()) store.set(editStep(step.id, { name: v.trim() })) }}
          onBlur={() => { if (!name.trim()) setName(step.name) }}
          style={[s.name, { color: c.ink }]}
        />
        {step.until ? <Body small soft>Gone from tomorrow</Body> : (
          <TextInput
            accessibilityLabel={`A note under ${step.name}`} value={note} placeholder="Note" placeholderTextColor={c.faint} multiline submitBehavior="blurAndSubmit" returnKeyType="done" maxLength={100}
            onChangeText={(v) => { setNote(v); store.set(editStep(step.id, { note: v.trim() })) }}
            style={[s.note, { color: c.soft }]}
          />
        )}
      </View>
      {step.until ? <TextButton label="Keep it" onPress={() => { tick(); store.set(keepStep(step.id)) }} /> : (
        <>
          {place > 1 && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Move ${step.name} up`} onPress={() => { tick(); store.set(moveStep(step.id, place - 1)) }} style={({ pressed }) => [s.button, pressed && s.dim]}>
              <Glyph name="arrow.up" size={17} color={c.soft} />
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={`Take out ${step.name}`} onPress={() => { tick(); store.set(removeStep(step.id)) }} style={({ pressed }) => [s.button, pressed && s.dim]}>
            <Glyph name="xmark" size={15} color={c.soft} />
          </Pressable>
        </>
      )}
    </View>
  )
}

function Inside() {
  const c = useColors(), d = useStore(store), steps = stepsOf(d), [fresh, setFresh] = useState(''), [refused, setRefused] = useState(false)
  const add = () => {
    if (!fresh.trim()) return
    store.set(addStep({ name: fresh.trim(), note: '', kind: 'do' }))
    setFresh('')
  }
  /** iOS asks the first time. The switch says what for. */
  const call = async (on: boolean) => {
    if (!on) return store.set((x) => ({ ...x, wake: null }))
    const may = await mayCall().catch(() => false)
    setRefused(!may)
    if (may) store.set((x) => ({ ...x, wake: 420 }))
  }
  return (
    <>
      <Section footer={refused ? 'Notifications are off for Everything.' : undefined}>
        <SwitchRow label="Remind me until I'm done" value={d.wake !== null} onChange={(on) => void call(on)} />
        {d.wake !== null && <PickerRow label="From" value={d.wake} options={[...new Set([...TIMES, d.wake])].sort((a, b) => a - b).map((t) => [t, clock(t)] as const)} onChange={(wake) => store.set((x) => ({ ...x, wake }))} />}
        {refused && <ActionRow label="Open Settings" onPress={() => void Linking.openURL('app-settings:').catch(() => {})} />}
      </Section>
      <Section>
        {steps.map((step, i) => <StepRow key={step.id} step={step} place={i + 1} />)}
        {steps.length < MOST && (
          <View key="add" style={s.row}>
            <TextInput accessibilityLabel="Add something" value={fresh} onChangeText={setFresh} onSubmitEditing={add} submitBehavior="submit" returnKeyType="done" maxLength={60} placeholder="Add" placeholderTextColor={c.faint} style={[s.name, s.words, s.fresh, { color: c.ink }]} />
            {!!fresh.trim() && <TextButton label="Add" bold onPress={add} />}
          </View>
        )}
      </Section>
      <Section>
        <ActionRow label="Change photo" onPress={() => { tick(); store.set((x) => ({ ...x, view: x.view + 1 })) }} />
        <ActionRow label="Redo today" disabled={!doneOn(d).length} onPress={() => { tick(); store.set((x) => startOver(x)) }} />
      </Section>
    </>
  )
}

/** Where you change what your morning holds, and when it calls you. */
export function Routine({ onClose }: { onClose: () => void }) {
  return (
    <Look.Provider value={useSheetLook()}>
      <Sheet title="Edit" onClose={onClose}><Inside /></Sheet>
    </Look.Provider>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingLeft: 16, paddingRight: 10, paddingVertical: 8 },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1 },
  name: { fontSize: 17, paddingTop: 2, paddingBottom: 2 },
  note: { fontSize: 14, paddingTop: 2, paddingBottom: 2 },
  fresh: { minHeight: 44 },
  dim: { opacity: 0.5 },
})
