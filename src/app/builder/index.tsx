import { router, useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { Composer } from '../../apps/builder/Composer'
import { Draw, type Paper } from '../../apps/builder/Draw'
import { unfinished, type Card } from '../../apps/builder/core'
import { follow, line, live, start, useLine, type More } from '../../apps/builder/link'
import { door, hereNow, store } from '../../apps/builder/store'
import { stopTalking } from '../../apps/builder/talk'
import { putBack } from '../../apps/builder/unsent'
import { trials } from '../../kit/app'
import { openAsk, TabBar } from '../../kit/nav'
import { useStore } from '../../kit/store'
import { Body, Glyph, Notice, Opening, Row, Screen, Section, TextButton } from '../../kit/ui'

const Icon = ({ of }: { of: Pick<Card, 'symbol' | 'color'> }) => <View style={[s.icon, { backgroundColor: of.color }]}><Glyph name={of.symbol} size={17} color="#ffffff" /></View>
const open = (app: string) => router.push({ pathname: '/builder/[app]', params: { app } })

/** Your unfinished apps, the ones you can change, and a place to say what you want next. */
export default function Builder() {
  useLine()
  const way = useStore(door), state = useStore(line), { apps } = useStore(live), { wishes, drafts } = useStore(store)
  const [making, setMaking] = useState(''), [problem, setProblem] = useState(''), busy = useRef(false), [paper, setPaper] = useState<Paper | null>(null)

  const make = async (name: string, wish: string, more?: More) => {
    if (busy.current) return
    busy.current = true
    setProblem('')
    setMaking(name || 'your app')
    try {
      const app = await start(name, wish, more)
      open(app.folder)
    } catch (e) {
      setProblem((e as Error).message)
      // Your words are still here.
      putBack('', wish, more)
    }
    busy.current = false
    setMaking('')
  }
  // What you asked for in Ask starts here.
  useEffect(() => {
    if (state !== 'open' || !wishes.length || busy.current) return
    const [first] = wishes
    store.set((d) => ({ ...d, wishes: d.wishes.filter((w) => w !== first) }))
    void make(first.name, first.wish)
  }, [state, wishes])
  // Only when you come back here: this page stays behind the app you open.
  useFocusEffect(useCallback(() => follow(null), []))
  useFocusEffect(useCallback(() => () => stopTalking(''), []))

  const ask = (t: string, more: More) => { if (line.get() !== 'open') { setProblem("Your server can't be reached right now."); return false } if (busy.current) return false; void make('', t, more); return true }
  const all: Card[] = apps ?? drafts.map((a) => ({ ...a, draft: true })), careful = useStore(trials)
  // One you kept is listed once, also while you try changes in it.
  const mine = unfinished(all.filter((a) => a.draft), hereNow()), others = all.filter((a) => !mine.includes(a)), guarded = others.filter((a) => careful[a.folder])
  return (
    <>
      <Screen glow foot={way && !making ? <View style={s.foot}><Composer hint="What should it do?" onSend={ask} onDraw={setPaper} /></View> : undefined}>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        {state === 'refused' && <Notice warning action="Connect again" onPress={() => router.push('/builder/connect')}>Your server doesn't accept this iPhone any more.</Notice>}
        {making ? (
          <View style={s.making}><ActivityIndicator /><Body soft>{`Making a place for ${making}`}</Body></View>
        ) : (
          <View style={s.intro}>
            <Opening>What do you want to make?</Opening>
            <Body soft>{way ? 'Say it below. The app opens at once, and you change it by talking while you use it.' : 'Claude builds it on your own server while you watch. Connect it once to begin.'}</Body>
            {!way && <TextButton bold label="Connect your server" onPress={() => router.push('/builder/connect')} />}
          </View>
        )}
        {mine.length > 0 && <Section title="Unfinished">{mine.map((a) => <Row key={a.folder} label={a.name} lead={<Icon of={a} />} onPress={() => open(a.folder)} />)}</Section>}
        {others.length > 0 && <Section title="Change an app" footer={`You try changes on a copy of its data${guarded.length ? `, and in ${guarded.map((a) => a.name).join(' and ')} on made-up data` : ''}. The app itself stays as it is until you keep them.`}>{others.map((a) => <Row key={a.folder} label={a.name} lead={<Icon of={a} />} onPress={() => open(a.folder)} />)}</Section>}
        {way && state === 'trying' && !apps && <Body soft small>Connecting to your server</Body>}
      </Screen>
      {paper && <Draw of="" paper={paper} onClose={() => setPaper(null)} />}
      <TabBar right={[...(way ? [{ icon: 'server.rack' as const, label: 'Your server', onPress: () => router.push('/builder/connect') }] : []), { icon: 'bubble.left', label: 'Ask', onPress: openAsk }]} />
    </>
  )
}

const s = StyleSheet.create({
  intro: { gap: 10, paddingTop: 12, paddingHorizontal: 4 },
  foot: { paddingTop: 4 },
  making: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 4 },
  icon: { width: 32, height: 32, borderRadius: 8, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
})
