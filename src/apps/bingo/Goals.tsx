import { useState } from 'react'
import { StyleSheet, TextInput } from 'react-native'
import { Sheet } from '../../kit/Sheet'
import { useStore } from '../../kit/store'
import { newId } from '../../kit/text'
import { useColors } from '../../kit/theme'
import { Body, Notice, Section, Segments } from '../../kit/ui'
import { asList, FREE, fromList, listProblem, putCard, sizeOf, SIZES, smallest, tidy } from './core/card'
import { store } from './store'

/** All goals of a card as plain lines, to type or paste. */
export function Goals({ year, onClose }: { year: number; onClose: () => void }) {
  const d = useStore(store), old = d.example ? undefined : d.cards.find((c) => c.year === year), c = useColors()
  const [text, setText] = useState(() => (old ? asList(old).join('\n') : '')), [wanted, setWanted] = useState<number | null>(old ? sizeOf(old) : null)
  const [problem, setProblem] = useState('')
  const list = text.split('\n').map(tidy).filter(Boolean), least = smallest(list.length), size = Math.max(least, wanted ?? 0)
  const save = () => {
    const wrong = listProblem(list)
    if (wrong) return setProblem(wrong)
    store.set(putCard(fromList(year, list, old, size, newId)))
    onClose()
  }
  const sizes = SIZES.filter((n) => n >= least)
  return (
    <Sheet title={`Goals for ${year}`} onClose={onClose} onSave={save}>
      {problem !== '' && <Notice warning>{problem}</Notice>}
      <Body>{old ? 'One goal on each line, row by row. A goal keeps its ink as long as its words stay the same.' : 'One goal on each line. Have them in a photo? Hold the words in Photos to copy them, then paste them here.'}</Body>
      <Section footer={`${list.length} of ${size * size} squares.${old ? '' : ` With 8 or 24 goals, the middle one is free. To put it somewhere else, write ${FREE} on a line.`}`}>
        <TextInput
          accessibilityLabel="Goals"
          multiline
          scrollEnabled={false}
          autoFocus={!old}
          value={text}
          onChangeText={(t) => {
            setProblem('')
            setText(t)
          }}
          placeholder={'Read 12 books\nLearn to swim\nCall home every week'}
          placeholderTextColor={c.faint}
          style={[s.box, { color: c.ink }]}
        />
      </Section>
      {sizes.length > 1 && <Segments label="Size of the card" value={String(size)} options={sizes.map((n) => [String(n), `${n} × ${n}`] as const)} onChange={(v) => setWanted(Number(v))} />}
    </Sheet>
  )
}

const s = StyleSheet.create({ box: { fontSize: 17, lineHeight: 26, minHeight: 240, padding: 16, textAlignVertical: 'top' } })
