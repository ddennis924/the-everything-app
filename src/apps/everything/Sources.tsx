import { useEffect, useState } from 'react'
import { shortDay } from '../../kit/date'
import { Sheet } from '../../kit/Sheet'
import { createStore, useStore } from '../../kit/store'
import { ActionRow, Body, Card, PickerRow, Row, Section, TextRow } from '../../kit/ui'
import { readCalendar, type Plan } from './calendar'
import { fromCalendar } from './core'
import { store } from './store'

const plans = createStore<Plan[] | null>(null), problem = createStore(''), busy = createStore(false)

async function read(link: string) {
  if (busy.get()) return
  busy.set(() => true)
  try {
    const found = await readCalendar(link)
    if (store.get().link !== link) return
    plans.set(() => found)
    problem.set(() => '')
    store.set((d) => ({ ...d, read: Date.now() }))
  } catch (e) {
    problem.set(() => (e as Error).message)
  } finally {
    busy.set(() => false)
  }
}

/** Reads the calendar when the map opens, and looks again for everyone who joins it. */
export function useCalendar() {
  const d = useStore(store), found = useStore(plans), names = d.friends.map((f) => [f.name, ...f.also].join()).join()
  useEffect(() => { if (d.link && !plans.get()) void read(d.link) }, [d.link])
  useEffect(() => { if (found) store.set((now) => fromCalendar(now, found)) }, [found, names])
}

/** What counts, and where it comes from. */
export function Sources({ onClose, onFace, onAsk }: { onClose: () => void; /** Picks your own face. */ onFace: () => void; /** Opens the question of the day. */ onAsk: () => void }) {
  const [more, setMore] = useState(false), d = useStore(store), wrong = useStore(problem), reading = useStore(busy), [link, setLink] = useState(d.link)
  const save = (next: string) => {
    plans.set(() => null)
    problem.set(() => '')
    store.set((now) => ({ ...now, link: next.trim(), read: 0 }))
  }
  return (
    <Sheet title="You" onClose={onClose}>
      <Section title="Every day" footer="It asks who you talked to, and you tap their faces. The reminder comes once the app is kept. Until then it asks when you open it.">
        <PickerRow label="Ask me" value={d.hour ?? -1} options={[...new Set([18, 19, 20, 21, 22, 23, ...(d.hour === null ? [] : [d.hour])])].sort((a, b) => a - b).map((h): [number, string] => [h, `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`]).concat([[-1, 'Never']])} onChange={(h) => store.set((now) => ({ ...now, hour: h < 0 ? null : h }))} />
        {d.friends.length > 0 && <ActionRow label="Answer now" onPress={onAsk} />}
        <ActionRow label="Your photo" onPress={onFace} />
      </Section>
      <Section title="What counts" footer="Days count, not messages. Warmth fades with quiet time, and slower for friends you are rarely in touch with. Drag someone to put them where they feel right.">
        <Row label="Seeing each other" value="Most" />
        <Row label="A call" value="Half of that" />
        <Row label="A text" hint="More when you both wrote" value="A little" />
      </Section>
      {!more && <Section footer="Notifications and your calendar can answer part of it for you. Not needed to start."><ActionRow label="Let it fill in by itself" onPress={() => setMore(true)} /></Section>}
      {more && <Section title="Notifications"footer={d.heard ? `Last one: ${shortDay(d.heard.day)}, from ${d.heard.source}.` : 'Nothing has come in yet. This works once the app is kept, not while it is still being made.'}>
        <Row label="1. Open Shortcuts" hint="Under Automation, add a new one: When I receive a notification." />
        <Row label="2. Pick your chat apps" hint="Messages and Messenger, and Phone for missed calls. Leave the filter empty." />
        <Row label="3. Add Send to an App" hint="Choose Orbit. Title is the title of the notification, From is the app it came from." />
        <Row label="4. Let it run by itself" hint="Turn off Confirm Before Run. Under Info, Privacy, turn on Allow Running When Locked." />
      </Section>}
      {more && <Section title="Calendar" footer={wrong || (d.read ? `Last read ${shortDay(new Date(d.read).toISOString().slice(0, 10))}. Past plans with a friend's name in them count as seeing each other.` : "Paste your calendar's private address. In Google Calendar it is under the calendar's settings, as the secret address in iCal format. It stays on this iPhone.")}>
        <TextRow label="Address" value={link} onChangeText={setLink} placeholder="https://" autoCapitalize="none" autoCorrect={false} keyboardType="url" secureTextEntry={link === d.link && link !== ''} />
        {link.trim() !== d.link ? <ActionRow label={link.trim() ? 'Use this calendar' : 'Stop reading it'} onPress={() => save(link)} /> : d.link ? <ActionRow label="Read it again" busy={reading} onPress={() => void read(d.link)} /> : null}
      </Section>}
      {d.ignored.length > 0 && <Section title="Left out" footer="Tap a name to let it count again.">
        {d.ignored.map((n) => <ActionRow key={n} label={n} onPress={() => store.set((now) => ({ ...now, ignored: now.ignored.filter((x) => x !== n) }))} />)}
      </Section>}
      <Card><Body soft small>Only names, days and small faces are kept. What someone wrote never gets here, and faces stay on this iPhone.</Body></Card>
    </Sheet>
  )
}
