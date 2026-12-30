import { useState, type ReactNode } from 'react'
import { Linking, Modal, StyleSheet, View } from 'react-native'
import { confirm } from '../../kit/confirm'
import { askToRemind } from '../../kit/outside'
import { useStore } from '../../kit/store'
import { Look, useColors } from '../../kit/theme'
import { ActionRow, Body, Heading, Notice, PickerRow, Row, Screen, Section, SwitchRow, TextButton, TextRow } from '../../kit/ui'
import { APPS, clock, daysAgo, daysWaiting, newPerson, replied, savePerson, setNever, waitedSince, type Person } from './core'
import { usePaper } from './paper'
import { store } from './store'

/** A sheet with its own top line, because this app is a single page. */
function Sheet({ title, onClose, onSave, children }: { title: string; onClose: () => void; onSave?: () => void; children: ReactNode }) {
  const paper = usePaper()
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <Look.Provider value={paper}>
        <Screen>
          <View style={s.top}>
            <TextButton label={onSave ? 'Cancel' : 'Close'} onPress={onClose} />
            {onSave && <TextButton bold label="Save" onPress={onSave} />}
          </View>
          <Heading>{title}</Heading>
          {children}
        </Screen>
      </Look.Provider>
    </Modal>
  )
}

const DAYS = [0, 1, 2, 3, 4, 5, 6, 7, 10, 14, 21, 30]

export function EditPerson({ person, onClose }: { person: Person | null; onClose: () => void }) {
  const [p, setP] = useState<Person>(() => person ?? newPerson())
  const [problem, setProblem] = useState('')
  const set = (change: Partial<Person>) => {
    setProblem('')
    setP((old) => ({ ...old, ...change }))
  }
  const days = daysWaiting(p), options = [...new Set([...DAYS, days])].sort((a, b) => a - b)
  const save = () => {
    const name = p.name.trim(), about = p.about?.trim()
    if (!name) return setProblem('Say who is waiting.')
    if (store.get().people.some((x) => x.id !== p.id && x.name.toLowerCase() === name.toLowerCase())) return setProblem(`${name} is already waiting.`)
    store.set(savePerson({ ...p, name, about: about || undefined }))
    onClose()
  }
  return (
    <Sheet title={person ? person.name : 'Who is waiting?'} onClose={onClose} onSave={save}>
      {problem !== '' && <Notice warning>{problem}</Notice>}
      <Section>
        <TextRow label="Name" placeholder="Sam" autoFocus={!person} maxLength={100} value={p.name} onChangeText={(name) => set({ name })} />
        <TextRow label="About" placeholder="Optional" maxLength={200} value={p.about ?? ''} onChangeText={(about) => set({ about })} />
        <PickerRow label="Where" value={p.app ?? ''} options={[['', 'Anywhere'], ...APPS.map((a) => [a.name, a.name] as const)]} onChange={(app) => set({ app: app || undefined })} />
        <PickerRow label="Waiting since" value={days} options={options.map((n) => [n, waitedSince(n)] as const)} onChange={(n) => set({ since: daysAgo(n) })} />
      </Section>
      {person && (
        <Section footer="For shops, banks and codes. You can let a name back in under Reminders and names.">
          <ActionRow danger label="Never add this name again" onPress={() => confirm(`Never add “${person.name}”?`, 'Their messages will be left out from now on.', 'Never add', () => {
            store.set(setNever(person.name, true))
            onClose()
          })} />
          <ActionRow danger label="Take off the list" onPress={() => {
            store.set(replied(person.id))
            onClose()
          }} />
        </Section>
      )}
    </Sheet>
  )
}

const HOURS = [[-1, 'Off'], ...Array.from({ length: 24 }, (_, h) => [h, clock(h)] as const)] as readonly (readonly [number, string])[]

export function Settings({ onClose }: { onClose: () => void }) {
  const d = useStore(store)
  return (
    <Sheet title="Reminders and names" onClose={onClose}>
      <Section footer="Only when someone is waiting, and at most once a day.">
        <PickerRow label="Daily reminder" value={d.hour ?? -1} options={HOURS} onChange={(h) => store.set((x) => ({ ...x, hour: h < 0 ? null : h }))} />
      </Section>
      <Section footer="Off, Claude only knows how many people are waiting, and the name of anyone you mention. No names go to your own server either way.">
        <SwitchRow label="Let Claude see who is waiting" value={d.claude} onChange={(claude) => store.set((x) => ({ ...x, claude }))} />
      </Section>
      {d.never.length > 0 && (
        <Section title="Never added" footer="Tap a name to let it in again.">
          {d.never.map((name) => <ActionRow key={name} label={name} onPress={() => store.set(setNever(name, false))} />)}
        </Section>
      )}
    </Sheet>
  )
}

const STEPS = [
  ['Open Shortcuts and tap +', 'Choose Automation, then Notification.'],
  ['Pick your messaging apps', 'You can pick more than one.'],
  ['Add the action “Send to an App”', 'Search for it. Set App to Replies.'],
  ['Fill in Title', 'Tap it, choose the Notification variable, then Title.'],
  ['Fill in Details and From', 'Details is the notification’s Subtitle. From is its App, then Bundle Identifier.'],
  ['Tap the arrow beside the trigger', 'Turn Automation on and Confirm Before Run off.'],
] as const

/** How to let the Shortcuts app add people. iOS only lets you turn this on yourself. */
export function Setup({ onClose }: { onClose: () => void }) {
  const d = useStore(store), c = useColors()
  return (
    <Sheet title="Add people from messages" onClose={onClose}>
      <Body soft>With iOS 27, the Shortcuts app can tell Replies who sent you a message. You set it up once. Replies gets the name and the app, never what they wrote.</Body>
      <Notice>{d.heard ? `It works. The last one came ${waitedSince(daysWaiting({ since: d.heard })).toLowerCase()}.` : 'Nothing has come in yet. Send yourself a message from another phone to try it.'}</Notice>
      <Section>
        {STEPS.map(([label, hint], i) => <Row key={label} label={label} hint={hint} lead={<View style={[s.step, { backgroundColor: c.pale }]}><Body small bold>{String(i + 1)}</Body></View>} />)}
        <ActionRow label="Open Shortcuts" onPress={() => void askToRemind().catch(() => {}).then(() => Linking.openURL('shortcuts://')).catch(() => {})} />
      </Section>
      <Section footer="Off, a message with a group’s name in it is left out.">
        <SwitchRow label="Add messages in group chats" value={d.groups} onChange={(groups) => store.set((x) => ({ ...x, groups }))} />
      </Section>
      <Body small soft>iOS can miss a message when many come at once. Muted chats, and apps you lock with Face ID, don’t come through. Replies can’t see when you answer, so you tick people off yourself.</Body>
    </Sheet>
  )
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, marginBottom: -12 },
  step: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
})
