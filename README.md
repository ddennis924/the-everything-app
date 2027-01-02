# Everything

One iPhone app that holds all your own apps. It is a native app built with React Native and Expo. Bucketwise is the first app in it, and the Builder makes the next ones with you. Bucketwise shows what each month cost, what you kept, and whether that is enough for your goals.

## Put it on your iPhone

Apple only lets a phone install apps signed by an Apple developer account, so you need the Apple Developer Program. You never need a computer: GitHub's cloud Macs build the app, and Apple's TestFlight app installs it. It does not go on the App Store.

1. Join the Apple Developer Program.
2. In App Store Connect, under **Users and Access**, then **Integrations**, make a team API key with the **Admin** role. Download its `.p8` file. Apple lets you download it once.
3. In this repository on GitHub, open **Settings**, then **Secrets and variables**, then **Actions**, and add four secrets:
   - `APPLE_TEAM_ID`: from Membership details at developer.apple.com
   - `ASC_KEY_ID` and `ASC_ISSUER_ID`: shown beside the API key
   - `ASC_KEY`: the full text of the `.p8` file
4. Register the bundle ID `app.everything.q7m4x2` at developer.apple.com, then make an app with it in App Store Connect. The name there must be unused by anyone else. Your phone shows "Everything" whatever you pick.
5. In **Actions**, choose **iPhone**, then **Run workflow**, and pick **testflight**.
6. In App Store Connect, under **TestFlight**, add yourself as an internal tester. Install the TestFlight app and open Everything from there.

A TestFlight build works for 90 days. Run step 5 again for a fresh one. Your data stays.

After that, new code can arrive by itself, without TestFlight. Make a free account at expo.dev, make an access token there, and add it as a fifth GitHub secret, `EXPO_TOKEN`. The **Update** workflow uses it. For a copy of this project, run `npx eas-cli init` once, so `app.json` names a project of your own. Only something new from the iPhone itself needs another TestFlight build.

## Bucketwise and Plaid

Add your Plaid client ID and secret inside the app, under **Accounts**. They are kept in the iPhone's Keychain and sent only to Plaid. This suits an app that only you use. If you ever share the app with other people, move Plaid to a server first.

Start with the Sandbox secret and sign in with `user_good` / `pass_good`. Plaid's free Trial plan covers up to 10 real connections in the US and Canada, and disconnecting one does not give the slot back. Canadian dollars are counted in US dollars, at the Bank of Canada's rate for each day (`rates.ts`).

- **Groups:** you set up the groups your costs go in: name, character, monthly amount and which kinds of spending belong (`core/groups.ts`). They are the characters at the pipe, and every expense goes in exactly one.
- **Where a payment came from:** each one shows its account, the bank's own text, the place, and why it is counted where it is. Tap an account to see everything in it.
- **Payments to sort:** whatever fits in no group by itself is asked about one at a time, right under net savings (`Sorter.tsx`). You tap who drank it. "Always" does the same for every payment with that name.
- **Goal buckets:** a short-term goal with an account of its own, such as a vacation (`isBucket` in `core/plan.ts`). The goal follows the balance, and the rest of the app looks past the account: moving money in or out isn't spending or income, but it does change what you kept that month. The account isn't in net savings. Months when you took money out, and the ones before, don't count toward what a normal month costs.
- **Not spending:** buying investments, moving savings, paying a card and moving money between your own accounts. `core/sort.ts` finds both sides of each transfer, so nothing counts twice.
- **The pipe:** the top of each month. Money in runs through a leaky pipe, your groups drink from the cracks, and what is left runs into the pool. The pool is your net savings: everything in your accounts less what you owe on cards, with loans left out. The rest of the page is under the water, down to the bottom of the pool. `pipeArt.ts` and `seaArt.ts` have the drawings, and `Pipe.tsx` and `Deep.tsx` move them, but only while they are on screen, and never in Low Power Mode or with Reduce Motion on. The rough ink stays inside the drawings: everything you read or tap is clean and native. `useSea` in `Deep.tsx` has Bucketwise's colors, handed out by `Look` in `src/kit/theme.ts`.
- **Needs your answer:** payments to people, unexplained deposits, and payments to a card you haven't connected. They stay out of the totals until you say what they were, and the app can remember your answer.
- **Taxes** cover 2026 and 2027: federal income tax, Social Security, Medicare, self-employment tax, and state income and payroll taxes for all states and DC, plus New York City.
- **Left out:** refundable credits, tax on investment sales, the alternative minimum tax, deductions for tips, overtime, seniors or childcare, working in a different state, married filing separately, and state itemized deductions. These are estimates, not tax advice.

## Ask

Every setting is data, so an AI can change it. Say what you want in **Ask**: the bar on the home screen, or the round button beside an app's tabs. You see what would be different, and nothing happens until you accept. Undo puts it back.

- **With the Claude app:** "Copy for Claude" copies your question, your setup and the changes the app understands. Copy Claude's answer and paste it back.
- **Inside the app:** add your own Claude API key in Ask settings. It stays in the Keychain. Claude works on the data on the phone, which is also what the server has a copy of. It can look up and add up single payments, unless you turn that off, in Ask settings or by asking, and search the web for facts from outside the app. If Claude's safety checks decline a question, Anthropic may answer it with another of its models.
- **By talking:** tap the sound wave and say it, pauses and all. Nothing goes until you press the arrow. Ums, restarts and what you took back are left out first, if the iPhone has Apple Intelligence. The Builder's glass bar then shows where it is: on its way, with Claude, and what Claude understood. Claude answers in text. The iPhone turns your voice into words by itself (`modules/ears`), so the sound never leaves it. The Builder has the same button.
- **In any text box:** the microphone above the keyboard types what you say, in every app here. Nothing is sent.
- **With a link:** `everything://ask?q=...` fills in a question. `everything://ask?do={"changes":[...]}` shows changes, and can't make them by itself.

Each app says what it is and which changes it allows (`src/apps/bucketwise/ai.ts`, listed in `src/apps/rules.ts`). Everything you can set on a screen can be asked for, and a test holds the two together. Keys, bank sign-ins, disconnecting and erasing stay by hand. `src/kit/actions.ts` checks every request, tries it on a copy and works out the differences from the data itself, so what you see never depends on what the AI says it did. None of that needs a phone, so a server can use the same rules.

## Your own server

Optional. The app works without one. With it, the Claude app can see and change your setup directly, and your data has a copy in Postgres.

1. Make a project at supabase.com. The free plan is enough.
2. Run `supabase/migrations/20261229000000_everything.sql` in its SQL editor.
3. Make an Edge Function called `everything`, and turn off its JWT check. The function checks its own keys. Its whole code can be one line, with the newest commit in place of `COMMIT`:

   ```ts
   import 'https://raw.githubusercontent.com/ddennis924/the-everything-app/COMMIT/supabase/functions/everything/index.ts'
   ```

   Use a full commit, never `main`, so the server only changes when you deploy it again.
4. In the app, open **Ask**, then its settings, then **Your server**. It gives you the key to save in Supabase as `EVERYTHING_KEY`, and then the address and key for Claude.

- **The phone stays in charge.** It sends a copy a few seconds after you change something. Changes from Claude wait in a list, and the phone makes them by the same rules the next time it opens, with an Undo.
- **On a new phone,** give the server the new phone's key and connect. An empty phone takes over the copy. If both have something, it asks which one to keep.
- **Two keys.** The phone's key reads and writes the copy. Claude's key opens only what `ai.ts` allows. There is no way in without one.
- **What stays on the phone:** your Plaid keys, bank sign-ins and Claude API key.
- `src/server/` has the code. After changing it, or any rule it shares, run `npm run server` and deploy the function again.

## Add an app

Everything is a wrapper. Each app in it is whole by itself, and only the lists in `src/apps/` say which ones are there.

1. Make `src/apps/<name>/` with an `app.json` (name, SF Symbol, color, first screen, bundle ID), an `ai.ts` (what an AI can see and change) and an `app.ts` that joins them with its saved data. Bucketwise shows how.
2. Put its screens in `src/app/<name>/`.
3. Add a line to `src/apps/index.ts` and one to `src/apps/rules.ts`. The home screen, Ask and the server take it from there.

An app imports only its own folders and `src/kit/`. The tests fail when it reaches further.

## One app on its own

Set `EXPO_PUBLIC_ONLY` to the app's folder and the same code builds that app alone, with its own name, bundle ID and links. It opens straight away, without the home screen, and keeps Ask and its own server page:

```
EXPO_PUBLIC_ONLY=bucketwise npx expo prebuild --platform ios
```

It keeps its own data, apart from Everything's. The iPhone workflow builds Everything. To send an app to TestFlight on its own, register its bundle ID, make it in App Store Connect, and give the workflow this setting and the app's name.

`src/kit/` has what every app shares: the big number, rows, forms and buttons (`ui.tsx`), colors (`theme.ts`), headers and sheets (`nav.tsx`), saved data (`store.ts`, `storage.ts`) and the Keychain (`secrets.ts`).

## Liquid Glass

The app uses Apple's own glass, not a copy of it. Bars, tabs, sheets, menus and switches are the real iOS controls, so iOS draws the glass and handles dark mode, Reduce Transparency and older iPhones. Glass appears on iOS 26 and later.

- **Top buttons:** `Bar`, `TabBar` and `SheetHeader`. The one main action gets the colored glass.
- **Short sheets:** `halfSheet`, with `<Screen onGlass>` inside it.
- **Menus and pickers:** `MenuButton` and `PickerRow`.
- **Big choices:** `GlassTile`, for a few buttons that float on a colored page.
- **Content stays quiet.** Apple's rule is that glass floats above content and never sits on other glass.
- **Touch:** `tick` and `done` in `src/kit/feel.ts` give a light tap when you choose or finish something.
- The app icon is `assets/everything.icon`, in layers so iOS can light it.

## Check it

```
npm run typecheck
npm test
```

The **simulator** option of the iPhone workflow builds the app, taps through it on a simulated iPhone, keeps pictures in light and dark mode, and measures how hard the app works while nobody touches it. It needs no Apple account. It builds the native part only when that changed, and skips what already passed today on the same app.

`tools/iphone.sh` starts a build, waits for it and collects the pictures. `tools/try-changes.sh` tries changes on a copy of an app's data. `CLAUDE.md` has the rest of what an agent needs to work here.

To add a tax year, add its federal figures to `FEDERAL` in `src/apps/bucketwise/core/tax.ts`, then run `tools/build_state_tax.py` and `tools/build_tax_cases.py`, which use [PolicyEngine US](https://policyengine.org).

## The Builder

Builder is an app in Everything that makes the others. You say what you want, it opens at once, and you change it by talking while you use it. The app has the whole screen. One glass bar on top of it says what Claude is doing, stops it, undoes the last change and opens the chat. An app you kept can be opened there again from inside it, on a copy of its data.

- Claude Code works on your own server, on your Claude plan (`builder/`). Each unfinished app has a copy of the code to itself, and every finished change is a version you can look at and go back to.
- The chat has what Claude's own app has: answers that come in as they are written, every step Claude took folded into one line, photos, a pen to draw on your app, on a picture or on an empty page, a plan before the work, and which Claude does it. The server says what it understands, so an older one simply shows less.
- Beside the app is a second tab, Pages. Claude draws there what it wants to show you before it builds anything: wireframes, ideas to choose from, or every screen the app has. You open a page, draw on it, talk about it, or have it built. They stay there, under what you asked for, and never go into the repository.
- The same conversation is in the Claude app, under Code, as "Builder:" with the app's name. What you say in one place shows up in the other. The app you used last is always there. Another one appears once you say something to it in the Builder.
- After each change the server sends that app's files to the phone. The phone reads them before it runs them (`src/apps/builder/check.ts`), and gives them only their own data and the things in `src/kit/toolbox.ts`. A version that fails is never left on the screen: the one before it stays, and Claude hears what went wrong.
- Bucketwise can be changed there too, on made-up data. The Builder never sees your accounts, and can't change what reaches your bank or your keys. Instead of Keep there is Test and keep: the change gets the whole iPhone test first, which takes an hour or more, and reaches your iPhone only if that passes. If it doesn't, Claude gets to hear why.
- Keep puts the app in this repository. The phone saves it on a branch of its own in a few seconds, with a key only the phone has, and then you can close Everything. GitHub does the checks and, if they pass, puts it on `main` and sends it like any other update. If they don't, Claude hears why once you open the Builder again. Keeping it again updates that same app. While you try changes in it, it is still there once, on the home screen and in the Builder.

- An app can show widgets on the Home Screen and the Lock Screen (`src/kit/widgets.ts`), also while it is unfinished. Hold the Home Screen, tap Edit, then Add Widget, then Everything. Then hold the widget and choose Edit Widget to say what it shows.
- An app can offer a part of itself to the others, such as a question to answer or a list to read (`src/kit/offers.tsx`). Ask for it in that app and keep it. Then another app can show it, and what you tap there counts in the app it is from. Bucketwise offers nothing.
- An app can use the camera, location, sound, reminders, contacts, the calendar, photos, files, Face ID, Health, Bluetooth, devices on your Wi-Fi, Apple Home, music, tags and alarms (`src/kit/toolbox.ts`, `src/kit/personal.ts` and `src/kit/reach.ts`). "What apps may use" in Ask settings lets iOS ask about all of it at once. iOS asks you the first time, once for all of Everything. For anything else, Claude gives you a link that starts a Claude Code session to add it.

What the check can't stop: an unfinished app that sends out what you type into that same app or let it see, such as your contacts or what another app offers, one that taps for you in another app's piece, one that asks for a password it shouldn't, one that is slow, and a mistake in the check itself. So don't type anything secret into an unfinished app.

To set up the server, run this on it. It ends with how to show the code for the Builder. If someone saw that code, `builder/renew.sh` replaces the key and the pass in it:

```
curl -fsSL https://raw.githubusercontent.com/ddennis924/the-everything-app/main/builder/setup.sh -o b.sh && bash b.sh
```
