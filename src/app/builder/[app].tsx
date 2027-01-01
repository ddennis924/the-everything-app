import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useHeaderHeight, useNavigationState } from 'expo-router/react-navigation'
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { AccessibilityInfo, StyleSheet, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Chat, Pill } from '../../apps/builder/Chat'
import { Draw, type Paper } from '../../apps/builder/Draw'
import { question } from '../../apps/builder/core'
import { follow, line, live, lookAt, say, send, useLine, type More } from '../../apps/builder/link'
import { stopTalking } from '../../apps/builder/talk'
import { screenOf } from '../../apps/builder/photos'
import { Pages } from '../../apps/builder/Pages'
import { Look, Stage } from '../../apps/builder/Stage'
import { forgetDraft, store } from '../../apps/builder/store'
import { plain } from '../../apps/builder/words'
import { follow as followTest } from '../../apps/builder/github'
import { openable, trials } from '../../kit/app'
import { Bar } from '../../kit/bar'
import { confirm } from '../../kit/confirm'
import { done, tick } from '../../kit/feel'
import { calm } from '../../kit/listen'
import { useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { Body, Segments, TextButton } from '../../kit/ui'

/** How much of the bottom the glass bar takes, above the edge of the screen. */
const PILL = 58 + 12

/** The app you're making, over the whole screen, with one glass bar on top of it. */
export default function Build() {
  useLine()
  const { app: folder } = useLocalSearchParams<{ app: string }>(), c = useColors(), top = useHeaderHeight(), { bottom } = useSafeAreaInsets(), edge = Math.max(bottom, 12)
  const l = useStore(live), state = useStore(line), app = l.app?.folder === folder ? l.app : null
  const [talking, setTalking] = useState(false), [round, setRound] = useState(0), stage = useRef<ComponentRef<typeof View>>(null), [paper, setPaper] = useState<Paper | null>(null), [trouble, setTrouble] = useState('')
  const [tab, setTab] = useState<'app' | 'pages'>('app'), [at, setAt] = useState<string | null>(null), board = useRef<ComponentRef<typeof View>>(null)
  useFocusEffect(useCallback(() => follow(folder), [folder]))
  // A test that was running while you were away may be done.
  useEffect(() => void followTest(), [])
  const trial = Boolean(useStore(trials)[folder]), again = useStore(openable).includes(folder)
  // It only listens while you're here.
  useFocusEffect(useCallback(() => () => stopTalking(folder), [folder]))
  const card = l.apps?.find((a) => a.folder === folder), name = app?.name ?? card?.name ?? store.get().drafts.find((a) => a.folder === folder)?.name ?? ''
  const problem = l.sorry || trouble || (state === 'open' ? '' : state === 'refused' ? "Your server doesn't accept this iPhone any more. Connect it again." : app ? 'Not connected. You can still use the app.' : '')
  // A question opens the chat by itself, once. Not one about pages, because the chat would lie over them.
  const ask = app && question(app), asks = ask && !ask.shows ? ask.id : undefined
  useEffect(() => { if (asks) setTalking(true) }, [asks])
  // You feel it when Claude is done, and VoiceOver reads the answer.
  const busy = Boolean(app?.busy), was = useRef(false), last = app?.chat.at(-1)
  useEffect(() => {
    if (was.current && !busy && last?.who === 'claude') { done(); AccessibilityInfo.announceForAccessibility(plain(last.text)) }
    // And when it begins, so you know it has what you said.
    if (!was.current && busy) tick()
    was.current = busy
  }, [busy]) // eslint-disable-line react-hooks/exhaustive-deps
  // What Claude drew. A page that is gone isn't open any more.
  const draws = l.can.includes('pages'), drawn = tab === 'pages' && draws, page = (drawn && app?.pages?.find((p) => p.id === at)) || null, set = page ? app!.pages!.filter((p) => p.set === page.set) : []
  const toPages = (ids: string[]) => { lookAt(null); setTalking(false); setTab('pages'); setAt(ids.length === 1 ? ids[0] : null) }
  const toApp = () => { setTab('app'); setAt(null) }
  // What you asked to see comes forward by itself, and so does the app when you had a page built. Only when it is new.
  const shown = app?.chat.findLast((e) => e.shows), built = app?.chat.findLast((e) => e.made), asked = app?.chat.findLast((e) => e.who === 'you' && (!built || e.id < built.id))
  const news = app ? `${shown?.id ?? 0} ${built?.id ?? 0}` : null, knew = useRef<string | null>(null)
  useEffect(() => {
    const [wasShown, wasBuilt] = knew.current?.split(' ').map(Number) ?? [Infinity, Infinity]
    knew.current = news ?? knew.current
    if (shown && shown.id > wasShown) toPages(shown.shows!)
    else if (built && built.id > wasBuilt && asked?.page !== undefined) toApp()
  }, [news]) // eslint-disable-line react-hooks/exhaustive-deps
  const speak = (text: string, more: More) => { const sent = say(folder, text, { ...more, ...(drawn && { page: page?.id ?? '' }) }); if (sent) calm(); return sent }, pen = async () => {
    stopTalking(folder)
    setTrouble('')
    try { setPaper({ picture: await screenOf(drawn ? board : stage) }) } catch (e) { setTrouble((e as Error).message) }
  }
  const versions = () => router.push({ pathname: '/builder/versions', params: { app: folder } })
  const open = useCallback(() => setTalking(true), []), close = useCallback(() => setTalking(false), [])
  const back = (id: string) => { if (send({ type: 'back', folder, id })) tick() }

  // The same one every time, so your app isn't drawn again when only the chat changes.
  const room = useMemo(() => ({ top, right: 0, bottom: edge + PILL, left: 0 }), [top, edge])
  // The chat loads quietly once your app is there, so it opens at once.
  const [ready, setReady] = useState(false)
  useEffect(() => { const t = setTimeout(() => setReady(true), 600); return () => clearTimeout(t) }, [])

  const first = useNavigationState((s) => s?.routes[0]?.name === '[app]')
  const look = app?.look, seen = look && app.versions.findIndex((v) => v.id === look.id), version = look && app.versions[seen!]
  return (
    <>
      <Stack.Screen options={{
        title: page?.title ?? name,
        headerBackVisible: !page,
        // Always a view of the same height: iOS puts the tabs back too high after a title of its own.
        headerTitle: draws && !look ? () => page ? <View style={[s.tabs, s.named]}><Body bold oneLine>{page.title}</Body></View> : <View style={s.tabs}><Segments label={name} value={tab} options={TABS} onChange={(t) => { tick(); setTab(t) }} /></View> : undefined,
      }} />
      <GestureHandlerRootView style={[s.page, { backgroundColor: c.page }]}>
        {/* The one you're making stays where it is behind an older one. */}
        <View ref={stage} collapsable={false} style={[s.page, { backgroundColor: c.page }, (look || drawn) && s.behind]}><Stage key={`${folder} ${round}`} folder={folder} draft={app?.draft ?? null} room={room} /></View>
        {drawn && !look && <View ref={board} collapsable={false} style={[s.page, { backgroundColor: c.page }]}><Pages folder={folder} pages={app?.pages} open={page} room={room} wait={busy} onOpen={(id) => { tick(); setAt(id) }} onAsk={(text) => { if (speak(text, {})) tick() }} /></View>}
        {look && <View style={[StyleSheet.absoluteFill, { backgroundColor: c.page }]}><Look key={look.id} folder={folder} id={look.id} draft={look.draft} room={{ ...room, bottom: edge + 150 }} /></View>}
        <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={[StyleSheet.absoluteFill, s.over, { paddingTop: top }]}>
          {look && version ? (
            <View style={[s.panel, { backgroundColor: c.card, borderColor: c.line, paddingBottom: edge }]}>
              <Body bold oneLine>{version.what}</Body>
              <Body small soft>{`Version ${seen! + 1} of ${app.versions.length}. What you do here isn't saved.`}</Body>
              <View style={s.row}>
                <TextButton label="Stay with the newest" onPress={() => lookAt(null)} />
                <TextButton bold label="Use this one" onPress={() => { back(look.id); lookAt(null) }} />
              </View>
            </View>
          ) : (
            <View pointerEvents="box-none" style={[s.page, s.over]}>
              {/* The glass bar stays where it is, and the chat slides over it. */}
              <View collapsable={false} pointerEvents={talking ? 'none' : 'box-none'} accessibilityElementsHidden={talking} importantForAccessibility={talking ? 'no-hide-descendants' : 'auto'} style={[s.pill, { paddingBottom: edge }]}>
                <Pill folder={folder} onSend={speak} app={app} problem={problem} covered={talking} pages={drawn} onOpen={open} onStop={() => send({ type: 'stop', folder })} onUndo={back} onDraw={l.can.includes('photos') ? () => void pen() : null} />
              </View>
              {(ready || talking) && <Chat folder={folder} app={app} problem={problem} open={talking} top={top} onSend={speak} onStop={() => send({ type: 'stop', folder })} onClose={close} onUndo={back} onLook={lookAt} onScreen={() => screenOf(drawn ? board : stage)} onPages={toPages} onDraw={setPaper} onVersions={versions} />}
            </View>
          )}
        </KeyboardAvoidingView>
        {paper && <Draw of={folder} paper={paper} onClose={(added) => { setPaper(null); if (added) setTalking(true) }} />}
      </GestureHandlerRootView>
      {/* Opened from the home screen, there is nothing of the builder to go back to. */}
      <Bar left={page ? [{ icon: 'chevron.left', label: 'All pages', onPress: () => setAt(null) }] : first ? [{ icon: 'square.grid.2x2', label: 'All apps', onPress: () => router.dismissTo('/') }] : []} right={look ? [] : page ? [
        ...(set.length > 1 ? [{ icon: 'chevron.right' as const, label: 'Next page', onPress: () => { tick(); setAt(set[(set.indexOf(page) + 1) % set.length].id) } }] : []),
        { icon: 'ellipsis', label: 'More', menu: [
          { icon: 'hammer', label: 'Build this', onPress: () => { if (speak('Build this page into the app.', {})) { tick(); toApp() } } },
          { icon: 'trash', label: 'Throw this page away', onPress: () => confirm('Throw this page away?', 'It is gone for good. The app stays as it is.', 'Throw away', () => { if (send({ type: 'unpage', folder, page: page.id })) setAt(null) }) },
        ] },
      ] : [
        { icon: 'ellipsis', label: 'More', menu: [
          { icon: 'checkmark.circle', label: trial ? 'Test and keep' : again ? 'Update the app' : 'Keep in Everything', onPress: () => router.push({ pathname: '/builder/keep', params: { app: folder } }) },
          { icon: 'clock.arrow.circlepath', label: 'Look at a version', onPress: versions },
          { icon: 'eraser', label: 'Clear what I tried', onPress: () => confirm('Clear what you tried?', trial ? 'What you did here is removed, and the made-up data starts again. Your own data is not touched.' : 'What you put into this unfinished version is removed. The finished app keeps its own.', 'Clear', () => { forgetDraft(folder); setRound(round + 1) }) },
          ...(card?.draft ? [{ icon: 'trash' as const, label: 'Throw away', onPress: () => confirm(`Throw away ${name}?`, 'The unfinished version, its chat and its older versions are gone for good. If you kept this app before, that one stays.', 'Throw away', () => { if (send({ type: 'remove', folder })) { forgetDraft(folder); router.back() } }) }] : []),
        ] },
      ]} />
    </>
  )
}

const TABS = [['app', 'App'], ['pages', 'Pages']] as const

const s = StyleSheet.create({
  tabs: { width: 176, height: 34, justifyContent: 'center' },
  named: { alignItems: 'center' },
  page: { flex: 1 },
  behind: { display: 'none' },
  over: { justifyContent: 'flex-end' },
  pill: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14 },
  panel: { borderTopLeftRadius: 32, borderTopRightRadius: 32, borderCurve: 'continuous', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 18, paddingHorizontal: 20, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 },
})
