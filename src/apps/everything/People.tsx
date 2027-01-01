import { useImage } from '@shopify/react-native-skia'
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, FlatList, Image, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { done, tick } from '../../kit/feel'
import { mayUse, openSettings, people } from '../../kit/personal'
import { createStore, useStore } from '../../kit/store'
import { Glyph } from '../../kit/ui'
import { fromBelow } from './calm'
import { bring, byName, type Data } from './core'
import { cut, faces, setFace } from './faces'
import { Glass, useSky } from './glass'
import { store } from './store'

// Picks friends from Contacts. You say how close, and tap everyone that goes for. Only who you pick is kept.

const RINGS: [close: number, label: string][] = [[0.75, 'Very close'], [0.5, 'Close'], [0.25, 'Further']]
interface One { name: string; phone?: string; photo: string | null }

/** Photos from Contacts that are still on their way to the map. */
const coming = createStore<{ id: number; uri: string }[]>([])

async function everyone(): Promise<One[] | null> {
  const found = await people()
  if (!found) return null
  // The same person is often in there twice.
  const all = new Map<string, One>()
  for (const p of found) {
    const name = p.name.replace(/\s+/g, ' ').trim(), key = name.toLowerCase(), had = all.get(key)
    if (name) all.set(key, { name: had?.name ?? name, phone: had?.phone ?? p.phones[0], photo: had?.photo ?? p.photo })
  }
  return [...all.values()].sort((a, b) => a.name.localeCompare(b.name))
}
/** What picking someone would still add. */
function news(d: Data, have: Record<string, string>, p: One): 'new' | 'more' | 'none' {
  const known = byName(d, p.name)
  return !known ? 'new' : (p.phone && !d.reach?.[known.id]?.phone) || (p.photo && !have[known.id]) ? 'more' : 'none'
}

type Step = 'looking' | 'ask' | 'no' | 'wrong' | One[]
export function People({ top, bottom, onClose }: { top: number; bottom: number; onClose: () => void }) {
  const c = useSky(), d = useStore(store), have = useStore(faces), [step, setStep] = useState<Step>('looking'), [ring, setRing] = useState(0.5), [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Record<string, number>>({}), count = Object.keys(picked).length
  const load = async () => {
    setStep('looking')
    try { setStep((await everyone()) ?? 'no') } catch { setStep('wrong') }
  }
  useEffect(() => {
    mayUse('contacts').then((may) => { if (may === 'yes') void load(); else setStep(may) }, () => setStep('wrong'))
  }, [])

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return Array.isArray(step) ? step.filter((p) => words.every((w) => p.name.toLowerCase().includes(w))) : []
  }, [step, query])
  const pick = (p: One) => {
    tick()
    Keyboard.dismiss()
    // A second tap takes them out again, or moves them when you chose another distance in between.
    setPicked(({ [p.name]: was, ...rest }) => (was === ring ? rest : { ...rest, [p.name]: ring }))
  }
  const add = () => {
    if (!Array.isArray(step)) return
    const mine = step.filter((p) => picked[p.name] !== undefined)
    store.set((now) => mine.reduce<Data>((all, p) => bring(all, p, picked[p.name]), { ...now, seen: true }))
    const photos = mine.flatMap((p) => { const id = byName(store.get(), p.name)?.id; return p.photo && id !== undefined && !have[id] ? [{ id, uri: p.photo }] : [] })
    coming.set((was) => [...was, ...photos])
    done()
    onClose()
  }

  const button = (label: string, onPress: () => void) => <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.main, { backgroundColor: c.on }, pressed && s.pressed]}><Text style={[s.strong, { color: c.onInk }]}>{label}</Text></Pressable>
  const note = (text: string, label?: string, onPress?: () => void) => <View style={s.note}><Text style={[s.text, { color: c.soft }]}>{text}</Text>{label && onPress && button(label, onPress)}</View>
  return (
    <Animated.View entering={fromBelow()} style={[s.place, { top, bottom: bottom + 10 }]}>
      <Glass style={s.pane}>
        <View style={s.head}>
          <Text style={[s.title, { color: c.ink }]}>From Contacts</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={onClose} style={[s.off, { backgroundColor: c.fill }]}><Glyph name="xmark" size={14} color={c.ink} /></Pressable>
        </View>
        {step === 'looking' && <View style={s.note}><ActivityIndicator color={c.soft} /></View>}
        {step === 'ask' && note('Pick your friends, and their name, number and photo come along. Only the people you pick are kept, on this iPhone.', 'Show my contacts', () => void load())}
        {step === 'no' && note('Orbit may not see your contacts. You can allow it in Settings, under Contacts, or add friends by name.', 'Open Settings', () => void openSettings())}
        {step === 'wrong' && note('Your contacts could not be read.', 'Try again', () => void load())}
        {Array.isArray(step) && <>
          <View style={[s.segments, { backgroundColor: c.fill }]}>
            {RINGS.map(([close, label]) => (
              <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: ring === close }} onPress={() => { tick(); setRing(close) }} style={[s.segment, ring === close && { backgroundColor: c.on }]}>
                <Text style={[s.small, { color: ring === close ? c.onInk : c.ink }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput value={query} onChangeText={setQuery} placeholder="Search" accessibilityLabel="Search your contacts" placeholderTextColor={c.soft} autoCorrect={false} keyboardAppearance="dark" returnKeyType="done" clearButtonMode="while-editing" style={[s.search, { color: c.ink, backgroundColor: c.fill }]} />
          <FlatList
            data={shown} keyExtractor={(p) => p.name} style={s.fill} contentContainerStyle={s.list} indicatorStyle="white" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets extraData={[picked, d, have]}
            ListEmptyComponent={<Text style={[s.text, s.none, { color: c.soft }]}>{step.length ? 'Nobody by that name.' : 'There is nobody in the contacts Orbit may see.'}</Text>}
            renderItem={({ item: p }) => {
              const what = news(d, have, p), at = picked[p.name], on = at !== undefined
              const hint = what === 'none' ? 'On the map' : what === 'more' ? 'On the map. Adds what is missing' : on ? RINGS.find(([close]) => close === at)?.[1] : undefined
              return (
                <Pressable accessibilityRole="button" accessibilityState={{ selected: on, disabled: what === 'none' }} disabled={what === 'none'} onPress={() => pick(p)} style={({ pressed }) => [s.one, (pressed || what === 'none') && s.pressed]}>
                  {p.photo ? <Image source={{ uri: p.photo }} style={s.face} /> : <View style={[s.face, { backgroundColor: c.fill }]}><Glyph name="person.fill" size={18} color={c.soft} /></View>}
                  <View style={s.fill}>
                    <Text numberOfLines={1} style={[s.name, { color: c.ink }]}>{p.name}</Text>
                    {hint && <Text style={[s.hint, { color: c.soft }]}>{hint}</Text>}
                  </View>
                  {what !== 'none' && <Glyph name={on ? 'checkmark.circle.fill' : 'circle'} size={24} color={on ? c.on : c.soft} />}
                </Pressable>
              )
            }}
          />
          {count > 0 && button(count === 1 ? 'Add 1 person' : `Add ${count} people`, add)}
        </>}
      </Glass>
    </Animated.View>
  )
}

/** One photo from Contacts, kept the same way as one you cut out yourself. Until then they are an alien. */
function Borrow({ id, uri }: { id: number; uri: string }) {
  const gone = () => coming.set((all) => all.filter((x) => x.id !== id))
  const image = useImage(uri.startsWith('/') ? `file://${uri}` : uri, gone)
  useEffect(() => {
    if (!image) return
    const w = image.width(), h = image.height()
    cut(image, { w, h }, w / 2, h / 2, Math.min(w, h) / 2).then((face) => { if (store.get().friends.some((f) => f.id === id)) setFace(id, face) }, () => {}).finally(gone)
  }, [image]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
/** Brings them over one at a time. Shows nothing itself. */
export function Borrowed() {
  const [next] = useStore(coming)
  return next ? <Borrow key={next.id} id={next.id} uri={next.uri} /> : null
}

const s = StyleSheet.create({
  place: { position: 'absolute', left: 12, right: 12 },
  pane: { flex: 1, borderRadius: 36, borderCurve: 'continuous', overflow: 'hidden', padding: 16, gap: 12 },
  fill: { flex: 1 },
  pressed: { opacity: 0.55 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 6 },
  title: { flex: 1, fontSize: 28, lineHeight: 34, fontWeight: '300', letterSpacing: -0.6 },
  off: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  note: { flex: 1, justifyContent: 'center', gap: 20, paddingHorizontal: 12 },
  text: { fontSize: 17, lineHeight: 23, textAlign: 'center' },
  none: { paddingTop: 30 },
  main: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  strong: { fontSize: 17, lineHeight: 22, fontWeight: '500' },
  small: { fontSize: 14, lineHeight: 18, fontWeight: '500' },
  segments: { flexDirection: 'row', height: 46, borderRadius: 23, padding: 4 },
  segment: { flex: 1, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  search: { height: 44, borderRadius: 22, paddingHorizontal: 18, fontSize: 17 },
  list: { paddingBottom: 12 },
  one: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 6 },
  face: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 17, lineHeight: 22 },
  hint: { fontSize: 13, lineHeight: 17 },
})
