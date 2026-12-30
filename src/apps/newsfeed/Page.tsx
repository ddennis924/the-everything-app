import { openBrowserAsync } from 'expo-web-browser'
import { useEffect, useState } from 'react'
import { AppState, FlatList, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { longDay, shortDay, today, weekdayName } from '../../kit/date'
import { tick } from '../../kit/feel'
import { useStore } from '../../kit/store'
import { Look, SERIF, useColors, useHexColors } from '../../kit/theme'
import { Body, Glyph, TextButton } from '../../kit/ui'
import { useToday } from '../../kit/useToday'
import { untouched } from './ai'
import type { Source } from './core/types'
import { clock, shown, type Shown } from './core/view'
import { getting, refresh, useFresh } from './get'
import { usePaper } from './look'
import { StoryRow } from './Row'
import { Sources } from './Sources'
import { keepStory, markRead, store } from './store'

export default function Page() {
  return (
    <Look.Provider value={usePaper()}>
      <Paper />
    </Look.Provider>
  )
}

type Item = { key: string; day: string } | { key: string; story: Shown; lead: boolean }

function Paper() {
  useFresh()
  const c = useColors(), { tint } = useHexColors()
  const d = useStore(store), { busy, offline } = useStore(getting), day = useToday()
  const [picked, setPicked] = useState(''), [open, setOpen] = useState(false), [pulled, setPulled] = useState(false), [away, setAway] = useState(false), [trouble, setTrouble] = useState('')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const look = () => setNow(Date.now()), sub = AppState.addEventListener('change', look), stop = store.subscribe(look)
    return () => {
      sub.remove()
      stop()
    }
  }, [])

  // A source you were looking at may be gone.
  const only = picked === 'saved' || d.sources.some((s) => s.id === picked && !s.onlyLink) ? picked : ''
  const list = shown(d, only || undefined)
  const items: Item[] = []
  let last = only === 'saved' ? '' : day
  for (const story of list) {
    const on = today(new Date(story.at))
    if (only !== 'saved' && on !== last) items.push({ key: on, day: (last = on) })
    items.push({ key: story.id, story, lead: !items.some((i) => 'story' in i) && only !== 'saved' && d.settings.pictures && story.picture !== '' && !story.small })
  }
  const checked = Math.max(0, ...d.sources.map((s) => d.checks[s.address]?.at ?? 0))
  const at = checked && (today(new Date(checked)) === day ? clock(checked) : `${shortDay(today(new Date(checked)))}, ${clock(checked)}`)
  const failing = d.sources.filter((s) => !s.onlyLink && d.checks[s.address]?.problem)
  const status = busy ? 'Looking for new stories' : offline ? (at ? `No connection. This is from ${at}.` : 'No connection yet.') : at ? `Up to date at ${at}` : ''

  const read = (s: Shown) => {
    setTrouble('')
    store.set(markRead(s.id))
    void go(s.link, s.opens, tint).catch(() => setTrouble("That story couldn't be opened."))
  }
  const keep = (s: Shown) => {
    tick()
    store.set(keepStory({ id: s.id, from: s.from, title: s.title, link: s.link, text: s.text, picture: s.picture, at: s.at, ...(s.small && { small: true }), ...(s.video && { video: true }) }, !s.isSaved))
  }
  const pick = (s: Source) => (s.onlyLink ? void go(s.address, s.opens, tint).catch(() => setTrouble(`${s.name} couldn't be opened.`)) : setPicked(s.id))
  const pull = () => {
    setPulled(true)
    void refresh(true).finally(() => setPulled(false))
  }

  return (
    <>
      <FlatList
        data={items}
        keyExtractor={(i) => i.key}
        style={{ backgroundColor: c.page }}
        contentContainerStyle={st.page}
        contentInsetAdjustmentBehavior="automatic"
        // Once you've started reading, new stories arrive above without moving the page.
        maintainVisibleContentPosition={away ? { minIndexForVisible: 1 } : undefined}
        scrollEventThrottle={200}
        onScroll={(e) => setAway(e.nativeEvent.contentOffset.y > 300)}
        refreshControl={<RefreshControl refreshing={pulled} onRefresh={pull} />}
        renderItem={({ item }) =>
          'day' in item ? (
            <Text accessibilityRole="header" style={[st.day, { color: c.ink, borderColor: c.ink }]}>{longDay(item.day)}</Text>
          ) : (
            <StoryRow story={item.story} lead={item.lead} pictures={d.settings.pictures} now={now} onOpen={read} onKeep={keep} />
          )
        }
        ListHeaderComponent={
          <View>
            <View style={[st.head, { borderColor: c.ink }]}>
              <View style={st.grow}>
                <Text accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1} style={[st.name, { color: c.ink }]}>{weekdayName(day)}</Text>
                <Body soft small>{`${shortDay(day)}${status && `. ${status}`}`}</Body>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Sources" onPress={() => setOpen(true)} style={({ pressed }) => [st.tune, { backgroundColor: c.fill }, pressed && st.pressed]}>
                <Glyph name="slider.horizontal.3" size={18} color={c.ink} />
              </Pressable>
            </View>
            {/* Bleeds off the edge, so you can see that there is more. */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips}>
              <Chip label="All" on={!only} onPress={() => setPicked('')} />
              <Chip label="Saved" on={only === 'saved'} onPress={() => setPicked('saved')} />
              {d.sources.map((s) => <Chip key={s.id} label={s.name} away={s.onlyLink} on={only === s.id} onPress={() => pick(s)} />)}
            </ScrollView>
            {untouched(d) && (
              <View style={st.note}>
                <Body small soft>These sources are only a start. Ask for the ones you like, or choose them yourself.</Body>
                <TextButton label="Choose sources" onPress={() => setOpen(true)} />
              </View>
            )}
            {trouble !== '' && <View style={st.note}><Body small>{trouble}</Body></View>}
            {!busy && !offline && failing.length > 0 && (
              <View style={st.note}>
                <Body small soft>{failing.length === 1 ? `${failing[0].name} had nothing to give this time.` : `${failing.length} sources had nothing to give this time.`}</Body>
                <TextButton label="See why" onPress={() => setOpen(true)} />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={<Text style={[st.empty, { color: c.soft }]}>{only === 'saved' ? 'Tap the bookmark on a story to keep it here.' : busy ? '' : !d.sources.some((s) => !s.onlyLink) ? 'Add a source to begin.' : offline ? 'Stories appear here once you have a connection.' : 'Nothing new here.'}</Text>}
        ListFooterComponent={items.length > 0 && only !== 'saved' ? <Text style={[st.end, { color: c.faint }]}>{"That's everything"}</Text> : undefined}
      />
      <Sources open={open} onClose={() => setOpen(false)} now={now} />
    </>
  )
}

/** Apple passes a link on to the place's own app when you have it. */
const go = async (link: string, opens: Source['opens'], color: string) => void (await (opens === 'app' ? Linking.openURL(link) : openBrowserAsync(link, { controlsColor: color })))

function Chip({ label, on, away, onPress }: { label: string; on: boolean; away?: boolean; onPress: () => void }) {
  const c = useColors()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={away ? `Open ${label}` : label} accessibilityState={{ selected: on }} hitSlop={{ top: 6, bottom: 6 }} onPress={onPress} style={({ pressed }) => [st.chip, { backgroundColor: on ? c.ink : c.fill }, pressed && st.pressed]}>
      <Text style={[st.chipText, { color: on ? c.page : c.ink }]}>{label}</Text>
      {away && <Glyph name="arrow.up.right" size={10} color={c.soft} />}
    </Pressable>
  )
}

const st = StyleSheet.create({
  page: { paddingBottom: 48 },
  grow: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginHorizontal: 20, paddingTop: 4, paddingBottom: 14, borderBottomWidth: 2 },
  name: { fontFamily: SERIF, fontSize: 46, lineHeight: 54, fontWeight: '600', letterSpacing: -1.2 },
  tune: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.55 },
  chips: { gap: 8, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 14, borderRadius: 17 },
  chipText: { fontSize: 15, fontWeight: '500' },
  note: { marginHorizontal: 20, paddingTop: 12, gap: 2 },
  day: { fontFamily: SERIF, fontSize: 22, lineHeight: 28, fontWeight: '600', letterSpacing: -0.3, marginHorizontal: 20, marginTop: 32, paddingBottom: 8, borderBottomWidth: 1 },
  empty: { fontSize: 17, lineHeight: 23, textAlign: 'center', padding: 48 },
  end: { fontSize: 14, textAlign: 'center', paddingTop: 28 },
})
