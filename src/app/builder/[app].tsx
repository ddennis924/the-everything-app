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
import { screenOf } from '../../apps/builder/photos'
import { Look, Stage } from '../../apps/builder/Stage'
import { forgetDraft, store } from '../../apps/builder/store'
import { follows, talker } from '../../apps/builder/talk'
import { plain } from '../../apps/builder/words'
import { Bar } from '../../kit/bar'
import { confirm } from '../../kit/confirm'
import { done, tick } from '../../kit/feel'
import { useStore } from '../../kit/store'
import { call, hangUp, hasVoiceKey, talk } from '../../kit/talk'
import { useColors } from '../../kit/theme'
import { Body, TextButton } from '../../kit/ui'

/** How much of the bottom the glass bar takes, above the edge of the screen. */
const PILL = 58 + 12

/** The app you're making, over the whole screen, with one glass bar on top of it. */
export default function Build() {
  useLine()
  const { app: folder } = useLocalSearchParams<{ app: string }>(), c = useColors(), top = useHeaderHeight(), { bottom } = useSafeAreaInsets(), edge = Math.max(bottom, 12)
  const l = useStore(live), state = useStore(line), app = l.app?.folder === folder ? l.app : null
  const [talking, setTalking] = useState(false), [round, setRound] = useState(0), stage = useRef<ComponentRef<typeof View>>(null), [paper, setPaper] = useState<Paper | null>(null), [trouble, setTrouble] = useState('')
  useFocusEffect(useCallback(() => follow(folder), [folder]))
  const card = l.apps?.find((a) => a.folder === folder), name = app?.name ?? card?.name ?? store.get().drafts.find((a) => a.folder === folder)?.name ?? ''
  const { on, problem: silence } = useStore(call), onCall = on !== 'off'
  const problem = l.sorry || trouble || silence || (state === 'open' ? '' : state === 'refused' ? "Your server doesn't accept this iPhone any more. Connect it again." : app ? 'Not connected. You can still use the app.' : '')
  // A question opens the chat by itself, once.
  const asks = app ? question(app)?.id : undefined
  useEffect(() => { if (asks && call.get().on === 'off') setTalking(true) }, [asks])
  // You feel it when Claude is done, and VoiceOver reads the answer.
  const busy = Boolean(app?.busy), was = useRef(false), last = app?.chat.at(-1)
  useEffect(() => {
    if (was.current && !busy && last?.who === 'claude') { done(); AccessibilityInfo.announceForAccessibility(plain(last.text)) }
    was.current = busy
  }, [busy]) // eslint-disable-line react-hooks/exhaustive-deps
  const speak = (text: string, more: More) => say(folder, text, more), pen = async () => {
    setTrouble('')
    try { setPaper({ picture: await screenOf(stage) }) } catch (e) { setTrouble((e as Error).message) }
  }
  // The call bar takes the place of the glass bar, so you see your app change while you talk.
  const phone = () => {
    if (onCall) return hangUp()
    if (!hasVoiceKey.get()) return router.push('/builder/voice')
    setTrouble('')
    setTalking(false)
    void talk(talker(folder, app))
  }
  useEffect(() => (onCall ? follows(folder) : undefined), [onCall, folder])
  useEffect(() => () => hangUp(), [folder])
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
      <Stack.Screen options={{ title: name }} />
      <GestureHandlerRootView style={[s.page, { backgroundColor: c.page }]}>
        {/* The one you're making stays where it is behind an older one. */}
        <View ref={stage} collapsable={false} style={[s.page, { backgroundColor: c.page }, look && s.behind]}><Stage key={`${folder} ${round}`} folder={folder} draft={app?.draft ?? null} room={room} /></View>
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
                <Pill app={app} problem={problem} covered={talking} talking={onCall} onOpen={open} onStop={() => send({ type: 'stop', folder })} onUndo={back} onDraw={l.can.includes('photos') ? () => void pen() : null} />
              </View>
              {(ready || talking) && <Chat folder={folder} app={app} problem={problem} open={talking} top={top} onSend={speak} onStop={() => send({ type: 'stop', folder })} onClose={close} onUndo={back} onLook={lookAt} onScreen={() => screenOf(stage)} onDraw={setPaper} onVersions={versions} onTalk={phone} talking={onCall} />}
            </View>
          )}
        </KeyboardAvoidingView>
        {paper && <Draw of={folder} paper={paper} onClose={(added) => { setPaper(null); if (added) setTalking(true) }} />}
      </GestureHandlerRootView>
      {/* Opened from the home screen, there is nothing of the builder to go back to. */}
      <Bar left={first ? [{ icon: 'square.grid.2x2', label: 'All apps', onPress: () => router.dismissTo('/') }] : []} right={look ? [] : [
        { icon: 'ellipsis', label: 'More', menu: [
          { icon: 'checkmark.circle', label: 'Keep in Everything', onPress: () => router.push({ pathname: '/builder/keep', params: { app: folder } }) },
          { icon: 'clock.arrow.circlepath', label: 'Look at a version', onPress: versions },
          { icon: 'waveform', label: 'Voice', onPress: () => router.push('/builder/voice') },
          { icon: 'eraser', label: 'Clear what I tried', onPress: () => confirm('Clear what you tried?', 'What you put into this unfinished version is removed. The finished app keeps its own.', 'Clear', () => { forgetDraft(folder); setRound(round + 1) }) },
          ...(card?.draft ? [{ icon: 'trash' as const, label: 'Throw away', onPress: () => confirm(`Throw away ${name}?`, 'The unfinished version, its chat and its older versions are gone for good. If you kept this app before, that one stays.', 'Throw away', () => { if (send({ type: 'remove', folder })) { forgetDraft(folder); router.back() } }) }] : []),
        ] },
      ]} />
    </>
  )
}

const s = StyleSheet.create({
  page: { flex: 1 },
  behind: { display: 'none' },
  over: { justifyContent: 'flex-end' },
  pill: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14 },
  panel: { borderTopLeftRadius: 32, borderTopRightRadius: 32, borderCurve: 'continuous', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 18, paddingHorizontal: 20, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 },
})
