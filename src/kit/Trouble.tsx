import { router, type ErrorBoundaryProps } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { alone } from './app'
import { useColors } from './theme'
import { Body, Opening, TextButton } from './ui'

/** What you see in place of an app that failed. The others keep working. Every app's `_layout.tsx` exports it as `ErrorBoundary`. */
export function Trouble({ error, retry }: ErrorBoundaryProps) {
  const c = useColors()
  return (
    <View style={[s.page, { backgroundColor: c.page }]}>
      <Opening>This app ran into a problem</Opening>
      <Body soft>Your data is still here, and your other apps still work.</Body>
      <Body soft small>{error.message}</Body>
      <TextButton bold label="Try again" onPress={() => void retry()} />
      {!alone && <TextButton label="All apps" onPress={() => router.dismissTo('/')} />}
    </View>
  )
}

const s = StyleSheet.create({ page: { flex: 1, justifyContent: 'center', padding: 28, gap: 14 } })
