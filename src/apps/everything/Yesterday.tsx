import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { done as finished, thump, tick } from '../../kit/feel'
import type { PieceProps } from '../../kit/offering'
import { useStore } from '../../kit/store'
import { Glyph } from '../../kit/ui'
import { useToday } from '../../kit/useToday'
import { closeness, dayBefore, log, real, shortNames, unlog, type Kind } from './core'
import { faces } from './faces'
import { ICON } from './glass'
import { colorOf, Someone } from './Someone'
import { store } from './store'

const WAYS: [Kind, string][] = [['text', 'Texted'], ['call', 'Called'], ['seen', 'Saw']]
const FACE = 60, FIRST = 12
const LIGHT = { ink: '#1b1a22', soft: '#5d5b69', fill: 'rgba(20,18,40,0.08)', on: '#1b1a22', onInk: '#ffffff' }
const DARK = { ink: '#ffffff', soft: '#c6c5d0', fill: 'rgba(255,255,255,0.14)', on: '#ffffff', onInk: '#08080b' }

/** The question about yesterday, for another app to show. The map isn't in it, only the people. */
export default function Yesterday({ done, dark }: PieceProps) {
  const c = dark ? DARK : LIGHT, d = useStore(store), have = useStore(faces), today = useToday(), day = dayBefore(today, 1)
  const [kind, setKind] = useState<Kind>('text'), [all, setAll] = useState(false)
  const labels = useMemo(() => shortNames(d.friends), [d.friends])
  const near = useMemo(() => new Map(d.friends.map((f) => [f.id, closeness(f, day)])), [d.friends, day])
  // In the order they had at first, so nobody moves away under your finger.
  const [order] = useState(() => new Map([...d.friends].sort((a, b) => near.get(b.id)! - near.get(a.id)!).map((f, i) => [f.id, i])))
  const people = [...d.friends].sort((a, b) => (order.get(a.id) ?? 1e6) - (order.get(b.id) ?? 1e6)), shown = all ? people : people.slice(0, FIRST)
  const how = (id: number) => real(d.friends.find((f) => f.id === id)!).filter((x) => x.day === day).map((x) => x.kind)
  const count = people.filter((f) => how(f.id).length).length

  const answer = (id: number) => {
    const on = how(id).includes(kind)
    if (on) tick(); else thump()
    store.set((now) => (on ? unlog(now, id, day, kind) : log(now, id, { day, kind, from: 'hand' })))
  }
  const end = () => {
    finished()
    // Orbit itself doesn't ask about yesterday again, also when it was never opened.
    if (people.length) store.set((now) => ({ ...now, seen: true, asked: now.asked < day ? day : now.asked }))
    done(count ? `${count}` : 'nobody')
  }

  return (
    <View style={s.all}>
      {people.length ? (
        <>
          <View style={[s.segments, { backgroundColor: c.fill }]}>
            {WAYS.map(([k, label]) => (
              <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: k === kind }} onPress={() => { tick(); setKind(k) }} style={[s.segment, k === kind && { backgroundColor: c.on }]}>
                <Glyph name={ICON[k]} size={15} color={k === kind ? c.onInk : c.ink} />
                <Text style={[s.small, { color: k === kind ? c.onInk : c.ink }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.people}>
            {shown.map((f) => {
              const ways = how(f.id)
              return (
                <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={f.name} accessibilityState={{ selected: ways.includes(kind) }} accessibilityValue={{ text: ways.map((k) => WAYS.find(([w]) => w === k)![1]).join(', ') }} onPress={() => answer(f.id)} style={({ pressed }) => [s.one, pressed && s.pressed]}>
                  <View style={[s.ring, { borderColor: ways.length ? colorOf(f.color) : 'transparent' }]}><Someone id={f.id} color={f.color} face={have[f.id]} size={FACE} close={Math.max(0.3, near.get(f.id)!)} still /></View>
                  <View style={s.ways}>{ways.map((k) => <View key={k} style={[s.way, { backgroundColor: c.on }]}><Glyph name={ICON[k]} size={10} color={c.onInk} /></View>)}</View>
                  <Text numberOfLines={1} style={[s.name, { color: ways.length ? c.ink : c.soft }]}>{labels.get(f.id) ?? f.name}</Text>
                </Pressable>
              )
            })}
          </View>
          {shown.length < people.length && <Pressable accessibilityRole="button" onPress={() => { tick(); setAll(true) }} style={s.more}><Text style={[s.small, { color: c.ink }]}>{`Show all ${people.length}`}</Text></Pressable>}
        </>
      ) : <Text style={[s.empty, { color: c.soft }]}>Nobody is in Orbit yet. Add friends there, and they show up here.</Text>}
      <Pressable accessibilityRole="button" onPress={end} style={({ pressed }) => [s.finish, { backgroundColor: count ? c.on : c.fill }, pressed && s.pressed]}>
        <Text style={[s.strong, { color: count ? c.onInk : c.ink }]}>{count ? `That's everyone (${count})` : people.length ? 'Nobody' : 'Go on'}</Text>
      </Pressable>
    </View>
  )
}

const s = StyleSheet.create({
  all: { gap: 18, alignSelf: 'stretch' },
  segments: { flexDirection: 'row', borderRadius: 22, padding: 4 },
  segment: { flex: 1, minHeight: 40, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  small: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  people: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  one: { width: '25%', alignItems: 'center', gap: 4 },
  ring: { borderWidth: 2.5, borderRadius: 40, padding: 3 },
  ways: { position: 'absolute', top: FACE - 6, flexDirection: 'row', gap: 2 },
  way: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 14, lineHeight: 19, fontWeight: '500', paddingHorizontal: 2 },
  more: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  finish: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  strong: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  empty: { fontSize: 16, lineHeight: 22, textAlign: 'center' },
  pressed: { opacity: 0.6 },
})
