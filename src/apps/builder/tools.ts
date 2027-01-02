import * as React from 'react'
import * as jsx from 'react/jsx-runtime'
import * as RN from 'react-native'
import { trials } from '../../kit/app'
import { createStore } from '../../kit/store'
import { savedIn } from '../../kit/saved'
import { draftOf } from '../../kit/widgetData'
import { lottie } from './lottie'
import { Overlay } from './Overlay'
import type { Tools } from './run'
import { placeFor, placeToLook } from './store'

// What a draft may import, and what it gets for it. Mostly the real thing, without the parts that reach beyond the draft.
// `src/kit/toolbox.ts` has the names. A test checks that this list and that one are the same.

type Any = Record<string, any>
const COPIED = [Symbol.for('react.memo'), Symbol.for('react.forward_ref')]
/** A component as an object of its own. If a draft finds a way to change it after all, the other apps still have the real one. */
const copy = (v: any): any => (typeof v === 'object' && v !== null && COPIED.includes(v.$$typeof) ? { ...v, ...(v.type && { type: copy(v.type) }) } : v)
const plain = (v: unknown): v is Any => typeof v === 'object' && v !== null && Object.getPrototypeOf(v) === Object.prototype && !('$$typeof' in v)
/** The same for a group of components, such as `Animated`. */
export const group = (v: any): any => (plain(v) ? Object.fromEntries(Object.keys(v).map((k) => [k, copy(v[k])])) : copy(v))
/** Lists and settings of the kit, such as the names of the months, can't be changed by anyone. */
function still(v: unknown): unknown {
  if (Array.isArray(v) || (plain(v) && !Object.values(v).some((x) => typeof x === 'function'))) for (const x of Object.values(Object.freeze(v) as object)) still(x)
  return v
}

/** A copy of a module, without some of it. Names that start with an underscore never get past the check anyway. */
function part(from: object, hide: readonly string[] = [], instead: Any = {}): Any {
  const m = from as Any, out: Any = {}
  for (const k of Object.keys(m)) if (!hide.includes(k) && k !== 'default' && !k.startsWith('_')) out[k] = copy(m[k])
  Object.assign(out, instead)
  out.default = m.__esModule && m.default && !hide.includes('default') ? group(m.default) : { ...out }
  Object.defineProperty(out, '__esModule', { value: true })
  return out
}
const only = (from: object, names: readonly string[], instead: Any = {}) => part(Object.fromEntries(names.map((n) => [n, (from as Any)[n]])), [], instead)

const NATIVE = [
  'AccessibilityInfo', 'ActivityIndicator', 'Alert', 'Animated', 'AppState', 'DynamicColorIOS', 'Easing', 'FlatList', 'Image', 'ImageBackground', 'InteractionManager', 'Keyboard', 'KeyboardAvoidingView', 'LayoutAnimation',
  'PanResponder', 'PixelRatio', 'Platform', 'PlatformColor', 'Pressable', 'RefreshControl', 'ScrollView', 'SectionList', 'Share', 'Switch', 'Text', 'TextInput', 'TouchableHighlight', 'TouchableOpacity', 'TouchableWithoutFeedback',
  'Vibration', 'View', 'VirtualizedList', 'useAnimatedValue', 'useColorScheme', 'useWindowDimensions',
] as const
const link = (url: unknown) => {
  const to = String(url)
  if (!/^(https|mailto|sms|tel|facetime|imessage|whatsapp|tg|sgnl|instagram|youtube|reddit):/i.test(to)) throw new Error('An app may not open that kind of link.')
  return to
}
const native = () => only(RN, NATIVE, {
  Animated: group(RN.Animated),
  Dimensions: { get: (of: 'window' | 'screen') => RN.Dimensions.get(of), addEventListener: (what: 'change', f: any) => RN.Dimensions.addEventListener(what, f) },
  Linking: { openURL: async (url: unknown) => RN.Linking.openURL(link(url)), canOpenURL: async (url: unknown) => RN.Linking.canOpenURL(link(url)) },
  Appearance: { getColorScheme: () => RN.Appearance.getColorScheme(), addChangeListener: (f: any) => RN.Appearance.addChangeListener(f) },
  StyleSheet: { create: RN.StyleSheet.create, flatten: RN.StyleSheet.flatten, compose: RN.StyleSheet.compose, absoluteFill: RN.StyleSheet.absoluteFill, hairlineWidth: RN.StyleSheet.hairlineWidth },
  // It would cover the chat, and could keep you from leaving.
  Modal: Overlay,
  StatusBar: () => null,
  SafeAreaView: RN.View,
})

/** Reminders of a draft carry its name, so it can't read or cancel anyone else's. */
const reminders = (folder: string) => {
  const N = require('expo-notifications') as typeof import('expo-notifications'), mark = `draft.${folder}.`
  return part({
    getPermissionsAsync: N.getPermissionsAsync,
    requestPermissionsAsync: N.requestPermissionsAsync,
    SchedulableTriggerInputTypes: N.SchedulableTriggerInputTypes,
    scheduleNotificationAsync: ({ identifier, content = {}, trigger }: Any) =>
      N.scheduleNotificationAsync({ identifier: mark + String(identifier ?? Math.random().toString(36).slice(2)), content: { title: content.title, subtitle: content.subtitle, body: content.body, sound: content.sound }, trigger }).then((id) => id.slice(mark.length)),
    cancelScheduledNotificationAsync: (id: unknown) => N.cancelScheduledNotificationAsync(mark + String(id)),
  })
}
const skia = () => {
  const S = require('@shopify/react-native-skia') as Any
  // Opening files by address is left out.
  return part(S, ['useData', 'useRawData', 'loadData', 'SkiaViewApi', 'Skia'], S.Skia ? { Skia: { ...S.Skia, Data: { fromBase64: (t: string) => S.Skia.Data.fromBase64(t), fromBytes: (b: Uint8Array) => S.Skia.Data.fromBytes(b) } } } : {})
}

/** As if no other app is there. */
const NONE = { Piece: ({ children = null }: { children?: React.ReactNode }) => children, useGiven: () => null }

/** Everything a draft may import. Each is only loaded when something asks for it. */
const list = (folder: string, look: boolean): Tools => ({
  'react': () => part(React),
  'react/jsx-runtime': () => part(jsx),
  'react-native': native,
  'react-native-gesture-handler': () => part(require('react-native-gesture-handler')),
  'react-native-reanimated': () => part(require('react-native-reanimated'), ['findNodeHandle', 'dispatchCommand', 'setNativeProps', 'getViewProp', 'createWorkletRuntime', 'enableLayoutAnimations', 'configureReanimatedLogger', 'addWhitelistedNativeProps', 'addWhitelistedUIProps', 'setDynamicFeatureFlag', 'getDynamicFeatureFlag', 'startScreenTransition', 'finishScreenTransition']),
  'react-native-safe-area-context': () => part(require('react-native-safe-area-context')),
  'react-native-svg': () => part(require('react-native-svg'), ['fetchText', 'SvgUri', 'SvgCssUri', 'SvgFromUri', 'LocalSvg', 'WithLocalSvg', 'loadLocalRawResource', 'getRawResource']),
  '@shopify/react-native-skia': skia,
  'lottie-react-native': () => part(lottie()),
  'expo-audio': () => part(require('expo-audio')),
  'expo-blur': () => part(require('expo-blur')),
  'expo-camera': () => part(require('expo-camera')),
  'expo-clipboard': () => part(require('expo-clipboard')),
  'expo-crypto': () => part(require('expo-crypto')),
  'expo-device': () => only(require('expo-device'), ['modelName', 'osVersion', 'DeviceType', 'deviceType', 'isDevice']),
  'expo-glass-effect': () => part(require('expo-glass-effect')),
  'expo-haptics': () => part(require('expo-haptics')),
  'expo-image': () => part(require('expo-image')),
  'expo-image-picker': () => part(require('expo-image-picker')),
  'expo-keep-awake': () => part(require('expo-keep-awake')),
  'expo-linear-gradient': () => part(require('expo-linear-gradient')),
  'expo-localization': () => part(require('expo-localization')),
  'expo-location': () => only(require('expo-location'), ['Accuracy', 'PermissionStatus', 'getCurrentPositionAsync', 'getLastKnownPositionAsync', 'watchPositionAsync', 'watchHeadingAsync', 'getHeadingAsync', 'geocodeAsync', 'reverseGeocodeAsync', 'getForegroundPermissionsAsync', 'requestForegroundPermissionsAsync', 'useForegroundPermissions', 'hasServicesEnabledAsync']),
  // You see and send both yourself. A file that goes along could be one of another app.
  'expo-mail-composer': () => only(require('expo-mail-composer'), ['isAvailableAsync', 'MailComposerStatus'], { composeAsync: (m: Any = {}) => (require('expo-mail-composer') as Any).composeAsync({ recipients: m.recipients, ccRecipients: m.ccRecipients, subject: m.subject, body: m.body }) }),
  'expo-maps': () => part(require('expo-maps')),
  'expo-mesh-gradient': () => part(require('expo-mesh-gradient')),
  'expo-network': () => part(require('expo-network')),
  'expo-notifications': () => reminders(folder),
  'expo-sensors': () => part(require('expo-sensors')),
  'expo-sms': () => only(require('expo-sms'), ['isAvailableAsync'], { sendSMSAsync: (to: unknown, text: unknown) => (require('expo-sms') as Any).sendSMSAsync(to, String(text)) }),
  'expo-speech': () => part(require('expo-speech')),
  'expo-symbols': () => part(require('expo-symbols')),
  'expo-video': () => part(require('expo-video')),
  'expo-web-browser': () => ({ openBrowserAsync: async (url: unknown) => { if (!/^https:\/\//i.test(String(url))) throw new Error('An app may only open https pages.'); return (require('expo-web-browser') as Any).openBrowserAsync(String(url)) } }),

  'kit/actions': () => part(require('../../kit/actions')),
  'kit/app': () => ({ alone: false, copied: createStore(false) }),
  // The builder has the bar of the screen. The same goes for sheets that are screens.
  'kit/bar': () => ({ Bar: () => null }),
  'kit/battery': () => part(require('../../kit/battery')),
  'kit/confirm': () => part(require('../../kit/confirm')),
  'kit/date': () => part(require('../../kit/date'), ['setZone']),
  'kit/feel': () => part(require('../../kit/feel')),
  'kit/Moving': () => part(require('../../kit/Moving')),
  'kit/moves': () => part(require('../../kit/moves')),
  'kit/personal': () => part(require('../../kit/personal')),
  'kit/reach': () => part(require('../../kit/reach')),
  'kit/nav': () => ({ TabStack: () => null, TabBar: () => null, AppBar: () => null, SheetHeader: () => null, openAsk() {}, closeSheet() {}, halfSheet: {} }),
  // What another app offers is that app's own, on its real data. An older version and a page Claude drew only show what is in its place.
  'kit/offers': () => (look ? NONE : only(require('../../kit/offers'), ['Piece', 'useGiven'])),
  'kit/outside': () => ({ mayRemind: createStore<boolean | null>(true), askToRemind: async () => true }),
  'kit/saved': () => ({ saved: savedIn(look ? placeToLook(folder) : placeFor(folder)) }),
  'kit/Sheet': () => part(require('../../kit/Sheet')),
  'kit/sight': () => part(require('../../kit/sight')),
  'kit/store': () => ({ createStore, useStore: (require('../../kit/store') as Any).useStore }),
  'kit/text': () => part(require('../../kit/text')),
  'kit/theme': () => part(require('../../kit/theme')),
  'kit/ui': () => part(require('../../kit/ui')),
  // An unfinished app hears only what was tapped on its own widgets, and not what was meant for the finished one.
  'kit/widgets': () => only(require('../../kit/widgets'), ['SIZES'], { useTap: (_: string, hear: (what: string) => void) => (require('../../kit/widgets') as Any).useTap(draftOf(folder), hear) }),
  'kit/useToday': () => part(require('../../kit/useToday')),
})

/**
 * What an app with many pages gets on top of that, such as Bucketwise. Its own code asks for the phone's storage and Keychain.
 * It gets a place of its own with made-up data, and a Keychain that is always empty.
 */
const many = (folder: string, look: boolean): Tools => {
  // One for all of them, because they share where you are.
  let made: ReturnType<typeof import('./Routes').routesFor> | undefined
  const routes = () => (made ??= (require('./Routes') as typeof import('./Routes')).routesFor(folder))
  return {
    ...Object.fromEntries((['builder/routes', 'expo-router', 'expo-router/react-navigation', 'expo-router/native-tabs', 'kit/bar', 'kit/nav'] as const).map((name) => [name, () => routes()[name]])),
    // It runs on made-up data, so nothing real goes in.
    'kit/offers': () => NONE,
    'kit/storage': () => ({ storage: look ? placeToLook(folder) : placeFor(folder) }),
    'kit/secrets': () => ({ secrets: { get: () => null, set: () => { throw new Error('Keys stay out of the Builder. Add them in the finished app.') }, remove: () => {} } }),
  }
}

const kept = new Map<string, Tools>()
/** `look` is for an older version you only look at: it gets tools of its own each time, and saves nothing. */
export function toolsFor(folder: string, look = false): Tools {
  const had = look ? undefined : kept.get(folder)
  if (had) return had
  const made = new Map<string, unknown>()
  const tools = Object.fromEntries(Object.entries({ ...list(folder, look), ...(trials.get()[folder] && many(folder, look)) }).map(([name, load]) => [name, () => {
    if (!made.has(name)) {
      const tool = load() as Any
      if (name.startsWith('kit/')) for (const k of Object.keys(tool)) if (k !== 'default') still(tool[k])
      made.set(name, tool)
    }
    return made.get(name)
  }]))
  if (!look) kept.set(folder, tools)
  return tools
}
