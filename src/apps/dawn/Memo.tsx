import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { done as cheer, tick } from '../../kit/feel'
import { Glyph } from '../../kit/ui'
import { Head, Tap } from './Bits'
import { useInk } from './look'
import { useVoice } from './useVoice'
import { lengthOf } from './voice'
import { LiveWave } from './Wave'

/** How long you see that it was saved. */
const SEEN = 1100

/** Records from the moment it is there. Your voice as bars and one button, big enough to find with your eyes half shut. */
export function Memo({ day, onDone, onNothing, onOff }: { day: string; onDone: () => void; /** Stopped before anything was said. */ onNothing: () => void; /** The microphone isn't allowed. */ onOff: () => void }) {
  const c = useInk(), { width } = useWindowDimensions(), { on, secs, level, start, stop } = useVoice(day), [saved, setSaved] = useState<number | null>(null), off = useRef(onOff), end = useRef(onDone)
  useEffect(() => { off.current = onOff; end.current = onDone })
  useEffect(() => { void start().then((may) => { if (!may) off.current() }) }, [start])
  useEffect(() => {
    if (saved === null) return
    const timer = setTimeout(() => end.current(), SEEN)
    return () => clearTimeout(timer)
  }, [saved])
  const finish = async () => {
    tick()
    const said = await stop()
    if (!said) return onNothing()
    cheer()
    setSaved(said)
  }
  const last = useRef(0)
  useEffect(() => { if (secs) last.current = secs }, [secs])
  const kept = saved ?? (on === 'cut' ? last.current : null)
  const says = kept !== null ? `Saved, ${lengthOf(kept)}` : on === 'asking' ? 'To record your dream' : on === 'busy' ? 'Microphone is busy' : lengthOf(secs)
  return (
    <View style={s.all}>
      <Head title="What happened?" />
      <Text style={[s.says, { color: c.soft }]}>{says}</Text>
      <View style={s.middle}>
        {saved === null && <Animated.View exiting={FadeOut.duration(500)}><LiveWave width={width} level={level} on={on === 'on'} /></Animated.View>}
      </View>
      {on === 'cut' || on === 'busy' ? (
        <View style={s.two}>
          <View style={s.half}><Tap label={on === 'cut' ? 'Say more' : 'Try again'} quiet onPress={() => void start()} /></View>
          <View style={s.half}><Tap label={on === 'cut' ? 'Next' : 'Back'} onPress={on === 'cut' ? onDone : onNothing} /></View>
        </View>
      ) : (
        <View style={s.foot}>
          {saved !== null ? <Animated.View key="saved" entering={FadeIn.duration(400)} style={s.round}><Glyph name="checkmark" size={34} color={c.ink} /></Animated.View> : (
            <Pressable accessibilityRole="button" accessibilityLabel="Stop" disabled={on !== 'on'} hitSlop={30} onPress={() => void finish()} style={({ pressed }) => [s.round, { backgroundColor: c.ink }, (pressed || on !== 'on') && s.dim]}>
              <View style={[s.square, { backgroundColor: c.paper }]} />
            </Pressable>
          )}
        </View>
      )}
    </View>
  )
}

const s = StyleSheet.create({
  all: { flex: 1 },
  says: { fontSize: 20, lineHeight: 28, marginTop: 10, fontVariant: ['tabular-nums'] },
  // From one edge of the screen to the other.
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', marginHorizontal: -28 },
  foot: { height: 104, alignItems: 'center', justifyContent: 'center' },
  round: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center' },
  square: { width: 30, height: 30, borderRadius: 7 },
  two: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  dim: { opacity: 0.5 },
})
