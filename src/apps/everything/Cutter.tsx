import { useRef, useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler'
import { done, tick } from '../../kit/feel'
import { Glyph } from '../../kit/ui'
import { cut, setFace, YOU, type Photo } from './faces'
import { INK, ROUND } from './look'

interface Ring { x: number; y: number; r: number }
const PAPER = '#f6eeff'

/** Takes one face out of a photo, for a friend or for you. */
export function Cutter({ photo, who, top, bottom, onClose }: { photo: Photo; who: { id: number; name: string }; top: number; bottom: number; onClose: () => void }) {
  const [area, setArea] = useState({ w: 1, h: 1 }), [ring, setRing] = useState<Ring | null>(null), size = useRef(Math.min(photo.w, photo.h) * 0.16), from = useRef<Ring | null>(null)
  const k = Math.min(area.w / photo.w, area.h / photo.h), left = (area.w - photo.w * k) / 2, up = (area.h - photo.h * k) / 2

  /** Never past the edge of the photo. */
  const put = ({ x, y, r }: Ring) => {
    const safe = Math.min(Math.min(photo.w, photo.h) / 2, Math.max(16, r))
    size.current = safe
    setRing({ r: safe, x: Math.min(photo.w - safe, Math.max(safe, x)), y: Math.min(photo.h - safe, Math.max(safe, y)) })
  }
  const tap = useTapGesture({ runOnJS: true, maxDistance: 10, onActivate: (e) => { tick(); put({ x: (e.x - left) / k, y: (e.y - up) / k, r: size.current }) } })
  const move = usePanGesture({
    runOnJS: true, minDistance: 8, maxPointers: 1,
    onActivate: () => { from.current = ring },
    onUpdate: (e) => { if (from.current) put({ ...from.current, x: from.current.x + e.translationX / k, y: from.current.y + e.translationY / k }) },
  })
  const pinch = usePinchGesture({ runOnJS: true, onActivate: () => { from.current = ring }, onUpdate: (e) => { if (from.current) put({ ...from.current, r: from.current.r * e.scale }) } })
  const touch = useSimultaneousGestures(tap, move, pinch)

  return (
    <View style={[StyleSheet.absoluteFill, s.page, { paddingTop: top, paddingBottom: bottom + 12 }]}>
      <Text style={s.title}>{ring ? 'Drag it, pinch to fit' : `Tap ${who.id === YOU ? 'your' : `${who.name}'s`} face`}</Text>
      <GestureDetector gesture={touch}>
        <View collapsable={false} style={s.area} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setArea({ w, h }) }}>
          <Image source={{ uri: photo.uri }} style={{ position: 'absolute', left, top: up, width: photo.w * k, height: photo.h * k, borderRadius: 14 }} />
          {ring && <View style={[s.ring, { left: left + (ring.x - ring.r) * k, top: up + (ring.y - ring.r) * k, width: ring.r * 2 * k, height: ring.r * 2 * k, borderRadius: ring.r * k }]} />}
        </View>
      </GestureDetector>
      <View style={s.foot}>
        {ring && <>
          <Pressable accessibilityRole="button" accessibilityLabel="Smaller circle" onPress={() => put({ ...ring, r: ring.r * 0.85 })} style={s.round}><Glyph name="minus" size={20} color={PAPER} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Bigger circle" onPress={() => put({ ...ring, r: ring.r * 1.18 })} style={s.round}><Glyph name="plus" size={20} color={PAPER} /></Pressable>
        </>}
        <View style={s.fill} />
        <Pressable accessibilityRole="button" onPress={onClose} style={s.end}><Text style={s.endText}>Cancel</Text></Pressable>
        {ring && <Pressable accessibilityRole="button" onPress={() => { setFace(who.id, cut(photo, ring.x, ring.y, ring.r)); done(); onClose() }} style={[s.end, s.use]}><Text style={[s.endText, { color: INK }]}>Use it</Text></Pressable>}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  page: { backgroundColor: '#120c1e', gap: 14 },
  fill: { flex: 1 },
  title: { fontFamily: ROUND, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.4, color: PAPER, textAlign: 'center' },
  area: { flex: 1, marginHorizontal: 12, overflow: 'hidden' },
  ring: { position: 'absolute', borderWidth: 3, borderColor: '#ffffff', boxShadow: '0 0 0 2px rgba(18,12,30,0.6)' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 16 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2f2547' },
  end: { height: 48, borderRadius: 24, paddingHorizontal: 22, justifyContent: 'center', backgroundColor: '#2f2547' },
  use: { backgroundColor: '#fff1dc' },
  endText: { fontFamily: ROUND, fontSize: 17, fontWeight: '700', color: PAPER },
})
