// Plays the part of Claude in the tests. It makes real changes to real files, by a few words it knows.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function standin({ cwd, folder, model, session, resume }, on) {
  const page = join(cwd, 'src/apps', folder, 'Page.tsx')
  const edit = (from, to) => writeFileSync(page, readFileSync(page, 'utf8').replace(from, to))
  let timers = []
  const later = (ms, f) => timers.push(setTimeout(f, ms))
  return {
    say(text, photos) {
      const at = [], step = (f) => at.push(f)
      if (/^who are you/i.test(text)) return later(100, () => { on.say(`${model ?? 'the usual one'} ${resume ? 'again' : session}`); on.end({ ok: true, text: '' }) })
      if (/^count/i.test(text)) { on.heard(text); on.doing('Thinking'); return [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((_, i) => later(150 * i, () => on.part('one two three four five six seven eight nine'.split(' ').slice(0, i + 1).join(' ')))) }
      if (/^ask me/i.test(text)) {
        on.doing('Thinking')
        return later(100, () => { on.say('Here is a start.\nASK: Which color? | Green | Blue'); on.end({ ok: true, text: '' }) })
      }
      if (/failed/.test(text)) step(() => { edit(/\{\(null as any\)\.oops\}/, ''); edit(/<Body soft>\{broken/, '<Body soft>{fixed') })
      else if (/break it/i.test(text)) step(() => edit('</Screen>', '{(null as any).oops}</Screen>'))
      else if (/^call it/i.test(text)) step(() => { const file = join(cwd, 'src/apps', folder, 'app.json'); writeFileSync(file, readFileSync(file, 'utf8').replace(/"name": "[^"]*"/, `"name": "${text.replace(/^call it /i, '')}"`)) })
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
      // It speaks bit by bit, as the real one does.
      const say = at.length ? 'Done. Have a look.\nNEXT: Make the words bigger | Add a counter' : /^plan this first/i.test(text) ? '## What I would do\n- Put a **counter** on the page\n- Keep the rest as it is\nASK: Shall I build it? | Build it | Change the plan' : photos?.length ? `I see ${photos.length} photo.` : 'Tell me what to change.'
      const bits = say.match(/\S+\s*/g)
      bits.forEach((_, i) => later(120 * (at.length + 1) + i * 40, () => on.part(bits.slice(0, i + 1).join(''))))
      later(120 * (at.length + 1) + bits.length * 40, () => { on.say(say); on.full(0.12); on.end({ ok: true, text: '' }) })
    },
    stop() { timers.forEach(clearTimeout); timers = [] },
  }
}
