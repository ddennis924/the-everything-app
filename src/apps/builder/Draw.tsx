import { useEffect, useRef, useState } from 'react'
import { Image, Keyboard, Modal, Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path, Text } from 'react-native-svg'
import type { SFSymbol } from 'sf-symbols-typescript'
import { tick } from '../../kit/feel'
import { useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { Body, GlassBox, Glyph } from '../../kit/ui'
import { flat } from './flat'
import type { More } from './link'
import { DOT, drawn, fit, PENS, THICK, type Mark } from './marks'
import { change, MOST, post, unsent, unsentFor } from './unsent'
import { Words } from './Write'

/** What you draw on. Without a picture it is an empty page. `at` is the place of a picture you already added. */
export interface Paper { picture: string | null; at?: number }

const NAMES = { '#ff5a36': 'Red', '#5546c8': 'Violet', '#1d1b1a': 'Black' } as const

function Tool({ icon, label, off, onPress }: { icon: SFSymbol; label: string; off?: boolean; onPress: () => void }) {
  const c = useColors()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={onPress} style={({ pressed }) => [s.tool, pressed && { transform: [{ scale: 0.9 }] }]}>
      <Glyph name={icon} size={19} color={off ? c.faint : c.ink} />
    </Pressable>
  )
}

/** A pen over your app, a picture or an empty page. What you draw goes to Claude with your words, from the same screen. */
export function Draw({ of, paper, onSend, onClose }: { of: string; paper: Paper; onSend: (text: string, more: More) => boolean; onClose: (/** The drawing is in the box now. */ added?: boolean) => void }) {
  const c = useColors(), { top, bottom } = useSafeAreaInsets(), screen = useWindowDimensions()
  const [marks, setMarks] = useState<Mark[]>([]), [pen, setPen] = useState<(typeof PENS)[number]>(PENS[0]), [room, setRoom] = useState<{ width: number; height: number } | null>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(paper.picture ? null : screen), [problem, setProblem] = useState(''), busy = useRef(false)
  const { photos } = unsentFor(useStore(unsent), of), uri = paper.picture && `data:image/jpeg;base64,${paper.picture}`
  useEffect(() => { if (uri) Image.getSize(uri, (width, height) => setSize({ width, height }), () => setSize(screen)) }, [uri]) // eslint-disable-line react-hooks/exhaustive-deps
  const box = size && room && fit(size, room), full = paper.at === undefined && photos.length >= MOST, empty = !paper.picture && !marks.length

  const at = (e: GestureResponderEvent) => [e.nativeEvent.locationX + (box?.x ?? 0), e.nativeEvent.locationY + (box?.y ?? 0)] as const
  const finger = useRef<number | null>(null)
  const begin = (e: GestureResponderEvent) => {
    // The first touch only puts the keyboard away, because it covers half the paper.
    finger.current = Keyboard.isVisible() ? null : e.nativeEvent.identifier
    Keyboard.dismiss()
    if (finger.current === null) return
    const p = at(e)
    setMarks((m) => [...m, { color: pen, points: [p] }])
  }
  const move = (e: GestureResponderEvent) => { if (finger.current === null || e.nativeEvent.identifier !== finger.current) return; const p = at(e); setMarks((m) => (m.length ? [...m.slice(0, -1), { ...m.at(-1)!, points: [...m.at(-1)!.points, p] }] : m)) }

  /** Puts the drawing with your words. */
  const add = async () => {
    if (!box || empty) return
    const one = marks.length || !paper.picture ? await flat(paper.picture, box, marks) : paper.picture
    change(of, (u) => ({ photos: paper.at === undefined ? [...u.photos, one].slice(0, MOST) : u.photos.map((p, i) => (i === paper.at ? one : p)) }))
  }
  const finish = async (send: boolean) => {
    if (busy.current || !box) return
    busy.current = true
    const before = photos
    try {
      await add()
      if (send && !post(of, onSend)) {
        change(of, { photos: before })
        setProblem("Your server can't be reached right now. Your drawing is still here.")
      } else { tick(); onClose(!send) }
    } catch (e) { setProblem((e as Error).message) }
    busy.current = false
  }
  return (
    <Modal visible animationType="fade" onRequestClose={() => onClose()}>
      <View style={[s.page, { backgroundColor: c.fill, paddingTop: top + 8, paddingBottom: Math.max(bottom, 12) + 158 }]}>
        <View style={s.page} onLayout={(e) => setRoom(e.nativeEvent.layout)}>
          {box && (
            <View
              testID="paper"
              accessible
              accessibilityLabel="Draw here"
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={begin}
              onResponderMove={move}
              style={[s.paper, { left: box.x, top: box.y, width: box.width, height: box.height, borderColor: c.line }]}
            >
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                {uri && <Image source={{ uri }} style={StyleSheet.absoluteFill} />}
                <Svg style={StyleSheet.absoluteFill} width={box.width} height={box.height} viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}>
                  {drawn(marks).map((m, i) => ('path' in m
                    ? <Path key={i} d={m.path} stroke={m.color} strokeWidth={THICK} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    : [<Circle key={i} cx={m.at[0]} cy={m.at[1]} r={DOT} fill={m.color} />, <Text key={`${i} label`} x={m.at[0]} y={m.at[1] + 5.5} fontSize={16} fontWeight="bold" fill="#ffffff" textAnchor="middle">{m.label}</Text>]))}
                </Svg>
              </View>
            </View>
          )}
        </View>
      </View>
      <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={[StyleSheet.absoluteFill, s.over]}>
        <View pointerEvents="box-none" style={[s.under, { paddingBottom: Math.max(bottom, 12) }]}>
          <Body small soft style={s.hint}>{problem || (full ? 'There are four pictures already. Take one away first.' : marks.length ? ' ' : paper.picture ? 'Draw on it. A short tap leaves a number.' : 'Draw how it should look. It can be rough.')}</Body>
          <GlassBox style={s.tools}>
            <Tool icon="xmark" label="Stop drawing" onPress={() => onClose()} />
            {PENS.map((p) => (
              <Pressable key={p} accessibilityRole="button" accessibilityLabel={`${NAMES[p]} pen`} accessibilityState={{ selected: p === pen }} onPress={() => { tick(); setPen(p) }} style={[s.tool, p === pen && { backgroundColor: c.pale }]}>
                <View style={[s.ink, { backgroundColor: p, borderColor: c.card }]} />
              </Pressable>
            ))}
            <Tool icon="arrow.uturn.backward" label="Undo a line" off={!marks.length} onPress={() => { tick(); setMarks(marks.slice(0, -1)) }} />
            <Tool icon="trash" label="Clear the drawing" off={!marks.length} onPress={() => { tick(); setMarks([]) }} />
            <Tool icon="checkmark" label="Add the drawing" off={empty || full} onPress={() => void finish(false)} />
          </GlassBox>
          <View style={[s.box, { backgroundColor: c.card, borderColor: c.line }]}>
            <Words of={of} hint={paper.picture ? 'Say what should change' : 'Say what this is'} onSubmit={() => { if (!empty && !full) void finish(true) }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Send the drawing" accessibilityState={{ disabled: empty || full }} disabled={empty || full} hitSlop={8} onPress={() => void finish(true)} style={({ pressed }) => [s.send, { backgroundColor: empty || full ? c.pale : c.tint }, pressed && { opacity: 0.6 }]}>
              <Glyph name="arrow.up" size={16} color={empty || full ? c.faint : c.page} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const s = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 8 },
  paper: { position: 'absolute', borderRadius: 22, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', backgroundColor: '#ffffff' },
  over: { justifyContent: 'flex-end' },
  under: { paddingHorizontal: 12, gap: 10 },
  hint: { textAlign: 'center' },
  tools: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', borderRadius: 28, borderCurve: 'continuous', padding: 5 },
  tool: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  ink: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
  box: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, borderRadius: 26, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, padding: 8 },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
})
