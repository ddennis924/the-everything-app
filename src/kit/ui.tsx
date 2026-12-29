import { MenuView } from '@expo/ui/community/menu'
import SegmentedControl from '@expo/ui/community/segmented-control'
import { Host, Picker } from '@expo/ui'
import { isLiquidGlassAvailable } from 'expo-glass-effect'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { Children, isValidElement, useState, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, type ColorValue, type StyleProp, type TextInputProps, type TextStyle } from 'react-native'
import type { SFSymbol } from 'sf-symbols-typescript'
import { useColors, useDark, useHexColors } from './theme'

// The building blocks every app shares. They follow the iPhone's own Settings app: grouped rows on a plain page.
// Content stays solid. Glass belongs to what floats above it (bars, tabs, sheets, menus and switches), and iOS draws that.

export function Screen({
  children,
  onGlass,
  onRefresh,
}: {
  children: ReactNode
  /** For a `halfSheet`: lets its glass show through. */ onGlass?: boolean
  /** Runs when you pull the page down. */ onRefresh?: () => Promise<void>
}) {
  const c = useColors()
  const [refreshing, setRefreshing] = useState(false)
  const pull = async () => {
    setRefreshing(true)
    await onRefresh!().catch(() => {})
    setRefreshing(false)
  }
  return (
    <ScrollView
      style={{ backgroundColor: onGlass && isLiquidGlassAvailable() ? 'transparent' : c.page }}
      contentContainerStyle={s.screen}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh && <RefreshControl refreshing={refreshing} onRefresh={() => void pull()} />}
    >
      {children}
    </ScrollView>
  )
}

export function Body({ children, soft, small, bold, oneLine, style }: { children: ReactNode; soft?: boolean; small?: boolean; bold?: boolean; oneLine?: boolean; style?: StyleProp<TextStyle> }) {
  const c = useColors()
  return (
    <Text numberOfLines={oneLine ? 1 : undefined} style={[small ? s.small : s.body, { color: soft ? c.soft : c.ink }, bold && s.bold, style]}>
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
      {title && (
        <Text accessibilityRole="header" style={[s.sectionTitle, { color: c.ink }]}>
          {title}
        </Text>
      )}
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
  return <View style={[s.card, s.padded, { backgroundColor: c.card }]}>{children}</View>
}

interface RowProps {
  label: string
  hint?: string
  value?: string
  bold?: boolean
  onPress?: () => void
  /** Shows a tick, for lists where you choose one. */
  picked?: boolean
  children?: ReactNode
}
export function Row({ label, hint, value, bold, onPress, picked, children }: RowProps) {
  const c = useColors()
  const inside = (
    <>
      <View style={s.grow}>
        <Text style={[s.body, { color: c.ink }, bold && s.bold]}>{label}</Text>
        {hint ? <Text style={[s.small, { color: c.soft }]}>{hint}</Text> : null}
      </View>
      {value !== undefined && <Text style={[s.body, s.figures, { color: bold ? c.ink : c.soft }, bold && s.bold]}>{value}</Text>}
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
  const c = useColors()
  return (
    <View style={s.row}>
      <Text style={[s.body, { color: c.ink }]}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={c.faint} {...input} style={[s.body, s.input, { color: c.ink }]} />
    </View>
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
  signed?: boolean
  /** Wait until you finish typing before reporting the number. */
  late?: boolean
}
/** A number you type at the end of the row. Commas are fine. */
export function NumberRow({ label, hint, value, onChange, onClear, prefix = '', suffix, placeholder = '0', signed, late }: NumberRowProps) {
  const c = useColors()
  const [draft, setDraft] = useState<string | null>(null)
  const shown = !value ? (value === 0 && onClear ? '0' : '') : value.toLocaleString('en-US', { maximumFractionDigits: 2 })
  const text = draft ?? (shown && prefix + shown)
  const report = (t: string) => {
    const n = Number(t.replaceAll(',', ''))
    if (t === '' && onClear) onClear()
    else if (Number.isFinite(n)) onChange(n)
  }
  return (
    <View style={s.row}>
      <View style={s.grow}>
        <Text style={[s.body, { color: c.ink }]}>{label}</Text>
        {hint ? <Text style={[s.small, { color: c.soft }]}>{hint}</Text> : null}
      </View>
      <View style={s.number}>
        <TextInput
          accessibilityLabel={label}
          keyboardType={signed ? 'numbers-and-punctuation' : 'decimal-pad'}
          returnKeyType="done"
          selectTextOnFocus
          value={text}
          placeholder={prefix + placeholder}
          placeholderTextColor={placeholder === '0' ? c.faint : c.soft}
          style={[s.body, s.figures, s.numberInput, { color: c.ink }]}
          onFocus={() => setDraft(shown)}
          onChangeText={(raw) => {
            const t = raw.replace(/[−–—]/g, '-').replace('$', '')
            if (!(signed ? /^-?[\d,]*\.?\d*$/ : /^[\d,]*\.?\d*$/).test(t)) return
            setDraft(t)
            if (!late) report(t)
          }}
          onBlur={() => {
            if (late && draft !== null && draft !== shown) report(draft)
            setDraft(null)
          }}
        />
        {suffix && <Text style={[s.body, { color: c.soft }]}>{suffix}</Text>}
      </View>
    </View>
  )
}

/** The iPhone's pop-up menu for choosing one thing. */
export function PickerRow<T extends string | number>({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string
  hint?: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (v: T) => void
}) {
  const { tint } = useHexColors()
  return (
    <Row label={label} hint={hint}>
      <Host matchContents seedColor={tint} style={s.picker}>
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

export function TextButton({ label, onPress, bold }: { label: string; onPress: () => void; bold?: boolean }) {
  const c = useColors()
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={12} style={({ pressed }) => [s.textButton, pressed && { opacity: 0.5 }]}>
      <Text style={[s.body, { color: c.tint }, bold && s.bold]}>{label}</Text>
    </Pressable>
  )
}

export function Glyph({ name, size, color }: { name: Extract<SymbolViewProps['name'], string>; size: number; color: ColorValue }) {
  return (
    <SymbolView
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
  screen: { padding: 16, gap: 24, paddingBottom: 40 },
  section: { gap: 7 },
  sectionTitle: { fontSize: 17, lineHeight: 22, fontWeight: '600', paddingHorizontal: 16 },
  footer: { fontSize: 13, lineHeight: 18, paddingHorizontal: 16 },
  card: { borderRadius: 26, borderCurve: 'continuous', overflow: 'hidden' },
  padded: { padding: 18, gap: 14 },
  tight: { gap: 6, paddingVertical: 14 },
  line: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 11, paddingHorizontal: 16 },
  grow: { flex: 1, gap: 2 },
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
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
})
