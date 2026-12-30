import { registerRootComponent } from 'expo'
import { Component, useEffect, useState, useSyncExternalStore, type ComponentType, type ReactNode } from 'react'
import * as React from 'react'
import * as jsx from 'react/jsx-runtime'
import * as RN from 'react-native'
import * as Haptics from 'expo-haptics'
import * as Reanimated from 'react-native-reanimated'
import * as Svg from 'react-native-svg'
import Storage from './disk'

const { StyleSheet, Text, View } = RN
;(globalThis as any).global ??= globalThis

/** What a draft logged stays here, outside its code, so the next draft finds it again. */
const kept = new Map<string, unknown>()
const listeners = new Set<() => void>()
const keep = (key: string, value: unknown) => {
  kept.set(key, value)
  listeners.forEach((l) => l())
}
function useKept<T>(key: string, first: T): [T, (v: T) => void] {
  const value = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => (kept.has(key) ? (kept.get(key) as T) : first), () => first)
  return [value, (v) => keep(key, v)]
}

/** Everything a draft may use. Any other name is refused. */
const both = (f: any) => Object.assign(f, { default: f, __esModule: true })
const wildcard = both((m: any) => (m && m.__esModule ? m : { ...m, default: m }))
const TOOLS: Record<string, unknown> = {
  react: React, 'react/jsx-runtime': jsx, 'react-native': RN, 'expo-haptics': Haptics, 'react-native-reanimated': Reanimated, 'react-native-svg': Svg,
  'everything/kept': { useKept },
  '@babel/runtime/helpers/interopRequireWildcard': wildcard,
  '@babel/runtime/helpers/interopRequireDefault': both((m: any) => (m && m.__esModule ? m : { default: m })),
}
const tool = (name: string) => {
  if (!(name in TOOLS)) throw new Error(`A draft may not use ${name}`)
  return TOOLS[name]
}
const load = (code: string) => {
  const make = new Function('host', code)(tool).default
  if (typeof make !== 'function') throw new Error('The draft has no page')
  return make as ComponentType
}

type Draft = { id: string; Page: ComponentType; code: string }
let send = (_: object) => {}
const say = (type: string, more: object = {}) => send({ type, at: Date.now(), ...more })
const opened = Date.now()

/** Catches a draft that fails while it draws. */
class Net extends Component<{ children: ReactNode; onError: (e: Error) => void }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError = () => ({ bad: true })
  componentDidCatch(e: Error) {
    this.props.onError(e)
  }
  render() {
    return this.state.bad ? null : this.props.children
  }
}

function Seen({ id }: { id: string }) {
  useEffect(() => {
    say('drawn', { id })
    requestAnimationFrame(() => requestAnimationFrame(() => say('seen', { id })))
    const t = setTimeout(() => {
      Storage.removeItemSync('trying')
      say('settled', { id })
    }, 700)
    return () => clearTimeout(t)
  }, [id])
  return null
}

function Lab() {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [good, setGood] = useState<Draft | null>(null)
  const [chat, setChat] = useState({ me: '', ai: 'Waiting for a draft' })
  const [secs, setSecs] = useState(0)

  const fail = (id: string, how: string, e: unknown) => {
    Storage.removeItemSync('trying')
    say('failed', { id, how, error: String((e as Error)?.message ?? e).slice(0, 200) })
    setDraft(good)
    setChat((c) => ({ ...c, ai: 'That version had a mistake, so the last good one is back.' }))
  }

  useEffect(() => {
    const t = setInterval(() => setSecs(Math.round((Date.now() - opened) / 1000)), 1000)
    return () => clearInterval(t)
  }, [])

  // Mistakes that happen after a draft was drawn: in a tap, a timer or a promise.
  useEffect(() => {
    const errors = (globalThis as any).ErrorUtils
    if (!errors) return
    const before = errors.getGlobalHandler()
    errors.setGlobalHandler((e: Error) => fail(draft?.id ?? '', 'later', e))
    return () => errors.setGlobalHandler(before)
  })

  useEffect(() => {
    const ws = new WebSocket('ws://localhost:4700')
    send = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m))
    ws.onopen = () => {
      const trying = Storage.getItemSync('trying'), last = Storage.getItemSync('good')
      Storage.removeItemSync('trying')
      say('open', { stoppedDuring: trying })
      if (last) take({ id: 'last good', code: last, me: '', ai: 'Back to the last good version.' })
    }
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data))
      if (m.type === 'ping') say('pong')
      if (m.type === 'keep') keep(m.key, m.value)
      if (m.type === 'read') say('kept', { value: kept.get(m.key), secs: Math.round((Date.now() - opened) / 1000) })
      if (m.type === 'chat') setChat({ me: m.me, ai: m.ai })
      if (m.type === 'reach') {
        const g = globalThis as any
        say('reach', { expo: Object.keys(g.expo?.modules ?? {}).filter((k) => /secure|sqlite/i.test(k)), turbo: typeof g.__turboModuleProxy, native: typeof g.nativeModuleProxy })
      }
      if (m.type === 'draft') take(m)
    }
    const take = (m: { id: string; code: string; me: string; ai: string }) => {
      say('got', { id: m.id })
      setChat({ me: m.me, ai: m.ai })
      Storage.setItemSync('trying', m.id)
      try {
        const Page = load(m.code)
        say('loaded', { id: m.id })
        setDraft({ id: m.id, Page, code: m.code })
      } catch (err) {
        Storage.removeItemSync('trying')
        say('failed', { id: m.id, how: 'loading', error: String((err as Error)?.message ?? err).slice(0, 200) })
        setChat({ me: m.me, ai: 'That version had a mistake, so I kept the last good one.' })
      }
    }
    return () => ws.close()
  }, [])

  // A draft counts as good once it has been on screen for a moment.
  useEffect(() => {
    if (!draft || draft === good) return
    const t = setTimeout(() => {
      setGood(draft)
      Storage.setItemSync('good', draft.code)
    }, 700)
    return () => clearTimeout(t)
  }, [draft, good])

  return (
    <View style={s.page}>
      <View style={s.app}>
        {draft && (
          <Net key={draft.id} onError={(e) => fail(draft.id, 'drawing', e)}>
            <draft.Page />
            <Seen id={draft.id} />
          </Net>
        )}
      </View>
      <View style={s.sheet}>
        {!!chat.me && <Text style={s.me}>{chat.me}</Text>}
        <Text style={s.ai}>{chat.ai}</Text>
        <View style={{ flex: 1 }} />
        <Text style={s.small}>This page has been open for {secs} seconds</Text>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fbf3e4' },
  app: { flex: 1, paddingTop: 60, overflow: 'hidden' },
  sheet: { height: 210, backgroundColor: '#ffffff', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, paddingBottom: 30, gap: 10 },
  me: { alignSelf: 'flex-end', backgroundColor: '#2b2928', color: '#ffffff', fontSize: 16, lineHeight: 21, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, overflow: 'hidden', maxWidth: '85%' },
  ai: { alignSelf: 'flex-start', backgroundColor: '#f3f0ea', color: '#2b2928', fontSize: 16, lineHeight: 21, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, overflow: 'hidden', maxWidth: '85%' },
  small: { fontSize: 13, color: '#66615d', textAlign: 'center' },
})

registerRootComponent(Lab)
