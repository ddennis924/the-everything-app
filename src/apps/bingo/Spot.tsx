import { useState } from 'react'
import { longDay, today } from '../../kit/date'
import { thump } from '../../kit/feel'
import { Sheet } from '../../kit/Sheet'
import { ActionRow, Notice, NumberRow, Row, Section, SwitchRow, TextRow } from '../../kit/ui'
import { clearSquare, isDone, nameOf, saveSquare, squareProblem, tidy, type Card, type Square } from './core/card'
import { store } from './store'

/** One square: its words, how high it counts and how far along it is. */
export function Spot({ square: old, card, onClose }: { square: Square; card: Card; onClose: () => void }) {
  const [draft, setDraft] = useState(old), [problem, setProblem] = useState('')
  const change = (part: Partial<Square>) => {
    setProblem('')
    setDraft({ ...draft, ...part })
  }
  const save = () => {
    const next = { ...draft, text: tidy(draft.text) }, wrong = squareProblem(next, card)
    if (wrong) return setProblem(wrong)
    if (isDone(next) && !isDone(old)) thump()
    store.set(saveSquare(next, today()))
    onClose()
  }
  const clear = () => {
    store.set(clearSquare(old.id))
    onClose()
  }
  return (
    <Sheet title={nameOf(old) || 'New goal'} onClose={onClose} onSave={save}>
      {problem !== '' && <Notice warning>{problem}</Notice>}
      <Section>
        <TextRow label="Goal" placeholder={draft.free ? 'Free' : 'Read 12 books'} value={draft.text} onChangeText={(text) => change({ text })} autoFocus={!nameOf(old)} />
        {!draft.free && <NumberRow label="Times it takes" value={draft.target} onChange={(target) => change({ target })} />}
        {!draft.free && (draft.target === 1 ? <SwitchRow label="Done" value={draft.count >= 1} onChange={(yes) => change({ count: yes ? 1 : 0 })} /> : <NumberRow label="So far" value={draft.count} onChange={(count) => change({ count })} />)}
        {old.on && isDone(draft) && <Row label="Finished" value={longDay(old.on)} />}
      </Section>
      {!card.squares.some((q) => q.free && q.id !== old.id) && (
        <Section>
          <SwitchRow label="Free square" hint="Counts from the start" value={draft.free} onChange={(free) => change({ free })} />
        </Section>
      )}
      {nameOf(old) !== '' && (
        <Section>
          <ActionRow danger label="Take it off the card" onPress={clear} />
        </Section>
      )}
    </Sheet>
  )
}
