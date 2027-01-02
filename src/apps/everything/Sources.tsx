import { useEffect, useState } from 'react'
import { shortDay, today } from '../../kit/date'
import { createStore, useStore } from '../../kit/store'
import { ActionRow, Body, Card, PickerRow, Row, Section, TextRow } from '../../kit/ui'
import { readCalendar, type Plan } from './calendar'
import { sync, syncContacts } from './Contacts'
import { askAt, fromCalendar } from './core'
import { TallPanel } from './Panels'
import { store } from './store'

const plans = createStore<Plan[] | null>(null), problem = createStore(''), busy = createStore(false)

async function read(link: string) {
  if (busy.get()) return
  busy.set(() => true)
  try {
    const found = await readCalendar(link)
    if (store.get().link === link) {
      plans.set(() => found)
      problem.set(() => '')
      store.set((d) => ({ ...d, read: Date.now() }))
    }
  } catch (e) {
    if (store.get().link === link) problem.set(() => (e as Error).message)
  } finally {
    busy.set(() => false)
  }
  // Another address was filled in meanwhile.
  const now = store.get().link
  if (now && now !== link) void read(now)
}

/** Reads the calendar when the map opens, and looks again for everyone who joins it. */
export function useCalendar() {
  const d = useStore(store), found = useStore(plans), names = d.friends.map((f) => [f.name, ...f.also].join()).join()
  useEffect(() => { if (d.link && !plans.get()) void read(d.link) }, [d.link])
  useEffect(() => { if (found) store.set((now) => fromCalendar(now, found)) }, [found, names])
}

/** How the last look at Contacts went, in words. */
function synced({ busy: now, done, photos, numbers, lost, wrong }: ReturnType<typeof sync.get>) {
  if (wrong === 'no') return 'Orbit may not see your contacts. You can allow it in Settings, under Contacts.'
  if (wrong) return 'Your contacts could not be read. Try again in a moment.'
  if (now || !done) return 'Brings over new photos and missing numbers of the friends on your map. Once you allow it, this happens by itself when you open Orbit. Photos you chose here stay.'
  const some = (n: number, what: string) => (n ? [`${n} ${n === 1 ? what : `${what}s`}`] : []), came = [...some(photos, 'new photo'), ...some(numbers, 'new number')].join(' and ')
  const names = lost.length > 3 ? `${lost.slice(0, 3).join(', ')} and ${lost.length - 3} more` : lost.join(', ')
  return `${came ? `${came} came over.` : 'Nothing new in Contacts.'}${lost.length ? ` Not found by name: ${names}. Tap them on the map, then the dots, and Use photo from Contacts.` : ''}`
}

/** What counts, and where it comes from. */
export function Sources({ top, bottom, onClose, onFace, onAsk, onPeople, onPhotos }: { top: number; bottom: number; onClose: () => void; /** Picks your own face. */ onFace: () => void; /** Opens the question of the day. */ onAsk: () => void; /** Picks friends from Contacts. */ onPeople: () => void; /** Names faces in your photos. */ onPhotos: () => void }) {
  const [more, setMore] = useState(false), how = useStore(sync), d = useStore(store), wrong = useStore(problem), reading = useStore(busy), [link, setLink] = useState(d.link)
  const save = (next: string) => {
    plans.set(() => null)
    problem.set(() => '')
    store.set((now) => ({ ...now, link: next.trim(), read: 0 }))
  }
  return (
    <TallPanel title="You" top={top} bottom={bottom} onClose={onClose}>
      <Section><ActionRow label="Choose your photo" onPress={onFace} /><ActionRow label="Add friends from Contacts" onPress={onPeople} /><ActionRow label="Add friends from Photos" onPress={onPhotos} /></Section>
      {d.friends.length > 0 && <Section title="Contacts" footer={synced(how)}><ActionRow label="Sync with Contacts" busy={how.busy} onPress={() => void syncContacts()} /></Section>}
      <Section title="Every day" footer="It asks once who you talked to the day before, and you tap their faces. The finished app reminds you at this time, unless you answered already.">
        <PickerRow label="Ask me" value={askAt(d) ?? -1} options={[...new Set([6, 7, 8, 9, 10, 11, askAt(d) ?? 9])].sort((a, b) => a - b).map((h): [number, string] => [h, `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`]).concat([[-1, 'Never']])} onChange={(h) => store.set((now) => ({ ...now, hour: h < 0 ? null : h }))} />
        <ActionRow label={d.friends.length ? 'Answer now' : 'See an example'} onPress={onAsk} />
      </Section>
      <Section title="What counts" footer="Days count, not messages. Warmth fades with quiet time, and slower for friends you are rarely in touch with. Someone drifts away when it is quiet for twice as long as usual, or for a month while Orbit doesn't know yet. Drag someone to put them where they feel right.">
        <Row label="Seeing each other" value="Most" />
        <Row label="A call" value="Half of that" />
        <Row label="A text" hint="More when you both wrote" value="A little" />
      </Section>
      {!more && <Section footer="Notifications and your calendar can answer part of it for you. Not needed to start."><ActionRow label="Let it fill in by itself" onPress={() => setMore(true)} /></Section>}
      {more && <Section title="Notifications" footer={d.heard ? `Last one: ${shortDay(d.heard.day)}, from ${d.heard.source}.` : 'Nothing has come in yet. This works in the finished app.'}>
        <Row label="1. Open Shortcuts" hint="Under Automation, add a new one: When I receive a notification." />
        <Row label="2. Pick your chat apps" hint="Messages and Messenger, and Phone for missed calls. Leave the filter empty." />
        <Row label="3. Add Send to an App" hint="Choose Orbit. Title is the title of the notification, From is the app it came from." />
        <Row label="4. Let it run by itself" hint="Turn off Confirm Before Run. Under Info, Privacy, turn on Allow Running When Locked." />
      </Section>}
      {more && <Section title="Calendar" footer={wrong || (d.read ? `Last read ${shortDay(today(new Date(d.read)))}. Past plans with a friend's name in them count as seeing each other.` : "Paste your calendar's private address. In Google Calendar it is under the calendar's settings, as the secret address in iCal format. It stays on this iPhone.")}>
        <TextRow label="Address" value={link} onChangeText={setLink} placeholder="https://" autoCapitalize="none" autoCorrect={false} keyboardType="url" secureTextEntry={link === d.link && link !== ''} />
        {link.trim() !== d.link ? <ActionRow label={link.trim() ? 'Use this calendar' : 'Stop reading it'} onPress={() => save(link)} /> : d.link ? <ActionRow label="Read it again" busy={reading} onPress={() => void read(d.link)} /> : null}
      </Section>}
      {d.ignored.length > 0 && <Section title="Left out" footer="Tap a name to let it count again.">
        {d.ignored.map((n) => <ActionRow key={n} label={n} onPress={() => store.set((now) => ({ ...now, ignored: now.ignored.filter((x) => x !== n) }))} />)}
      </Section>}
      <Card><Body soft small>Only names, numbers, days and small faces are kept. What someone wrote never gets here, and numbers and faces stay on this iPhone.</Body></Card>
    </TallPanel>
  )
}
