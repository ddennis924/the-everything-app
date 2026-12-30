import { useEffect, useState } from 'react'
import { AppState, Linking, StyleSheet, View } from 'react-native'
import Svg, { Path, Rect } from 'react-native-svg'
import { done, tick } from '../../kit/feel'
import { mayRemind } from '../../kit/outside'
import { useStore } from '../../kit/store'
import { Look, useColors, useHexColors } from '../../kit/theme'
import { useToday } from '../../kit/useToday'
import { Body, GlassTile, Glyph, Notice, Opening, Row, Screen, Section, TextButton } from '../../kit/ui'
import { clock, inOrder, linkOf, replied, savePerson, type Person } from './core'
import { Envelope } from './Envelope'
import { usePaper } from './paper'
import { EditPerson, Settings, Setup } from './Sheets'
import { store } from './store'

type Open = { sheet: 'person'; person: Person | null } | { sheet: 'settings' } | { sheet: 'setup' } | null

/** Everyone who is waiting for your reply, longest first. */
export default function Page() {
  const paper = usePaper()
  return <Look.Provider value={paper}><Desk /></Look.Provider>
}

function Desk() {
  const c = useColors()
  const d = useStore(store), allowed = useStore(mayRemind), people = inOrder(d.people)
  const [open, setOpen] = useState<Open>(null)
  const [gone, setGone] = useState<Person | null>(null)
  // Whose messages you went to, and whether you are back.
  const [visit, setVisit] = useState<{ id: string; back: boolean } | null>(null)
  useToday() // Draws the days again when a new one starts.

  useEffect(() => {
    if (!gone) return
    const timer = setTimeout(() => setGone(null), 7000)
    return () => clearTimeout(timer)
  }, [gone])
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setVisit((v) => v && { ...v, back: true })
    })
    return () => sub.remove()
  }, [])

  const reply = (p: Person) => {
    done()
    store.set(replied(p.id))
    setGone(p)
    setVisit(null)
  }
  const go = (p: Person) => {
    tick()
    setVisit({ id: p.id, back: false })
    // The app may not be on this phone.
    Linking.openURL(linkOf(p)!).catch(() => setVisit(null))
  }

  return (
    <>
      <Screen
        foot={
          <View style={s.foot}>
            {gone && (
              <View style={[s.gone, { backgroundColor: c.ink }]}>
                <Body small style={[s.grow, { color: c.page }]} oneLine>{`Replied to ${gone.name}`}</Body>
                <TextButton label="Undo" color={c.page} bold onPress={() => {
                  tick()
                  store.set(savePerson(gone))
                  setGone(null)
                }} />
              </View>
            )}
            <GlassTile label="Add someone" style={s.add} onPress={() => setOpen({ sheet: 'person', person: null })}>
              <View style={s.inAdd}>
                <Glyph name="plus" size={18} color={c.tint} />
                <Body bold style={{ color: c.tint }}>Add someone</Body>
              </View>
            </GlassTile>
          </View>
        }
      >
        <Opening>{people.length === 0 ? 'Nobody is waiting' : people.length === 1 ? '1 person is waiting' : `${people.length} people are waiting`}</Opening>
        {people.length === 0 ? <Empty /> : (
          <View style={s.pile}>
            {people.map((p) => (
              <Envelope
                key={p.id}
                person={p}
                asking={visit?.id === p.id && visit.back}
                onOpen={() => go(p)}
                onEdit={() => setOpen({ sheet: 'person', person: p })}
                onReplied={() => reply(p)}
                onNotYet={() => setVisit(null)}
              />
            ))}
          </View>
        )}
        {allowed === false && d.hour !== null && <Notice action="Open Settings" onPress={() => void Linking.openSettings()}>Notifications are off for this app, so it can’t remind you.</Notice>}
        <Section>
          <Row label="Add people from messages" hint={d.heard ? 'On, through Shortcuts' : 'Set up once in Shortcuts'} onPress={() => setOpen({ sheet: 'setup' })} />
          <Row label="Reminders and names" hint={d.hour === null ? 'No reminder' : `Reminds you at ${clock(d.hour)}`} onPress={() => setOpen({ sheet: 'settings' })} />
        </Section>
      </Screen>
      {open?.sheet === 'person' && <EditPerson person={open.person} onClose={() => setOpen(null)} />}
      {open?.sheet === 'settings' && <Settings onClose={() => setOpen(null)} />}
      {open?.sheet === 'setup' && <Setup onClose={() => setOpen(null)} />}
    </>
  )
}

/** A letter that has been opened, and nothing left to answer. */
function Empty() {
  const c = useHexColors()
  return (
    <View style={s.empty}>
      <Svg width={170} height={134} viewBox="0 0 170 134">
        <Path d="M12 56L85 6l73 50z" fill={c.pale} stroke={c.tint} strokeWidth={2} strokeLinejoin="round" />
        <Rect x={32} y={24} width={106} height={80} rx={4} fill={c.card} stroke={c.tint} strokeWidth={2} />
        <Path d="M66 54l13 13 26-28" stroke={c.bad} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M12 56v66a6 6 0 0 0 6 6h134a6 6 0 0 0 6-6V56L85 98z" fill={c.card} stroke={c.tint} strokeWidth={2} strokeLinejoin="round" />
        <Path d="M14 126l56-37M156 126l-56-37" stroke={c.tint} strokeWidth={2} strokeLinecap="round" />
      </Svg>
      <Body soft style={s.center}>Add someone you still have to write back to. You can also say it in Ask.</Body>
    </View>
  )
}

const s = StyleSheet.create({
  pile: { gap: 14 },
  foot: { alignItems: 'center', gap: 10 },
  gone: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderCurve: 'continuous', paddingHorizontal: 18, paddingVertical: 8 },
  grow: { flex: 1 },
  add: { borderRadius: 26 },
  inAdd: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 30, paddingHorizontal: 18 },
  empty: { alignItems: 'center', gap: 20, paddingVertical: 16, paddingHorizontal: 24 },
  center: { textAlign: 'center' },
})
