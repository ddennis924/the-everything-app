import { useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { SERIF } from '../../kit/theme'
import { Glyph } from '../../kit/ui'
import { Breath } from './Air'
import { Aside, Head, Tap } from './Bits'
import { dreamOf, setDream, type Step } from './core'
import { Drink } from './Drink'
import { useInk } from './look'
import { Memo } from './Memo'
import { Orbit } from './Orbit'
import { store } from './store'
import { Hold } from './Window'

/** First whether you dreamed. A yes records right away, and Type is for when someone is still asleep beside you. Every letter is saved. */
function Dream({ day, note, onDone }: { day: string; note: string; onDone: () => void }) {
  const c = useInk(), [text, setText] = useState(() => dreamOf(store.get(), day)), [off, setOff] = useState(false)
  const [how, setHow] = useState<'ask' | 'say' | 'type'>('ask')
  if (how === 'say') return <Memo day={day} onDone={onDone} onNothing={() => setHow('ask')} onOff={() => { setOff(true); setHow('type') }} />
  if (how === 'ask') return (
    <>
      <Head title="Did you dream?" more={note} />
      <View style={s.middle} />
      <View style={s.answers}>
        <View style={s.answer}><Tap label="No" onPress={onDone} /></View>
        <View style={s.answer}><Tap label="Yes" onPress={() => setHow('say')} /></View>
      </View>
      <View style={s.type}><Aside label="Type" onPress={() => setHow('type')} /></View>
    </>
  )
  return (
    <View style={s.dream}>
      <Head title="What happened?" more={off ? 'Microphone is off in Settings' : undefined} />
      <TextInput
        autoFocus multiline accessibilityLabel="Last night's dream" value={text} onChangeText={(v) => { setText(v); store.set(setDream(v, day)) }}
        selectionColor={c.ink} style={[s.page, { color: c.ink, borderColor: c.line }]}
      />
      {text.trim() ? <Tap label="Next" onPress={onDone} /> : <Tap label={off ? 'Back' : 'Record'} quiet onPress={() => setHow(off ? 'ask' : 'say')} />}
      {!!text.trim() && !off && <View style={s.type}><Aside label="Record" onPress={() => setHow('say')} /></View>}
    </View>
  )
}

/** The morning, one thing at a time. Each goes on to the next by itself, and none can be skipped. */
export function Run({ step, at, of, day, photo, size, onDone, onLeave }: { step: Step; /** How many are behind you. */ at: number; of: number; day: string; photo: number | null; /** How wide the round window is. */ size: number; onDone: (step: Step) => void; onLeave: () => void }) {
  const c = useInk(), done = () => onDone(step)
  return (
    <View style={s.all}>
      <View style={s.top}>
        <View accessible accessibilityLabel={`${at + 1} of ${of}`} style={s.bars}>
          {Array.from({ length: of }, (_, i) => <View key={i} style={[s.bar, { backgroundColor: i < at ? c.ink : c.line }]} />)}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Stop for now" onPress={onLeave} style={({ pressed }) => [s.leave, pressed && s.dim]}><Glyph name="xmark" size={15} color={c.soft} /></Pressable>
      </View>
      <View style={s.stage}>
        <Animated.View key={step.id} entering={FadeIn.duration(700).delay(250)} exiting={FadeOut.duration(250)} style={s.step}>
          {step.kind === 'breathe' ? <Breath name={step.name} size={size} onDone={done} /> : step.kind === 'dream' ? <Dream day={day} note={step.note} onDone={done} /> : step.kind === 'drink' ? <Drink name={step.name} note={step.note} size={size} onDone={done} /> : step.kind === 'orbit' ? <Orbit name={step.name} note={step.note} size={size} onDone={done} /> : (
            <>
              <Head title={step.name} more={step.note} />
              <View style={s.middle}>
                <Hold photo={photo} size={size} label={`Done: ${step.name}`} onDone={done} />
              </View>
            </>
          )}
        </Animated.View>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  all: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, marginRight: -14 },
  bars: { flex: 1, flexDirection: 'row', gap: 5 },
  bar: { flex: 1, height: 2 },
  leave: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1 },
  step: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, paddingTop: 14 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dream: { gap: 10 },
  answers: { flexDirection: 'row', gap: 12 },
  answer: { flex: 1 },
  type: { alignItems: 'center', marginTop: 4 },
  page: { height: 112, fontFamily: SERIF, fontSize: 22, lineHeight: 31, padding: 0, paddingTop: 4, borderBottomWidth: StyleSheet.hairlineWidth, textAlignVertical: 'top' },
  dim: { opacity: 0.5 },
})
