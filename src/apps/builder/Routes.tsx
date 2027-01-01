import { HeaderHeightContext } from 'expo-router/react-navigation'
import { Children, createContext, Fragment, isValidElement, useCallback, useContext, useEffect, useMemo, useState, type ComponentType, type ReactElement, type ReactNode } from 'react'
import { Alert, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native'
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'
import type { BarButton } from '../../kit/bar'
import { createStore, useStore, type Store } from '../../kit/store'
import { useColors } from '../../kit/theme'
import { Body, Glyph, MenuButton } from '../../kit/ui'
import { go, isPage, pageAt, still, type How, type Place, type To } from './places'

// Takes the place of Expo Router in an unfinished app that has many pages, such as Bucketwise. iOS's own bars belong to the whole
// screen, which is the builder's. So the bars here are plain ones, and everything between them is the real app.

type Options = { title?: string; headerShown?: boolean; presentation?: string; sheetAllowedDetents?: number[] | string; [key: string]: unknown }
interface Search { placeholder?: string; onChangeText?: (e: { nativeEvent: { text: string } }) => void; onCancelButtonPress?: () => void; [key: string]: unknown }
/** What the page on the screen wants in its bar. */
interface Top { options: Options; left: BarButton[]; right: BarButton[]; search?: Search | null }
type Loaded = { default?: ComponentType }

const ROW = 48, TABS = 54
const Level = createContext<{ /** The folder this layout is for. */ dir: string; at: Place | null }>({ dir: '', at: null })
const Here = createContext<Store<Top> | null>(null)
const Params = createContext<Record<string, string>>({})
const Focus = createContext(true)
const only = (children: ReactNode) => Children.toArray(children).filter(isValidElement) as ReactElement<any>[]
/** Every time the page draws itself, because its buttons may do something else by then. Only the bar draws again. */
const useTop = (change: (t: Top) => Top) => { const here = useContext(Here); useEffect(() => { here?.set(change) }) }

function Button({ b }: { b: BarButton }) {
  const c = useColors()
  if (b.menu) return <MenuButton label={b.label} items={b.menu} />
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={b.label} disabled={b.disabled} onPress={b.onPress} hitSlop={6} style={({ pressed }) => [s.button, { backgroundColor: b.main ? c.tint : c.card }, (pressed || b.disabled) && s.faint]}>
      <Glyph name={b.icon} size={17} color={b.main ? '#ffffff' : c.ink} />
    </Pressable>
  )
}

/** All of it for one app. It remembers where you are while the code changes. */
export function routesFor(folder: string, outside = (to: string) => Alert.alert('Not part of this', to === '/ask' ? 'Ask works in the finished app. Here you talk to Claude in the chat below.' : 'That leads outside the app you are changing.')) {
  const where = createStore<Place[]>([])
  let routes: string[] = []
  const move = (to: To, how: How) => {
    const path = typeof to === 'string' ? to : to.pathname, page = pageAt(routes, folder, to)
    if (page) return where.set((w) => go(w, routes, page, how))
    if (path.startsWith(`/${folder}`) || !path.startsWith('/')) throw new Error(`There is no page for ${path}.`)
    outside(path)
  }
  const back = () => where.set((w) => (w.length > 1 ? w.slice(0, -1) : w))
  const router = {
    push: (to: To) => move(to, 'push'), navigate: (to: To) => move(to, 'navigate'), replace: (to: To) => move(to, 'replace'), dismissTo: (to: To) => move(to, 'navigate'),
    back, dismiss: back, dismissAll: () => where.set((w) => w.slice(0, 1)), canGoBack: () => where.get().length > 1, canDismiss: () => where.get().length > 1,
    setParams: (params: Record<string, unknown>) => where.set((w) => w.map((p, i) => (i === w.length - 1 ? { ...p, params: { ...p.params, ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) } } : p))),
    prefetch() {},
  }
  const Pages = createContext<Record<string, () => Loaded>>({})

  /** A page with its bar, or a sheet over the page before it. */
  function Framed({ at, given, first }: { at: Place; given: Options; first: boolean }) {
    const c = useColors(), pages = useContext(Pages), room = useSafeAreaInsets(), { height } = useWindowDimensions(), { dir } = useContext(Level)
    const [here] = useState(() => createStore<Top>({ options: {}, left: [], right: [] })), top = useStore(here), o = { ...given, ...top.options }
    // The same one every time: the bar draws again whenever a page says what is in it, and the page must not.
    const Page = pages[`/${at.route}`]?.().default, page = useMemo(() => Page && <Params.Provider value={at.params}><Page /></Params.Provider>, [Page, at.params]), sheet = /modal|sheet/i.test(o.presentation ?? ''), low = sheet && Array.isArray(o.sheetAllowedDetents) ? 1 - Math.min(...o.sheetAllowedDetents) : 0
    // A page among tabs goes on under them, like in the finished app. Any other one ends above the builder's bar.
    const under = Boolean(dir), inside = useMemo(() => ({ ...room, bottom: under ? room.bottom : 0 }), [room, under])
    if (!Page) throw new Error(`The page ${at.route} has no default export.`)
    const left = top.left.length ? top.left : first ? [] : [{ icon: 'chevron.left' as const, label: 'Back', onPress: back }]
    return (
      <>
        {/* The cross says Close already, and this one is mostly under the sheet. */ sheet && <Pressable accessible={false} onPress={back} style={[StyleSheet.absoluteFill, s.dim]} />}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.page, paddingBottom: under ? 0 : room.bottom }, sheet ? [s.sheet, { top: Math.max(room.top, height * low) }] : { paddingTop: room.top }]}>
          {o.headerShown !== false && (
            <View style={s.bar}>
              <View style={s.side}>{left.map((b) => <Button key={b.label} b={b} />)}</View>
              <Body bold oneLine style={s.title}>{o.title ?? ''}</Body>
              <View style={[s.side, s.end]}>{top.right.map((b) => <Button key={b.label} b={b} />)}</View>
            </View>
          )}
          {top.search && <TextInput accessibilityLabel={top.search.placeholder} placeholder={top.search.placeholder} placeholderTextColor={c.soft} autoCapitalize="none" clearButtonMode="while-editing" onChangeText={(text) => top.search?.onChangeText?.({ nativeEvent: { text } })} style={[s.search, { color: c.ink, backgroundColor: c.card }]} />}
          <View style={s.page}>
            <SafeAreaInsetsContext.Provider value={inside}>
              <HeaderHeightContext.Provider value={0}>
                <Here.Provider value={here}>{page}</Here.Provider>
              </HeaderHeightContext.Provider>
            </SafeAreaInsetsContext.Provider>
          </View>
        </View>
      </>
    )
  }
  /** What a layout shows for a place: the layout one folder down, or the page itself. */
  function Inside({ dir, at, options, first }: { dir: string; at: Place; options: Record<string, Options>; first: boolean }) {
    const pages = useContext(Pages), rest = dir ? at.route.slice(dir.length + 1) : at.route, next = rest.split('/')[0], down = dir ? `${dir}/${next}` : next
    const Layout = next !== rest ? pages[`/${down}/_layout`]?.().default : undefined, level = useMemo(() => ({ dir: down, at }), [down, at])
    if (Layout) return <Level.Provider value={level}><Layout /></Level.Provider>
    return <Framed at={at} first={first} given={options[rest] ?? {}} />
  }

  function Stack({ children, screenOptions }: { children?: ReactNode; screenOptions?: Options }) {
    const { dir, at } = useContext(Level), all = useStore(where), focused = useContext(Focus)
    const named = Object.fromEntries(only(children).filter((k) => k.type === StackScreen).map((k) => [k.props.name as string, { ...screenOptions, ...k.props.options }])), options = new Proxy(named, { get: (o, k) => o[k as string] ?? screenOptions })
    // Only the outermost one has pages on top of each other.
    if (at) return <Inside dir={dir} at={at} options={options} first={all[0] === at} />
    return <>{all.map((p, i) => <View key={p.key} collapsable={false} pointerEvents={i === all.length - 1 ? 'box-none' : 'none'} style={[StyleSheet.absoluteFill, i < all.length - 2 && s.gone]}><Focus.Provider value={focused && i === all.length - 1}><Inside dir={dir} at={p} options={options} first={i === 0} /></Focus.Provider></View>)}</>
  }
  function StackScreen({ options }: { name?: string; options?: Options }) {
    useTop((t) => (options && Object.entries(options).some(([k, v]) => t.options[k] !== v && typeof v !== 'function' && typeof v !== 'object') ? { ...t, options: { ...t.options, ...options } } : t))
    return null
  }
  function SearchBar(search: Search) { useTop((t) => ({ ...t, search })); return null }
  const nothing = () => null
  Stack.Screen = StackScreen
  Stack.SearchBar = SearchBar
  Stack.Toolbar = Object.assign(nothing, { Button: () => null, Menu: () => null, MenuAction: () => null, View: () => null, Spacer: () => null })
  Stack.Header = () => null
  Stack.Title = () => null

  const Trigger = Object.assign(() => null, { Icon: () => null, Label: () => null, Badge: () => null })
  function NativeTabs({ children, tintColor }: { children?: ReactNode; tintColor?: string }) {
    const { dir, at } = useContext(Level), c = useColors(), room = useSafeAreaInsets(), lifted = useMemo(() => ({ ...room, bottom: room.bottom + TABS }), [room])
    const tabs = only(children).filter((k) => k.type === Trigger && !k.props.hidden).map(({ props }) => {
      const parts = only(props.children), sf = parts.find((p) => p.type === Trigger.Icon)?.props.sf, label = parts.find((p) => p.type === Trigger.Label)?.props.children
      return { name: props.name as string, press: props.listeners?.tabPress as (() => void) | undefined, off: Boolean(props.disabled), label: String(label ?? props.name), icon: typeof sf === 'string' ? [sf, sf] : [sf?.default ?? 'circle', sf?.selected ?? sf?.default ?? 'circle'] }
    })
    const pick = (t: (typeof tabs)[number]) => {
      t.press?.()
      const route = t.off ? undefined : [`${dir}/${t.name}/index`, `${dir}/${t.name}`].find((r) => routes.includes(r))
      if (route) where.set((w) => go(w, routes, { route, params: {} }, 'navigate'))
    }
    if (!at) return null
    return (
      <>
        <SafeAreaInsetsContext.Provider value={lifted}><Inside dir={dir} at={at} options={{}} first /></SafeAreaInsetsContext.Provider>
        {/* Some apps have cards you can see through. */}
        <View style={[s.tabs, { bottom: room.bottom, backgroundColor: c.page, borderColor: c.line }]}>
          <View style={[StyleSheet.absoluteFill, s.tint, { backgroundColor: c.card }]} />
          {tabs.map((t) => {
            const on = at.route.startsWith(`${dir}/${t.name}`), color = on ? (tintColor ?? c.tint) : c.soft
            return (
              <Pressable key={t.name} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => pick(t)} style={s.tab}>
                <Glyph name={t.icon[on ? 1 : 0]} size={19} color={color} />
                <Text numberOfLines={1} style={[s.label, { color }]}>{t.label}</Text>
              </Pressable>
            )
          })}
        </View>
      </>
    )
  }
  NativeTabs.Trigger = Trigger

  const Bar = ({ left = [], right = [] }: { left?: BarButton[]; right?: BarButton[] }) => { useTop((t) => ({ ...t, left, right })); return null }
  const closeSheet = back
  const Link = ({ href, children, replace, style }: { href: To; children?: ReactNode; replace?: boolean; style?: object }) => <Text accessibilityRole="link" style={style} onPress={() => move(href, replace ? 'replace' : 'navigate')}>{children}</Text>
  const useFocusEffect = (effect: () => void | (() => void)) => { const on = useContext(Focus); useEffect(() => (on ? effect() : undefined), [on, effect]) }
  const useIsFocused = () => useContext(Focus), useRouter = () => router, usePlace = () => useStore(where).at(-1)
  const words = (route = '') => route.split('/').filter((p) => !/^\(.*\)$/.test(p) && p !== 'index')

  /** Makes the app's page out of all of its pages. */
  function start(pages: Record<string, () => Loaded>, open: To) {
    const names = Object.keys(pages).map((p) => p.slice(1)), first = pageAt(names, folder, open) ?? pageAt(names, folder, `/${folder}/${words(names.find(isPage)).join('/')}`)
    if (!first) throw new Error('The app has no first page. "open" in app.json has to lead to one.')
    return function App() {
      const Root = pages['/_layout']?.().default ?? Stack
      // Before anything is drawn, and again for each version, because this one may have other pages.
      const [ready, setReady] = useState(false)
      useEffect(() => { routes = names; where.set((w) => still(w, names, first)); setReady(true) }, [])
      return ready ? <Pages.Provider value={pages}><View style={s.page}><Root /></View></Pages.Provider> : null
    }
  }

  const module = (what: object) => Object.defineProperty({ ...what }, '__esModule', { value: true })
  return {
    'builder/routes': module({ routes: start }),
    'expo-router': module({
      Stack, router, Link, useRouter, useFocusEffect, useIsFocused, useLocalSearchParams: () => useContext(Params), useGlobalSearchParams: () => usePlace()?.params ?? {}, usePathname: () => `/${[folder, ...words(usePlace()?.route)].join('/')}`, useSegments: () => [folder, ...(usePlace()?.route ?? '').split('/')],
      Redirect: ({ href }: { href: To }) => { const to = useCallback(() => move(href, 'replace'), []); useEffect(to, [to]); return null }, // eslint-disable-line react-hooks/exhaustive-deps
      Slot: () => { const { dir, at } = useContext(Level), all = useStore(where), p = at ?? all.at(-1); return p ? <Inside dir={dir} at={p} options={{}} first={all.length < 2} /> : null },
      ErrorBoundary: Fragment,
    }),
    'expo-router/react-navigation': module({ HeaderHeightContext, useHeaderHeight: () => useContext(HeaderHeightContext) ?? 0, useIsFocused }),
    'expo-router/native-tabs': module({ NativeTabs }),
    'kit/bar': module({ Bar }),
    'kit/nav': module({
      closeSheet, openAsk: () => outside('/ask'), halfSheet: { presentation: 'formSheet', sheetAllowedDetents: [0.6, 1] } satisfies Options, AppBar: () => null,
      TabStack: ({ title }: { title: string }) => <Stack><StackScreen name="index" options={{ title }} /></Stack>,
      // "All apps" is the builder's.
      TabBar: ({ right }: { right?: BarButton[] }) => <Bar right={right} />,
      SheetHeader: ({ title, busy, onSave }: { title: string; busy?: boolean; onSave?: () => void }) => <><StackScreen options={{ title }} /><Bar left={[{ icon: 'xmark', label: onSave ? 'Cancel' : 'Close', onPress: closeSheet }]} right={onSave && [{ icon: 'checkmark', label: 'Save', main: true, disabled: busy, onPress: onSave }]} /></>,
    }),
  }
}

const s = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  gone: { display: 'none' },
  dim: { backgroundColor: '#00000055' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderCurve: 'continuous', overflow: 'hidden', paddingTop: 6 },
  bar: { height: ROW, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8 },
  side: { minWidth: 84, flexDirection: 'row', gap: 8 },
  end: { justifyContent: 'flex-end' },
  title: { flex: 1, textAlign: 'center' },
  button: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  faint: { opacity: 0.4 },
  search: { height: 40, borderRadius: 20, paddingHorizontal: 16, marginHorizontal: 14, marginBottom: 6, fontSize: 17 },
  tabs: { position: 'absolute', left: 14, right: 14, height: TABS - 6, borderRadius: 24, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row' },
  tint: { borderRadius: 24, borderCurve: 'continuous' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 10, fontWeight: '600' },
})
