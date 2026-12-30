import { useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { confirm } from '../../kit/confirm'
import { shortDay } from '../../kit/date'
import { done, thump } from '../../kit/feel'
import { useStore } from '../../kit/store'
import { newId, plural } from '../../kit/text'
import { Look } from '../../kit/theme'
import { ActionRow, Body, MenuButton, Notice, Row, Screen, Section, TextButton } from '../../kit/ui'
import { useToday } from '../../kit/useToday'
import { Board, progress, Top, type Just } from './Board'
import { current, daub, dropCard, EMPTY, emptyData, finished, fromList, goals, isDone, nextYear, oneAway, saveSquare, type Card, type Square } from './core/card'
import { exampleData } from './example'
import { Goals } from './Goals'
import { useBingo } from './look'
import { Spot } from './Spot'
import { store } from './store'

/** Your goals for a year on one bingo card. */
export default function Page() {
  const d = useStore(store), today = useToday(), look = useBingo()
  const [year, setYear] = useState<number | null>(null), [writing, setWriting] = useState<number | null>(null), [open, setOpen] = useState<string | null>(null)
  const card = d.cards.find((c) => c.year === year) ?? current(d, today), spot = card?.squares.find((q) => q.id === open)
  const saved = () => {
    // The card you just wrote is the one you want to see.
    if (writing && store.get().cards.some((c) => c.year === writing)) setYear(writing)
    setWriting(null)
  }
  return (
    <Look.Provider value={look}>
      {card ? <Year key={card.year} card={card} onYear={setYear} onWrite={setWriting} onOpen={(q) => setOpen(q.id)} /> : <Start onWrite={setWriting} />}
      {writing !== null && <Goals year={writing} onClose={saved} />}
      {spot && card && <Spot square={spot} card={card} onClose={() => setOpen(null)} />}
    </Look.Provider>
  )
}

/** An empty card, to show what is coming. */
const blank = (year: number) => fromList(year, Array.from({ length: 24 }, () => EMPTY), undefined, 5, newId)

function Start({ onWrite }: { onWrite: (year: number) => void }) {
  const today = useToday(), next = nextYear(today), { width } = useWindowDimensions(), [card] = useState(() => blank(next))
  const write = () => onWrite(next)
  return (
    <Screen>
      <View style={s.block}>
        <Top year={next} lines={0} just={null} />
        <Board card={card} width={width - 32} just={null} onTap={write} onHold={write} />
      </View>
      <Body>Your goals for the year on one bingo card. Ink a square when you do it, and try to finish a line.</Body>
      <Section>
        <ActionRow label="Write my goals" onPress={write} />
        <ActionRow label="See an example first" onPress={() => store.set(() => exampleData(today))} />
      </Section>
    </Screen>
  )
}

function Year({ card, onYear, onWrite, onOpen }: { card: Card; onYear: (year: number) => void; onWrite: (year: number) => void; onOpen: (q: Square) => void }) {
  const { cards, example } = useStore(store), today = useToday(), next = nextYear(today), { width } = useWindowDimensions()
  const [just, setJust] = useState<(Just & { said: string; before: Square; after: Square }) | null>(null)
  const lines = finished(card), list = goals(card), near = oneAway(card).slice(0, 4)
  const past = list.filter(isDone).sort((a, b) => (b.on ?? '').localeCompare(a.on ?? ''))
  // Once the square changes in some other way, there is nothing left to undo.
  const last = just && card.squares.includes(just.after) ? just : null

  const tap = (q: Square) => {
    if (isDone(q) || !q.text) return onOpen(q)
    store.set(daub(q, today))
    const now = store.get().cards.find((c) => c.year === card.year)!, after = now.squares.find((x) => x.id === q.id)!, all = finished(now)
    const fresh = all.filter((l) => !lines.some((m) => m.join() === l.join())), letters = [0, 1, 2, 3, 4].filter((i) => i >= lines.length && i < all.length)
    thump()
    if (fresh.length) setTimeout(done, 450)
    const said = goals(now).every(isDone) ? 'The whole card is done!' : letters.length ? `A line! You earned the ${letters.map((i) => 'BINGO'[i]).join(' and the ')}.` : fresh.length ? 'Another line!' : `${q.text}: ${progress(after)}`
    setJust({ n: (just?.n ?? 0) + 1, id: q.id, lit: [...new Set(fresh.flat())], letters, said, before: q, after })
  }
  const undo = () => {
    if (last) store.set(saveSquare(last.before, today))
    setJust(null)
  }
  const start = () => {
    store.set(emptyData)
    onWrite(next)
  }
  const drop = () => confirm(`Delete the ${card.year} card?`, 'Its goals and everything you inked go with it.', 'Delete', () => store.set(dropCard(card.year)))

  return (
    <Screen>
      <View style={s.block}>
        <Top year={card.year} lines={lines.length} just={last} />
        <Board card={card} width={width - 32} just={last} onTap={tap} onHold={onOpen} />
        <View style={s.said}>
          <View accessibilityLiveRegion="polite" style={s.grow}>
            <Body bold={!!last}>{last?.said ?? `${past.length} of ${plural(list.length, 'goal')} done, ${plural(lines.length, 'line')}`}</Body>
            {!last && !past.length && <Body small soft>Tap a square to ink it. Hold one to change it.</Body>}
          </View>
          {last && <View><TextButton label="Undo" bold onPress={undo} /></View>}
          {!example && (
            <MenuButton
              label="More"
              items={[
                { icon: 'list.bullet', label: 'Change the goals', onPress: () => onWrite(card.year) },
                ...cards.filter((c) => c.year !== card.year).map((c) => ({ icon: 'square.grid.3x3' as const, label: `Show ${c.year}`, onPress: () => onYear(c.year) })),
                ...(cards.some((c) => c.year === next) ? [] : [{ icon: 'plus' as const, label: `Make a card for ${next}`, onPress: () => onWrite(next) }]),
                { icon: 'trash', label: `Delete the ${card.year} card`, danger: true, onPress: drop },
              ]}
            />
          )}
        </View>
      </View>
      {example && <Notice action="Start with mine" onPress={start}>This is an example with made-up goals. Tap around as much as you like.</Notice>}
      {near.length > 0 && (
        <Section title="One square from a line">
          {near.map((q) => <Row key={q.id} label={q.text} value={q.target > 1 ? progress(q) : undefined} onPress={() => onOpen(q)} />)}
        </Section>
      )}
      {past.length > 0 && (
        <Section title="Done so far">
          {past.map((q) => <Row key={q.id} label={q.text} value={q.on ? shortDay(q.on) : undefined} onPress={() => onOpen(q)} />)}
        </Section>
      )}
    </Screen>
  )
}

const s = StyleSheet.create({
  block: { gap: 14 },
  said: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 4 },
  grow: { flex: 1, gap: 2 },
})
