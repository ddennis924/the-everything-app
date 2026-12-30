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
      if (/failed/.test(text)) step(() => { edit(/\{\(null as any\)\.oops\}/, ''); edit(/<Body soft>\{broken/, '<Body soft>{fixed') })
      else if (/break it/i.test(text)) step(() => edit('</Screen>', '{(null as any).oops}</Screen>'))
      else if (/words are/i.test(text)) step(() => edit(/<Body soft>[^<]*<\/Body>/, `<Body soft>${text.replace(/.*words are /i, '').replace(/[{}<>]/g, '')}</Body>`))
      else if (/counter/i.test(text)) {
        // Two files, one after the other: halfway, they don't fit together.
        step(() => edit("import { store } from './store'", "import { Counter } from './Counter'\nimport { store } from './store'"))
        step(() => edit('</Screen>', '  <Counter />\n    </Screen>'))
        step(() => writeFileSync(join(cwd, 'src/apps', folder, 'Counter.tsx'), `import { useState } from 'react'
import { Pressable, Text } from 'react-native'
import { useStore } from '../../kit/store'
import { store } from './store'

export function Counter() {
  const [taps, setTaps] = useState(0), { title } = useStore(store)
  return (
    <Pressable accessibilityRole="button" onPress={() => { setTaps(taps + 1); store.set((d) => ({ ...d, title: \`Tapped \${title.replace(/\\D/g, '') === '' ? 1 : Number(title.replace(/\\D/g, '')) + 1}\` })) }}>
      <Text style={{ fontSize: 20, padding: 16 }}>Tap me</Text>
    </Pressable>
  )
}
`))
      }
      on.doing('Looking at the code')
      at.forEach((f, i) => later(120 * (i + 1), () => { on.doing('Changing the screen'); f(); on.saved() }))
      later(120 * (at.length + 1), () => { on.say(at.length ? 'Done. Have a look.' : 'Tell me what to change.'); on.end({ ok: true, text: '' }) })
    },
    stop() { timers.forEach(clearTimeout); timers = [] },
  }
}
