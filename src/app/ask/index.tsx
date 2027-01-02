import { router, useLocalSearchParams, useFocusEffect, useNavigation } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native'
import { apps } from '../../apps'
import { accept, again, asking, canUndo, changes, preview, send, show, startOver, stop, takeBack, talkFirst, type Turn } from '../../ask/ask'
import type { Line } from '../../kit/actions'
import { Bar } from '../../kit/bar'
import { tick } from '../../kit/feel'
import { Hearing } from '../../kit/Hearing'
import { calm, listen, listening, sendSaid, stopListening } from '../../kit/listen'
import { closeSheet } from '../../kit/nav'
import { useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { Body, Card, GlassBox, GlassTile, Glyph, Notice, Opening, Screen, TextButton } from '../../kit/ui'

/** What it listens for here. */
const EAR = 'ask'

/** A conversation about your apps. You see every change before it is made. */
export default function AskScreen() {
  const link = useLocalSearchParams<{ q?: string; do?: string }>()
  const { hasKey, turns, busy } = useStore(asking)
  const [text, setText] = useState(link.q ?? '')
  const [problem, setProblem] = useState('')
  const empty = !turns.length && !busy

  // Ready to type, but only once the sheet has stopped moving. Before that, the keyboard would scroll it to the wrong place.
  const box = useRef<TextInputInstance>(null), sheet = useNavigation().getParent()
  // What to ask about the app you came from. From the home screen, one thing for each of the first few.
  const [examples] = useState(() => {
    const under = sheet?.getState()?.routes.findLast((r) => r.name !== 'ask')?.name, from = apps.find((a) => a.folder === under)
    return from ? from.examples.slice(0, 3) : apps.slice(0, 3).map((a) => a.examples[0])
  })
  useEffect(() => sheet?.addListener('transitionEnd' as never, (e: { data?: { closing?: boolean } }) => {
    if (!e.data?.closing && !asking.get().turns.length && !link.do && !talkFirst.get()) box.current?.focus()
  }), [sheet, link.do])

  // A link can bring changes, but it can only show them.
  useEffect(() => {
    if (link.do && !show(link.do, 'From a link')) setProblem('That link has no changes in it.')
  }, [link.do])

  const go = async (question: string) => {
    if (!question.trim()) return
    Keyboard.dismiss()
    calm()
    setText('')
    // What you typed comes back if you stop it.
    if (!(await send(question))) setText((t) => t || question)
  }

  // What you typed goes along with what you say.
  const l = useStore(listening), talks = l.for === EAR && l.on !== 'off', typed = useRef(text)
  useEffect(() => { typed.current = text }, [text])
  const keep = (left: string) => { if (left) setText((t) => [t.trim(), left].filter(Boolean).join(' ')) }
  const hush = () => { if (listening.get().for === EAR) keep(stopListening()) }
  const talk = () => {
    tick()
    Keyboard.dismiss()
    void listen(EAR, (said) => {
      if (asking.get().busy) return 'Claude is still answering. Your words are in the box.'
      void go([typed.current.trim(), said].filter(Boolean).join(' '))
      return true
    }, keep)
  }
  // Opened with the sound wave on the home screen: it listens once the sheet has stopped moving.
  const start = useRef(talk)
  useEffect(() => { start.current = talk })
  useEffect(() => {
    if (!talkFirst.get()) return
    const timer = setTimeout(() => { talkFirst.set(() => false); if (asking.get().hasKey && !asking.get().busy) start.current() }, 600)
    return () => { clearTimeout(timer); talkFirst.set(() => false) }
  }, [])
  useFocusEffect(useCallback(() => () => { if (listening.get().for === EAR) keep(stopListening()) }, []))

  return (
    <>
      <Screen
        glow
        end={`${turns.length} ${Boolean(busy)}`}
        foot={
          <View style={s.foot}>
            {empty && !hasKey && (
              <>
                <Chip label="Connect Claude" icon="key" onPress={() => router.push('/ask/settings')} />
                <Chip label="Copy and paste with the Claude app" icon="doc.on.doc" onPress={() => router.push({ pathname: '/ask/copy', params: { q: text } })} />
              </>
            )}
            {empty && hasKey && !text && !talks && examples.map((e) => <Chip key={e} label={e} onPress={() => void go(e)} />)}
            {l.for === EAR && l.problem !== '' && <Body small soft style={s.why}>{l.problem}</Body>}
            {hasKey && <Composer ref={box} text={text} said={talks ? l.text : null} going={talks && l.on === 'sending'} busy={Boolean(busy)} onChange={setText} onSend={() => void (talks && l.text ? sendSaid() : go(text))} onTalk={talk} onHush={hush} />}
          </View>
        }
      >
        {problem !== '' && <Notice warning>{problem}</Notice>}
        {empty && (
          <View style={s.intro}>
            <Opening>Ask anything, or say what to change.</Opening>
            <Body soft>{hasKey ? "You see each change before it's made." : 'Connect Claude once with an API key, then ask right here.'}</Body>
          </View>
        )}
        {turns.toReversed().map((t) => <Answer key={t.id} turn={t} busy={Boolean(busy)} />)}
        {busy && (
          <View style={s.turn}>
            <Said>{busy.question}</Said>
            <View style={s.waiting}>
              <ActivityIndicator />
              <Body soft>{busy.doing}</Body>
            </View>
          </View>
        )}
      </Screen>
      <Bar
        left={[{ icon: 'xmark', label: 'Close', onPress: closeSheet }]}
        right={[
          ...(empty ? [] : [{ icon: 'square.and.pencil' as const, label: 'Start over', onPress: () => { hush(); startOver(); setText('') } }]),
          { icon: 'gearshape', label: 'Ask settings', onPress: () => router.push('/ask/settings') },
        ]}
      />
    </>
  )
}

/** Something you can tap instead of typing. */
function Chip({ label, icon, onPress }: { label: string; icon?: 'key' | 'doc.on.doc'; onPress: () => void }) {
  const c = useColors()
  return (
    <GlassTile label={label} onPress={onPress} style={s.chip}>
      <View style={s.inChip}>
        {icon && <Glyph name={icon} size={17} color={c.tint} />}
        <Body>{label}</Body>
      </View>
    </GlassTile>
  )
}

function Composer({ ref, text, said, going, busy, onChange, onSend, onTalk, onHush }: { ref: React.Ref<TextInputInstance>; text: string; /** What you said so far. Null when it isn't listening. */ said: string | null; /** It is on its way. */ going: boolean; busy: boolean; onChange: (t: string) => void; onSend: () => void; onTalk: () => void; onHush: () => void }) {
  const c = useColors(), talks = said !== null, some = Boolean(text.trim() || said), stops = busy && !said
  return (
    <GlassBox style={s.box}>
      {talks ? <Hearing before={text} /> : <TextInput
        ref={ref}
        testID="own-ear"
        accessibilityLabel="Your question"
        multiline
        submitBehavior="blurAndSubmit"
        returnKeyType="send"
        placeholder="Ask, or say what to change"
        placeholderTextColor={c.soft}
        value={text}
        onChangeText={onChange}
        onSubmitEditing={busy ? undefined : onSend}
        style={[s.input, { color: c.ink }]}
      />}
      {talks && <Pressable accessibilityRole="button" accessibilityLabel="Stop listening" hitSlop={4} onPress={() => { tick(); onHush() }} style={({ pressed }) => [s.send, { backgroundColor: c.pale }, pressed && { opacity: 0.6 }]}><Glyph name="xmark" size={16} color={c.ink} /></Pressable>}
      {!talks && !some && <Pressable accessibilityRole="button" accessibilityLabel="Talk to Claude" hitSlop={4} onPress={onTalk} style={({ pressed }) => [s.send, { backgroundColor: busy ? c.pale : c.tint }, pressed && { opacity: 0.6 }]}><Glyph name="waveform" size={17} color={busy ? c.ink : c.page} /></Pressable>}
      {(busy || some || talks) && <Pressable
        accessibilityRole="button"
        accessibilityLabel={stops ? 'Stop' : 'Send'}
        hitSlop={8}
        disabled={going || (!stops && !some)}
        onPress={() => (stops ? stop() : onSend())}
        style={({ pressed }) => [s.send, { backgroundColor: stops || some ? c.tint : c.faint }, pressed && { opacity: 0.6 }]}
      >
        {going ? <ActivityIndicator size="small" color={c.page} /> : <Glyph name={stops ? 'stop.fill' : 'arrow.up'} size={16} color={c.page} />}
      </Pressable>}
    </GlassBox>
  )
}

/** Your own words, on your side. */
function Said({ children }: { children: string }) {
  const c = useColors()
  return (
    <View style={[s.said, { backgroundColor: c.pale }]}>
      <Body>{children}</Body>
    </View>
  )
}

function Answer({ turn, busy }: { turn: Turn; busy: boolean }) {
  'use no memo' // It depends on the data as well as the turn, which the compiler can't see.
  const c = useColors()
  // Worked out again whenever the data changes, so what you accept is what you see.
  useStore(changes)
  const { lines, problem } = turn.made ? { lines: turn.made.lines, problem: '' } : preview(turn.steps)
  return (
    <View style={s.turn}>
      {turn.question !== '' && <Said>{turn.question}</Said>}
      {turn.from && <Body small soft>{turn.from}</Body>}
      {turn.answer !== '' && <Body soft={turn.problem}>{turn.answer}</Body>}
      {turn.sources?.map((p) => (
        <Pressable key={p.url} accessibilityRole="link" hitSlop={6} onPress={() => void openBrowserAsync(p.url)}>
          <Body small oneLine style={{ color: c.tint }}>{p.title}</Body>
        </Pressable>
      ))}
      {turn.problem && turn.question !== '' && !busy && <TextButton label="Try again" onPress={() => void again(turn)} />}
      {problem !== '' && <Body soft>{problem}</Body>}
      {turn.steps.length > 0 && !problem && lines.length === 0 && <Body soft>It is already set up that way.</Body>}
      {lines.length > 0 && (
        <Card>
          {lines.map((l, i) => <Change key={i} line={l} />)}
          <Decide turn={turn} count={lines.length} />
        </Card>
      )}
    </View>
  )
}

function Decide({ turn, count }: { turn: Turn; count: number }) {
  'use no memo' // For the same reason.
  const c = useColors()
  if (turn.undone) return <Body soft>Undone</Body>
  if (turn.made) {
    return (
      <View style={s.decide}>
        <Glyph name="checkmark" size={17} color={c.good} />
        <Body style={{ flex: 1 }}>Changed</Body>
        {canUndo(turn) && <View><TextButton label="Undo" onPress={() => takeBack(turn)} /></View>}
      </View>
    )
  }
  return (
    <Pressable accessibilityRole="button" onPress={() => accept(turn)} style={({ pressed }) => [s.accept, { backgroundColor: c.tint }, pressed && { opacity: 0.7 }]}>
      <Body bold style={{ color: c.page }}>{count === 1 ? 'Make this change' : `Make these ${count} changes`}</Body>
    </Pressable>
  )
}

const Change = ({ line: { what, was, now } }: { line: Line }) => (
  <View accessible style={{ gap: 2 }}>
    <Body bold>{what}</Body>
    <Body>{now}</Body>
    {was !== '' && <Body small soft>{`Was: ${was}`}</Body>}
  </View>
)

const s = StyleSheet.create({
  intro: { gap: 12, paddingTop: 12, paddingLeft: 4, paddingRight: 24 },
  foot: { gap: 10 },
  why: { paddingHorizontal: 18 },
  chip: { alignSelf: 'flex-start', borderRadius: 22 },
  inChip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 22, paddingHorizontal: 6 },
  box: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, borderRadius: 26, borderCurve: 'continuous', paddingLeft: 18, paddingRight: 8, paddingVertical: 8 },
  input: { flex: 1, fontSize: 17, minHeight: 36, maxHeight: 130, paddingTop: 8, paddingBottom: 8 },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  turn: { gap: 12, paddingHorizontal: 4 },
  said: { alignSelf: 'flex-end', maxWidth: '85%', borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 10 },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  decide: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  accept: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
})
