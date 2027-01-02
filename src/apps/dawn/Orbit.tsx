import { useState } from 'react'
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import { tick } from '../../kit/feel'
import { Piece } from '../../kit/offers'
import { Head, Tap } from './Bits'
import { useInk } from './look'
import { ORBIT } from './scenes'
import { Stage } from './Stage'

/** The same link a widget of Orbit has. It opens right at its question, which in the morning is about yesterday. */
const LINK = 'everything:///widget?app=everything&tap=ask'

/** For when Orbit's faces aren't there. You say it in Orbit, and Done is only there after you opened it. */
function Away({ size, onDone }: { size: number; onDone: () => void }) {
  const c = useInk(), none = useSharedValue(0), [been, setBeen] = useState(false), [lost, setLost] = useState(false)
  const open = () => {
    tick()
    // An unfinished app may not open another one. Once it is kept, this works.
    void Linking.openURL(LINK).catch(() => setLost(true)).finally(() => setBeen(true))
  }
  return (
    <View style={s.away}>
      <View pointerEvents="none" accessibilityElementsHidden style={s.middle}><Stage scene={ORBIT} size={size * 1.25} inn={none} out={none} time={none} wind={none} /></View>
      {lost && <Text style={[s.lost, { color: c.soft }]}>Opens once Dawn is kept</Text>}
      {been && <Tap label="Done" onPress={onDone} />}
      {!lost && <Tap label={been ? 'Open again' : 'Open Orbit'} quiet={been} onPress={open} />}
    </View>
  )
}

/** Who you talked to yesterday. The faces are Orbit's own, and a tap on one is saved there. Its button at the end goes on. */
export function Orbit({ name, note, size, onDone }: { name: string; note: string; size: number; onDone: () => void }) {
  return (
    <>
      <Head title={name === 'Orbit' ? 'Who did you talk to yesterday?' : name} more={note} />
      {/* With many people it is taller than the screen. */}
      <ScrollView style={s.scroll} contentContainerStyle={s.inside} alwaysBounceVertical={false}>
        <Piece of="everything/yesterday" done={() => onDone()}><Away size={size} onDone={onDone} /></Piece>
      </ScrollView>
    </>
  )
}

const s = StyleSheet.create({
  // To the edges of the screen, with the same space beside it as the rest.
  scroll: { flex: 1, marginHorizontal: -28 },
  inside: { flexGrow: 1, paddingHorizontal: 28, paddingTop: 22 },
  away: { flex: 1 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  lost: { fontSize: 15, lineHeight: 21, textAlign: 'center', marginBottom: 14 },
})
