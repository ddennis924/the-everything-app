// Plays the part of Claude in the tests. It makes real changes to real files, by a few words it knows.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function standin({ cwd, folder }, on) {
  const page = join(cwd, 'src/apps', folder, 'Page.tsx')
  const edit = (from, to) => writeFileSync(page, readFileSync(page, 'utf8').replace(from, to))
  let timers = []
  const later = (ms, f) => timers.push(setTimeout(f, ms))
  return {
    say(text) {
      const at = [], step = (f) => at.push(f)
      if (/^ask me/i.test(text)) {
        on.doing('Thinking')
        return later(100, () => { on.say('Here is a start.\nASK: Which color? | Green | Blue'); on.end({ ok: true, text: '' }) })
      }
      if (/failed/.test(text)) step(() => { edit(/\{\(null as any\)\.oops\}/, ''); edit(/<Body soft>\{broken/, '<Body soft>{fixed') })
      else if (/break it/i.test(text)) step(() => edit('</Screen>', '{(null as any).oops}</Screen>'))
      else if (/words are/i.test(text)) step(() => edit(/<Body soft>[^<]*<\/Body>/, `<Body soft>${text.replace(/.*words are /i, '').replace(/[{}<>]/g, '')}</Body>`))
      else if (/counter/i.test(text)) {
        // Two files, one after the other: halfway, they don't fit together.
        step(() => edit("import { store } from './store'", "import { Counter } from './Counter'\nimport { store } from './store'"))
        step(() => edit('</Screen>', '  <Counter />\n    </Screen>'))
        step(() => writeFileSync(join(cwd, 'src/apps', folder, 'Counter.tsx'), `import { Pressable, Text } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'
import { useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { store } from './store'

export function Counter() {
  const { title } = useStore(store), c = useColors(), size = useSharedValue(1), taps = Number(title.replace(/\\D/g, '')) || 0
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }))
  const tap = () => {
    size.value = withSpring(1 + ((taps + 1) % 3) * 0.25)
    store.set((d) => ({ ...d, title: \`Tapped \${taps + 1}\` }))
  }
  return (
    <>
      <Pressable accessibilityRole="button" onPress={tap} style={{ alignItems: 'center', padding: 24 }}>
        <Animated.View style={grow}><Svg width={90} height={90}><Circle cx={45} cy={45} r={40} fill="#2f8f5b" /></Svg></Animated.View>
        <Text style={{ color: c.ink, fontSize: 20, padding: 16 }}>Tap me</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => { throw new Error('This button is broken') }}><Text style={{ color: c.ink, fontSize: 17, padding: 16 }}>Broken button</Text></Pressable>
    </>
  )
}
`))
      }
      on.heard(text)
      on.doing('Looking at the code')
      at.forEach((f, i) => later(120 * (i + 1), () => { on.doing('Changing the screen'); f(); on.saved() }))
      later(120 * (at.length + 1), () => { on.say(at.length ? 'Done. Have a look.' : 'Tell me what to change.'); on.end({ ok: true, text: '' }) })
    },
    stop() { timers.forEach(clearTimeout); timers = [] },
  }
}
