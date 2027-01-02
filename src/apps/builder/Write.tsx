import { useEffect, useRef, type ComponentRef } from 'react'
import { StyleSheet, TextInput } from 'react-native'
import { useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { change, typeNext, unsent, unsentFor } from './unsent'

/** Where you type. After a drawing the keyboard comes up by itself, once the paper is gone. */
export function Words({ of, hint, onFocus, onSubmit }: { of: string; hint: string; onFocus?: () => void; onSubmit: () => void }) {
  const c = useColors(), { text } = unsentFor(useStore(unsent), of), input = useRef<ComponentRef<typeof TextInput>>(null), next = useStore(typeNext) === of
  useEffect(() => {
    if (!next) return
    const t = setTimeout(() => { typeNext.set(() => null); input.current?.focus() }, 500)
    return () => clearTimeout(t)
  }, [next])
  return <TextInput ref={input} testID="own-ear" accessibilityLabel={hint} multiline submitBehavior="blurAndSubmit" returnKeyType="send" placeholder={hint} placeholderTextColor={c.soft} value={text} onChangeText={(t) => change(of, { text: t })} onFocus={onFocus} onSubmitEditing={onSubmit} style={[s.input, { color: c.ink }]} />
}

const s = StyleSheet.create({ input: { flexGrow: 1, flexShrink: 1, fontSize: 17, minHeight: 36, maxHeight: 132, paddingHorizontal: 8, paddingTop: 6, paddingBottom: 6 } })
