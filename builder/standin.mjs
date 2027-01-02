// Plays the part of Claude in the tests. It makes real changes to real files, by a few words it knows.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** A page that uses everything in src/kit/personal.ts once. */
const PERSONAL = `import { useState } from 'react'
import { Image, Pressable, Text } from 'react-native'
import { addPlan, addTodo, finishTodo, isItYou, latestPhotos, mayUse, people, plans, savePhoto, todos } from '../../kit/personal'
import { useColors } from '../../kit/theme'
import { Screen } from '../../kit/ui'

const HOUR = 3_600_000
export default function Page() {
  const c = useColors(), [said, setSaid] = useState<Record<string, string>>({}), [photo, setPhoto] = useState('')
  const does: Record<string, () => Promise<string>> = {
    Contacts: async () => { const all = await people(); return all ? \`\${all.length > 0 ? 'some' : 'none'}, such as \${all.find((p) => p.phones.length)?.name}\` : 'no' },
    Calendar: async () => { const now = Date.now(); if (!(await addPlan({ title: 'Water the fern', from: now, to: now + HOUR }))) return 'no'; return (await plans(now - HOUR, now + 2 * HOUR))?.find((p) => p.title === 'Water the fern') ? 'added' : 'lost' },
    Reminders: async () => {
      if (!(await addTodo({ title: 'Buy a pot', due: Date.now() + HOUR }))) return 'no'
      const mine = (await todos())?.find((t) => t.title === 'Buy a pot')
      if (!mine) return 'lost'
      await finishTodo(mine.id)
      return (await todos())?.some((t) => t.id === mine.id) ? 'still open' : \`ticked off, \${mine.due ? 'on time' : 'without a time'}\`
    },
    Photos: async () => { const all = await latestPhotos(3); setPhoto(all?.[0]?.uri ?? ''); return all ? (all.length ? 'some' : 'none') : 'no' },
    Save: async () => (await savePhoto(photo) ? 'saved' : 'no'),
    'Face ID': async () => (await isItYou('Show your plants') ? 'you' : 'not you'),
  }
  const go = (what: string) => {
    // When something never answers, this says whether iOS has given its permission by then.
    const late = setTimeout(() => void mayUse(what === 'Reminders' ? 'reminders' : 'calendar').then((may) => setSaid((s) => ({ ...s, [what]: \`waiting, \${may}\` }))), 20_000)
    void does[what]().then((t) => t, (e: Error) => \`failed, \${e.message}\`).then((t) => { clearTimeout(late); setSaid((s) => ({ ...s, [what]: t })) })
  }
  return (
    <Screen>
      {Object.keys(does).map((what) => (
        <Pressable key={what} accessibilityRole="button" onPress={() => go(what)}><Text style={{ color: c.ink, fontSize: 20, padding: 12 }}>{\`\${what}: \${said[what] ?? 'try it'}\`}</Text></Pressable>
      ))}
      {photo !== '' && <Image source={{ uri: photo }} style={{ width: 120, height: 90 }} />}
    </Screen>
  )
}
`

/** What it shows on the Home Screen: a pot with plants around it. A tap tells the page what was tapped. */
const WIDGETS = `import type { Piece, Widgets } from '../../kit/widgets'
import type { Data } from './core'

const GREENS = ['#2f8f5b', '#7bbf6a', '#e0a53f', '#c8553d', '#5a8fc8']
export const widgets: Widgets<Data> = {
  pots: {
    name: 'Your pots',
    draw: (d, _at, { size, w, h }) => {
      if (size === 'circle' || size === 'wide') return { says: 'Plants', tap: 'water', show: { symbol: 'leaf.fill', size: 30 } }
      const far = Math.min(w, h) / 2 - 24
      const pots = GREENS.map((color, i): Piece => ({ shape: 'circle', color, w: 20 + i * 3, h: 20 + i * 3, at: [Math.cos(i * 1.26) * far, Math.sin(i * 1.26) * far] }))
      return {
        says: 'Five pots around you', tap: 'water', back: ['#eef6ea', '#14251a'],
        show: { layers: [{ shape: 'circle', color: ['#2f8f5b55', '#7bbf6a55'], line: 1.5, w: far * 2, h: far * 2 }, ...pots, { column: [{ symbol: 'leaf.fill', size: 22, color: '#2f8f5b' }, { text: d.title || 'Water', size: 12, weight: 'bold', font: 'rounded' }], gap: 2 }] },
      }
    },
  },
}
`

/** Two pages, as a wireframe. One takes a part from the app's own folder. */
const WIRE = (title, note, blocks) => `// ${title} | ${note}
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useColors } from '../../../kit/theme'
import { store } from '../store'
import { Block } from './parts/Block'

export default function Drawn() {
  const c = useColors(), { top, bottom } = useSafeAreaInsets(), [on, setOn] = useState(false)
  return (
    <View style={[s.page, { backgroundColor: c.page, paddingTop: top + 16, paddingBottom: bottom + 16 }]}>
      <Text style={{ color: c.ink, fontSize: 34, fontWeight: '700' }}>${title}</Text>
      ${blocks.map((n) => `<View style={s.row}>{[${Array.from({ length: n }, (_, i) => i).join(', ')}].map((i) => <Block key={i} />)}</View>`).join('\n      ')}
      <Pressable accessibilityRole="button" onPress={() => setOn(!on)} style={[s.button, { backgroundColor: c.tint }]}><Text style={{ color: c.page, fontSize: 17 }}>{on ? 'Watered' : store ? 'Water all' : ''}</Text></Pressable>
    </View>
  )
}
const s = StyleSheet.create({ page: { flex: 1, paddingHorizontal: 20, gap: 14 }, row: { flex: 1, flexDirection: 'row', gap: 14 }, button: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' } })
`
function draw({ cwd, folder, text, later }, on) {
  const home = join(cwd, 'src/apps', folder, 'pages'), file = (name, code) => { writeFileSync(join(home, name), code); on.saved() }
  mkdirSync(join(home, 'parts'), { recursive: true })
  on.heard(text)
  on.doing('Looking at the code')
  const bad = /badly/i.test(text)
  later(120, () => {
    on.doing('Drawing a page')
    file('parts/Block.tsx', `import { View } from 'react-native'\nimport { useColors } from '../../../../kit/theme'\n\nexport const Block = () => <View style={{ flex: 1, borderRadius: 18, backgroundColor: useColors().pale }} />\n`)
    file('1-wall.tsx', WIRE('A wall of pots', 'Every plant at once. Tap one to water it.', [2, 2, 2]))
  })
  later(700, () => file('2-today.tsx', bad ? '// Today | Broken\nexport default () => <' : WIRE('Only today', 'One plant at a time, the thirstiest first.', [1, 3])))
  later(900, () => { on.say('Two ways to begin. The first shows everything, the second only what needs you.\nASK: Which one? | A wall of pots | Only today'); on.end({ ok: true, text: '' }) })
}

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
      if (/^(\(Dennis[^)]*\)\s*)?draw/i.test(text)) return draw({ cwd, folder, text, later }, on)
      if (/failed/.test(text)) step(() => { edit(/\{\(null as any\)\.oops\}/, ''); edit(/<Body soft>\{broken/, '<Body soft>{fixed') })
      else if (/break it/i.test(text)) step(() => edit('</Screen>', '{(null as any).oops}</Screen>'))
      else if (/^call it/i.test(text)) step(() => { const file = join(cwd, 'src/apps', folder, 'app.json'); writeFileSync(file, readFileSync(file, 'utf8').replace(/"name": "[^"]*"/, `"name": "${text.replace(/^call it /i, '')}"`)) })
      else if (/home screen/i.test(text)) {
        step(() => writeFileSync(join(cwd, 'src/apps', folder, 'widgets.ts'), WIDGETS))
        step(() => writeFileSync(page, `import { useState } from 'react'
import { useTap } from '../../kit/widgets'
import { Body, Opening, Screen } from '../../kit/ui'

export default function Page() {
  const [heard, setHeard] = useState('')
  useTap('${folder}', setHeard)
  return <Screen><Opening>Plants</Opening><Body>{heard ? \`You tapped \${heard}\` : 'Not tapped yet'}</Body></Screen>
}
`))
      }
      else if (/friends/i.test(text)) step(() => writeFileSync(page, `import { useState } from 'react'
import { Text } from 'react-native'
import { Piece } from '../../kit/offers'
import { Body, Opening, Screen } from '../../kit/ui'

export default function Page() {
  const [said, setSaid] = useState('')
  return (
    <Screen>
      <Opening>Who did you talk to yesterday?</Opening>
      {said ? <Body>{\`Done, \${said}\`}</Body> : <Piece of="everything/yesterday" done={(what) => setSaid(what ?? '')}><Text>Orbit is not here</Text></Piece>}
    </Screen>
  )
}
`))
      else if (/change the month/i.test(text)) step(() => { const file = join(cwd, 'src/app', folder, '(tabs)/month/index.tsx'); writeFileSync(file, readFileSync(file, 'utf8').replaceAll('<Section title="Money out">', '<Section title="Money that left">')) })
      else if (/^use my things/i.test(text)) step(() => writeFileSync(page, PERSONAL))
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
