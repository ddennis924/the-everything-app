import { GlassView } from 'expo-glass-effect'
import { Redirect, router, useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Appearance, AppState, Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { apps } from '../../apps'
import { talkFirst } from '../../ask/ask'
import { alone, type App, type Front, type Picture, type Tile } from '../../kit/app'
import { createStore, useStore } from '../../kit/store'
import { inkOn, useColors, useDark } from '../../kit/theme'
import { Body, GlassBox, Glyph, Screen } from '../../kit/ui'

/** All your apps. An app on its own needs no such page, so it opens straight away. */
export default function Home() {
  return alone ? <Redirect href={apps[0].open} /> : <Apps />
}

/** The time when you last came to this page, for tiles that change with the day. */
function useNow() {
  const [now, setNow] = useState(() => new Date()), look = useCallback(() => setNow(new Date()), [])
  useFocusEffect(look)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') look() })
    return () => sub.remove()
  }, [look])
  return now
}

const LOOKS = [
  { style: 'regular', see: 'b3', deep: true }, { style: 'regular', see: 'cc', deep: true }, { style: 'clear', see: 'b3', deep: true }, { style: 'regular', see: 'd9', deep: false },
] as const
type LookOf = (typeof LOOKS)[number]

function Apps() {
  const [n, setN] = useState(0), look = LOOKS[n % 4]
  const fill = () => {
    const day = new Date().toISOString().slice(0, 10), friend = (id: number, name: string, color: number) => ({ id, name, also: [], color, angle: id, base: 12 - id * 2, placed: day, contacts: [] })
    apps.find((a) => a.folder === 'everything')?.store.set((d) => ({ ...d, friends: [friend(1, 'Mia', 0), friend(2, 'Sam', 1), friend(3, 'Leo', 2)], next: 4, seen: true }))
    apps.find((a) => a.folder === 'builder')?.store.set((d) => ({ ...d, drafts: [{ folder: 'bingo', name: 'Bingo', symbol: 'square.grid.3x3.fill', color: '#b8462c' }, { folder: 'plants', name: 'Plants', symbol: 'leaf.fill', color: '#2f8f5b' }, { folder: 'trips', name: 'Trips', symbol: 'airplane', color: '#f3c65f' }] }))
  }
  const c = useColors(), now = useNow()
  const ask = (talk: boolean) => { talkFirst.set(() => talk); router.push('/ask') }
  return (
    <Screen
      glow
      foot={
        <GlassBox style={s.ask}>
          <Pressable accessibilityRole="button" accessibilityLabel="Ask or change anything" onPress={() => ask(false)} style={s.inAsk}>
            <Glyph name="bubble.left" size={18} color={c.soft} />
            <Body soft>Ask or change anything</Body>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Talk" hitSlop={4} onPress={() => ask(true)} style={({ pressed }) => [s.talk, { backgroundColor: c.ink }, pressed && { opacity: 0.6 }]}>
            <Glyph name="waveform" size={18} color={c.page} />
          </Pressable>
        </GlassBox>
      }
    >
      <View style={{ flexDirection: 'row', gap: 20, marginBottom: -12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fill it" onPress={fill} style={{ width: 70, height: 14 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Next look" onPress={() => setN(n + 1)} style={{ width: 70, height: 14 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Night" onPress={() => Appearance.setColorScheme('dark')} style={{ width: 70, height: 14 }} />
      </View>
      <View style={s.grid}>
        {apps.map((app) => <AppTile key={app.name} app={app} now={now} look={look} />)}
        {apps.map((app) => <More key={app.name} app={app} look={look} />)}
      </View>
    </Screen>
  )
}

function AppTile({ app, now, look }: { app: App; now: Date; look: LookOf }) {
  const data = useStore(app.store)
  let front: Front = { line: '' }
  // One app that stumbles over its data doesn't take this page down.
  try { front = app.front?.(data, now) ?? front } catch { /* Only its name, then. */ }
  return <Block of={app} front={front} look={look} />
}

const none = createStore<Tile[]>([])
/** What an app adds to the home screen besides itself. */
const More = ({ app, look }: { app: App; look: LookOf }) => <>{useStore(app.tiles ?? none).map((t) => <Block key={String(t.name)} of={t} look={look} />)}</>

/** One app, in its own color. With an amount it is as wide as the page. A tile without a partner takes the room that is left. */
function Block({ of, front, look }: { of: Tile; front?: Front; look: LookOf }) {
  const dark = useDark(), ink = look.see ? inkOn(of.color) : dark ? '#ffffff' : '#1f1c1b', { big, line, badge, pictures } = front ?? { line: of.note ?? '' }, wide = big !== undefined
  const text = { color: ink }
  const words = (
    <View style={wide && s.beside}>
      {wide && <Text adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1.2} style={[s.big, text]}>{big}</Text>}
      {line !== '' && <Text style={[wide ? s.under : front ? s.line : s.note, text]}>{line}</Text>}
      {badge && <View style={[s.badge, { backgroundColor: ink }]}><Text style={[s.badgeText, { color: look.see ? of.color : dark ? '#1f1c1b' : '#ffffff' }]}>{badge}</Text></View>}
    </View>
  )
  const art = front && (pictures?.length
    ? <View pointerEvents="none" style={wide ? s.wideArt : s.art}>{pictures.slice(0, 3).map((p, i) => <Drawn key={i} of={p} high={wide ? 176 : pictures.length > 1 ? 46 : 92} />)}</View>
    : <View style={s.art}><Glyph name={of.symbol} size={50} color={look.see || dark ? ink : of.color} /></View>)
  return (
    // iOS keeps the old width when a tile that is already there becomes wide, so it is made again.
    <View key={wide ? 'wide' : 'half'} style={[s.place, wide ? s.wide : front ? s.half : s.short]}>
    <GlassView key={`${look.style}${look.see}`} isInteractive colorScheme={look.deep ? (ink === '#ffffff' ? 'dark' : 'light') : 'auto'} glassEffectStyle={look.style} tintColor={look.see ? of.color + look.see : undefined} style={s.glass}>
    <Pressable
      accessibilityRole="button"
      // Only the name is its name. What the tile says comes after it.
      accessibilityLabel={of.note ? `${of.name}, ${of.note}` : of.name}
      accessibilityValue={front && { text: [big, line, badge].filter(Boolean).join(', ') }}
      onPress={() => router.push(of.open)}
      style={s.tile}
    >
      <Text numberOfLines={1} style={[s.name, text]}>{of.name}</Text>
      {art}
      {words}
    </Pressable>
    </GlassView>
    </View>
  )
}

function Drawn({ of, high }: { of: Picture; high: number }) {
  if ('uri' in of) return <Image source={{ uri: of.uri }} style={{ width: high, height: high, borderRadius: of.round ? high / 2 : 0 }} />
  const [, , w, h] = (/viewBox="([^"]+)"/.exec(of.svg)?.[1] ?? '0 0 1 1').split(' ').map(Number)
  return <SvgXml xml={of.svg} width={(high * w) / h} height={high} />
}

const s = StyleSheet.create({
  ask: { flexDirection: 'row', alignItems: 'center', borderRadius: 28, paddingRight: 6 },
  inAsk: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingLeft: 20 },
  talk: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  place: { flexGrow: 1 },
  glass: { borderRadius: 30, borderCurve: 'continuous', flexGrow: 1 },
  tile: { paddingHorizontal: 20, paddingVertical: 18, justifyContent: 'space-between', gap: 10, flexGrow: 1 },
  wide: { flexBasis: '100%', minHeight: 236 },
  half: { flexBasis: '40%', minHeight: 200 },
  short: { flexBasis: '40%', minHeight: 86 },
  beside: { paddingRight: 128 },
  name: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  big: { fontSize: 60, lineHeight: 66, fontWeight: '700', letterSpacing: -2.5, fontVariant: ['tabular-nums'] },
  under: { fontSize: 17, lineHeight: 22 },
  line: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  note: { fontSize: 15, lineHeight: 20 },
  badge: { alignSelf: 'flex-start', marginTop: 12, borderRadius: 16, paddingHorizontal: 13, paddingVertical: 6 },
  badgeText: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  art: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: -4 },
  wideArt: { position: 'absolute', right: -8, bottom: 4, flexDirection: 'row' },
})
