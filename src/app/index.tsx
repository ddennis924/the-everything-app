import { Redirect, router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { apps } from '../apps'
import { alone } from '../kit/app'
import { useColors } from '../kit/theme'
import { Body, GlassTile, Glyph, Screen } from '../kit/ui'

/** All your apps. An app on its own needs no such page, so it opens straight away. */
export default function Home() {
  return alone ? <Redirect href={apps[0].open} /> : <Apps />
}

function Apps() {
  const c = useColors()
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
        {apps.map((app) => (
          <Pressable key={app.name} accessibilityRole="button" accessibilityLabel={app.name} onPress={() => router.push(app.open)} style={({ pressed }) => [s.app, pressed && { opacity: 0.6 }]}>
            <View style={[s.icon, { backgroundColor: app.color }]}>
              <Glyph name={app.symbol} size={32} color="#ffffff" />
            </View>
            <Body small style={s.name}>
              {app.name}
            </Body>
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}

const s = StyleSheet.create({
  ask: { borderRadius: 26 },
  inAsk: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', paddingHorizontal: 14, minHeight: 31 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 24 },
  app: { width: '25%', alignItems: 'center', gap: 6 },
  icon: { width: 64, height: 64, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  name: { textAlign: 'center', fontSize: 12, lineHeight: 16 },
})
