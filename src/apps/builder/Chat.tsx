import { useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useColors } from '../../kit/theme'
import { Body, Glyph } from '../../kit/ui'
import type { Entry, Open } from './core'

/** A box to type in, with a send button that becomes a stop button while Claude works. */
export function Composer({ hint, busy, onSend, onStop, onFocus }: { hint: string; busy?: boolean; /** False keeps what you typed. */ onSend: (text: string) => boolean; onStop?: () => void; onFocus?: () => void }) {
  const c = useColors(), [text, setText] = useState('')
  const stops = Boolean(busy && !text.trim())
  const go = () => { if (stops) onStop?.(); else if (text.trim() && onSend(text.trim())) setText('') }
  return (
    <View style={[s.box, { backgroundColor: c.fill }]}>
      <TextInput accessibilityLabel={hint} multiline submitBehavior="blurAndSubmit" returnKeyType="send" placeholder={hint} placeholderTextColor={c.soft} value={text} onChangeText={setText} onFocus={onFocus} onSubmitEditing={go} style={[s.input, { color: c.ink }]} />
      <Pressable accessibilityRole="button" accessibilityLabel={stops ? 'Stop' : 'Send'} hitSlop={8} onPress={go} style={({ pressed }) => [s.send, { backgroundColor: text.trim() || stops ? c.tint : c.faint }, pressed && { opacity: 0.6 }]}>
        <Glyph name={stops ? 'stop.fill' : 'arrow.up'} size={16} color={c.page} />
      </Pressable>
    </View>
  )
}

function Said({ entry: { who, text } }: { entry: Entry }) {
  const c = useColors()
  if (who === 'you') return <View style={[s.said, { backgroundColor: c.pale }]}><Body>{text}</Body></View>
  return <Body soft={who === 'note'} small={who === 'note'}>{text}</Body>
}

const Busy = ({ says }: { says: string }) => <View style={s.busy}><ActivityIndicator size="small" /><Body soft small oneLine>{says}</Body></View>

/** The conversation under the app. Small, it shows the last thing said. Tap it for all of it. */
export function Chat({ app, problem, onSend, onStop }: { app: Open | null; problem: string; onSend: (text: string) => boolean; onStop: () => void }) {
  const c = useColors(), { bottom } = useSafeAreaInsets(), { height } = useWindowDimensions(), [tall, setTall] = useState(false)
  const chat = app?.chat ?? [], last = chat.findLast((e) => e.who !== 'you')
  return (
    <View style={[s.panel, { backgroundColor: c.card, borderColor: c.line, paddingBottom: Math.max(bottom, 10) }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={tall ? 'Make the chat smaller' : 'Show the whole chat'} onPress={() => setTall(!tall)} style={s.top}>
        <View style={[s.grab, { backgroundColor: c.faint }]} />
        {!tall && (problem ? <Body small soft>{problem}</Body> : app?.busy ? <Busy says={app.busy} /> : <Body small soft={!last} style={s.last}>{last?.text ?? (app ? 'Say what to change, and it changes above.' : 'Connecting')}</Body>)}
      </Pressable>
      {tall && (
        <FlatList
          inverted
          style={{ height: height * 0.34 }}
          contentContainerStyle={s.list}
          data={chat.toReversed()}
          keyExtractor={(e) => String(e.id)}
          renderItem={({ item }) => <Said entry={item} />}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={problem ? <Body small soft>{problem}</Body> : app?.busy ? <Busy says={app.busy} /> : undefined}
        />
      )}
      <Composer hint="Say what to change" busy={Boolean(app?.busy)} onSend={onSend} onStop={onStop} />
    </View>
  )
}

const s = StyleSheet.create({
  panel: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderCurve: 'continuous', borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, gap: 8 },
  top: { minHeight: 44, paddingTop: 8, paddingHorizontal: 6, gap: 8 },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3 },
  last: { maxHeight: 60, overflow: 'hidden' },
  list: { gap: 12, paddingHorizontal: 6, paddingVertical: 8 },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 20 },
  said: { alignSelf: 'flex-end', maxWidth: '85%', borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 8 },
  box: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, borderRadius: 24, borderCurve: 'continuous', paddingLeft: 16, paddingRight: 6, paddingVertical: 6 },
  input: { flex: 1, fontSize: 17, minHeight: 36, maxHeight: 110, paddingTop: 8, paddingBottom: 8 },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
})
