import { memo, useMemo, useState, type ComponentType } from 'react'
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context'
import { createStore } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { Body, Glyph } from '../../kit/ui'
import { sets, type Drawn } from './core'
import { send } from './link'
import { Frame } from './Stage'
import { run } from './run'
import { toolsFor } from './tools'

/** What you can ask for while there is nothing here. */
const ASKS = [
  ['Three ideas for this app', 'Draw three really different ideas for this app.'],
  ['Every screen it has now', 'Draw every screen this app has now, each on a page.'],
] as const
const SIDE = 20, GAP = 16

/** One page, drawn by its own code, with the same few things an unfinished app may use. What it saves is forgotten. */
const Sheet = memo(function Sheet({ folder, page, room }: { folder: string; page: Drawn; room: EdgeInsets }) {
  const c = useColors(), [failed, setFailed] = useState(false)
  const fail = (e: unknown) => { send({ type: 'failed', folder, page: page.id, id: page.rev, message: e instanceof Error ? e.message : String(e) }) }
  const shown = useMemo(() => {
    try { return { draft: { id: page.rev }, Page: run(page, toolsFor(folder, true), `./pages/${page.id}.tsx`) as ComponentType, layer: createStore({}) } } catch (e) { fail(e); return null }
  }, [folder, page.id, page.rev]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={[s.sheet, { backgroundColor: c.page }]}>
      {shown && !failed ? <Frame shown={shown} room={room} onFail={(e) => { setFailed(true); fail(e) }} /> : <View style={s.middle}><Body soft>This page doesn't work yet.</Body></View>}
    </View>
  )
}, (a, b) => a.page.rev === b.page.rev && a.page.id === b.page.id && a.folder === b.folder && a.room === b.room)

/** A page as a small iPhone. Tap it to see it in full. */
function Small({ folder, page, width, onOpen }: { folder: string; page: Drawn; width: number; onOpen: (id: string) => void }) {
  const c = useColors(), screen = useWindowDimensions(), { top, bottom } = useSafeAreaInsets(), by = width / screen.width
  const room = useMemo(() => ({ top, right: 0, bottom, left: 0 }), [top, bottom])
  return (
    <View style={[{ width }, s.small]}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.phone, { width, height: screen.height * by, borderColor: c.line, borderRadius: 44 * by }]}>
        <View style={{ width: screen.width, height: screen.height, transformOrigin: 'top left', transform: [{ scale: by }] }}><Sheet key={page.rev} folder={folder} page={page} room={room} /></View>
      </View>
      <View>
        <Body small bold lines={2}>{page.title}</Body>
        {page.note !== '' && <Body small soft lines={3}>{page.note}</Body>}
      </View>
      {/* On top of the page and not around it, because a page has buttons of its own. */}
      <Pressable accessibilityRole="button" accessibilityLabel={page.title} accessibilityHint={page.note || 'Opens the page'} onPress={() => onOpen(page.id)} style={({ pressed }) => [StyleSheet.absoluteFill, { borderRadius: 44 * by }, pressed && { backgroundColor: c.pale, opacity: 0.4 }]} />
    </View>
  )
}

/** Everything Claude drew for this app, under what you asked for, or one page over the whole screen. Only what is in sight is drawn. */
export function Pages({ folder, pages, open, room, wait, onOpen, onAsk }: { folder: string; /** None while they aren't here yet. */ pages: Drawn[] | undefined; open: Drawn | null; /** What lies over the edges of the screen. */ room: EdgeInsets; /** Claude is at work. */ wait: boolean; onOpen: (id: string) => void; onAsk: (text: string) => void }) {
  const c = useColors(), { width } = useWindowDimensions(), each = (width - 2 * SIDE - GAP) / 2
  const rows = useMemo(() => sets(pages ?? []).flatMap(({ set, what, at, pages }) => [
    { key: `${set}`, what, at, pair: [] as Drawn[] },
    ...pages.flatMap((_, i) => (i % 2 ? [] : [{ key: `${set} ${pages[i].id}`, what: '', at: 0, pair: pages.slice(i, i + 2) }])),
  ]), [pages])
  return (
    <>
      <FlatList
        style={[s.page, { backgroundColor: c.page }, open && s.behind]}
        contentContainerStyle={[s.list, { paddingTop: room.top + 12, paddingBottom: room.bottom + 24 }, !rows.length && s.fill]}
        contentInsetAdjustmentBehavior="never"
        data={rows}
        keyExtractor={(r) => r.key}
        initialNumToRender={4}
        windowSize={3}
        renderItem={({ item: { what, at, pair } }) => (pair.length
          ? <View style={s.pair}>{pair.map((p) => <Small key={p.id} folder={folder} page={p} width={each} onOpen={onOpen} />)}</View>
          : <View style={s.head}><Body bold lines={2}>{what || 'Pages'}</Body><Body small soft>{new Date(at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</Body></View>)}
        ListEmptyComponent={pages && !wait ? (
          <View style={s.none}>
            <Glyph name="rectangle.on.rectangle.angled" size={34} color={c.faint} />
            <Body bold>Nothing drawn yet</Body>
            <Body soft style={s.center}>Claude can show you something here before it builds it. Ask for ideas, a wireframe or a new screen.</Body>
            {ASKS.map(([label, text]) => <Pressable key={label} accessibilityRole="button" onPress={() => onAsk(text)} style={({ pressed }) => [s.ask, { borderColor: c.line, backgroundColor: c.card }, pressed && { transform: [{ scale: 0.98 }] }]}><Body style={{ color: c.tint }}>{label}</Body></Pressable>)}
          </View>
        ) : <View style={s.none}><Body soft>{wait ? 'Claude is at work. Pages show up here as they are drawn.' : 'Getting the pages'}</Body></View>}
      />
      {open && <View style={StyleSheet.absoluteFill}><Sheet key={`${open.id} ${open.rev}`} folder={folder} page={open} room={room} /></View>}
    </>
  )
}

const s = StyleSheet.create({
  page: { flex: 1 },
  behind: { display: 'none' },
  sheet: { flex: 1, overflow: 'hidden' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  list: { paddingHorizontal: SIDE, gap: GAP },
  fill: { flexGrow: 1 },
  pair: { flexDirection: 'row', gap: GAP },
  head: { paddingTop: 12 },
  small: { gap: 8 },
  phone: { overflow: 'hidden', borderWidth: 1, borderCurve: 'continuous' },
  none: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  center: { textAlign: 'center' },
  ask: { minHeight: 48, borderRadius: 24, borderCurve: 'continuous', borderWidth: 1, paddingHorizontal: 20, justifyContent: 'center' },
})
