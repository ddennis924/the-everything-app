import { Redirect, router } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { apps } from '../../apps'
import { alone, type App, type Tile } from '../../kit/app'
import { createStore, useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { Body, GlassTile, Glyph, Screen } from '../../kit/ui'

/** All your apps. An app on its own needs no such page, so it opens straight away. */
export default function Home() {
  return alone ? <Redirect href={apps[0].open} /> : <Apps />
}

function Apps() {
  const c = useColors()
  useEffect(() => { console.error('TOUCH ready 0,0'); return () => console.error('TOUCH gone 0,0') }, [])
  return (
    <Screen
      glow
      foot={
        <GlassTile label="Ask or change anything" onPress={() => router.push('/ask')} style={s.ask}>
          <View style={s.inAsk}>
            <Glyph name="bubble.left" size={18} color={c.soft} />
            <Body soft>Ask or change anything</Body>
          </View>
        </GlassTile>
      }
    >
      <View style={s.grid}>
        {apps.map((app) => <Icon key={app.name} of={app} />)}
        {apps.map((app) => <More key={app.name} app={app} />)}
      </View>
    </Screen>
  )
}

function Icon({ of }: { of: Tile }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={of.note ? `${of.name}, ${of.note}` : of.name} onPress={() => { console.error('TOUCH press 0,0'); router.push(of.open) }} style={({ pressed }) => [s.app, pressed && { opacity: 0.6 }]}>
      <View style={[s.icon, { backgroundColor: of.color }]}>
        <Glyph name={of.symbol} size={32} color="#ffffff" />
      </View>
      <Body small style={s.name}>{of.name}</Body>
      {of.note && <Body small soft style={s.name}>{of.note}</Body>}
    </Pressable>
  )
}

const none = createStore<Tile[]>([])
/** What an app adds to the home screen besides itself. */
const More = ({ app }: { app: App }) => <>{useStore(app.tiles ?? none).map((t) => <Icon key={String(t.name)} of={t} />)}</>

const s = StyleSheet.create({
  ask: { borderRadius: 26 },
  inAsk: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', paddingHorizontal: 14, minHeight: 31 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 24 },
  app: { width: '25%', alignItems: 'center', gap: 6 },
  icon: { width: 64, height: 64, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  name: { textAlign: 'center', fontSize: 12, lineHeight: 16 },
})
