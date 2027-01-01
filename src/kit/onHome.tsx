import { Circle, HStack, Image, Rectangle, RoundedRectangle, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui'
import { accessibilityElement, accessibilityLabel, background, clipShape, containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, monospacedDigit, multilineTextAlignment, offset, opacity, padding, resizable, strokeBorder, widgetURL } from '@expo/ui/swift-ui/modifiers'
import { Directory, File } from 'expo-file-system'
import * as Linking from 'expo-linking'
import { createWidget, widgetsDirectory, type WidgetEnvironment } from 'expo-widgets'
import { useEffect } from 'react'
import { AppState, Dimensions } from 'react-native'
import type { App } from './app'
import { storage } from './storage'
import { createStore, type Store } from './store'
import { draftOf, frames, pictures, ready, together, type Moment, type Ready } from './widgetData'
import type { Paint, Piece, Widgets } from './widgets'

// Gives iOS what the apps show on the Home Screen. There is one widget, and you choose what it shows: hold it, then Edit Widget.
// iOS gets everything a week in advance, and again whenever an app's data changes.

/**
 * Draws a piece of an app. It runs on its own, in the widget and not in the app, so it can't use anything from around it:
 * only what is in it and what expo-widgets knows by name. It travels as text, so an update can change it without a new TestFlight build.
 */
function AppWidget({ json }: { json?: string }, env: WidgetEnvironment<{ show?: string }>) {
  'widget'
  const dark = env.colorScheme === 'dark'
  const all = json ? (JSON.parse(json) as Moment['all']) : {}
  const size = ({ systemSmall: 'small', systemMedium: 'medium', systemLarge: 'large', accessoryCircular: 'circle', accessoryRectangular: 'wide' } as const)[env.widgetFamily as 'systemSmall'] ?? 'small'
  const wanted = env.configuration?.show
  // Until you choose, it shows the first one there is.
  const mine = all[wanted && wanted !== 'Choose' ? wanted : Object.keys(all)[0]]
  const look = mine?.looks[size]
  const paint = (p: Paint): string => (typeof p === 'string' ? p : p[dark ? 1 : 0])
  const ink = dark ? '#f6f2ed' : '#2b2928'
  const across = { start: 'leading', center: 'center', end: 'trailing' } as const, down = { start: 'top', center: 'center', end: 'bottom' } as const
  const place = (p: Piece) => {
    const wide = p.w === 'full', high = p.h === 'full', side = 'column' in p ? across[p.align ?? 'center'] : 'row' in p ? down[p.align ?? 'center'] : 'center'
    return [
      ...(p.pad !== undefined ? [padding({ all: p.pad })] : []),
      ...(typeof p.w === 'number' || typeof p.h === 'number' ? [frame({ ...(typeof p.w === 'number' && { width: p.w }), ...(typeof p.h === 'number' && { height: p.h }), alignment: side })] : []),
      ...(wide || high ? [frame({ ...(wide && { maxWidth: Infinity }), ...(high && { maxHeight: Infinity }), alignment: side })] : []),
      ...(p.fill ? [background(paint(p.fill))] : []),
      ...(p.round ? [clipShape('roundedRectangle', p.round)] : []),
      ...(p.see !== undefined ? [opacity(p.see)] : []),
      ...(p.at ? [offset({ x: p.at[0], y: p.at[1] })] : []),
    ]
  }
  const draw = (p: Piece, key: number): React.JSX.Element => {
    if ('text' in p) return (
      <Text key={key} modifiers={[font({ size: p.size ?? 15, weight: p.weight ?? 'regular', design: p.font ?? 'default' }), monospacedDigit(), foregroundStyle(paint(p.color ?? ink)), lineLimit(p.lines ?? 1), minimumScaleFactor(0.7), ...((p.lines ?? 1) > 1 ? [multilineTextAlignment('leading')] : []), ...place(p)]}>{p.text}</Text>
    )
    if ('symbol' in p) return <Image key={key} systemName={p.symbol} modifiers={[font({ size: p.size ?? 17 }), foregroundStyle(paint(p.color ?? ink)), ...place(p)]} />
    if ('picture' in p) return <Image key={key} uiImage={p.picture} modifiers={[resizable(), ...place(p)]} />
    if ('shape' in p) {
      const { round, ...rest } = p, line = p.line ? [foregroundStyle('#00000000'), ...place(rest), strokeBorder({ content: paint(p.color), style: { lineWidth: p.line }, shape: p.shape === 'circle' ? 'circle' : 'roundedRectangle', cornerRadius: round ?? 0 })] : null
      // The outline has to move along, so it is drawn before the shape is put in its place.
      const still = line && p.at ? [foregroundStyle('#00000000'), ...place({ ...rest, at: undefined }), line[line.length - 1], offset({ x: p.at[0], y: p.at[1] })] : line
      const modifiers = still ?? [foregroundStyle(paint(p.color)), ...place(rest)]
      return p.shape === 'circle' ? <Circle key={key} modifiers={modifiers} /> : round ? <RoundedRectangle key={key} cornerRadius={round} modifiers={modifiers} /> : <Rectangle key={key} modifiers={modifiers} />
    }
    if ('row' in p) return <HStack key={key} spacing={p.gap ?? 0} alignment={down[p.align ?? 'center']} modifiers={place(p)}>{p.row.map(draw)}</HStack>
    if ('column' in p) return <VStack key={key} spacing={p.gap ?? 0} alignment={across[p.align ?? 'center']} modifiers={place(p)}>{p.column.map(draw)}</VStack>
    if ('layers' in p) return <ZStack key={key} modifiers={place(p)}>{p.layers.map(draw)}</ZStack>
    return <Spacer key={key} />
  }
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity })
  if (!look) {
    const says = mine ? 'Not made for this size' : Object.keys(all).length ? 'Hold, then Edit Widget' : 'None of your apps has a widget yet'
    return (
      <ZStack modifiers={[fill, containerBackground(dark ? '#211e1d' : '#ffffff', 'widget'), accessibilityElement('ignore'), accessibilityLabel(says)]}>
        <Text modifiers={[font({ size: 13, weight: 'medium', design: 'rounded' }), foregroundStyle(dark ? '#aaa39d' : '#66615d'), multilineTextAlignment('center'), padding({ all: 14 })]}>{says}</Text>
      </ZStack>
    )
  }
  return (
    <ZStack modifiers={[fill, containerBackground(paint(look.back ?? ['#ffffff', '#211e1d']), 'widget'), widgetURL(look.tap ? `${mine.link}&tap=${encodeURIComponent(look.tap)}` : mine.link), accessibilityElement('ignore'), accessibilityLabel(look.says)]}>
      {draw(look.show, 0)}
    </ZStack>
  )
}

let made: ReturnType<typeof createWidget<{ json: string }, { show: string }>> | null = null
/** Made when it is first needed, so that a phone whose app can't do this yet still opens. */
const widget = () => (made ??= createWidget<{ json: string }, { show: string }>('AppWidget', AppWidget))
const sizes = () => { const { width, height } = Dimensions.get('screen'); return frames(Math.min(width, height)) }

/** The widgets of unfinished apps. They are only drawn while the app is open in the builder, so what they showed last is kept. */
const drafts: Store<Record<string, Ready[]>> = createStore(
  (() => { try { return JSON.parse(storage.get('widgets.drafts') || '{}') as Record<string, Ready[]> } catch { return {} } })(),
  (d) => storage.set('widgets.drafts', JSON.stringify(d)),
)
const linkOf = (app: string) => () => Linking.createURL('/widget', { queryParams: { app } })

/** Puts a picture where the widget can read it. The name follows from what is in it, so the same one is written once. */
function keep(data: string, used: Set<string>): string {
  if (!data.startsWith('data:')) { used.add(data.split('/').pop()!); return data }
  let a = 5381, b = 52711
  for (let i = 0; i < data.length; i++) { const c = data.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c }
  const name = `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${data.length.toString(36)}.${data.startsWith('data:image/png') ? 'png' : 'jpg'}`
  const file = new File(new Directory(widgetsDirectory!), name)
  if (!file.exists) file.writeSync(data.slice(data.indexOf(',') + 1), { encoding: 'base64' })
  used.add(name)
  return file.uri
}
const filed = (all: Ready[], used: Set<string>): Ready[] => all.map((r) => ({ ...r, at: r.at.map((a) => ({ ...a, looks: Object.fromEntries(Object.entries(a.looks).map(([size, d]) => [size, pictures(d, (p) => keep(p, used))])) })) }))

let last = ''
/** Hands everything to iOS, if it is different from last time. */
function tell(apps: App[]) {
  if (!widgetsDirectory) return
  const used = new Set<string>()
  const mine = apps.filter((a) => a.widgets).flatMap((a) => ready({ app: a.folder, name: a.name, widgets: a.widgets!, data: a.store.get(), link: linkOf(a.folder) }, sizes(), (e) => console.warn(e)))
  const all = [...filed(mine, used), ...filed(Object.values(drafts.get()).flat(), used)]
  const now = JSON.stringify(all.map((r) => [r.id, r.app, r.name, r.at.map((a, i) => [i ? a.time : 0, a.looks])]))
  if (now === last) return
  widget().updateTimeline(together(all).map((m) => ({ date: new Date(m.time), props: { json: JSON.stringify(m.all) } })))
  widget().setConfigurationParameterEnum('show', all.length ? all.map((r) => ({ name: r.app, value: r.id, subtitle: r.name })) : undefined)
  last = now
  for (const f of new Directory(widgetsDirectory).list()) if (f instanceof File && !used.has(f.name)) f.delete()
}

/** Keeps the Home Screen up to date. The wrapper calls it once. */
export function useWidgets(apps: App[]) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const now = () => { clearTimeout(timer); timer = undefined; try { tell(apps) } catch (e) { console.warn(e) } }
    // Once things are quiet, because a finger on a screen can change an app's data many times a second.
    const soon = () => { clearTimeout(timer); timer = setTimeout(now, 1000) }
    soon()
    const stops = [drafts.subscribe(soon), ...apps.filter((a) => a.widgets).map((a) => a.store.subscribe(soon))]
    // Leaving the app is when you see the widget. Coming back may be days later.
    const moved = AppState.addEventListener('change', (state) => { if (state === 'active') soon(); else if (state === 'background') now() })
    return () => { clearTimeout(timer); moved.remove(); for (const stop of stops) stop() }
  }, [apps])
}

/** Puts an unfinished app's widgets on the Home Screen too, under its name. Throws when one can't be drawn. */
export function showDraft(folder: string, name: string, widgets: Widgets, data: unknown) {
  const app = draftOf(folder), all = ready({ app, name: `${name}, unfinished`, widgets, data, link: linkOf(app) }, sizes(), (e) => { throw e })
  drafts.set((d) => ({ ...d, [folder]: filed(all, new Set()) }))
}
export const hideDraft = (folder: string) => drafts.set(({ [folder]: gone, ...rest }) => (gone ? rest : drafts.get()))
