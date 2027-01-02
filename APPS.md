# How an app plugs in

One folder, `src/apps/<name>/`, holds an app. The name is lowercase letters only, such as `plants`. Built this way, an app works in Everything, works alone, can be changed by asking, and can be opened in the builder and changed while you use it.

| File | What it is |
|---|---|
| `app.json` | Name, folder, SF Symbol, color, first screen (`/<name>`) and bundle ID (`app.<name>.q7m4x2`) |
| `core.ts` (or `core/`) | The app's data and its rules. No screens and nothing from the phone, so tests and the server can run it |
| `ai.ts` | `export const rules: AppRules<Data>`: what an AI sees, and every change it may make. See `src/kit/actions.ts` |
| `store.ts` | `export const store = saved<Data>('<name>', empty)` |
| `app.ts` | `export const <name> = { ...about, ...rules, store, apart, leaveOut, fresh, example, page: true } satisfies App<Data>` |
| `Page.tsx` | The app's screen, as the default export. It takes no props |
| `widgets.ts` | Only if it shows something on the Home Screen: `export const widgets: Widgets<Data>`, and `widgets` in `app.ts` |
| `offers.ts` | Only if other apps may use something of it: `export const offers: Offers<Data>`, and `offers` in `app.ts` |
| `front.ts` | What its tile on the home screen of Everything says: `export const front = (d: Data, at: Date): Front`, and `front` in `app.ts`. One short line, and only if it has one a `big` amount, a `badge` for what waits for you, or pictures. Without it, the tile has the name and the symbol |
| `<name>.test.ts` | Tests of the rules |

Two small files make it a screen, the same for every app:

```tsx
// src/app/<name>/index.tsx
import Page from '../../apps/<name>/Page'
import { AppBar } from '../../kit/nav'
export default () => <><Page /><AppBar /></>
```
```tsx
// src/app/<name>/_layout.tsx
export { AppLayout as default } from '../../kit/AppLayout'
export { Trouble as ErrorBoundary } from '../../kit/Trouble'
```

`AppBar` is the "All apps" button, Ask and, once the builder is set up, a button that opens this app there on a copy of its data. The builder has its own, so it stays out of `Page.tsx`. Then add one line to `src/apps/index.ts` and one to `src/apps/rules.ts`.

## Rules

- **Imports.** Its own folder, `src/kit/` (not `secrets`, `storage`, `updates` or what listens to you: `ears`, `listen`, `tidy`, `standin` and `Hearing`, `dictate`, or `doors`, which asks for permissions, or `onHome` and `widgetData`, which bring widgets to iOS, or `offering`, which only an app's `offers.ts` takes types from), and what `src/kit/toolbox.ts` lists. Nothing else. A test checks it.
- **`Page.tsx` is all the builder shows.** `page: true` in `app.ts` says so. Keep everything you see inside it. Open more pages with state, a `Modal`, or your own switch, not with `expo-router`. Bucketwise has many routes and is older than this rule. It has `trial` in its `app.json` instead: the builder shows its routes with a stand-in for `expo-router` (`src/apps/builder/Routes.tsx`), on made-up data from its `trial.ts`, and a change there gets the whole iPhone test before it is kept. `held` names the files the builder may not change, and `tour` its own parts of that test.
- **The page fills the whole screen,** under the buttons at the top and, in the builder, a glass bar at the bottom. `Screen` keeps its content clear of both. Without it, use `useSafeAreaInsets`.
- **What must survive a change goes in the store.** The builder swaps the code while the app is open. `useState` starts again, the store doesn't.
- **Data grows, never breaks.** An older version's data has to open in a newer one. `saved` fills in missing top-level fields from `empty`; the rest is yours to handle.
- **No knobs only a hand can turn.** Every setting has an action in `ai.ts`.
- **The repository is public.** The code is generic. What Dennis writes in it, such as the names of plants or a list of goals, is data on the phone and never in the code, tests or examples.
- **Storage** only through `saved`, with a key that is the app's folder name, or starts with it and a dot, such as `saved('feed.cache', …)`. That is how an app stays out of the others' data. A test checks it.
- **No back doors.** No `globalThis`, `eval`, `Function(`, `.constructor`, native modules, or names that start with an underscore. A draft with one is refused on the phone.
- **Your own things on the iPhone** come from `src/kit/personal.ts`: `people`, `plans` and `addPlan` (calendar), `todos`, `addTodo` and `finishTodo` (reminders), `latestPhotos`, `savePhoto`, `pickFile`, `shareFile` and `isItYou` (Face ID). `src/kit/reach.ts` has Health (`measured`, `newest`, `sleep`, `workouts`, `addMeasure`), Bluetooth (`devices`, `connect`), devices on the Wi-Fi (`onWifi`, `askDevice`), Apple Home (`atHomeNow`, `setThing`, `scenes`), `songs` and `play`, `readTag` and `writeTag`, and `setAlarm`. iOS asks the first time, and each gives null or false after a no. `mayUse` says where it stands without asking. What neither this nor `src/kit/toolbox.ts` has needs a TestFlight build first.
- **Talking works by itself.** Every `TextInput` gets a microphone above the keyboard (`src/kit/dictate.ts`), except for passwords and numbers. Don't make one.
- **Movement** stops off screen, in Low Power Mode and with Reduce Motion. Use `src/kit/Moving.tsx` for what repeats.
- **Anything from the internet** can be wrong, slow or missing. Show what you had, and say so.

## From outside the app, and reminders

Two optional parts of `app.ts`, both handled by `src/kit/outside.ts`. Neither needs a new TestFlight build.

- `takes: { skip, add }` lets the Shortcuts action "Send to an App" (`app-intents/SendToApp.swift`) pass on a title, such as who sent a message. It works while the app is closed. The wrapper then calls `add` and sets your store, so the app's data is still only written through its store. `skip` is a pattern for what to leave out, and iOS drops that before anything is kept.
- `remind: (data) => ({ hour, body, arrived })` gives one reminder a day, made again when your data changes. No `body` means no reminder. With `done`, it stays away on a day that is done already: say whether today is.

## On the Home Screen

An app can show widgets on the Home Screen and the Lock Screen. None of it needs a new TestFlight build. `src/kit/widgets.ts` has every piece you can use.

```ts
// src/apps/<name>/widgets.ts, and `widgets,` in app.ts
export const widgets: Widgets<Data> = {
  next: {
    name: 'Next to water',
    hours: [8],
    draw: (d, at, { size, w, h }) => size === 'circle' || size === 'wide' ? null : {
      says: 'Water the fern',
      tap: 'water',
      back: ['#eef6ea', '#14251a'],
      show: { column: [{ symbol: 'drop.fill', size: 28, color: '#2f8f5b' }, { space: true }, { text: nextOf(d, at), size: 20, weight: 'bold', font: 'rounded', lines: 2 }], align: 'start', w: 'full', h: 'full', pad: 16 },
    },
  },
}
```

- **It is a drawing, not a screen.** `draw` gives plain data, which iOS shows while the app is closed. Nothing in it moves, loads or scrolls.
- **It is drawn a week ahead,** at midnight and at the `hours` you name. So work everything out from `at`, never from the time now. It is drawn again when the app's data changes and when the app opens.
- **Small first.** One thing to see from a distance. Draw for `w` and `h`, which are the size of this iPhone's widget or a little less, and give null for a size it isn't made for. On the Lock Screen (`circle` and `wide`) iOS takes the colors away.
- **Use shapes, symbols and text.** For a map, a ring or dots, put `layers` on top of each other, each with `at` from the middle. `picture` takes a small PNG or JPEG, such as a face, no wider than 600 pixels.
- **A tap opens the app.** `useTap('<name>', (what) => …)` in `Page.tsx` hears the drawing's `tap`, so the page can open the right thing.
- **`says`** is what VoiceOver reads.
- **Anyone near the iPhone can see it.** Leave out what is private.
- To see it: hold the Home Screen, then Edit, Add Widget, Everything. Hold the widget and choose Edit Widget to say which one it shows. An unfinished app's widgets are in that list too, once it has been open in the builder.

## For other apps

An app can offer parts of itself that other apps place in their own screens. Nothing is open unless its `offers.ts` names it, and an app with `trial`, such as Bucketwise, offers nothing. None of it needs a new TestFlight build.

```ts
// src/apps/plants/offers.ts, and `offers,` in app.ts
import type { Offers } from '../../kit/offering'
import type { Data } from './core'

export const offers: Offers<Data> = {
  // A piece of screen. Thirsty.tsx is a component that takes PieceProps: `done` and `dark`.
  water: { about: 'The plants that need water today. Tap one to water it. Done once you tap "All watered".', show: () => (require('./Thirsty') as typeof import('./Thirsty')).default },
  // Plain data to read.
  thirsty: { about: '{ names: string[] }: the plants that need water today, driest first.', give: (d) => ({ names: thirsty(d) }) },
}
```
```tsx
// In another app
import { Piece, useGiven } from '../../kit/offers'

<Piece of="plants/water" done={() => next()}>
  <Text>What you see when Plants isn't there</Text>
</Piece>
const plants = useGiven<{ names: string[] }>('plants/thirsty') // null when it isn't there
```

- **A piece stays its own app's.** It shows and changes that app's real data, with that app's code, also inside an unfinished app. The app around it gives it a place, hears `done`, and can't restyle it. So make a piece plain: no background, no title, as wide as it gets and as tall as it needs, colors for `dark` and for light, and nothing fixed to the edges of the screen.
- **Data is a copy.** Reading never changes anything. Something that changes needs a piece, so that it happens by your own tap. Give as little as is useful.
- **No app needs another.** Always put something useful in its place, because the other app can be missing: this one is installed alone, or the other isn't kept yet. A piece that fails takes only itself away.
- **Names last.** Another app may use one, so keep its name and its meaning. A test fails when an app uses what isn't offered.
- **Write the folder and the name in full** where you use one, as above, so the test can read it.
- **Anyone in Everything can use it,** also an unfinished app. Offer nothing you wouldn't show there.
- An old version of an app you look at, a page Claude drew and Bucketwise in the Builder show what is in its place.

## When something fails

A failing screen shows `Trouble` in its own place, and the home screen and other apps go on. Loading is shared, so an app must not throw while its files load: read saved data with `saved`, and do nothing else outside a function. The tests load every app before it is sent.
