import { Link } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { apps } from '../apps'
import { Body, Screen, Glyph } from '../kit/ui'

export default function Home() {
  return (
    <Screen>
      <View style={s.grid}>
        {apps.map((app) => (
          <Link key={app.name} href={app.open} asChild>
            <Link.Trigger>
              <Pressable accessibilityRole="button" accessibilityLabel={app.name} style={s.app}>
                <Link.AppleZoom>
                  <View style={{ ...s.icon, backgroundColor: app.color }}>
                    <Glyph name={app.symbol} size={32} color="#ffffff" />
                  </View>
                </Link.AppleZoom>
                <Body small style={s.name}>
                  {app.name}
                </Body>
              </Pressable>
            </Link.Trigger>
          </Link>
        ))}
      </View>
    </Screen>
  )
}

// The zoom needs each style as one object, not a list.
const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 24 },
  app: { width: '25%', alignItems: 'center', gap: 6 },
  icon: { width: 64, height: 64, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  name: { textAlign: 'center', fontSize: 12, lineHeight: 16 },
})
