import { Redirect, router, useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { AppState, Image, Pressable, StyleSheet, Text, View } from 'react-native'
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

function Apps() {
  const c = useColors(), now = useNow()
  const ask = (talk: boolean) => { talkFirst.set(() => talk); router.push('/ask') }
  return (
    <Screen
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
      <View style={s.grid}>
        {apps.map((app) => <AppTile key={app.name} app={app} now={now} />)}
        {apps.map((app) => <More key={app.name} app={app} />)}
      </View>
    </Screen>
  )
}

function AppTile({ app, now }: { app: App; now: Date }) {
  const data = useStore(app.store)
  let front: Front = { line: '' }
  // One app that stumbles over its data doesn't take this page down.
  try { front = app.front?.(data, now) ?? front } catch { /* Only its name, then. */ }
  return <Block of={app} front={front} />
}

const none = createStore<Tile[]>([])
/** What an app adds to the home screen besides itself. */
const More = ({ app }: { app: App }) => <>{useStore(app.tiles ?? none).map((t) => <Block key={String(t.name)} of={t} />)}</>

/** One app, in its own color. With an amount it is as wide as the page. A tile without a partner takes the room that is left. */
function Block({ of, front }: { of: Tile; front?: Front }) {
  const ink = inkOn(of.color), dark = useDark(), { big, line, badge, pictures } = front ?? { line: of.note ?? '' }, wide = big !== undefined
  const text = { color: ink }
  const words = (
    <View style={wide && s.beside}>
      {wide && <Text adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1.2} style={[s.big, text]}>{big}</Text>}
      {line !== '' && <Text style={[wide ? s.under : front ? s.line : s.note, text]}>{line}</Text>}
      {badge && <View style={[s.badge, { backgroundColor: ink }]}><Text style={[s.badgeText, { color: of.color }]}>{badge}</Text></View>}
    </View>
  )
  const art = front && (pictures?.length
    ? <View pointerEvents="none" style={wide ? s.wideArt : s.art}>{pictures.slice(0, 3).map((p, i) => <Drawn key={i} of={p} high={wide ? 176 : pictures.length > 1 ? 46 : 92} />)}</View>
    : <View style={s.art}><Glyph name={of.symbol} size={50} color={ink} /></View>)
  return (
    <Pressable
      accessibilityRole="button"
      // Only the name is its name. What the tile says comes after it.
      accessibilityLabel={of.note ? `${of.name}, ${of.note}` : of.name}
      accessibilityValue={front && { text: [big, line, badge].filter(Boolean).join(', ') }}
      onPress={() => router.push(of.open)}
      style={({ pressed }) => [s.tile, { backgroundColor: of.color }, dark && s.edge, wide ? s.wide : front ? s.half : s.short, pressed && { transform: [{ scale: 0.97 }] }]}
    >
      <Text numberOfLines={1} style={[s.name, text]}>{of.name}</Text>
      {art}
      {words}
    </Pressable>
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
  tile: { borderRadius: 30, borderCurve: 'continuous', overflow: 'hidden', paddingHorizontal: 20, paddingVertical: 18, justifyContent: 'space-between', gap: 10, flexGrow: 1 },
  // A dark tile on the dark page still has an edge.
  edge: { borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.22)' },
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
