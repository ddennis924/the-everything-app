import { useImage } from '@shopify/react-native-skia'
import { useRef, useState } from 'react'
import { Alert, Image, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler'
import { done, tick } from '../../kit/feel'
import { useStore } from '../../kit/store'
import { Glyph } from '../../kit/ui'
import { bring, byName, closeness } from './core'
import { cut, faces, setFace, YOU, type Photo } from './faces'
import { INK } from './glass'
import { Someone } from './Someone'
import { store } from './store'

interface Ring { x: number; y: number; r: number }
const middleOf = ({ w, h }: Photo): Ring => { const short = Math.min(w, h); return { x: w / 2, y: Math.max(short * 0.32, h * 0.42), r: short * 0.3 } }
/** Never past the edge of the photo. */
const within = ({ w, h }: Photo, { x, y, r }: Ring): Ring => {
  const safe = Math.min(Math.min(w, h) / 2, Math.max(16, r))
  return { r: safe, x: Math.min(w - safe, Math.max(safe, x)), y: Math.min(h - safe, Math.max(safe, y)) }
}

/** A photo with a circle on it, which you put around a face. */
function Framer({ photo, ring, had = [], onRing }: { photo: Photo; ring: Ring; /** Faces you took out of it already. */ had?: Ring[]; onRing: (r: Ring) => void }) {
  const [area, setArea] = useState({ w: 1, h: 1 }), from = useRef(ring)
  const k = Math.min(area.w / photo.w, area.h / photo.h), left = (area.w - photo.w * k) / 2, up = (area.h - photo.h * k) / 2
  const put = (r: Ring) => onRing(within(photo, r)), take = () => { from.current = ring }
  const tap = useTapGesture({ runOnJS: true, maxDistance: 10, onActivate: (e) => { tick(); Keyboard.dismiss(); put({ x: (e.x - left) / k, y: (e.y - up) / k, r: ring.r }) } })
  const move = usePanGesture({ runOnJS: true, minDistance: 4, maxPointers: 1, onActivate: take, onUpdate: (e) => put({ ...from.current, x: from.current.x + e.translationX / k, y: from.current.y + e.translationY / k }) })
  const pinch = usePinchGesture({ runOnJS: true, onActivate: take, onUpdate: (e) => put({ ...from.current, r: from.current.r * e.scale }) })
  const touch = useSimultaneousGestures(tap, move, pinch), around = ({ x, y, r }: Ring) => ({ left: left + (x - r) * k, top: up + (y - r) * k, width: r * 2 * k, height: r * 2 * k, borderRadius: r * k })
  return (
    <GestureDetector gesture={touch}>
      <View collapsable={false} style={s.area} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setArea({ w, h }) }}>
        {/* iOS loads a photo as small as it is first shown, and stretches it after that. So it waits for its real size. */}
        {area.w > 1 && <>
          <Image key={`${Math.round(area.w)} ${Math.round(area.h)}`} source={{ uri: photo.uri }} style={{ position: 'absolute', left, top: up, width: photo.w * k, height: photo.h * k }} />
          <View style={[s.ring, around(ring)]} />
          {had.map((r, i) => <View key={i} style={[s.had, around(r)]}><Glyph name="checkmark" size={16} color="#ffffff" /></View>)}
        </>}
      </View>
    </GestureDetector>
  )
}
const Sizes = ({ ring, onRing }: { ring: Ring; onRing: (r: Ring) => void }) => <>
  <Pressable accessibilityRole="button" accessibilityLabel="Smaller circle" onPress={() => onRing({ ...ring, r: ring.r * 0.85 })} style={s.round}><Glyph name="minus" size={20} color="#ffffff" /></Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel="Bigger circle" onPress={() => onRing({ ...ring, r: ring.r * 1.18 })} style={s.round}><Glyph name="plus" size={20} color="#ffffff" /></Pressable>
  <View style={s.fill} />
</>
const SAD = 'This photo could not be opened. Try another one.'
/** Takes what is in the circle out of the photo, one at a time. */
function useCut(photo: Photo) {
  const [sad, setSad] = useState(false), image = useImage(photo.data, () => setSad(true)), busy = useRef(false)
  const take = async (ring: Ring, then: (face: string) => void) => {
    if (!image || busy.current) return
    busy.current = true
    try { then(await cut(image, photo, ring.x, ring.y, ring.r)) } catch (e) { Alert.alert('That did not work', (e as Error).message) }
    busy.current = false
  }
  return { sad, ready: Boolean(image), take }
}

/** Takes one face out of a photo, for a friend or for you. */
export function Cutter({ photo, who, top, bottom, onClose }: { photo: Photo; who: { id: number; name: string }; top: number; bottom: number; onClose: () => void }) {
  const [ring, setRing] = useState(() => middleOf(photo)), { sad, ready, take } = useCut(photo), put = (r: Ring) => setRing(within(photo, r))
  return (
    <View style={[StyleSheet.absoluteFill, s.page, { paddingTop: top, paddingBottom: bottom + 12 }]}>
      <Text numberOfLines={1} style={s.title}>{who.id === YOU ? 'Your face' : `${who.name}'s face`}</Text>
      <Text style={s.hint}>{sad ? SAD : 'Tap the face, then pinch to fit the circle.'}</Text>
      <Framer photo={photo} ring={ring} onRing={setRing} />
      <View style={s.foot}>
        <Sizes ring={ring} onRing={put} />
        <Pressable accessibilityRole="button" onPress={onClose} style={s.end}><Text style={s.endText}>Cancel</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !ready }} onPress={() => void take(ring, (face) => { setFace(who.id, face); done(); onClose() })} style={[s.end, s.use, !ready && s.wait]}><Text style={[s.endText, { color: INK }]}>Use it</Text></Pressable>
      </View>
    </View>
  )
}

/** One photo out of several, with as many friends in it as you like. */
function Naming({ photo, last, onNext }: { photo: Photo; last: boolean; onNext: () => void }) {
  const d = useStore(store), have = useStore(faces), [ring, setRing] = useState(() => middleOf(photo)), [had, setHad] = useState<Ring[]>([]), [name, setName] = useState(''), { sad, ready, take } = useCut(photo)
  const typed = name.trim(), known = typed ? byName(d, typed) : undefined, waiting = d.friends.filter((f) => !have[f.id] && f.name.toLowerCase().includes(typed.toLowerCase())), can = ready && Boolean(typed)
  // The row stays while you type, so the photo keeps its size.
  const [row] = useState(() => d.friends.some((f) => !have[f.id])), on = can || had.length > 0
  const give = (to: string, then?: () => void) => {
    if (!to) return
    Keyboard.dismiss()
    void take(ring, (face) => {
      store.set((now) => ({ ...bring(now, { name: to }, 0.5), seen: true }))
      setFace(byName(store.get(), to)!.id, face)
      done()
      setHad((all) => [...all, ring])
      setName('')
      then?.()
    })
  }
  return (
    <>
      <Text numberOfLines={1} adjustsFontSizeToFit style={s.hint}>{sad ? SAD : known ? `${known.name} is on the map. This becomes their photo.` : had.length ? 'Tap the next face, or go on.' : 'Tap a face, then say who it is.'}</Text>
      <View style={s.who}>
        <TextInput value={name} onChangeText={setName} placeholder="Name" accessibilityLabel="Who is in the circle" placeholderTextColor="#b9b9c4" maxLength={40} autoCapitalize="words" autoCorrect={false} keyboardAppearance="dark" returnKeyType="done" onSubmitEditing={() => give(typed)} style={s.name} />
        <Pressable accessibilityRole="button" accessibilityLabel="Add this face" accessibilityState={{ disabled: !can }} disabled={!can} onPress={() => give(typed)} style={[s.add, !can && s.wait]}><Glyph name="checkmark" size={17} color={INK} /></Pressable>
      </View>
      {row && <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={s.chips} contentContainerStyle={s.list}>
        {waiting.map((f) => (
          <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`This is ${f.name}`} disabled={!ready} onPress={() => give(f.name)} style={s.chip}>
            <Someone id={f.id} color={f.color} size={30} close={closeness(f)} still />
            <Text style={s.chipText}>{f.name}</Text>
          </Pressable>
        ))}
      </ScrollView>}
      <Framer photo={photo} ring={ring} had={had} onRing={setRing} />
      <View style={s.foot}>
        <Sizes ring={ring} onRing={(r) => setRing(within(photo, r))} />
        {/* A name you typed and didn't confirm is kept as well. */}
        <Pressable accessibilityRole="button" onPress={() => { tick(); if (can) give(typed, onNext); else onNext() }} style={[s.end, on && s.use]}><Text style={[s.endText, on && { color: INK }]}>{last ? 'Done' : on ? 'Next photo' : 'Skip'}</Text></Pressable>
      </View>
    </>
  )
}
/** Goes through several photos, and puts everyone you name on the map. */
export function Batch({ photos, top, bottom, onClose }: { photos: Photo[]; top: number; bottom: number; onClose: () => void }) {
  const [at, setAt] = useState(0), last = at === photos.length - 1
  return (
    <View style={[StyleSheet.absoluteFill, s.page, { paddingTop: top, paddingBottom: bottom + 12 }]}>
      <View style={s.head}>
        <Text style={s.title}>{photos.length > 1 ? `Photo ${at + 1} of ${photos.length}` : 'Who is this?'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Stop here" hitSlop={8} onPress={onClose} style={s.off}><Glyph name="xmark" size={14} color="#ffffff" /></Pressable>
      </View>
      <Naming key={at} photo={photos[at]} last={last} onNext={() => { if (last) onClose(); else setAt(at + 1) }} />
    </View>
  )
}

const s = StyleSheet.create({
  page: { backgroundColor: '#050507', gap: 6 },
  fill: { flex: 1 },
  head: { justifyContent: 'center' },
  off: { position: 'absolute', right: 16, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '300', letterSpacing: -0.6, color: '#ffffff', textAlign: 'center', paddingHorizontal: 60 },
  hint: { fontSize: 16, lineHeight: 21, color: '#b9b9c4', textAlign: 'center', paddingHorizontal: 16 },
  who: { flexDirection: 'row', alignItems: 'center', height: 56, borderRadius: 28, marginHorizontal: 16, marginTop: 6, paddingLeft: 20, paddingRight: 7, backgroundColor: 'rgba(255,255,255,0.12)' },
  name: { flex: 1, fontSize: 20, color: '#ffffff', paddingVertical: 6 },
  add: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
  chips: { flexGrow: 0, height: 44, marginTop: 4 },
  list: { gap: 8, paddingHorizontal: 16 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderRadius: 22, paddingLeft: 8, paddingRight: 16, backgroundColor: 'rgba(255,255,255,0.12)' },
  chipText: { fontSize: 15, lineHeight: 20, fontWeight: '500', color: '#ffffff' },
  area: { flex: 1, marginVertical: 10, overflow: 'hidden' },
  // Everything around the circle is darker, so you see the face as it will be.
  ring: { position: 'absolute', borderWidth: 3, borderColor: '#ffffff', boxShadow: '0 0 0 2000px rgba(5,5,7,0.6)' },
  had: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 16 },
  round: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  end: { height: 50, borderRadius: 25, paddingHorizontal: 22, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  use: { backgroundColor: '#ffffff' },
  wait: { opacity: 0.4 },
  endText: { fontSize: 17, fontWeight: '600', color: '#ffffff' },
})
