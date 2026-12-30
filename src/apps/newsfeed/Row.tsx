import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { SERIF, useColors } from '../../kit/theme'
import { Glyph } from '../../kit/ui'
import { ago, type Shown } from './core/view'

/** One story. The first of the page gets a wide picture, the others a small one. */
export function StoryRow({ story: s, lead, pictures, now, onOpen, onKeep }: { story: Shown; lead?: boolean; pictures: boolean; now: number; onOpen: (s: Shown) => void; onKeep: (s: Shown) => void }) {
  const c = useColors(), pic = pictures && s.picture !== ''
  // YouTube has a smaller version of the same picture.
  const image = pic && (
    <View style={[lead ? st.wide : s.video ? st.film : st.small, { backgroundColor: c.fill }]}>
      <Image accessibilityIgnoresInvertColors source={{ uri: lead ? s.picture : s.picture.replace(/\/hqdefault\.jpg$/, '/mqdefault.jpg') }} resizeMode="cover" style={[StyleSheet.absoluteFill, s.isRead && st.dim]} />
      {s.video && <View style={st.play}><Glyph name="play.fill" size={lead ? 18 : 11} color="#ffffff" /></View>}
    </View>
  )
  return (
    <View style={[st.story, { borderColor: c.line }]}>
      <Pressable accessibilityRole="link" accessibilityLabel={`${s.title}. ${s.source}, ${ago(s.at, now)}${s.isRead ? '. Read' : ''}`} onPress={() => onOpen(s)} style={({ pressed }) => [lead ? st.leadIn : st.in, pressed && st.pressed]}>
        {lead && image}
        <View style={st.words}>
          <Text style={[lead ? st.leadTitle : st.title, { color: s.isRead ? c.soft : c.ink }]}>{s.title}</Text>
          {s.text !== '' && <Text numberOfLines={lead ? 3 : 2} style={[st.text, { color: c.soft }]}>{s.text}</Text>}
        </View>
        {!lead && image}
      </Pressable>
      <View style={st.under}>
        <Text numberOfLines={1} style={[st.from, { color: c.tint }]}>
          {s.source}
          <Text style={{ color: c.soft, fontWeight: '400' }}>{`  ${ago(s.at, now)}`}</Text>
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`${s.isSaved ? 'Remove from saved' : 'Save'}: ${s.title}`} hitSlop={{ left: 14, right: 14 }} onPress={() => onKeep(s)} style={({ pressed }) => [st.keep, pressed && st.pressed]}>
          <Glyph name={s.isSaved ? 'bookmark.fill' : 'bookmark'} size={16} color={s.isSaved ? c.tint : c.faint} />
        </Pressable>
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  story: { marginHorizontal: 20, paddingTop: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  in: { flexDirection: 'row', gap: 16 },
  leadIn: { gap: 14 },
  pressed: { opacity: 0.55 },
  words: { flex: 1, gap: 5 },
  title: { fontFamily: SERIF, fontSize: 19, lineHeight: 24, fontWeight: '500', letterSpacing: -0.1 },
  leadTitle: { fontFamily: SERIF, fontSize: 28, lineHeight: 33, fontWeight: '500', letterSpacing: -0.5 },
  text: { fontSize: 15, lineHeight: 20 },
  wide: { aspectRatio: 16 / 9, borderRadius: 6, overflow: 'hidden' },
  small: { width: 84, height: 84, borderRadius: 6, overflow: 'hidden' },
  film: { width: 116, height: 65, borderRadius: 6, overflow: 'hidden' },
  dim: { opacity: 0.6 },
  play: { position: 'absolute', left: 6, bottom: 6, padding: 6, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.6)' },
  under: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  from: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '600' },
  keep: { width: 24, height: 44, alignItems: 'center', justifyContent: 'center' },
})
