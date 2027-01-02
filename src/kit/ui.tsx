import { MenuView } from '@expo/ui/community/menu'
import SegmentedControl from '@expo/ui/community/segmented-control'
import { Host, Picker } from '@expo/ui'
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { KeyboardStickyView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { HeaderHeightContext, useIsFocused } from 'expo-router/react-navigation'
import { Children, createContext, isValidElement, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import { ActivityIndicator, Keyboard, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View, type ColorValue, type ScrollViewInstance, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native'
import type { SFSymbol } from 'sf-symbols-typescript'
import { Sight, type Band } from './sight'
import { createStore, useStore } from './store'
import { GLOW, inkOn, Look, SERIF, useColors, useDark, useHexColors } from './theme'

// The building blocks every app shares: a big quiet number, then plain rows on warm paper.
// Content stays quiet. Glass belongs to what floats above it (bars, tabs, sheets, menus and a few big choices), and iOS draws that.

/** The pages in view, the one on top last. A sheet leaves the page under it in view. */
const pages = createStore<object[]>([])
/** Whether a page makes room for the keyboard: only the one on top. On iOS 27, React Native otherwise also moves the pages under a
 *  sheet each time a number is typed in it, and doesn't move them all the way back. It never changes while the keyboard is up. */
function useKeyboardRoom() {
  const here = useIsFocused(), [me] = useState(() => ({})), all = useStore(pages), [on, setOn] = useState(true)
  useEffect(() => {
    if (!here) return
    pages.set((p) => [...p, me])
    return () => pages.set((p) => p.filter((x) => x !== me))
  }, [here, me])
  const want = here && !(all.includes(me) && all.at(-1) !== me)
  useEffect(() => {
    if (!Keyboard.isVisible?.()) return setOn(want)
    const sub = Keyboard.addListener('keyboardDidHide', () => setOn(want))
    return () => sub.remove()
  }, [want])
  return on
}

/** Whether what is around a page already makes room for the keyboard, as the builder does around an unfinished app. */
export const Held = createContext(false)

export function Screen({
  children,
  onGlass,
  onRefresh,
  color,
  holdFrom,
  foot,
  end,
  glow,
}: {
  children: ReactNode
  /** For a `halfSheet`: lets its glass show through. */ onGlass?: boolean
  /** Runs when you pull the page down. */ onRefresh?: () => Promise<void>
  /** What shows behind the page. */ color?: ColorValue
  /** Keeps what you're looking at in place when something above it grows or shrinks. Counts from this child on. */ holdFrom?: number
  /** Floats at the bottom, and rides on top of the keyboard. */ foot?: ReactNode
  /** Goes to the end of the page each time this changes, for a conversation. */ end?: string | number
  /** Soft light behind the page. */ glow?: boolean
}) {
  const c = useColors(), { sky, spots, look } = GLOW[useDark() ? 'dark' : 'light']
  const { height } = useWindowDimensions(), { bottom } = useSafeAreaInsets()
  const [refreshing, setRefreshing] = useState(false)
  const top = -(useContext(HeaderHeightContext) ?? 0)
  // A page rests below its bar. iOS tells where it is only once it moves.
  const [band] = useState(() => createStore<Band>({ from: top, to: height }))
  const room = useKeyboardRoom(), held = useContext(Held)
  const page = useRef<ScrollViewInstance>(null), size = useRef({ page: 0, window: 0 })
  // `scrollToOverflowEnabled` stops the keyboard from pushing the top of a page under its title bar: React Native forgets
  // the bar when it works out how far up a page can go. It then also leaves a gap when the keyboard closes, so that is closed here.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => {
      const end = Math.max(top, size.current.page - size.current.window)
      if (band.get().from > end + 1) page.current?.scrollTo({ y: end, animated: true })
    })
    return () => sub.remove()
  }, [band, top])
  const follow = useRef(false), first = useRef(end), [footSize, setFootSize] = useState(0)
  const toEnd = () => page.current?.scrollTo({ y: Math.max(top, size.current.page - size.current.window + Math.max(bottom, Keyboard.metrics?.()?.height ?? 0)), animated: true })
  useEffect(() => {
    if (first.current === end) return
    first.current = end
    // The new part has no size yet. It scrolls once it does.
    follow.current = true
  }, [end])
  const pull = async () => {
    setRefreshing(true)
    await onRefresh!().catch(() => {})
    setRefreshing(false)
  }
  const body = (
    <ScrollView
      ref={page}
      onLayout={(e) => (size.current.window = e.nativeEvent.layout.height)}
      onContentSizeChange={(_, height) => {
        size.current.page = height
        if (!follow.current) return
        follow.current = false
        toEnd()
      }}
      style={glow ? { backgroundColor: sky, backgroundImage: spots.map(([at, color]) => `radial-gradient(circle at ${at}, ${color} 0%, ${color}00 62%)`).join(', ') } : { backgroundColor: onGlass && isLiquidGlassAvailable() ? 'transparent' : (color ?? c.page) }}
      contentContainerStyle={[s.screen, held && { paddingBottom: bottom + 24, ...(Platform.OS === 'web' && { paddingTop: -top + 16 }) }, footSize > 0 && { paddingBottom: footSize + (held ? bottom : 0) + 24 }]}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets={room && !held}
      scrollToOverflowEnabled
      maintainVisibleContentPosition={holdFrom === undefined ? undefined : { minIndexForVisible: holdFrom }}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={100}
      onScroll={({ nativeEvent: { contentOffset: { y }, layoutMeasurement } }) => band.set(() => ({ from: y, to: y + layoutMeasurement.height }))}
      refreshControl={onRefresh && <RefreshControl refreshing={refreshing} onRefresh={() => void pull()} />}
    >
      <Sight.Provider value={band}>{children}</Sight.Provider>
    </ScrollView>
  )
  // No view around these: iOS leaves room for a large title only when the page is the very first view of its screen.
  const all = (
    <>
      {body}
      {foot && <KeyboardStickyView enabled={!held} offset={{ opened: bottom }} pointerEvents="box-none" style={[s.foot, { paddingBottom: bottom + 8 }]} onLayout={(e) => setFootSize(e.nativeEvent.layout.height - bottom)}>
        {foot}
      </KeyboardStickyView>}
    </>
  )
  return glow ? <Look.Provider value={look}>{all}</Look.Provider> : all
}

/** A piece of the iPhone's own glass that holds something you type in or tap. The same rule as below: never fade it. */
/** With a color, which is a plain code of six digits, it is glass of that color, and `inkOn` says what to write on it. */
export function GlassBox({ children, style, color }: { children: ReactNode; style?: StyleProp<ViewStyle>; color?: string }) {
  const c = useColors()
  if (!isLiquidGlassAvailable()) return <View style={[style, { backgroundColor: color ?? c.card }]}>{children}</View>
  if (!color) return <GlassView isInteractive style={style}>{children}</GlassView>
  // Light glass would wash the color out under white letters, so it is dark glass there, also by day.
  return <GlassView isInteractive colorScheme={inkOn(color) === '#ffffff' ? 'dark' : 'light'} tintColor={`${color}b3`} style={style}>{children}</GlassView>
}

export function Body({ children, soft, small, bold, oneLine, lines, style }: { children: ReactNode; soft?: boolean; small?: boolean; bold?: boolean; oneLine?: boolean; /** The most lines it takes. */ lines?: number; style?: StyleProp<TextStyle> }) {
  const c = useColors()
  return (
    <Text numberOfLines={oneLine ? 1 : lines} style={[small ? s.small : s.body, { color: soft ? c.soft : c.ink }, bold && s.bold, style]}>
      {children}
    </Text>
  )
}

/** The line that opens a screen with little else on it. */
export function Opening({ children }: { children: string }) {
  const c = useColors()
  return (
    <Text accessibilityRole="header" style={[s.opening, { color: c.ink }]}>
      {children}
    </Text>
  )
}

/** The one number a screen is about, on a soft wash of color. Everything else stays quiet. */
export function Hero({ label, value, bad, children }: { label: string; value: string; bad?: boolean; children?: ReactNode }) {
  const c = useColors()
  const { page, washA, washB } = useHexColors()
  const wash = `linear-gradient(to bottom, ${page}00 50%, ${page} 100%), linear-gradient(to right, ${washA}, ${washB})`
  return (
    <View style={s.hero}>
      <View pointerEvents="none" style={[s.wash, { backgroundImage: wash }]} />
      <Body soft>{label}</Body>
      <Text adjustsFontSizeToFit numberOfLines={1} style={[s.heroValue, { color: bad ? c.bad : c.ink }]}>
        {value}
      </Text>
      <View style={s.heroMore}>{children}</View>
    </View>
  )
}

export function Heading({ children }: { children: string }) {
  const c = useColors()
  return (
    <Text accessibilityRole="header" style={[s.sectionTitle, { color: c.ink }]}>
      {children}
    </Text>
  )
}

/** A group of rows with a hairline between them. */
export function Section({ title, footer, children }: { title?: string; footer?: ReactNode; children: ReactNode }) {
  const c = useColors()
  const rows = Children.toArray(children).filter(isValidElement)
  return (
    <View style={s.section}>
      {title && <Heading>{title}</Heading>}
      <View style={[s.card, { backgroundColor: c.card }]}>
        {rows.map((row, i) => (
          <View key={row.key}>
            {i > 0 && <View style={[s.line, { backgroundColor: c.line }]} />}
            {row}
          </View>
        ))}
      </View>
      {footer && <Text style={[s.footer, { color: c.soft }]}>{footer}</Text>}
    </View>
  )
}

export function Card({ children }: { children: ReactNode }) {
  const c = useColors()
  return (
    <View style={[s.card, s.padded, { backgroundColor: c.card }]}>
      {children}
    </View>
  )
}

interface RowProps {
  label: string
  hint?: string
  value?: string
  bold?: boolean
  onPress?: () => void
  /** Shows a tick, for lists where you choose one. */
  picked?: boolean
  /** A picture before the text. */
  lead?: ReactNode
  /** Never squeezes the text. What's beside it gets shorter instead. */
  whole?: boolean
  children?: ReactNode
}
export function Row({ label, hint, value, bold, onPress, picked, lead, whole, children }: RowProps) {
  const c = useColors()
  const inside = (
    <>
      {lead}
      <View style={[s.grow, value !== undefined && s.room, whole && s.whole]}>
        <Text style={[s.body, { color: c.ink }, bold && s.bold]}>{label}</Text>
        {hint ? <Text style={[s.small, { color: c.soft }]}>{hint}</Text> : null}
      </View>
      {value !== undefined && <Text style={[s.body, s.figures, s.value, { color: bold ? c.ink : c.soft }, bold && s.bold]}>{value}</Text>}
      {children}
      {picked && <Glyph name="checkmark" size={17} color={c.tint} />}
      {onPress && picked === undefined && <Glyph name="chevron.right" size={13} color={c.faint} />}
    </>
  )
  if (!onPress) return <View style={s.row}>{inside}</View>
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: picked }} onPress={onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: c.fill }]}>
      {inside}
    </Pressable>
  )
}

/** A row you can open, with a thin bar for how much of something is used. */
export function MeterRow({ label, hint, value, share, lead, onPress }: { label: string; hint: string; lead?: ReactNode; value: string; /** 1 is all of it. Null hides the bar. */ share: number | null; onPress?: () => void }) {
  const c = useColors()
  const over = share !== null && share > 1.005
  return (
    <Pressable disabled={!onPress} accessibilityRole={onPress && 'button'} onPress={onPress} style={({ pressed }) => [s.meterRow, pressed && { backgroundColor: c.fill }]}>
      {lead}
      <View style={s.meterText}>
        <View style={s.meterTop}>
          <Text style={[s.body, s.grow, { color: c.ink }]}>{label}</Text>
          <Text style={[s.body, s.figures, { color: c.ink }]}>{value}</Text>
        </View>
        {share !== null && <Meter share={share} color={over ? c.bad : c.meter} />}
        <Text style={[s.small, { color: over ? c.bad : c.soft }]}>{hint}</Text>
      </View>
    </Pressable>
  )
}

export function Meter({ share, color }: { share: number; color: ColorValue }) {
  const c = useColors()
  return (
    <View style={[s.meter, { backgroundColor: c.pale }]}>
      <View style={[s.meter, { width: `${Math.min(1, Math.max(0, share)) * 100}%`, backgroundColor: color }]} />
    </View>
  )
}

export function ActionRow({ label, onPress, danger, disabled, busy }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean; busy?: boolean }) {
  const c = useColors()
  return (
    <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: c.fill }]}>
      <Text style={[s.body, s.grow, { color: disabled || busy ? c.faint : danger ? c.bad : c.tint }]}>{label}</Text>
      {busy && <ActivityIndicator />}
    </Pressable>
  )
}

export function SwitchRow({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Row label={label} hint={hint}>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} />
    </Row>
  )
}

export function TextRow({ label, ...input }: { label: string } & TextInputProps) {
  const c = useColors(), box = useRef<ComponentRef<typeof TextInput>>(null)
  // A tap anywhere on the row starts typing.
  return (
    <Pressable accessible={false} onPress={() => box.current?.focus()} style={s.row}>
      <Text style={[s.body, { color: c.ink }]}>{label}</Text>
      <TextInput ref={box} accessibilityLabel={label} placeholderTextColor={c.faint} {...input} style={[s.body, s.input, { color: c.ink }]} />
    </Pressable>
  )
}

interface NumberRowProps {
  label: string
  hint?: string
  value: number | null
  onChange: (n: number) => void
  /** Called when the box is emptied. Without it, empty means 0. */
  onClear?: () => void
  prefix?: string
  suffix?: string
  placeholder?: string
  /** A picture before the text. */
  lead?: ReactNode
  /** Opens something when you tap the name. */
  onPress?: () => void
}
/**
 * A number you type at the end of the row. Commas are fine.
 * Tapping it selects the old number, so typing replaces it. Two things keep that true on an iPhone:
 * the text never changes on its own while you're in it, because iOS then drops the selection,
 * and the first tap goes to the row, because a tap on the box itself can put the cursor in the text instead.
 */
export function NumberRow({ label, hint, value, onChange, onClear, prefix = '', suffix, placeholder = '0', lead, onPress }: NumberRowProps) {
  const c = useColors()
  const [draft, setDraft] = useState<string | null>(null), [typing, setTyping] = useState(false)
  const box = useRef<ComponentRef<typeof TextInput>>(null)
  const shown = !value ? (value === 0 && onClear ? '0' : '') : value.toLocaleString('en-US', { maximumFractionDigits: 2 })
  const text = draft ?? (shown && prefix + shown)
  const report = (t: string) => {
    const n = Number(t.replace(/[$,]/g, ''))
    if (/^\$?$/.test(t) && onClear) onClear()
    else if (Number.isFinite(n)) onChange(n)
  }
  return (
    <Pressable accessible={false} onPress={() => box.current?.focus()} style={s.row}>
      <Pressable disabled={!onPress} accessible={!!onPress} accessibilityRole={onPress && 'button'} accessibilityLabel={onPress && `Edit ${label}`} onPress={onPress} style={({ pressed }) => [s.named, pressed && { opacity: 0.5 }]}>
        {lead}
        <View style={s.grow}>
          <Text style={[s.body, { color: c.ink }]}>{label}</Text>
          {hint ? <Text style={[s.small, { color: c.soft }]}>{hint}</Text> : null}
        </View>
      </Pressable>
      {/* Not collapsable: iOS would drop this view once it takes taps, which moves the box and closes its keyboard. */}
      <View collapsable={false} style={s.number} pointerEvents={typing ? 'auto' : 'none'}>
        <TextInput
          ref={box}
          accessibilityLabel={label}
          keyboardType="decimal-pad"
          returnKeyType="done"
          selectTextOnFocus
          value={text}
          placeholder={prefix + placeholder}
          placeholderTextColor={placeholder === '0' ? c.faint : c.soft}
          style={[s.body, s.figures, s.numberInput, { color: c.ink }]}
          onFocus={() => setTyping(true)}
          onChangeText={(t) => {
            if (!/^\$?[\d,]*\.?\d*$/.test(t)) return
            setDraft(t)
            report(t)
          }}
          onBlur={() => {
            setTyping(false)
            setDraft(null)
          }}
        />
        {suffix && <Text style={[s.body, { color: c.soft }]}>{suffix}</Text>}
      </View>
    </Pressable>
  )
}

/** The iPhone's pop-up menu for choosing one thing. */
export function PickerRow<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (v: T) => void
}) {
  const { tint } = useHexColors()
  return (
    <Row label={label} whole>
      <Host fitContents seedColor={tint} style={s.picker}>
        <Picker<T> accessibilityLabel={label} selectedValue={value} onValueChange={onChange}>
          {options.map(([v, text]) => (
            <Picker.Item key={v} value={v} label={text} />
          ))}
        </Picker>
      </Host>
    </Row>
  )
}

export function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  const dark = useDark()
  return (
    <SegmentedControl
      accessibilityLabel={label}
      values={options.map(([, text]) => text)}
      selectedIndex={options.findIndex(([v]) => v === value)}
      appearance={dark ? 'dark' : 'light'}
      onChange={(e) => onChange(options[e.nativeEvent.selectedSegmentIndex][0])}
      style={s.segments}
    />
  )
}

export function Notice({ children, warning, action, onPress }: { children: ReactNode; warning?: boolean; action?: string; onPress?: () => void }) {
  const c = useColors()
  return (
    <View accessibilityRole={warning ? 'alert' : undefined} style={[s.card, s.padded, s.tight, { backgroundColor: warning ? c.badBg : c.card }]}>
      <Text style={[s.small, { color: c.ink }]}>{children}</Text>
      {action && <TextButton label={action} onPress={onPress!} />}
    </View>
  )
}

export function TextButton({ label, onPress, bold, color }: { label: string; onPress: () => void; bold?: boolean; color?: ColorValue }) {
  const c = useColors()
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={12} style={({ pressed }) => [s.textButton, pressed && { opacity: 0.5 }]}>
      <Text style={[s.body, { color: color ?? c.tint }, bold && s.bold]}>{label}</Text>
    </Pressable>
  )
}

/**
 * A button made of the iPhone's own glass, for choices that float on a colored page. It bends and lights up under your finger.
 * Never fade it or anything around it: glass inside something see-through stops being drawn.
 */
export function GlassTile({ label, onPress, children, style, tint }: { label: string; onPress: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; /** Colors the glass itself, for the one main action. A background color would only show through it. */ tint?: string }) {
  const dark = useDark()
  if (isLiquidGlassAvailable()) {
    return (
      <GlassView isInteractive tintColor={tint} style={[s.tile, style]}>
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.inTile}>
          {children}
        </Pressable>
      </GlassView>
    )
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.tile, s.inTile, dark ? s.darkTile : s.lightTile, style, tint !== undefined && { backgroundColor: tint }, pressed && { transform: [{ scale: 0.96 }] }]}>
      {children}
    </Pressable>
  )
}

export function Glyph({ name, size, color }: { name: Extract<SymbolViewProps['name'], string>; size: number; color: ColorValue }) {
  return (
    <SymbolView
      // The words beside it say what it means. Otherwise VoiceOver reads out "Forward" after every row.
      accessibilityElementsHidden
      name={name}
      size={size}
      tintColor={color}
      fallback={<Text style={{ color, fontSize: size }}>{({ 'chevron.right': '›', checkmark: '✓', ellipsis: '⋯' } as Record<string, string>)[name] ?? '▦'}</Text>}
    />
  )
}

/** A "more" button that opens the iPhone's own glass menu. */
export function MenuButton({ label, items }: { label: string; items: { label: string; icon: SFSymbol; disabled?: boolean; danger?: boolean; onPress: () => void }[] }) {
  const c = useColors()
  return (
    <MenuView
      actions={items.map((i) => ({ id: i.label, title: i.label, image: i.icon, attributes: { disabled: i.disabled, destructive: i.danger } }))}
      onPressAction={(e) => items.find((i) => i.label === e.nativeEvent.event)?.onPress()}
    >
      <View accessible accessibilityRole="button" accessibilityLabel={label} style={s.more}>
        <Glyph name="ellipsis" size={20} color={c.soft} />
      </View>
    </MenuView>
  )
}

const s = StyleSheet.create({
  screen: { padding: 16, gap: 32, paddingBottom: 48 },
  foot: { position: 'absolute', left: 12, right: 12, bottom: 0 },
  opening: { fontFamily: SERIF, fontSize: 38, lineHeight: 44, letterSpacing: -0.8 },
  hero: { gap: 2, paddingTop: 8, paddingHorizontal: 4 },
  heroMore: { gap: 8 },
  // Reaches past the edges and up behind the glass bar, also when you pull the page down.
  wash: { position: 'absolute', left: -20, right: -20, top: -400, height: 720 },
  heroValue: { fontFamily: SERIF, fontSize: 60, lineHeight: 72, letterSpacing: -1.2, fontWeight: '400' },
  section: { gap: 10 },
  sectionTitle: { fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.2, paddingHorizontal: 4 },
  footer: { fontSize: 14, lineHeight: 19, paddingHorizontal: 4 },
  card: { borderRadius: 24, borderCurve: 'continuous', overflow: 'hidden' },
  padded: { padding: 18, gap: 14 },
  tight: { gap: 6, paddingVertical: 14 },
  line: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 11, paddingHorizontal: 16 },
  grow: { flex: 1, gap: 2 },
  // A long value goes on to a next line. It never pushes the label away or runs off the card.
  room: { minWidth: '35%' },
  value: { flexShrink: 1, textAlign: 'right' },
  whole: { flexBasis: 'auto', flexShrink: 0 },
  named: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  meterText: { flex: 1, gap: 7 },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 16 },
  meterTop: { flexDirection: 'row', gap: 12 },
  meter: { height: 6, borderRadius: 3 },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  small: { fontSize: 14, lineHeight: 19, fontWeight: '400' },
  bold: { fontWeight: '600' },
  figures: { fontVariant: ['tabular-nums'] },
  input: { flex: 1, minWidth: 60, textAlign: 'right', lineHeight: undefined, paddingVertical: 4 },
  number: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '55%', flexShrink: 0 },
  numberInput: { width: 118, textAlign: 'right', lineHeight: undefined, paddingVertical: 6, flexShrink: 1 },
  picker: { marginRight: -8 },
  segments: { height: 34 },
  textButton: { alignSelf: 'flex-start', paddingVertical: 4 },
  tile: { borderRadius: 24, borderCurve: 'continuous' },
  inTile: { alignItems: 'center', gap: 4, paddingTop: 10, paddingBottom: 11, paddingHorizontal: 6 },
  lightTile: { backgroundColor: 'rgba(255,255,255,0.5)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.75)' },
  darkTile: { backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
})
