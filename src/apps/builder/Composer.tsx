import { MenuView } from '@expo/ui/community/menu'
import { useState } from 'react'
import { ActivityIndicator, Image, Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated'
import type { SFSymbol } from 'sf-symbols-typescript'
import { tick } from '../../kit/feel'
import { Hearing } from '../../kit/Hearing'
import { listening, sendSaid } from '../../kit/listen'
import { useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { Body, Glyph, Meter, Row, SwitchRow } from '../../kit/ui'
import { EFFORTS, MODELS } from './core'
import type { Paper } from './Draw'
import { live, type More } from './link'
import { pick } from './photos'
import { store } from './store'
import { earFor, stopTalking, talk } from './talk'
import { change, MOST, post, unsent, unsentFor } from './unsent'
import { Words } from './Write'

/** Which Claude works, and how long it thinks. */
function Model() {
  const c = useColors(), { model, effort } = useStore(store), says = [model, ...(effort === 'Automatic' ? [] : [effort])].join(' · ')
  const about = { Automatic: 'Automatic', Opus: 'Opus, the most capable', Sonnet: 'Sonnet, quicker', Haiku: 'Haiku, the quickest' }
  const choose = (id: string) => {
    const [what, to] = id.split(' ')
    tick()
    store.set((d) => (what === 'model' ? { ...d, model: MODELS.find((m) => m === to) ?? d.model } : { ...d, effort: EFFORTS.find((m) => m === to) ?? d.effort }))
  }
  return (
    <MenuView
      key={says}
      onPressAction={(e) => choose(e.nativeEvent.event)}
      actions={[
        { id: 'models', title: 'Claude', displayInline: true, subactions: MODELS.map((m) => ({ id: `model ${m}`, title: about[m], state: m === model ? 'on' as const : 'off' as const })) },
        { id: 'efforts', title: 'Thinking', image: 'brain', subactions: EFFORTS.map((m) => ({ id: `effort ${m}`, title: m, state: m === effort ? 'on' as const : 'off' as const })) },
      ]}
    >
      <View accessible accessibilityRole="button" accessibilityLabel={`Model, ${says}`} style={s.model}>
        <Body small soft oneLine>{says}</Body>
        <Glyph name="chevron.down" size={11} color={c.soft} />
      </View>
    </MenuView>
  )
}

function Tile({ icon, label, onPress }: { icon: SFSymbol; label: string; onPress: () => void }) {
  const c = useColors()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.tile, { backgroundColor: c.fill }, pressed && { transform: [{ scale: 0.97 }] }]}>
      <Glyph name={icon} size={24} color={c.ink} />
      <Body small oneLine style={s.tileName}>{label}</Body>
    </Pressable>
  )
}

/** A box to type in, with what Claude's own app has under it: more to add, a pen, which Claude works, and a send button that becomes a stop button while it does. */
export function Composer({ of = '', hint, busy, still, full, onSend, onStop, onScreen, onDraw, onVersions }: { /** The app it is about. */ of?: string; hint: string; busy?: boolean; /** Out of sight, so nothing moves. */ still?: boolean; /** How full the conversation is. */ full?: number; /** False keeps what you typed. */ onSend: (text: string, more: More) => boolean; onStop?: () => void; /** Takes a picture of the app. */ onScreen?: () => Promise<string>; onDraw: (on: Paper) => void; onVersions?: () => void }) {
  const c = useColors(), { can } = useStore(live), { text, photos, plan } = unsentFor(useStore(unsent), of)
  const [more, setMore] = useState(false), [wait, setWait] = useState(false), [problem, setProblem] = useState('')
  const l = useStore(listening), mine = l.for === earFor(of), talks = mine && l.on !== 'off', going = talks && l.on === 'sending'
  const some = Boolean(text.trim() || photos.length || (talks && l.text)), stops = Boolean(busy && !some)
  const go = () => {
    if (stops) return onStop?.()
    if (!some) return
    // What you just said goes with it.
    if (talks && l.text) return void sendSaid()
    if (!post(of, onSend)) return setProblem('Not connected right now. Your words are still here.')
    tick()
    setProblem('')
    setMore(false)
    // The keyboard makes room, so you see your app change.
    Keyboard.dismiss()
  }
  const hear = () => { tick(); setProblem(''); setMore(false); Keyboard.dismiss(); talk(of, onSend) }
  const run = async (what: () => Promise<void>) => {
    if (wait) return
    setProblem('')
    setWait(true)
    try { await what() } catch (e) { setProblem((e as Error).message) }
    setWait(false)
  }
  const add = (from: 'camera' | 'library') => run(async () => {
    const got = await pick(from, MOST - photos.length)
    change(of, (u) => ({ photos: [...u.photos, ...got].slice(0, MOST) }))
    if (got.length) setMore(false)
  })
  const draw = (screen?: () => Promise<string>) => run(async () => { Keyboard.dismiss(); onDraw({ picture: screen ? await screen() : null }); setMore(false) })
  const extras = can.includes('photos'), room = photos.length < MOST
  return (
    <View style={s.whole}>
      <View style={[s.box, { backgroundColor: c.fill, borderColor: c.line }]}>
        {photos.length > 0 && (
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={s.photos}>
            {photos.map((p, i) => (
              <View key={i}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Photo ${i + 1}`} accessibilityHint="Draws on it" onPress={() => { stopTalking(of); onDraw({ picture: p, at: i }) }}>
                  <Image source={{ uri: `data:image/jpeg;base64,${p}` }} style={[s.photo, { borderColor: c.line }]} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Take photo ${i + 1} away`} hitSlop={10} onPress={() => change(of, { photos: photos.filter((_, j) => j !== i) })} style={[s.off, { backgroundColor: c.ink }]}><Glyph name="xmark" size={9} color={c.page} /></Pressable>
              </View>
            ))}
          </ScrollView>
        )}
        {talks ? <Hearing before={text} still={still} /> : <Words of={of} hint={hint} onFocus={() => setMore(false)} onSubmit={go} />}
        <View style={s.under}>
          {talks && <Pressable accessibilityRole="button" accessibilityLabel="Stop listening" hitSlop={6} onPress={() => { tick(); stopTalking(of) }} style={({ pressed }) => [s.round, { backgroundColor: c.pale }, pressed && { opacity: 0.6 }]}><Glyph name="xmark" size={16} color={c.ink} /></Pressable>}
          {extras && !talks && (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel={more ? 'Less' : 'Add'} hitSlop={6} onPress={() => { Keyboard.dismiss(); setProblem(''); setMore(!more) }} style={({ pressed }) => [s.round, { backgroundColor: c.pale }, pressed && { opacity: 0.6 }]}>
                {wait ? <ActivityIndicator size="small" /> : <Glyph name={more ? 'xmark' : 'plus'} size={16} color={c.ink} />}
              </Pressable>
              {room && (
                <Pressable accessibilityRole="button" accessibilityLabel="Draw" hitSlop={6} onPress={() => void draw(onScreen)} style={({ pressed }) => [s.round, { backgroundColor: c.pale }, pressed && { opacity: 0.6 }]}>
                  <Glyph name="pencil" size={17} color={c.ink} />
                </Pressable>
              )}
            </>
          )}
          {plan && (
            <Pressable accessibilityRole="button" accessibilityLabel="Plan first, on" accessibilityHint="Turns it off" onPress={() => change(of, { plan: false })} style={[s.chip, { backgroundColor: c.low }]}>
              <Glyph name="list.bullet.clipboard" size={13} color={c.tint} />
              <Body small bold style={{ color: c.tint }}>Plan first</Body>
            </Pressable>
          )}
          <View style={s.grow} />
          {can.includes('model') && !talks && <Model />}
          {!talks && !text.trim() && (
            <Pressable accessibilityRole="button" accessibilityLabel="Talk to Claude" hitSlop={4} onPress={hear} style={({ pressed }) => [s.round, { backgroundColor: some || stops ? c.pale : c.tint }, pressed && { opacity: 0.6 }]}>
              <Glyph name="waveform" size={17} color={some || stops ? c.ink : c.page} />
            </Pressable>
          )}
          {(some || stops || talks) && <Pressable accessibilityRole="button" accessibilityLabel={stops ? 'Stop' : 'Send'} accessibilityState={{ disabled: going || (!stops && !some) }} disabled={going} hitSlop={8} onPress={go} style={({ pressed }) => [s.round, { backgroundColor: some || stops ? c.tint : c.pale }, pressed && { opacity: 0.6 }]}>
            {going ? <ActivityIndicator size="small" color={c.page} /> : <Glyph name={stops ? 'stop.fill' : 'arrow.up'} size={16} color={some || stops ? c.page : c.faint} />}
          </Pressable>}
        </View>
      </View>
      {(problem || (mine && l.problem)) !== '' && <Body small soft style={s.problem}>{problem || l.problem}</Body>}
      {more && (
        <Animated.View entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)} style={s.more}>
          {room && (
            <View style={s.tiles}>
              <Tile icon="camera" label="Camera" onPress={() => void add('camera')} />
              <Tile icon="photo.on.rectangle" label="Photos" onPress={() => void add('library')} />
              {onScreen && <Tile icon="iphone" label="This screen" onPress={() => void draw(onScreen)} />}
              <Tile icon="doc" label="Blank page" onPress={() => void draw()} />
            </View>
          )}
          <View style={[s.rows, { backgroundColor: c.fill }]}>
            <SwitchRow label="Plan first" hint="Hear the idea before Claude builds it" value={plan} onChange={(v) => { tick(); change(of, { plan: v }) }} />
            {onVersions && <Row label="Versions" onPress={onVersions} />}
          </View>
          {full !== undefined && full > 0 && (
            <View style={s.full}>
              <Body small soft>{`This conversation is ${Math.max(1, Math.round(full * 100))}% full. After that, Claude sums it up by itself and goes on.`}</Body>
              <Meter share={full} color={c.tint} />
            </View>
          )}
        </Animated.View>
      )}
    </View>
  )
}

const s = StyleSheet.create({
  whole: { gap: 10 },
  box: { borderRadius: 26, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, padding: 8, gap: 4 },
  under: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1 },
  round: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  model: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 36, paddingHorizontal: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, borderRadius: 18, paddingHorizontal: 12 },
  photos: { gap: 8, padding: 4 },
  photo: { width: 64, height: 64, borderRadius: 14, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth },
  off: { position: 'absolute', top: -4, right: -4, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  problem: { paddingHorizontal: 8 },
  more: { gap: 10 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, height: 84, borderRadius: 20, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', gap: 8 },
  tileName: { fontSize: 13 },
  rows: { borderRadius: 20, borderCurve: 'continuous', overflow: 'hidden' },
  full: { gap: 8, paddingHorizontal: 8, paddingBottom: 4 },
})
