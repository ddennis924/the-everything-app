import * as Clipboard from 'expo-clipboard'
import { router, useLocalSearchParams, useNavigation } from 'expo-router'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native'
import { askable } from '../../apps/ask'
import { store as bucketwise } from '../../apps/bucketwise/store'
import { accept, asking, canUndo, preview, send, show, startOver, stop, takeBack, type Turn } from '../../ask/ask'
import { forClaude, type Line } from '../../kit/actions'
import { Bar } from '../../kit/bar'
import { tick } from '../../kit/feel'
import { closeSheet } from '../../kit/nav'
import { useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { ActionRow, Body, Card, Glyph, Row, Screen, Section, TextButton } from '../../kit/ui'

/** Ask about your apps, or say what to change. You see every change before it is made. */
export default function AskScreen() {
  const link = useLocalSearchParams<{ q?: string; do?: string }>()
  const c = useColors()
  const { hasKey, turns, busy } = useStore(asking)
  const [text, setText] = useState(link.q ?? '')
  const [note, setNote] = useState('')

  // Ready to type, but only once the sheet has stopped moving. Before that, the keyboard would scroll it to the wrong place.
  const box = useRef<TextInputInstance>(null), sheet = useNavigation().getParent()
  useEffect(() => sheet?.addListener('transitionEnd' as never, (e: { data?: { closing?: boolean } }) => {
    if (!e.data?.closing && !asking.get().turns.length && !link.do) box.current?.focus()
  }), [sheet, link.do])

  // A link can bring changes, but it can only show them.
  useEffect(() => {
    if (!link.do) return
    if (!show(link.do, 'From a link')) setNote('That link has no changes in it.')
  }, [link.do])

  const go = (question: string) => {
    if (!question.trim()) return
    setNote('')
    if (!hasKey && !show(question, "From Claude's answer")) return void copy(question)
    if (hasKey) void send(question)
    setText('')
  }
  const copy = async (question: string) => {
    await Clipboard.setStringAsync(forClaude(askable, question))
    tick()
    setNote("Copied. Paste it into the Claude app, copy Claude's answer, and come back here to paste it.")
  }
  const paste = async () => {
    const found = await Clipboard.getStringAsync()
    const shown = show(found, "From Claude's answer")
    if (shown) setText('')
    setNote(shown ? '' : "There are no changes in what you copied. Copy Claude's whole answer and try again.")
  }

  return (
    <>
      <Screen>
        <View style={{ gap: 12 }}>
          <View style={[s.box, { backgroundColor: c.card }]}>
            <TextInput
              ref={box}
              accessibilityLabel="Your question"
              multiline
              submitBehavior="blurAndSubmit"
              returnKeyType="send"
              placeholder="Ask, or say what to change"
              placeholderTextColor={c.faint}
              value={text}
              onChangeText={setText}
              onSubmitEditing={() => go(text)}
              style={[s.input, { color: c.ink }]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={busy ? 'Stop' : hasKey ? 'Send' : 'Copy for Claude'}
              hitSlop={8}
              onPress={() => (busy ? stop() : go(text))}
              style={({ pressed }) => [s.send, { backgroundColor: text.trim() || busy ? c.tint : c.pale }, pressed && { opacity: 0.6 }]}
            >
              <Glyph name={busy ? 'stop.fill' : hasKey ? 'arrow.up' : 'doc.on.doc'} size={16} color={c.page} />
            </Pressable>
          </View>
          {note !== '' && <Body small soft style={s.note}>{note}</Body>}
        </View>

        {busy && (
          <View style={s.turn}>
            <Body small soft>{busy.question}</Body>
            <View style={s.waiting}>
              <ActivityIndicator />
              <Body soft>{busy.looking ? 'Looking at your payments' : 'Working it out'}</Body>
            </View>
          </View>
        )}
        {turns.map((t) => <Answer key={t.id} turn={t} />)}

        {!busy && !turns.length && (
          <Section title="For example">
            {Object.values(askable).flatMap((a) => a.examples).map((e) => <Row key={e} label={e} onPress={() => (hasKey ? go(e) : setText(e))} />)}
          </Section>
        )}
        {!hasKey && (
          <Section title="With the Claude app" footer="Copying includes your groups, goals, income, account balances and monthly totals. Single payments are left out.">
            <ActionRow label="Copy for Claude" onPress={() => void copy(text)} />
            <ActionRow label="Paste Claude's answer" onPress={() => void paste()} />
            <Row label="Get answers here instead" hint="Needs a Claude API key." onPress={() => router.push('/ask/settings')} />
          </Section>
        )}
        {turns.length > 0 && !busy && <TextButton label="Clear" onPress={startOver} />}
      </Screen>
      <Bar left={[{ icon: 'xmark', label: 'Close', onPress: closeSheet }]} right={[{ icon: 'gearshape', label: 'Ask settings', onPress: () => router.push('/ask/settings') }]} />
    </>
  )
}

function Answer({ turn }: { turn: Turn }) {
  'use no memo' // It depends on the data as well as the turn, which the compiler can't see.
  // Worked out again whenever the data changes, so what you accept is what you see.
  useSyncExternalStore(bucketwise.subscribe, bucketwise.get, bucketwise.get)
  const { lines, problem } = turn.made ? { lines: turn.made.lines, problem: '' } : preview(turn.steps)
  return (
    <View style={s.turn}>
      <Body small soft>{turn.question}</Body>
      {turn.answer !== '' && <Body>{turn.answer}</Body>}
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
        {canUndo(turn) && <TextButton label="Undo" onPress={() => takeBack(turn)} />}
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
  box: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, borderRadius: 24, borderCurve: 'continuous', paddingLeft: 18, paddingRight: 8, paddingVertical: 8 },
  input: { flex: 1, fontSize: 17, minHeight: 34, maxHeight: 160, paddingTop: 7, paddingBottom: 7 },
  send: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  note: { paddingHorizontal: 4 },
  turn: { gap: 10, paddingHorizontal: 4 },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  decide: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  accept: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
})
