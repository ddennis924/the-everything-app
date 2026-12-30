import { useMemo, useState } from 'react'
import { ActivityIndicator, FlatList, Keyboard, PanResponder, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native'
import Animated, { ReduceMotion, SlideInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useColors } from '../../kit/theme'
import { Body, GlassBox, Glyph } from '../../kit/ui'
import { before, question, type Entry, type Open } from './core'

/** A box to type in, with a send button that becomes a stop button while Claude works. */
export function Composer({ hint, busy, onSend, onStop, onFocus }: { hint: string; busy?: boolean; /** False keeps what you typed. */ onSend: (text: string) => boolean; onStop?: () => void; onFocus?: () => void }) {
  const c = useColors(), [text, setText] = useState('')
  const stops = Boolean(busy && !text.trim())
  // The keyboard makes room, so you see your app change.
  const go = () => { if (stops) onStop?.(); else if (text.trim() && onSend(text.trim())) { setText(''); Keyboard.dismiss() } }
  return (
    <View style={[s.box, { backgroundColor: c.fill }]}>
      <TextInput accessibilityLabel={hint} multiline submitBehavior="blurAndSubmit" returnKeyType="send" placeholder={hint} placeholderTextColor={c.soft} value={text} onChangeText={setText} onFocus={onFocus} onSubmitEditing={go} style={[s.input, { color: c.ink }]} />
      <Pressable accessibilityRole="button" accessibilityLabel={stops ? 'Stop' : 'Send'} hitSlop={8} onPress={go} style={({ pressed }) => [s.send, { backgroundColor: text.trim() || stops ? c.tint : c.faint }, pressed && { opacity: 0.6 }]}>
        <Glyph name={stops ? 'stop.fill' : 'arrow.up'} size={16} color={c.page} />
      </Pressable>
    </View>
  )
}

function Said({ entry: { who, text, waiting } }: { entry: Entry }) {
  const c = useColors()
  if (who === 'you') return <View accessibilityHint={waiting && 'Claude hasn’t read this yet'} style={[s.said, { backgroundColor: c.pale }, waiting && { opacity: 0.5 }]}><Body>{text}</Body></View>
  return <Body soft={who === 'note'} small={who === 'note'}>{text}</Body>
}

const Busy = ({ says }: { says: string }) => <View style={s.busy}><ActivityIndicator size="small" /><Body soft small oneLine>{says}</Body></View>

/** Something to pull: up from the bar, or down from the top of the chat. A tap does the same. */
const usePull = (way: 'up' | 'down', then: () => void) => {
  return useMemo(() => {
    const far = (dy: number) => (way === 'up' ? -dy : dy)
    return PanResponder.create({ onMoveShouldSetPanResponder: (_, { dy, dx }) => far(dy) > 8 && Math.abs(dy) > Math.abs(dx), onPanResponderRelease: (_, { dy }) => { if (far(dy) > 24) then() } }).panHandlers
  }, [way, then])
}

/** The one thing that floats over your app: what Claude is doing, and Stop or Undo. It opens the chat. */
export function Pill({ app, problem, onOpen, onStop, onUndo }: { app: Open | null; problem: string; onOpen: () => void; onStop: () => void; onUndo: (id: string) => void }) {
  const c = useColors(), pull = usePull('up', onOpen)
  const last = app?.chat.findLast((e) => e.who !== 'you'), old = app && before(app)
  const says = problem || app?.busy || last?.text || (app ? 'Say what to change' : 'Connecting')
  const button = app?.busy ? { label: 'Stop', onPress: onStop } : old ? { label: 'Undo', onPress: () => onUndo(old.id) } : null
  return (
    <GlassBox style={s.pill}>
      <View {...pull} style={s.pull}>
        <Pressable accessibilityRole="button" accessibilityLabel={says} accessibilityHint="Opens the chat" onPress={onOpen} style={s.open}>
          {app?.busy ? <ActivityIndicator size="small" /> : <Glyph name="bubble.left.fill" size={18} color={c.tint} />}
          <Body oneLine style={s.says}>{says}</Body>
        </Pressable>
      </View>
      {button && (
        <Pressable accessibilityRole="button" accessibilityLabel={button.label} hitSlop={6} onPress={button.onPress} style={({ pressed }) => [s.do, { backgroundColor: c.pale }, pressed && { transform: [{ scale: 0.95 }] }]}>
          <Body bold style={{ color: c.tint }}>{button.label}</Body>
        </Pressable>
      )}
    </GlassBox>
  )
}

/** The conversation, over the lower part of your app. Never glass: there is a lot to read in it. */
export function Chat({ app, problem, onSend, onStop, onClose }: { app: Open | null; problem: string; onSend: (text: string) => boolean; onStop: () => void; onClose: () => void }) {
  const c = useColors(), { bottom } = useSafeAreaInsets(), { height } = useWindowDimensions(), pull = usePull('down', onClose)
  const chat = app?.chat ?? [], asks = app && question(app)
  return (
    <Animated.View entering={SlideInDown.duration(260).reduceMotion(ReduceMotion.System)} style={[s.panel, { backgroundColor: c.card, borderColor: c.line, paddingBottom: Math.max(bottom, 10) }]}>
      <View {...pull}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close the chat" onPress={onClose} style={s.top}><View style={[s.grab, { backgroundColor: c.faint }]} /></Pressable>
      </View>
      <FlatList
        inverted
        style={{ maxHeight: height * 0.34 }}
        contentContainerStyle={s.list}
        data={chat.toReversed()}
        keyExtractor={(e) => String(e.id)}
        renderItem={({ item }) => <Said entry={item} />}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={problem ? <Body small soft>{problem}</Body> : app?.busy ? <Busy says={app.busy} /> : undefined}
      />
      {asks && (
        <View style={s.answers}>
          {[...asks.options!, 'You choose'].map((o, i) => (
            <Pressable key={o} accessibilityRole="button" onPress={() => onSend(o)} style={({ pressed }) => [s.answer, i < asks.options!.length ? { borderColor: c.line } : { borderColor: 'transparent', backgroundColor: c.pale }, pressed && { transform: [{ scale: 0.98 }] }]}>
              <Body bold={i === asks.options!.length} style={i === asks.options!.length && { color: c.tint }}>{o}</Body>
            </Pressable>
          ))}
        </View>
      )}
      <Composer hint={asks ? 'Or say it yourself' : 'Say what to change'} busy={Boolean(app?.busy)} onSend={onSend} onStop={onStop} />
    </Animated.View>
  )
}

const s = StyleSheet.create({
  pill: { minHeight: 58, borderRadius: 29, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 18, paddingRight: 8 },
  pull: { flex: 1 },
  open: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10 },
  says: { flex: 1 },
  do: { minHeight: 44, borderRadius: 22, borderCurve: 'continuous', paddingHorizontal: 18, justifyContent: 'center' },
  panel: { borderTopLeftRadius: 32, borderTopRightRadius: 32, borderCurve: 'continuous', borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, gap: 8 },
  top: { minHeight: 36, justifyContent: 'center' },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3 },
  list: { gap: 12, paddingHorizontal: 6, paddingVertical: 8 },
  answers: { gap: 8 },
  answer: { minHeight: 48, borderRadius: 20, borderCurve: 'continuous', borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10, justifyContent: 'center' },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 20 },
  said: { alignSelf: 'flex-end', maxWidth: '85%', borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 8 },
  box: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, borderRadius: 24, borderCurve: 'continuous', paddingLeft: 16, paddingRight: 6, paddingVertical: 6 },
  input: { flex: 1, fontSize: 17, minHeight: 36, maxHeight: 110, paddingTop: 8, paddingBottom: 8 },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
})
