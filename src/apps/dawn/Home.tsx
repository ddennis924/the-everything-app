import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { done as cheer } from '../../kit/feel'
import { SERIF } from '../../kit/theme'
import { Glyph } from '../../kit/ui'
import { Tap, Week } from './Bits'
import type { Streak } from './core'
import { useInk } from './look'
import { Photo } from './Window'

/** A symbol in place of words. VoiceOver still says what it is. */
function Sign({ name, label, onPress }: { name: 'book' | 'bell' | 'slider.horizontal.3'; label: string; onPress: () => void }) {
  const c = useInk()
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.sign, pressed && s.dim]}><Glyph name={name} size={20} color={c.soft} /></Pressable>
}

/** The photograph, the streak and one button. Nothing to read. Once the morning is done, the picture gets the room the button had. */
export function Home({ day, full, streak, over, fresh, left, of, photo, bottom, calls, onPhoto, onMissing, onStart, onCall, onChange, onDreams }: {
  day: string; full: string[]; streak: Streak; /** This morning is done. */ over: boolean; /** It was done just now. */ fresh: boolean; left: number; of: number; photo: number | null; bottom: number; /** Whether it reminds you in the morning. */ calls: boolean
  onPhoto: () => void; onMissing: () => void; onStart: () => void; onCall: () => void; onChange: () => void; onDreams: () => void
}) {
  const c = useInk(), [before, setBefore] = useState(fresh)
  // First the old number, then the new one in its place.
  useEffect(() => {
    if (!fresh) return
    const timer = setTimeout(() => { setBefore(false); cheer() }, 1500)
    return () => clearTimeout(timer)
  }, [fresh])
  const count = before ? streak.count - 1 : streak.count
  return (
    <View style={s.all}>
      <Animated.View entering={FadeIn.duration(fresh ? 1800 : 600)} style={s.view}><Photo photo={photo} onLoad={onPhoto} onMissing={onMissing} /></Animated.View>
      <Animated.View entering={FadeIn.duration(800)} style={[s.paper, { paddingBottom: bottom + 4 }]}>
        {streak.count > 0 && (
          <View accessible accessibilityLabel={`${count} day streak${over ? ', done today' : ''}${streak.freezes ? `, ${streak.freezes} ${streak.freezes === 1 ? 'freeze' : 'freezes'}` : ''}`} style={s.row}>
            <Animated.Text key={count} entering={FadeIn.duration(900)} exiting={FadeOut.duration(300)} style={[s.number, { color: c.ink }]}>{count}</Animated.Text>
            <Glyph name="flame.fill" size={24} color={c.ink} />
            <View style={s.freezes}>{Array.from({ length: streak.freezes }, (_, i) => <Glyph key={i} name="snowflake" size={20} color={c.soft} />)}</View>
          </View>
        )}
        <Week day={day} full={before ? full.filter((x) => x !== day) : full} streak={streak} />
        {left > 0 && <Tap label={left < of ? 'Continue' : 'Start'} onPress={onStart} />}
        <View style={s.foot}>
          <Sign name="book" label="Dreams" onPress={onDreams} />
          {!calls && <Sign name="bell" label="Turn on reminders" onPress={onCall} />}
          <Sign name="slider.horizontal.3" label="Edit" onPress={onChange} />
        </View>
      </Animated.View>
    </View>
  )
}

const s = StyleSheet.create({
  all: { flex: 1 },
  view: { flex: 1, overflow: 'hidden' },
  paper: { paddingHorizontal: 28, paddingTop: 22, gap: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  number: { fontFamily: SERIF, fontSize: 76, lineHeight: 84, letterSpacing: -2.5, fontVariant: ['lining-nums'] },
  freezes: { marginLeft: 'auto', flexDirection: 'row', gap: 8 },
  foot: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -12 },
  sign: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
})
