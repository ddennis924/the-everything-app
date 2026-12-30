import { useState } from 'react'
import { Modal, StyleSheet, View } from 'react-native'
import { confirm } from '../../kit/confirm'
import { shortDay, today } from '../../kit/date'
import { useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { ActionRow, Body, Notice, PickerRow, Row, Screen, Section, SwitchRow, TextButton, TextRow } from '../../kit/ui'
import { plural } from '../../kit/text'
import type { Data, Source } from './core/types'
import { clock } from './core/view'
import { look } from './get'
import { isShort, newSource, removeSource, saveSource, setSettings, sourceProblem, store, tidyAddress } from './store'

/** What a source last gave you, or why it gave nothing. */
function state({ stories, checks, settings }: Data, s: Source, now: number): string {
  if (s.onlyLink) return 'Opens by itself, without stories here'
  const c = checks[s.address], own = stories.filter((x) => x.from === s.address && (settings.shorts || !isShort(x)))
  const when = (at: number) => (today(new Date(at)) === today(new Date(now)) ? clock(at) : shortDay(today(new Date(at))))
  if (!c) return 'Not read yet'
  if (c.problem) return `${c.problem}${c.at ? ` It last worked ${when(c.at)}.` : ''}`
  return own.length ? `${plural(own.length, 'story').replace('storys', 'stories')}, newest ${when(own[0].at)}` : 'Nothing new for a while'
}

/** Your sources and what the feed shows. Everything here can be asked for as well. */
export function Sources({ open, onClose, now }: { open: boolean; onClose: () => void; now: number }) {
  const c = useColors(), d = useStore(store)
  const [editing, setEditing] = useState<Source | null>(null)
  const close = () => {
    setEditing(null)
    onClose()
  }
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" allowSwipeDismissal onRequestClose={close}>
      <View style={[st.sheet, { backgroundColor: c.page }]}>
        {editing ? <Edit key={editing.id} start={editing} onDone={() => setEditing(null)} /> : (
          <>
            <Top title="Sources" right="Done" onRight={close} />
            <Screen>
              <Section>
                {d.sources.map((s) => <Row key={s.id} label={s.name} hint={state(d, s, now)} onPress={() => setEditing(s)} />)}
                <ActionRow label="Add a source" onPress={() => setEditing(newSource('', ''))} />
              </Section>
              <Section title="What you see" footer="Without pictures, the feed uses much less data.">
                <SwitchRow label="Pictures" value={d.settings.pictures} onChange={(pictures) => store.set(setSettings({ pictures }))} />
                <SwitchRow label="YouTube Shorts" value={d.settings.shorts} onChange={(shorts) => store.set(setSettings({ shorts }))} />
              </Section>
              <Hidden words={d.settings.hide} />
            </Screen>
          </>
        )}
      </View>
    </Modal>
  )
}

/** Saved when you leave the box, so half a word never hides anything. */
function Hidden({ words }: { words: string[] }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <Section title="Hidden words" footer="Stories with these in the title or first lines stay out. Put a comma between them.">
      <TextRow label="Hide" placeholder="None" returnKeyType="done" value={text ?? words.join(', ')} onChangeText={setText} onBlur={() => {
        if (text !== null) store.set(setSettings({ hide: [...new Set(text.split(',').map((w) => w.trim()).filter(Boolean))] }))
        setText(null)
      }} />
    </Section>
  )
}

function Edit({ start, onDone }: { start: Source; onDone: () => void }) {
  const d = useStore(store), isNew = !d.sources.some((s) => s.id === start.id)
  const [s, setS] = useState(start), [busy, setBusy] = useState(false), [problem, setProblem] = useState('')
  const set = (part: Partial<Source>) => setS((old) => ({ ...old, ...part }))
  const save = async () => {
    setProblem('')
    const address = tidyAddress(s.address), usual = newSource(s.name, address)
    let next: Source = { ...s, name: s.name.trim(), address, ...(isNew && { opens: usual.opens, onlyLink: s.onlyLink || usual.onlyLink }) }
    // Looks before it saves, so a wrong address shows up here and not as an empty feed.
    if (address && !next.onlyLink && (isNew || address !== start.address)) {
      setBusy(true)
      try {
        const { feed } = await look(address)
        next = { ...next, name: next.name || (feed?.title.slice(0, 60) ?? '') }
      } catch (e) {
        setBusy(false)
        return setProblem((e as Error).message)
      }
      setBusy(false)
    }
    const wrong = sourceProblem(store.get(), next)
    if (wrong) return setProblem(wrong)
    store.set(saveSource(next))
    onDone()
  }
  const amounts = [...new Set([3, 5, 10, ...(s.mostADay ? [s.mostADay] : [])])].sort((a, b) => a - b)
  return (
    <>
      <Top title={isNew ? 'New source' : start.name} left="Cancel" onLeft={onDone} right={busy ? '' : 'Save'} onRight={() => void save()} />
      <Screen>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        <Section footer={busy ? 'Looking for its feed.' : isNew ? 'A website, a YouTube channel such as @name, or a subreddit such as r/name.' : undefined}>
          <TextRow label="Address" placeholder="ft.com/markets" autoFocus={isNew} autoCapitalize="none" autoCorrect={false} keyboardType="web-search" value={s.address} onChangeText={(address) => set({ address })} />
          <TextRow label="Name" placeholder={isNew ? 'Its own' : 'Name'} value={s.name} onChangeText={(name) => set({ name })} />
        </Section>
        {!isNew && (
          <Section footer="With an app, a story opens there if you have it, and in Safari if you don't.">
            <PickerRow label="Opens" value={s.opens} options={[['here', 'Over the feed'], ['app', 'In its app']]} onChange={(opens) => set({ opens })} />
            {!s.onlyLink && <PickerRow label="Each day" value={s.mostADay ?? 0} options={[[0, 'All'], ...amounts.map((n) => [n, `Newest ${n}`] as const)]} onChange={(n) => set({ mostADay: n || null })} />}
          </Section>
        )}
        <Section footer="For a place that doesn't share its stories. Reddit no longer does.">
          <SwitchRow label="Only a link" value={s.onlyLink} onChange={(onlyLink) => set({ onlyLink })} />
        </Section>
        {!isNew && (
          <Section>
            <ActionRow danger label="Remove" onPress={() => confirm(`Remove ${start.name}?`, 'Its stories leave your feed. Saved ones stay.', 'Remove', () => {
              store.set(removeSource(start.id))
              onDone()
            })} />
          </Section>
        )}
      </Screen>
    </>
  )
}

function Top({ title, left, right, onLeft, onRight }: { title: string; left?: string; right: string; onLeft?: () => void; onRight: () => void }) {
  return (
    <View style={st.top}>
      <View style={st.side}>{left && <TextButton label={left} onPress={onLeft!} />}</View>
      <Body bold oneLine style={st.title}>{title}</Body>
      <View style={[st.side, st.end]}>{right !== '' && <TextButton bold label={right} onPress={onRight} />}</View>
    </View>
  )
}

const st = StyleSheet.create({
  sheet: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 8 },
  side: { width: 72 },
  end: { flexDirection: 'row', justifyContent: 'flex-end' },
  title: { flex: 1, textAlign: 'center' },
})
