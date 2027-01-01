import * as Clipboard from 'expo-clipboard'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ActionSheetIOS, ActivityIndicator, FlatList, Image, Keyboard, PanResponder, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { GestureDetector, useNativeGesture, usePanGesture, type PanGestureActiveEvent } from 'react-native-gesture-handler'
import Animated, { Easing, FadeIn, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import type { SFSymbol } from 'sf-symbols-typescript'
import { tick } from '../../kit/feel'
import { Hearing } from '../../kit/Hearing'
import { calm, listening, sendSaid } from '../../kit/listen'
import { useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { Body, GlassBox, Glyph } from '../../kit/ui'
import { Composer } from './Composer'
import { before, question, type Entry, type Open } from './core'
import { lands } from './drag'
import type { Paper } from './Draw'
import { line, pending, photoKey, photos, retry, send, type More } from './link'
import { Words } from './Said'
import { earFor, stopTalking, talk } from './talk'
import { putBack } from './unsent'
import { inShort, lasting, plain } from './words'

const still = ReduceMotion.System
/** How the chat comes and goes: as iOS moves its own sheets. */
const SLIDE = { duration: 340, easing: Easing.bezier(0.32, 0.72, 0, 1), reduceMotion: still }

/** The bar at the top of the chat, and the room between its parts. */
const HEAD = 36, GAP = 8

/** What Claude did on the way, folded into one line. */
function Steps({ steps, live, seen = true }: { steps: string[]; /** It is still going on. */ live?: string; seen?: boolean }) {
  const c = useColors(), [open, setOpen] = useState(false), says = live ?? inShort(steps)
  return (
    <View style={s.steps}>
      <Pressable accessibilityRole="button" accessibilityLabel={says} accessibilityHint={open ? 'Hides the steps' : 'Shows every step'} disabled={!steps.length} hitSlop={8} onPress={() => setOpen(!open)} style={s.fold}>
        {live !== undefined ? <ActivityIndicator size="small" animating={seen} hidesWhenStopped={false} /> : <Glyph name="checkmark.circle" size={15} color={c.faint} />}
        <Body small soft oneLine style={s.shrink}>{says}</Body>
        {steps.length > 0 && <Glyph name={open ? 'chevron.up' : 'chevron.down'} size={11} color={c.faint} />}
      </Pressable>
      {open && (
        <Animated.View entering={FadeIn.duration(160).reduceMotion(still)} style={[s.trail, { borderColor: c.line }]}>
          {steps.map((x, i) => <Body key={i} small soft>{x}</Body>)}
        </Animated.View>
      )}
    </View>
  )
}

/** Claude at work: what it does, for how long, and its words as they come. */
function Working({ app: { busy, steps = [], part, since }, seen }: { app: Open; /** Nothing moves while the chat is closed. */ seen: boolean }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { if (!seen) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [seen])
  const long = since ? now - since : 0
  return (
    <View style={s.claude}>
      {part ? <Words open>{part}</Words> : null}
      <Steps steps={steps} live={long >= 3000 ? `${busy} · ${lasting(long)}` : busy} seen={seen} />
    </View>
  )
}

function Sent({ folder, id, n }: { folder: string; id: number; n: number }) {
  const c = useColors(), uri = useStore(photos)[photoKey(folder, id, n)], state = useStore(line)
  useEffect(() => { if (!uri && state === 'open') send({ type: 'photo', folder, id, n }) }, [uri, state, folder, id, n])
  return uri ? <Image alt="A photo you sent" source={{ uri }} style={[s.photo, { borderColor: c.line }]} /> : <View style={[s.photo, { borderColor: c.line, backgroundColor: c.fill }]} />
}

function Little({ icon, label, onPress }: { icon: SFSymbol; label: string; onPress: () => void }) {
  const c = useColors()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }} onPress={onPress} style={({ pressed }) => [s.little, pressed && { opacity: 0.5 }]}>
      <Glyph name={icon} size={15} color={c.soft} />
      {icon !== 'doc.on.doc' && icon !== 'checkmark' && <Body small soft>{label}</Body>}
    </Pressable>
  )
}

interface Doing { onSend: (text: string, more: More) => boolean; onUndo: (id: string) => void; onLook: (id: string) => void; /** Goes to what Claude drew. */ onPages: (ids: string[]) => void }

function Said({ entry: { id, who, text, waiting, steps, made, photos: sent = 0, plan, again, shows, about }, app, last, onSend, onUndo, onLook, onPages }: { entry: Entry; app: Open; /** Nothing came after it. */ last: boolean } & Doing) {
  const c = useColors(), [copied, setCopied] = useState(false)
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 1500); return () => clearTimeout(t) }, [copied])
  const hold = () => {
    if (Platform.OS !== 'ios') return
    tick()
    ActionSheetIOS.showActionSheetWithOptions({ options: ['Copy', 'Change and send again', 'Cancel'], cancelButtonIndex: 2 }, (i) => {
      if (i === 0) void Clipboard.setStringAsync(text)
      if (i === 1) putBack(app.folder, text)
    })
  }
  if (who === 'you') return (
    <View style={s.mine}>
      {sent > 0 && <View style={s.sent}>{Array.from({ length: sent }, (_, n) => <Sent key={n} folder={app.folder} id={id} n={n} />)}</View>}
      <Pressable accessibilityHint={waiting ? "Claude hasn't read this yet" : 'Hold it to copy or change it'} onLongPress={hold} style={[s.said, { backgroundColor: c.pale }, waiting && { opacity: 0.5 }]}><Body>{text}</Body></Pressable>
      {(waiting || plan || about) && <Body small soft>{id < 0 ? 'Sending' : waiting ? 'Claude reads this next' : [about && `About ${about}`, plan && 'Plan first'].filter(Boolean).join(' · ')}</Body>}
    </View>
  )
  if (who === 'note') return (
    <View style={s.claude}>
      {steps && <Steps steps={steps} />}
      <Body soft small>{text}</Body>
      {again && last && !app.busy && <Pressable accessibilityRole="button" onPress={() => { if (retry(app.folder)) tick() }} style={({ pressed }) => [s.next, { borderColor: c.line }, pressed && { opacity: 0.6 }]}><Body small bold style={{ color: c.tint }}>Try again</Body></Pressable>}
    </View>
  )
  const there = shows?.filter((x) => app.pages?.some((p) => p.id === x)) ?? []
  const version = made && app.versions.some((v) => v.id === made), old = made === app.at ? before(app) : null
  return (
    <View style={s.claude}>
      {steps && <Steps steps={steps} />}
      <Words>{text}</Words>
      {there.length > 0 && <Pressable accessibilityRole="button" onPress={() => { tick(); onPages(there) }} style={({ pressed }) => [s.next, s.shows, { borderColor: c.line }, pressed && { opacity: 0.6 }]}><Glyph name="rectangle.on.rectangle.angled" size={15} color={c.tint} /><Body small bold style={{ color: c.tint }}>{there.length > 1 ? `Look at ${there.length} pages` : 'Look at the page'}</Body></Pressable>}
      <View style={s.under}>
        <Little icon={copied ? 'checkmark' : 'doc.on.doc'} label={copied ? 'Copied' : 'Copy'} onPress={() => { void Clipboard.setStringAsync(text); tick(); setCopied(true) }} />
        {version && made !== app.at && <Little icon="clock.arrow.circlepath" label="Look at this version" onPress={() => onLook(made)} />}
        {version && old && !app.busy && <Little icon="arrow.uturn.backward" label="Undo this" onPress={() => onUndo(old.id)} />}
      </View>
    </View>
  )
}

/** The one thing that floats over your app: what Claude is doing, and Stop or Undo. It opens the chat. */
export function Pill({ folder, app, problem, covered, pages, onSend, onOpen, onStop, onUndo, onDraw }: { /** You're looking at Claude's pages, not at the app. */ pages: boolean; folder: string; onSend: Doing['onSend']; app: Open | null; problem: string; /** The chat lies over it. */ covered: boolean; onOpen: () => void; /** Null when the server can't take a drawing. */ onDraw: (() => void) | null; onStop: () => void; onUndo: (id: string) => void }) {
  const c = useColors()
  const pull = useMemo(() => PanResponder.create({ onMoveShouldSetPanResponder: (_, { dy, dx }) => dy < -10 && -dy > Math.abs(dx), onPanResponderGrant: onOpen }).panHandlers, [onOpen])
  const last = app?.chat.findLast((e) => e.who !== 'you'), old = app && before(app)
  const l = useStore(listening), mine = l.for === earFor(folder), talks = mine && l.on !== 'off', going = talks && l.on === 'sending'
  // After you send something, it shows where that is: on its way, with Claude, and what Claude made of it.
  const leaving = useStore(pending).findLast((p) => p.folder === folder), open = useStore(line) === 'open'
  const asked = app?.chat.findLast((e) => e.who === 'you'), heard = app?.part || (last && last.who === 'claude' && last.id > (asked?.id ?? 0) ? last.text : '')
  const quote = (t: string) => `“${t || 'A picture'}”`
  const under = problem ? '' : leaving ? (open ? 'Sending' : 'Waiting for the connection') : !app?.busy ? '' : asked?.waiting ? 'Claude reads this next' : heard ? app.busy : app.busy === 'Thinking' ? 'Claude has it' : app.busy
  const says = (mine && l.problem) || problem || (leaving ? quote(leaving.text) : app?.busy ? (heard && !asked?.waiting ? plain(heard) : asked ? quote(asked.text) : app.busy) : (last && plain(app && question(app) ? last.text.split('\n\n').at(-1)! : last.text)) || (app ? 'Say what to change' : 'Connecting'))
  const buttons: { label: string; icon: SFSymbol; onPress: () => void; strong?: boolean }[] = talks
    // Send is where you tapped to talk.
    ? [{ label: 'Stop listening', icon: 'xmark', onPress: () => { tick(); stopTalking(folder) } }, { label: 'Send', icon: 'arrow.up', onPress: () => void sendSaid(), strong: Boolean(l.text) }]
    : app ? [
      ...(onDraw && !under ? [{ label: pages ? 'Draw on this' : 'Draw on the app', icon: 'pencil' as const, onPress: onDraw }] : []),
      ...(app.busy ? [{ label: 'Stop', icon: 'stop.fill' as const, onPress: onStop }] : old && !pages ? [{ label: 'Undo', icon: 'arrow.uturn.backward' as const, onPress: () => onUndo(old.id) }] : []),
      { label: 'Talk to Claude', icon: 'waveform', onPress: () => { tick(); talk(folder, onSend) }, strong: true },
    ] : []
  return (
    <GlassBox style={s.pill}>
      {talks ? <Hearing still={covered} style={s.hearing} /> : <View {...pull} style={s.pull}>
        <Pressable accessibilityRole="button" accessibilityLabel={under ? `${says} ${under}` : says} accessibilityHint="Opens the chat" onPress={onOpen} style={s.open}>
          {app?.busy || leaving ? <ActivityIndicator size="small" animating={!covered} hidesWhenStopped={false} /> : <Glyph name="bubble.left.fill" size={18} color={c.tint} />}
          <View style={s.says}>
            {/* What Claude understood is the thing to read here, so it gets the room. */}
            <Body lines={under ? 3 : 1}>{says}</Body>
            {under !== '' && <Body small soft oneLine>{under}</Body>}
          </View>
        </Pressable>
      </View>}
      {buttons.map(({ label, icon, onPress, strong }) => (
        <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} onPress={onPress} style={({ pressed }) => [s.pen, { backgroundColor: strong ? c.tint : c.pale }, pressed && { transform: [{ scale: 0.95 }] }]}>
          {going && strong ? <ActivityIndicator size="small" color={c.page} /> : <Glyph name={icon} size={18} color={strong ? c.page : c.tint} />}
        </Pressable>
      ))}
    </GlassBox>
  )
}

/** The conversation, over the lower part of your app or over all of it. Never glass: there is a lot to read in it.
 * It stays loaded while it is closed, out of sight, so opening it only has to move it. */
export function Chat({ folder, app, problem, open, top, onSend, onStop, onClose, onUndo, onLook, onPages, onScreen, onDraw, onVersions }: { folder: string; app: Open | null; problem: string; open: boolean; /** What the bar at the top takes. */ top: number; onStop: () => void; onClose: () => void; onScreen: () => Promise<string>; onDraw: (on: Paper) => void; onVersions: () => void } & Doing) {
  const c = useColors(), { bottom } = useSafeAreaInsets(), { height } = useWindowDimensions(), list = useRef<FlatList<Entry>>(null)
  const [tall, setTall] = useState(false), [away, setAway] = useState(false), [problemNow, setProblemNow] = useState(''), mine = useStore(pending)
  const chat = useMemo(() => [...(app?.chat ?? []), ...mine.filter((p) => p.folder === folder).map((p, i): Entry => ({ id: -1 - i, who: 'you', text: p.text || 'A picture', at: 0, waiting: true }))].reverse(), [app?.chat, folder, mine]), asks = app && question(app), next = !app?.busy && !asks ? chat[0]?.next : undefined
  // Two heights: `low`, which grows with what is said up to a share of the screen, and all there is (`free`). `grow` says how far it is between them, and `up` how much of it shows.
  // While it grows it gets an exact height. A share of the free room (flexGrow) makes iOS forget the lower height, and it flickers.
  const half = height * 0.36, grow = useSharedValue(0), up = useSharedValue(0), low = useSharedValue(half), free = useSharedValue(height - top), [laid, setLaid] = useState(false)
  const settle = (to: boolean) => { setTall(to); grow.value = withTiming(to ? 1 : 0, SLIDE); up.value = withTiming(1, SLIDE) }
  // iOS follows your finger by itself, also while Claude's words come in, and nothing else can take the pull over halfway.
  const from = useSharedValue(0), begun = useSharedValue(0), last = useSharedValue(0), touched = useSharedValue(0), gone = useRef(false), letGoAt = useRef(0)
  // Letting go of the bar isn't a tap on it.
  const held = () => { letGoAt.current = Infinity }
  const landed = (on: 'closed' | 'half' | 'tall') => { letGoAt.current = Date.now(); if (on === 'closed') { gone.current = true; onClose() } else setTall(on === 'tall') }
  const least = () => { 'worklet'; return Math.min(low.value, free.value) }
  const now = () => { 'worklet'; return least() + grow.value * (free.value - least()) }
  const touch = () => { 'worklet'; touched.value = Date.now() }
  const hold = (e: PanGestureActiveEvent) => { 'worklet'; begun.value = last.value = e.translationY; from.value = now() * up.value; scheduleOnRN(held) }
  const follow = (e: PanGestureActiveEvent) => {
    'worklet'
    const at = from.value - (e.translationY - begun.value), small = least()
    last.value = e.translationY
    grow.value = Math.min(1, Math.max(0, (at - small) / Math.max(1, free.value - small)))
    up.value = Math.min(1, Math.max(0.01, at / small))
  }
  const letGo = (e: PanGestureActiveEvent & { canceled: boolean }) => {
    'worklet'
    // All of the pull counts here, because a quick flick can be over before it starts to follow.
    const pulled = e.canceled ? last.value : e.translationY
    const on = lands(from.value, from.value - pulled, e.canceled ? 0 : e.velocityY, least(), free.value, Date.now() - touched.value)
    if (on !== 'closed') grow.value = withTiming(on === 'tall' ? 1 : 0, SLIDE)
    up.value = withTiming(on === 'closed' ? 0 : 1, SLIDE)
    scheduleOnRN(landed, on)
  }
  const byHead = usePanGesture({ onBegin: touch, onActivate: hold, onUpdate: follow, onDeactivate: letGo, activeOffsetY: [-6, 6], failOffsetX: [-24, 24] })
  // On the messages it moves the chat once there is nothing older above them. Before that, you read back.
  const oldest = useSharedValue(true), seen = useRef({ y: 0, all: 0, room: 0, foot: 0 })
  const look = (now: Partial<typeof seen.current>) => { const s = Object.assign(seen.current, now); oldest.value = s.y >= s.all - s.room - 2; low.value = StyleSheet.hairlineWidth + HEAD + GAP + Math.min(s.all, half) + s.foot }
  const scroll = useNativeGesture({}), byList = usePanGesture({ onBegin: touch, onActivate: hold, onUpdate: follow, onDeactivate: letGo, enabled: oldest, activeOffsetY: 8, failOffsetY: -4, failOffsetX: [-16, 16], block: scroll })
  // The move starts once it is laid out, and iOS makes it, so a long conversation can't hold it up.
  const was = useRef(false)
  useEffect(() => {
    if (!laid || was.current === open) return
    was.current = open
    // Let go of on its way down, it is already moving.
    if (open || !gone.current) up.value = withTiming(open ? 1 : 0, SLIDE)
    gone.current = false
    if (open) return
    Keyboard.dismiss()
    // The next time it opens at the newest words, at its usual height.
    const t = setTimeout(() => { setTall(false); grow.value = 0; list.current?.scrollToOffset({ offset: 0, animated: false }) }, SLIDE.duration + 60)
    return () => clearTimeout(t)
  }, [open, laid, grow, up])
  // Closed, it is a whole screen away, because a keyboard in your own app would lift it.
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: up.value === 0 ? height : (1 - up.value) * now() }] }))
  // At its lower height it is as tall as what is in it, and a keyboard still fits.
  const tallness = useAnimatedStyle(() => ({ height: grow.value === 0 ? 'auto' : now() })), room = useAnimatedStyle(() => ({ maxHeight: grow.value === 0 ? half : height }))
  const down = () => list.current?.scrollToOffset({ offset: 0, animated: true })
  const tell = (text: string, more: More = {}) => { const sent = onSend(text, more); setProblemNow(sent ? '' : 'Not connected right now. Try again in a moment.'); if (sent) { calm(); setAway(false); follows.current = true; down() } return sent }
  // Your own words are always in sight.
  const newest = chat[0]?.id, follows = useRef(false)
  useEffect(() => { if (follows.current) { follows.current = false; list.current?.scrollToOffset({ offset: 0, animated: true }) } }, [newest])
  return (
    <View collapsable={false} pointerEvents="box-none" onLayout={(e) => { free.value = e.nativeEvent.layout.height }} style={s.all}>
    <Animated.View
      collapsable={false}
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      onLayout={() => setLaid(true)}
      style={[s.panel, tallness, slide, { backgroundColor: c.card, borderColor: c.line }]}>
      <GestureDetector gesture={byHead}><View collapsable={false} style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close the chat" onPress={() => { if (Date.now() - letGoAt.current > 300) onClose() }} style={s.top}><View style={[s.grab, { backgroundColor: c.faint }]} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={tall ? 'Make the chat smaller' : 'Make the chat bigger'} hitSlop={8} onPress={() => { tick(); settle(!tall) }} style={s.size}>
          <Glyph name={tall ? 'arrow.down.right.and.arrow.up.left' : 'arrow.up.left.and.arrow.down.right'} size={14} color={c.soft} />
        </Pressable>
      </View></GestureDetector>
      <GestureDetector gesture={byList}><Animated.View collapsable={false} style={[s.room, room]}>
        <GestureDetector gesture={scroll}><FlatList
          ref={list}
          inverted
          contentContainerStyle={s.list}
          data={chat}
          keyExtractor={(e) => String(e.id)}
          renderItem={({ item, index }) => <Said entry={item} app={app!} last={index === 0} onSend={tell} onUndo={onUndo} onLook={onLook} onPages={onPages} />}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          // While you read back, it stays where you are.
          maintainVisibleContentPosition={away ? { minIndexForVisible: 0 } : undefined}
          scrollEventThrottle={100}
          onScroll={(e) => { const { y } = e.nativeEvent.contentOffset; look({ y }); setAway(y > 160) }}
          onContentSizeChange={(_, all) => look({ all })}
          onLayout={(e) => look({ room: e.nativeEvent.layout.height })}
          ListHeaderComponent={problem ? <Body small soft>{problem}</Body> : app?.busy ? <Working app={app} seen={open} /> : undefined}
        /></GestureDetector>
        {away && (
          <Pressable accessibilityRole="button" accessibilityLabel="To the newest" onPress={down} style={[s.down, { backgroundColor: c.card, borderColor: c.line }]}><Glyph name="arrow.down" size={15} color={c.ink} /></Pressable>
        )}
      </Animated.View></GestureDetector>
      <View collapsable={false} onLayout={(e) => look({ foot: e.nativeEvent.layout.height })} style={[s.foot, { paddingBottom: Math.max(bottom, 10) }]}>
      {problemNow !== '' && (asks || next) && <Body small soft>{problemNow}</Body>}
      {asks && (
        <View style={s.answers}>
          {[...asks.options!, 'You choose'].map((o, i) => (
            <Pressable key={o} accessibilityRole="button" onPress={() => { if (tell(o)) tick() }} style={({ pressed }) => [s.answer, i < asks.options!.length ? { borderColor: c.line } : { borderColor: 'transparent', backgroundColor: c.pale }, pressed && { transform: [{ scale: 0.98 }] }]}>
              <Body bold={i === asks.options!.length} style={i === asks.options!.length && { color: c.tint }}>{o}</Body>
            </Pressable>
          ))}
        </View>
      )}
      {next && (
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={s.nexts} contentContainerStyle={s.nextRow}>
          {next.map((o) => <Pressable key={o} accessibilityRole="button" onPress={() => { if (tell(o)) tick() }} style={({ pressed }) => [s.next, { borderColor: c.line }, pressed && { transform: [{ scale: 0.97 }] }]}><Body small>{o}</Body></Pressable>)}
        </ScrollView>
      )}
      <Composer key={folder} still={!open} of={folder} hint={asks ? 'Or say it yourself' : app?.busy ? 'Say what comes next' : 'Say what to change'} busy={Boolean(app?.busy)} full={app?.full} onSend={tell} onStop={onStop} onScreen={onScreen} onDraw={onDraw} onVersions={onVersions} />
      </View>
    </Animated.View>
    </View>
  )
}

const s = StyleSheet.create({
  pill: { minHeight: 58, borderRadius: 29, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 18, paddingRight: 8 },
  pull: { flex: 1 },
  open: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10 },
  says: { flex: 1, paddingVertical: 8 },
  hearing: { alignSelf: 'center', paddingHorizontal: 0, paddingTop: 12, paddingBottom: 6 },
  pen: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  panel: { flexShrink: 1, borderTopLeftRadius: 32, borderTopRightRadius: 32, borderCurve: 'continuous', borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12 },
  all: { flex: 1, justifyContent: 'flex-end' },
  foot: { gap: GAP, paddingTop: GAP },
  head: { height: HEAD, marginBottom: GAP, justifyContent: 'center' },
  top: { height: HEAD, justifyContent: 'center' },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3 },
  size: { position: 'absolute', right: 2, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  room: { flexGrow: 1, flexShrink: 1 },
  list: { gap: 20, paddingHorizontal: 8, paddingVertical: 8 },
  down: { position: 'absolute', bottom: 6, alignSelf: 'center', width: 36, height: 36, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  claude: { gap: 10 },
  steps: { gap: 8 },
  fold: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 22 },
  shrink: { flexShrink: 1 },
  trail: { borderLeftWidth: 1.5, marginLeft: 7, paddingLeft: 16, gap: 8 },
  under: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  little: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 26 },
  mine: { alignItems: 'flex-end', gap: 6 },
  sent: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6 },
  photo: { width: 116, height: 168, borderRadius: 18, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth },
  said: { maxWidth: '85%', borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 9 },
  answers: { gap: 8 },
  answer: { minHeight: 48, borderRadius: 20, borderCurve: 'continuous', borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10, justifyContent: 'center' },
  nexts: { flexGrow: 0, flexShrink: 0, marginHorizontal: -12 },
  nextRow: { gap: 8, paddingHorizontal: 12 },
  shows: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  next: { alignSelf: 'flex-start', minHeight: 38, borderRadius: 19, borderWidth: 1, paddingHorizontal: 14, justifyContent: 'center' },
})
