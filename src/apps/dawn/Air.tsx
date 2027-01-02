import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { Easing, FadeIn, FadeOut, ReduceMotion, useFrameCallback, useReducedMotion, useSharedValue, withTiming, type FrameInfo } from 'react-native-reanimated'
import { tick } from '../../kit/feel'
import { Aside, Head } from './Bits'
import { pick } from './scenes'
import { Stage } from './Stage'
import { store } from './store'
import { useBlow } from './useBlow'

/** A breath in and a somewhat longer one out, short enough for anyone who just woke up. `to` is how full you are after it. */
const PARTS = [{ say: 'Breathe in', ms: 3800, to: 1 }, { say: '', ms: 5600, to: 0 }]
const ROUNDS = 3, SETTLE = 2000, AFTER = 1300
/** How often it checks whether you blow, and how long it hears nothing before it offers to go on without the microphone. */
const EVERY = 100, PATIENT = 6000
const never = { reduceMotion: ReduceMotion.Never }

/** Three slow breaths, each with another little game. You breathe in along with it, and then you blow. Without the microphone it goes by itself. */
export function Breath({ name, size, onDone }: { name: string; size: number; onDone: () => void }) {
  const still = useReducedMotion(), { width } = useWindowDimensions(), [at, setAt] = useState(-1), part = at < 0 ? null : PARTS[at % PARTS.length], round = at < 0 ? 0 : Math.floor(at / PARTS.length)
  const [games] = useState(() => pick(ROUNDS, store.get().played)), game = games[round], wide = Math.min(width, size * 1.5)
  const in1 = useSharedValue(0), in2 = useSharedValue(0), in3 = useSharedValue(0), inn = useMemo(() => [in1, in2, in3], [in1, in2, in3])
  const out1 = useSharedValue(0), out2 = useSharedValue(0), out3 = useSharedValue(0), out = useMemo(() => [out1, out2, out3], [out1, out2, out3])
  const time = useSharedValue(0), wind = useSharedValue(0), end = useRef(onDone), blown = useRef(0), [stuck, setStuck] = useState(false)
  const { ear, hear, study, off } = useBlow(), ready = ear === 'on' || ear === 'off', blows = ear === 'on' && part?.to === 0
  useEffect(() => { end.current = onDone })
  useEffect(() => { store.set((d) => ({ ...d, played: [...games.map((x) => x.id), ...(d.played ?? [])].slice(0, 12) })) }, [games])
  useEffect(() => {
    if (!ready) return
    const now = at < 0 ? null : PARTS[at % PARTS.length], next = () => (at + 1 < PARTS.length * ROUNDS ? setAt(at + 1) : end.current())
    // It shows when to breathe, so it also moves with Reduce Motion on. Only what moves by itself stops then.
    const empty = (to: number, duration: number, easing = Easing.inOut(Easing.sin)) => { blown.current = to; out[round].set(withTiming(to, { duration, easing, ...never })) }
    const blow = (to: number) => wind.set(withTiming(to, { duration: 220, easing: Easing.out(Easing.quad), ...never }))
    study(!blows)
    setStuck(false)
    if (!blows) {
      if (at % PARTS.length === 0) blown.current = 0
      // When the microphone stops halfway, only what is left still has to go.
      const ends = now?.to === 0, ms = !now ? SETTLE : ends ? Math.max(1200, now.ms * (1 - blown.current)) : now.ms
      blow(ends ? 0.35 : 0)
      if (now) tick()
      if (ends) empty(1, ms)
      else if (now) inn[round].set(withTiming(now.to, { duration: ms, easing: Easing.inOut(Easing.sin), ...never }))
      const timer = setTimeout(next, ends ? ms + AFTER : ms), calm = ends ? setTimeout(() => blow(0), ms) : undefined
      return () => { clearTimeout(timer); clearTimeout(calm) }
    }
    // It only goes on while you blow, and faster when you blow harder.
    let calm = 0, rest: ReturnType<typeof setTimeout> | undefined
    const timer = setInterval(() => {
      const force = hear()
      if (force === null) return off()
      calm = force ? 0 : calm + EVERY
      blow(force ? 0.3 + 0.7 * force : 0)
      if (force) { setStuck(false); empty(Math.min(1, blown.current + ((0.16 + 0.12 * force) * EVERY) / 1000), 260, Easing.linear) }
      if (calm > PATIENT) setStuck(true)
      // The last bit goes by itself when you are out of breath.
      if (blown.current < 1 && (blown.current < 0.7 || calm < 600)) return
      clearInterval(timer)
      empty(1, 700, Easing.out(Easing.sin))
      blow(0)
      rest = setTimeout(next, 700 + AFTER)
    }, EVERY)
    return () => { clearInterval(timer); clearTimeout(rest) }
  }, [at, round, inn, out, wind, ready, blows, hear, study, off])
  const pass = useCallback(({ timeSincePreviousFrame }: FrameInfo) => {
    'worklet'
    time.set(time.get() + Math.min(100, timeSincePreviousFrame ?? 16) / 1000)
  }, [time])
  useFrameCallback(pass, !still)
  return (
    <>
      <Animated.View key={at} entering={FadeIn.duration(600)} accessibilityLiveRegion="polite"><Head title={part ? part.say || game.say : name} more={ear === 'ask' ? 'To hear you blow' : blows && (round === 0 || stuck) ? 'At the bottom edge of your iPhone' : undefined} /></Animated.View>
      <View pointerEvents="none" accessibilityElementsHidden style={s.middle}>
        <Animated.View key={round} entering={FadeIn.duration(600)} exiting={FadeOut.duration(300)} style={s.stage}><Stage scene={game} size={wide} inn={inn[round]} out={out[round]} time={time} wind={wind} /></Animated.View>
      </View>
      <View style={s.foot}>{blows && stuck && <Animated.View entering={FadeIn.duration(600)}><Aside label="Skip the mic" onPress={off} /></Animated.View>}</View>
    </>
  )
}

const s = StyleSheet.create({
  // From one edge of the screen to the other, so things can really fly off.
  middle: { flex: 1, marginHorizontal: -28 },
  stage: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  foot: { height: 44, alignItems: 'center' },
})
