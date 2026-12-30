import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useColors } from '../../kit/theme'
import { blocks, type Bit } from './words'

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' })

/** What Claude says, with its headings, lists and code. `open` is while it is still coming in. */
export function Words({ children, open }: { children: string; open?: boolean }) {
  const c = useColors()
  const draw = (all: Bit[]) => all.map((b, i) => (
    <Text key={i} onPress={b.link ? () => void Linking.openURL(b.link!) : undefined} style={[b.bold && s.bold, b.italic && s.italic, b.code && [s.code, { backgroundColor: c.fill }], b.link !== undefined && { color: c.tint, textDecorationLine: 'underline' }]}>{b.text}</Text>
  ))
  return (
    <View style={s.all}>
      {blocks(children, open).map((b, i) => {
        if (b.kind === 'line') return <View key={i} style={[s.line, { backgroundColor: c.line }]} />
        if (b.kind === 'code') return <ScrollView key={i} horizontal style={[s.block, { backgroundColor: c.fill }]}><Text selectable style={[s.mono, { color: c.ink }]}>{b.text}</Text></ScrollView>
        const words = <Text selectable style={[s.text, { color: b.kind === 'quote' ? c.soft : c.ink }, b.kind === 'heading' && s.heading]}>{draw(b.bits)}</Text>
        if (b.kind === 'item') return <View key={i} style={[s.item, { paddingLeft: b.deep * 18 }]}><Text style={[s.text, s.mark, { color: c.soft }]}>{b.mark}</Text><View style={s.grow}>{words}</View></View>
        return <View key={i} style={b.kind === 'quote' && [s.quote, { borderColor: c.faint }]}>{words}</View>
      })}
    </View>
  )
}

const s = StyleSheet.create({
  all: { gap: 10 },
  text: { fontSize: 17, lineHeight: 25 },
  heading: { fontWeight: '600', fontSize: 19 },
  bold: { fontWeight: '600' },
  italic: { fontStyle: 'italic' },
  code: { fontFamily: MONO, fontSize: 15 },
  mono: { fontFamily: MONO, fontSize: 13, lineHeight: 19, padding: 12 },
  block: { borderRadius: 14, borderCurve: 'continuous', flexGrow: 0 },
  item: { flexDirection: 'row', gap: 8, marginTop: -4 },
  mark: { minWidth: 14 },
  grow: { flex: 1 },
  quote: { borderLeftWidth: 3, paddingLeft: 12 },
  line: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
})
