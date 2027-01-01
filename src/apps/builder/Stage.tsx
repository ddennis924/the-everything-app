import { HeaderHeightContext } from 'expo-router/react-navigation'
import { Component, memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { SafeAreaInsetsContext, type EdgeInsets } from 'react-native-safe-area-context'
import { Popup } from '../../kit/Sheet'
import { hideDraft, showDraft } from '../../kit/onHome'
import { createStore, type Store } from '../../kit/store'
import { Body, Held, TextButton } from '../../kit/ui'
import type { Widgets } from '../../kit/widgets'
import type { Draft } from './core'
import { live, send } from './link'
import { LayerContext, Overlay, Overlays, type Layer } from './Overlay'
import { open, pageOf, run, type Opened } from './run'
import { good, store, trying } from './store'
import { toolsFor } from './tools'

/** Catches what goes wrong while a draft draws itself. */
class Net extends Component<{ onFail: (e: Error) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { this.props.onFail(e instanceof Error ? e : new Error(String(e))) }
  render() { return this.state.failed ? null : this.props.children }
}

interface Shown { draft: Draft; Page: ComponentType; layer: Layer; opened?: Opened }
interface Handler { getGlobalHandler: () => (e: unknown, fatal?: boolean) => void; setGlobalHandler: (f: (e: unknown, fatal?: boolean) => void) => void }

/** How long a version has to hold before it counts as working. */
const HOLDS = 1500

/** The draft itself. A new version takes the place of the old one once it works, and one that fails leaves the old one there. */
export const Stage = memo(function Stage({ folder, draft, room }: { folder: string; draft: Draft | null; room: EdgeInsets }) {
  const [shown, setShown] = useState<Shown | null>(null), [stopped, setStopped] = useState(false)
  const last = useRef<Shown | null>(null), now = useRef<Shown | null>(null), bad = useRef(new Set<string>()), told = useRef(new Set<string>())
  const show = useCallback((s: Shown | null) => { now.current = s; setShown(s); setStopped(!s) }, [])

  const report = useCallback((id: string, e: unknown) => {
    const message = e instanceof Error ? e.message : String(e)
    if (told.current.has(`${id} ${message}`)) return
    told.current.add(`${id} ${message}`)
    send({ type: 'failed', folder, id, message })
  }, [folder])
  const fail = useCallback((id: string, e: unknown) => {
    trying.set('')
    bad.current.add(id)
    report(id, e)
    if (now.current && now.current.draft.id !== id) return
    show(last.current && last.current.draft.id !== id ? last.current : null)
  }, [report, show])

  const attempt = useCallback((d: Draft) => {
    if (now.current?.draft.id === d.id || bad.current.has(d.id)) return
    // The mark is still there from last time: that version took the whole app down.
    if (trying.get() === `${folder} ${d.id}`) return fail(d.id, 'This version froze or closed the whole app when it started.')
    trying.set(`${folder} ${d.id}`)
    try {
      const opened = open(d, toolsFor(folder))
      show({ draft: d, Page: pageOf(opened) as ComponentType, layer: createStore({}), opened })
    } catch (e) {
      fail(d.id, e)
    }
  }, [folder, fail, show])

  // What worked last time is there at once, also without a connection.
  useEffect(() => {
    const had = good.get(folder)
    if (had) attempt(had)
    return () => trying.set('')
  }, [folder, attempt])
  useEffect(() => { if (draft) attempt(draft) }, [draft, attempt])
  useEffect(() => {
    if (!shown) return
    const timer = setTimeout(() => {
      trying.set('')
      last.current = shown
      good.set(folder, shown.draft)
    }, HOLDS)
    return () => clearTimeout(timer)
  }, [shown, folder])

  // Its widgets are on the Home Screen as well, and follow what you do here. One that can't be drawn goes to Claude, and the page stays.
  useEffect(() => {
    const opened = shown?.opened
    if (!opened) return
    let timer: ReturnType<typeof setTimeout> | undefined, stop = () => {}
    const draw = () => {
      try {
        const widgets = opened('./widgets.ts')?.widgets as Widgets | undefined, data = opened('./store.ts')?.store as Store<unknown> | undefined
        if (!widgets) return hideDraft(folder)
        showDraft(folder, live.get().app?.name ?? store.get().drafts.find((a) => a.folder === folder)?.name ?? folder, widgets, data?.get())
        stop()
        stop = data?.subscribe(() => { clearTimeout(timer); timer = setTimeout(draw, 500) }) ?? stop
      } catch (e) {
        report(shown.draft.id, e)
      }
    }
    timer = setTimeout(draw, HOLDS)
    return () => { clearTimeout(timer); stop() }
  }, [shown, folder, report])

  // A mistake after a tap would close the whole app. While you build, it goes to Claude instead.
  // One in an older version you're looking at isn't the newest one's, so Claude has nothing to fix.
  useEffect(() => {
    const all = (globalThis as { ErrorUtils?: Handler }).ErrorUtils
    if (!all) return
    const before = all.getGlobalHandler()
    all.setGlobalHandler((e) => { if (now.current && !live.get().app?.look) report(now.current.draft.id, e) })
    return () => all.setGlobalHandler(before)
  }, [report])

  if (!shown) return (
    <View style={s.middle}>
      {stopped || (draft && bad.current.has(draft.id)) ? (
        <>
          <Body soft>This version stopped working.</Body>
          {draft && <TextButton label="Start it again" onPress={() => { bad.current.delete(draft.id); told.current.clear(); attempt(draft) }} />}
        </>
      ) : <ActivityIndicator />}
    </View>
  )
  return <Frame shown={shown} room={room} onFail={(e) => fail(shown.draft.id, e)} />
})

/** An older version, full screen. It saves nothing, and what goes wrong in it is nobody's problem. */
export function Look({ folder, id, draft, room }: { folder: string; id: string; draft: Draft; room: EdgeInsets }) {
  const [failed, setFailed] = useState(false)
  const shown = useMemo<Shown | null>(() => {
    try { return { draft, Page: run(draft, toolsFor(folder, true)) as ComponentType, layer: createStore({}) } } catch { return null }
  }, [folder, id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!shown || failed) return <View style={s.middle}><Body soft>This version doesn't run any more.</Body></View>
  return <Frame shown={shown} room={room} onFail={() => setFailed(true)} />
}

/** Gives a draft the whole screen, and tells it what lies over the edges. */
export function Frame({ shown: { Page, layer, draft: { id } }, room, onFail }: { shown: { draft: { id: string }; Page: ComponentType; layer: Layer }; room: EdgeInsets; onFail: (e: Error) => void }) {
  return (
    <View testID="draft" style={s.stage}>
      <SafeAreaInsetsContext.Provider value={room}>
        <HeaderHeightContext.Provider value={room.top}>
          <LayerContext.Provider value={layer}>
            <Popup.Provider value={Overlay}>
              <Held.Provider value>
              <Net key={id} onFail={onFail}>
                <Page />
                <Overlays of={layer} />
              </Net>
              </Held.Provider>
            </Popup.Provider>
          </LayerContext.Provider>
        </HeaderHeightContext.Provider>
      </SafeAreaInsetsContext.Provider>
    </View>
  )
}

const s = StyleSheet.create({
  stage: { flex: 1, overflow: 'hidden' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
})
