# Everything: guide for agents

One native iPhone app that holds all of its owner's personal apps. Bucketwise, a money app, is the first. The owner is the only user and has no computer: they read, decide and install on an iPhone. `README.md` explains the product and the server. This file says how to work here.

The owner also has a private handoff page with the live setup, project addresses and open tasks. If you weren't given it, ask for it before you touch live data.

@AGENTS.md

`AGENTS.md` is Expo's general guide. Where the two differ, this file wins. In particular, builds run on GitHub, not on Expo's service, which only passes on updates, and there is no Mac or simulator in a cloud session, so `dev` and `smoke` don't work there.

## This repository is public

- Never commit keys, passwords, `.env` files, `.p8` files, a server's address, or anything from the owner's bank data, spreadsheets, salary or plans. That includes tests, example data, comments and commit messages.
- Example data is made up, and starter groups are generic.
- Keep copies of live data outside this folder.
- Never ask for a secret in chat. Plaid and Claude keys are typed into the app, Apple's keys go in GitHub secrets, and the server's key goes in Supabase secrets.

## The two core rules

1. **Every app can stand alone.** Everything is only a wrapper: the home screen, Ask and the server. An app imports its own folders and `src/kit/`, never the wrapper or another app, and the wrapper never names one app outside `src/apps/index.ts` and `src/apps/rules.ts`. `src/apps/apps.test.ts` checks this.
2. **The owner never has to turn a knob.** Everything a screen can set, an AI can set too, by the same rules, and the owner sees it before or after with an Undo. A new setting isn't finished until Ask can change it: the test "lets you ask for every setting there is" doesn't compile until it is listed. Building the app through AI as well is where this is going.

What stays by hand, on purpose: keys and passwords, bank sign-ins, disconnecting, and erasing. Whether Claude may look up single payments can be asked for in the app, but not through the server.

## What the app has to be

- **Simple.** No setting without a real need, and nothing built for one narrow case. If a choice can be worked out, work it out.
- **Trustworthy.** Every number can be traced: where a payment came from, why it counts where it does. What the app can't place becomes a question, never a guess.
- **Native.** Real iOS controls and Apple's own Liquid Glass. No web views.
- **Quiet on battery.** Nothing moves off screen, in Low Power Mode or with Reduce Motion on. Repeating movement goes through `modules/moving`, so iOS runs it and JavaScript sleeps.
- **Plain words.** Short everyday sentences in the interface. No hype, no jargon, no em dashes.
- **Data first.** Every setting is plain data, and every change is a named action in an app's `ai.ts`.

The hand-drawn ink style belongs only in the drawing at the top of a month. Everything you read or tap is clean and native. Drawings are original: no copied characters and no likeness of a real person.

## Liquid Glass

- Glass floats above content. Never put glass on glass.
- Never fade a glass view or anything it sits in, because the glass disappears. Move it or scale it.
- Glass needs color behind it to look like glass. That is what `GLOW` in `src/kit/theme.ts` is for.
- The scroll view has to be the very first view of a screen, with no view around it. Otherwise iOS doesn't connect the bars to it, and a large title covers what is under it.
- Glass that is already on the screen doesn't take a new width. Give the size to a plain view around it, with a `key` that changes along.
- iOS merges plain wrapper views. One whose `pointerEvents` changes needs `collapsable={false}`.
- Use what `src/kit/` has before making something new.

## Where things go

- `src/app/`: screens only. `src/apps/<name>/`: everything else about one app. `src/kit/`: what apps share.
- `src/apps/index.ts`: the apps in this build. `src/apps/rules.ts`: the same list for the server and the tools, with nothing from the phone in it.
- `src/apps/<name>/app.ts`: all the wrapper knows about an app. `app.json` beside it has its name, icon, color and bundle ID.
- `src/apps/bucketwise/core/`: money rules with no screens in them, so tests and the server can run them.
- `src/apps/bucketwise/ai.ts`: what an AI can see, and every change it may make.
- `src/kit/personal.ts`: contacts, calendar, reminders, photos, files and Face ID, for any app. `src/kit/reach.ts`: Health, Bluetooth, the Wi-Fi, Apple Home, music, tags and alarms. `modules/reach` is its native half.
- `src/kit/doors.ts`: every permission, whether iOS asked for it, and asking. The page `src/app/ask/allowed.tsx` asks for all of them. iOS shows a switch in Settings only after it asked.
- `src/kit/dictate.ts`: a microphone above the keyboard in every text box. `BarModule.swift` in `modules/ears` is its native half. A screen with a microphone of its own puts `testID="own-ear"` on its text box.
- `src/kit/listen.ts`: talking instead of typing, for any chat. `modules/ears` is its native half, with Apple's speech model, which a simulated iPhone doesn't have. So the tour hears `standin.ts`, and real listening has to be tried on the owner's iPhone.
- `src/apps/<name>/front.ts`: what an app's tile on the home screen says, as plain data. The home screen draws every tile by the same rules, as glass in the app's own color (`GlassBox` with `color`).
- `app-intents/`: the Shortcuts action every app can use. `src/kit/outside.ts` is its other half, and makes the reminders.
- `src/kit/widgets.ts`: what an app can show on the Home Screen and the Lock Screen, as plain data (`APPS.md` says how). `widgetData.ts` checks a drawing and works out a week in advance, and `onHome.tsx` hands it to iOS through `expo-widgets`. There is one native widget, `AppWidget` in `app.json`, and you choose in Edit Widget what it shows. So a new widget, and also a new kind of piece in `onHome.tsx`, goes out as an update. Another size, or a button in Control Center, is native and needs TestFlight.
- `src/kit/offers.tsx`: what an app uses of another one (`APPS.md` says how, under "For other apps"). An app names what it offers in its `offers.ts`, and the wrapper passes it on through `offering.ts`, so no app imports another. One with `trial` offers nothing, and a test holds that. An app that isn't kept yet can use what others offer, and can't offer anything itself.
- `src/app/+native-intent.tsx`: where a tapped widget goes.
- `src/kit/actions.ts`: checks a change, tries it on a copy, lists what differs, makes it and undoes it.
- `src/apps/builder/`: makes and changes apps by talking, with the app on the screen. `check.ts` reads every draft before `run.ts` runs it, and `tools.ts` is all a draft can reach. Be careful there: these are what keep a draft away from the bank data.
- `src/apps/builder/Pages.tsx`: the Pages tab beside the app, with what Claude draws to show something. Each page is a file in the app's `pages/` on the builder's server, runs by the same checks as a draft, and stays out of this repository. `packPages` in `builder/pack.cjs` keeps each page as it was drawn, also when the app moves on.
- An app with `trial` in its `app.json`, such as Bucketwise, opens in the builder on made-up data only (`trial.ts`), never on a copy of the real data. A draft of it gets a store of its own and a Keychain that is always empty. What reaches a bank or a key is in `held` there, and can't be changed from the builder: the server, the phone (`allowedInTrial`) and `tools/trial.sh` each check that. Keeping it puts it on the branch `trial/<app>`, where `.github/workflows/trial.yml` runs the whole tour, and only then puts it on `main` and sends it. A new file there that touches keys or the bank belongs in `held`.
- A kept app can be changed here too, while the Builder has changes of its own. `bring` in `builder/server.mjs` adds what changed on `main` to the Builder's copy when the app is opened or kept, so a Keep can't undo it. When both changed the same lines, the Builder's Claude brings them together. An app that was never kept is only on the Builder's server. This works once that server runs this code, which takes up to an hour after a push while nobody uses it.
- Keep has to work while Everything is closed, so the phone only saves: `github.ts` puts the app on the branch `keep/<app>`, and `.github/workflows/keep.yml` with `tools/keep.sh` checks it, puts it on `main` and sends it. The phone remembers what it was keeping (`testing` in `store.ts`), goes on with it when the Builder opens, and tells the server how it went. Each app has one such branch, so choosing Keep twice never saves twice. The server runs the checks itself only for an older phone, which puts an app on `main` directly.
- `src/apps/builder/Routes.tsx` stands in for `expo-router` in such a draft. If a page of Bucketwise starts to use something else of it, add that there. The part `95-many` of the tour opens it, with a draft the workflow packs for each run.
- What the phone and the builder's server say to each other may only grow. Either can be the older one, so the server names what it understands (`CAN` in `builder/server.mjs`) and the phone shows only that. The other way round, the phone says `sees` with each message once it can show pages, and only then does Claude draw any.
- `builder/`: the other half, on the owner's own server. Claude works there on one app's folder, and it has no key to this repository. Only the phone can keep an app (`github.ts`). Try it with `node tools/try-builder.mjs` (`--many` and `--apps` are its two halves, for side by side), or `--stay` and `npx expo start --web`.
- `.maestro/drafts.json` and `.maestro/pages.json` are made by `node tools/record-drafts.mjs`. Run it again when `builder/pack.cjs` changes.
- `src/ask/`: the chat, the Claude API calls, the wrapper's own settings (`own.ts`) and the phone's side of the server. `src/server/`: the server.
- `supabase/functions/everything/index.ts` is made by `npm run server`. Never edit it by hand.
- `ios/` is made for each build. Change `app.json` or a module instead.

## Before every commit

```
npm run typecheck && npm test && npm run server
```

Commit the packed server if it changed: it holds the apps' rules too, and GitHub fails the check when it is out of date. Work goes straight to `main`, with no pull request unless the owner asks. Run `git fetch --unshallow` before a merge or rebase.

## Building

```
tools/iphone.sh simulator            # taps through the app, in light and dark
tools/iphone.sh testflight           # sends it to the owner's phone
tools/iphone.sh simulator macos-latest my-branch 90-builder     # tries one part only, in light
```

A simulator run does only what is left to do, and works that out by itself:

- The native part is built again only when packages, `app.json`, `app.config.ts`, `assets/`, `modules/`, `.github/native/` or anything else in Expo's fingerprint changed. Everything else in the app takes a minute.
- Light and dark run at the same time, on a Mac each. When only one of them gets a Mac, that one does the other look too, after its own has passed.
- **Try a new or changed part alone first**, on your branch, until it passes. That takes one Mac for about ten minutes. The whole test takes two Macs for half an hour, and stops at the same mistake.
- A part of the tour that passed today on the same app, with the same steps, isn't run again. So after fixing a step in one part, start a new run: it runs that part alone. After a change to the app, every part runs.
- A run passes only when every part has passed on that exact app, in light and dark. The job `passed` says so, and that is what TestFlight needs. A look without a Mac shows as cancelled, and that is fine when `passed` is green.
- If one part needs what another did, its file says so: `# Needs: 2-sort`. If it uses a file of its own, too: `# Uses: .maestro/drafts.json`.
- How hard the app works at rest is measured after a tour passed, once for each version of the app. It is a run of its own, so nothing waits for it. It ends up in `rest/rest.txt` on the `pictures` branch.
- A new simulator run stops an older one on the same branch and kind of Mac.

And:

- Add `macos-latest` when no Mac with Xcode 27 is free. Apple requires Xcode 27 from April 2027.
- Look for a run in progress first, and run the script in the background: it can take most of an hour, and longer when no Mac is free.
- Look at the pictures yourself. A passing tour can still show an ugly page.
- **Never send a version to TestFlight before its simulator tour passes.** One sent early had fields you couldn't type amounts in.
- The tour's phone has Reduce Motion on, so it can't show how something moves. After a change to a movement, run the part `film` (the builder), `film-month` or `film-sort` (Bucketwise) too, and look at the film of that name in `light/` frame by frame. The file of the same name in `.maestro/` says what is filmed.
- A widget on the Home Screen is tried by the part `widget` (`.maestro/widget.sh`), which isn't in the tour. Run it after a change to `onHome.tsx`, `widgetData.ts` or the native widget.
- A step that fails in the tour is often about timing. Look at its picture before you change the app.
- A browser is good for a quick look with `npx expo start --web`. It doesn't show glass, haptics or real keyboards.

## Something new from the iPhone

The Builder can't add native code, a permission or an entitlement. When an app needs one, the Builder's Claude gives the owner a link that starts a session here, or the owner asks you. Then:

1. Look for an official Expo package first. Anything else is read before it goes in, because it can reach the bank data.
2. Install it, and put its plugin in `app.json` with a permission text in plain words that fits every app. `expo-secure-store` has the Face ID text too, and would take it out again.
3. Personal things, such as contacts, get small functions in `src/kit/personal.ts` that give plain data and can't delete anything. A package with nothing personal goes in `src/kit/toolbox.ts` and in the list in `src/apps/builder/tools.ts`. Say in the rules in `builder/agent.mjs` that it is there. A new permission also goes in `src/kit/doors.ts`.
   These are in the app already, without anything that uses them yet, so they need only an update: push messages, location and tasks in the background (`expo-task-manager`, `expo-background-task`), sound in the background, Live Activities, printing and changing pictures. An unfinished app doesn't get printing, because that can read the files of other apps.
4. An entitlement, such as Apple Health, also has to be allowed for the bundle ID at Apple, and the archive is built unsigned. The workflow writes the entitlements on it before the export, and Apple is asked for them then. Start the workflow with `to=ids` first: it registers the app's and the widget's ID, and turns on what `tools/apple-ids.mjs` lists. A shared folder (app group) can't be made or assigned with our key, so the owner does that once at developer.apple.com. Without it the export says "Authentication failed", though the key is fine. Try that first with `tools/iphone.sh sign xcode-27 my-branch`, which stops before sending, and add a check that the signed app really has it, like the one for the widget's shared folder.
5. Try it in the parts `92-personal` and `94-allowed` of the tour, then run the whole tour, push to `main` and send it to TestFlight.
6. Unfinished apps get the newest shared code when the Builder's server starts again, which it does by itself within an hour.

## Sending an update

New code reaches the phone without TestFlight, through Expo Updates. `.github/workflows/update.yml` sends it, on Linux.

- **Single apps go by themselves.** When a push to `main` changes only those, the same checks run on that commit and then it is sent. `tools/needs-tour.sh` says what holds a version back.
- **Bucketwise, the builder and shared code wait.** Pass the simulator tour on that commit first, then run the workflow by hand: `gh workflow run update.yml`.
- **To go back,** run it with `-f commit=<an older commit> -f back=true`, with its full name, because a short one fails. Without `back`, a version that lacks what was sent last is refused, so two sessions can't undo each other's work. A push that doesn't change the app isn't sent. It is sent as the newest version.
- **An update fits only the native part it was made for.** `tools/native.sh` names it, and every TestFlight build leaves a tag with that name. A new package with native code, a permission text or anything else in `app.json` needs a new TestFlight build before the next update. Try to bundle such changes.
- The phone fetches new code when the app opens and runs it at the next start, or when you come back after half an hour. `fetchNewest` and `startNewest` in `src/kit/updates.ts` do it at once.
- If new code can't start, the phone goes back to the version before it. That doesn't catch a wrong number.
- `tools/iphone.sh updates` proves both on a simulated iPhone. Run it when `expo-updates` or its settings change.
- Logs are public. Keep the Expo account's name out of them.

## Changing live data

The phone is the source of truth. The server has a copy (`everything.apps`) and a list of requests (`everything.changes`), which the phone makes in order when the app opens. Never edit the copy.

1. Tell the owner what you will change.
2. Put `main` and `apart` from `everything.apps` in one JSON file, outside this folder.
3. Run `tools/try-changes.sh data.json changes.json` until every change fits. If the phone runs an older version than `main`, run it from a worktree of that version, with these two tools copied in.
4. Add one row per change to `everything.changes`, in order.
5. After the owner opens the app, check that the copy shows the change. `seen` moves past a skipped request too, so it proves nothing by itself.

Requests from the server need full names, exactly as the app shows them. An account's name includes its last digits, such as `Savings ••1234`.

## Deploying the server

Its function is one line that imports the packed file from a full commit, never from `main` (see `README.md`). Deploy it when the matching app version is on the phone, so both follow the same rules.
