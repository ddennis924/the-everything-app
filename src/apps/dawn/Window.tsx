import { Image } from 'expo-image'
import { useEffect, useRef } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { tick } from '../../kit/feel'
import { SERIF, useDark } from '../../kit/theme'
import { useInk } from './look'
import { addressOf, softOf } from './photos'

/** Today's photograph, filling whatever it is put in. The tiny one is there at once, and the real one comes over it. */
export function Photo({ photo, onLoad, onMissing }: { photo: number | null; onLoad?: () => void; onMissing?: () => void }) {
  const dark = useDark()
  return (
    <View pointerEvents="none" accessibilityElementsHidden style={[s.fill, s.plain]}>
      {photo !== null && (
        <>
          <Image source={{ uri: softOf(photo) }} style={s.fill} contentFit="cover" cachePolicy="memory-disk" blurRadius={4} />
          <Image source={{ uri: addressOf(photo) }} style={s.fill} contentFit="cover" cachePolicy="memory-disk" transition={900} onLoad={onLoad} onError={onMissing} />
        </>
      )}
      {dark && <View style={[s.fill, s.night]} />}
    </View>
  )
}

/** How long you hold, in milliseconds. */
const LONG = 1400
/** A round window on the photo. It fills with the view while your thumb is on it, and full means done. */
export function Hold({ photo, size, label, onDone }: { photo: number | null; size: number; label: string; onDone: () => void }) {
  const c = useInk(), fill = useSharedValue(0), timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  const start = () => {
    tick()
    // It shows how far you are, so it also moves with Reduce Motion on.
    fill.set(withTiming(1, { duration: LONG, easing: Easing.linear, reduceMotion: ReduceMotion.Never }))
    timer.current = setTimeout(() => { timer.current = null; onDone() }, LONG)
  }
  const stop = () => {
    if (!timer.current) return
    clearTimeout(timer.current)
    timer.current = null
    fill.set(withTiming(0, { duration: 400, easing: Easing.out(Easing.cubic) }))
  }
  // The edge rises and the picture behind it stays where it is.
  const edge = useAnimatedStyle(() => ({ transform: [{ translateY: size * (1 - fill.get()) }] })), still = useAnimatedStyle(() => ({ transform: [{ translateY: -size * (1 - fill.get()) }] }))
  const word = useAnimatedStyle(() => ({ opacity: interpolate(fill.get(), [0, 0.3], [1, 0], 'clamp') })), round = { width: size, height: size, borderRadius: size / 2 }
  return (
    <View style={s.all}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={label} accessibilityActions={ACTIVATE} onAccessibilityAction={onDone}
        onPressIn={start} onPressOut={stop} pressRetentionOffset={140} hitSlop={24} style={[round, s.window, { backgroundColor: c.well }]}
      >
        <Animated.View pointerEvents="none" style={[s.fill, s.clip, edge]}><Animated.View style={[s.fill, still]}><Photo photo={photo} /></Animated.View></Animated.View>
        <Animated.View pointerEvents="none" style={word}><Text style={[s.hold, { color: c.ink }]}>{'Hold when\ndone'}</Text></Animated.View>
      </Pressable>
    </View>
  )
}
/** VoiceOver can't hold, so there a double tap is enough. */
const ACTIVATE = [{ name: 'activate' }]

const s = StyleSheet.create({
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  clip: { overflow: 'hidden' },
  // For the moment before the photo is there, or a morning without internet.
  plain: { backgroundImage: 'linear-gradient(to bottom, #b9c3c2 0%, #cfc2b4 52%, #77857f 100%)' },
  night: { backgroundColor: '#13141133' },
  all: { alignItems: 'center', gap: 22 },
  window: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  hold: { fontFamily: SERIF, fontSize: 24, lineHeight: 31, textAlign: 'center' },
})
