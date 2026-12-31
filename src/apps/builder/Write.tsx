import { StyleSheet, TextInput } from 'react-native'
import { useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { change, unsent, unsentFor } from './unsent'

/** Where you type, in the box and under a drawing. Both have the same words. */
export function Words({ of, hint, onFocus, onSubmit }: { of: string; hint: string; onFocus?: () => void; onSubmit: () => void }) {
  const c = useColors(), { text } = unsentFor(useStore(unsent), of)
  return <TextInput accessibilityLabel={hint} multiline submitBehavior="blurAndSubmit" returnKeyType="send" placeholder={hint} placeholderTextColor={c.soft} value={text} onChangeText={(t) => change(of, { text: t })} onFocus={onFocus} onSubmitEditing={onSubmit} style={[s.input, { color: c.ink }]} />
}

const s = StyleSheet.create({ input: { flexGrow: 1, flexShrink: 1, fontSize: 17, minHeight: 36, maxHeight: 132, paddingHorizontal: 8, paddingTop: 6, paddingBottom: 6 } })
