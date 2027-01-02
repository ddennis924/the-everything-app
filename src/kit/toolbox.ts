/**
 * What an app may import besides its own folder and `src/kit/`. A draft in the builder gets exactly these too, so
 * whatever works there also works in Everything. A new one needs a native part first, which takes a TestFlight build:
 * see "Something new from the iPhone" in CLAUDE.md. Contacts, the calendar, reminders, photos and Face ID are in `personal.ts`.
 */
export const TOOLBOX = [
  'react', 'react/jsx-runtime', 'react-native', 'react-native-gesture-handler', 'react-native-reanimated', 'react-native-safe-area-context', 'react-native-svg',
  '@shopify/react-native-skia', 'lottie-react-native', 'expo-audio', 'expo-camera', 'expo-clipboard', 'expo-crypto', 'expo-glass-effect', 'expo-haptics', 'expo-image', 'expo-image-picker',
  'expo-location', 'expo-notifications', 'expo-sensors', 'expo-symbols', 'expo-video', 'expo-web-browser',
] as const
/** Kit files that belong to the wrapper or open a door an app has no business with. */
export const NOT_FOR_APPS = ['secrets', 'storage', 'updates', 'ears', 'listen', 'standin', 'tidy', 'Hearing', 'onHome', 'widgetData', 'offering', 'remind']
