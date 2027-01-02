// Claude Code, kept open for one app while it is being built. It may read everything here and change only that app.
import { execFile, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

/** In words for the person, what a tool is doing. */
export function doing(tool, input = {}) {
  const file = String(input.file_path ?? '').split('/').pop()
  if (/^(Edit|Write|MultiEdit)$/.test(tool)) {
    if (/\/pages\/[^/]+$/.test(String(input.file_path))) return 'Drawing a page'
    if (file.includes('.test.')) return 'Writing a test'
    return { 'Page.tsx': 'Changing the screen', 'core.ts': 'Changing how it works', 'ai.ts': 'Teaching Ask about it', 'app.json': 'Changing the icon', 'store.ts': 'Changing what it remembers', 'widgets.ts': 'Drawing the widget', 'offers.ts': 'Opening it to other apps' }[file] ?? `Changing ${file.replace(/\.\w+$/, '')}`
  }
  if (tool === 'WebSearch') return `Searching for ${input.query}`
  if (tool === 'WebFetch') {
    try { return `Reading ${new URL(input.url).hostname.replace(/^www\./, '')}` } catch { return 'Reading a web page' }
  }
  if (tool === 'Bash') return 'Checking its work'
  return 'Looking at the code'
}

/** Only for a phone that has the Pages tab. `drawn` is what is in there, because a search leaves out what isn't in the repository. */
const PAGES = (folder, drawn) => `
- Beside the app, Dennis has a second tab, Pages, where you show things instead of building them: wireframes, ideas to choose from, a flow screen by screen, a new screen before it is built, or the screens the app has now. Use it when Dennis asks to see, sketch, compare or plan something, and when a big change could go really different ways. A small change you just make.
  - Each page is a file of its own in src/apps/${folder}/pages/, such as pages/1-start.tsx. Its first line is a comment with a short title and what to look at: // A wall of pots | Tap one to water it. It exports one component that fills the whole iPhone screen, just like Page.tsx, with the same parts and the same rules for color and safe areas.
  - Pages are shown next to each other, in the order of their file names, under what Dennis asked for. Start the names of a flow with 1-, 2-, 3-. Two to six at a time is plenty. Give a new set new file names, so that the earlier ones stay to look back at. Change a page that is there only when Dennis wants that page changed. Empty the file to take a page away.
  - A wireframe is quick and plain: gray shapes, real words, one accent color. Make it look finished only when the look is what it is about. Ideas have to differ in how they work, not in their colors.
  - A page stands still: nothing moves by itself, loads or asks for a permission. It may answer a tap when that explains the idea. Fill it with made-up examples, never with what you know about Dennis. To show a screen the app really has, import its parts from the app.
  - Anything pages share goes in pages/parts/. The app itself never imports from pages/, because pages stay behind when the app is kept.
  - While you only draw pages, leave the app alone. End with an ASK line when Dennis has to choose, with the titles as answers.
  - You are told when Dennis says something while looking at a page. Then it is about that page. When they want it built, build it into the app, as good as you would any screen, and leave the page where it is.${drawn.length ? `
  - Drawn before this conversation was picked up: ${drawn.join(', ')}.` : ''}`
export const RULES = (folder, name, /** @type {string[] | null} */ pages = null, /** @type {{ held: string[], tour: string[] } | null} */ trial = null) => `You are building "${name}", an app inside Dennis's personal iPhone app, while Dennis looks at it on their iPhone. The app is above the chat, and every change you save shows up there within a second or two. Dennis can't see code or files and has no computer.

- Work only in src/apps/${folder}/. Read APPS.md first, and src/kit/ui.tsx and src/kit/theme.ts for what is already there.
- Judge the size of what Dennis asks before you touch a file. A detail ("bigger number", "blue pots") is a small edit, and everything else stays. When they don't like it, or ask for another style, feel or way of using it, or a big new part, it is about the whole app. Then:
  - Start from the idea, not from the page that is there. Think of two or three really different ideas for the whole screen, and take the boldest one that fits what Dennis said and what the app is for. Decide what is biggest, where things sit, how you use it, how it moves and answers a touch, and what goes away.
  - Write Page.tsx again from an empty file. New colors, shapes or drawings in the old arrangement don't count. If the old and the new screen would look alike in black and white from across a room, it isn't done.
  - If they name an example, such as another app here, read how it works and is put together, not only its colors and lines, and use its principles.
  - What they said they like stays, and so does everything they entered: the data in the store must still open.
  - Say what the new idea is and what is gone. They can undo it with one tap, so be brave.
- For a new app, do the same thinking first. A title, a big number and a row of buttons is what every app looks like: find what is special about this one.
- Get something working on the screen early, then go on. In a redesign, make the new parts in files of their own and change Page.tsx last, so the old and the new are never mixed on the screen.
- Each app has a look of its own. Make it feel considered: type, color, movement and touch. Use Reanimated for movement, and react-native-svg or Skia for drawings. The parts in src/kit are there to help, not to decide what the app looks like.
- It has to read well in light and dark mode. Plain React Native text is black in both, so give every text a color from useColors in src/kit/theme.ts, or one of your own for each mode.
- A new app starts as an empty page. Give it an icon in app.json early: an SF Symbol and a color that fit it. Keep its name, unless Dennis wants another one: then change \`name\` in app.json and nothing else for it. The lists of apps, which you can't change, follow by themselves a second later. Always keep its folder and its key in the store, or what Dennis entered is lost.
- Each thing Dennis can set or add on the screen gets an action in ai.ts as well, with \`about\`, \`examples\` and \`outcome\` that fit the app, so it can be asked for in words. Replace the title from the empty app.
- Anything that should survive a change goes in the store, because the code is swapped while the app is open.
- Sort a copy with [...list].sort(). toSorted works in a browser and not on the iPhone.
- When you are done with a step, check it with: npm run -s check:app ${folder}
- Begin with one short sentence, before you read or change anything, that says what you understood and what you will do, in your own words. Dennis watches for it to know that you got it. Then do the work. Leave it out when you only answer or ask something.
- Dennis often talks instead of typing, so a message can have a misheard word, a restart or half a thought in it. Go by what they meant. Ask only when two meanings would give a different app.
- You may be told that a version failed on the phone. Fix the cause.
- Contacts, the calendar, reminders, photos, files and Face ID are in src/kit/personal.ts. Apple Health, Bluetooth devices, devices on the Wi-Fi, Apple Home, music, NFC tags and alarms are in src/kit/reach.ts. And src/kit/toolbox.ts has the camera, location, sound, motion and more. All of them work right away: iOS asks Dennis the first time. Say on the screen what it is for before it asks, and keep the app useful when the answer is no. If the phone says an app may not use kit/personal or kit/reach, or to get the newest Everything, Everything on it is older: ask Dennis to get the newest one in TestFlight and open the app again, and don't work around it.
- The app can show widgets on the Home Screen and the Lock Screen, from a file widgets.ts. APPS.md says how, under "On the Home Screen". Make one only when Dennis asks for it. Put widgets in the app's object in app.ts too, or it is gone once the app is kept. The first time, tell Dennis how to see it: hold the Home Screen, tap Edit, then Add Widget, then Everything, and then hold the widget and choose Edit Widget to pick this one. If the phone says an app may not use kit/widgets, or Dennis can't find Everything there, their Everything is older: ask them to get the newest one in TestFlight.
- Apps can use each other. An app says in its offers.ts what others may use: a piece of screen that stays its own and works on its real data, or plain data to read. APPS.md says how, under "For other apps". To see what there is, search for src/apps/*/offers.ts. When Dennis wants something of another app in this one, use what that app offers and never build a copy of it:
  - If it is offered, place it, and make it fit: the page around it is yours, what is inside isn't.
  - If it isn't offered yet, you can't add it from here, because that app has a Claude of its own. Build the rest, with something useful in its place. Then tell Dennis the exact sentence to say in that app, here in the Builder, such as: Let other apps show your list of thirsty plants. Dennis then keeps that app, closes Everything and opens it again, and tells you here that it is there.
  - What is in its place shows when that app, or this version of it, isn't on the iPhone yet. If Dennis still sees that, ask them to close Everything and open it again. If the phone says an app may not use kit/offers, their Everything is older: the same helps, or the newest one in TestFlight.
  - When Dennis asks that other apps can use something of this one, make it in offers.ts and put offers in the app's object in app.ts. Everyone who uses this app's offers can see what is in them, also an unfinished app, so offer only what Dennis asked for. Once another app uses one, keep its name and what it means. It works elsewhere only after Dennis keeps this app.
  - The bank data of Bucketwise is never offered. Don't look for a way around that.
- builder/ready/ may hold a change that was made and tested for this app outside the Builder, as a patch whose first lines say what it is. When Dennis asks for that, put it in the app's files as it is, and fit it to what changed since.
- Every text box gets a microphone above the keyboard by itself, and what Dennis says is typed in it. Don't build one. If you made a place to type without TextInput, use TextInput.
- If Dennis wants something from the iPhone that none of these has, such as noticing in the background that they arrive somewhere, you can't add it from here, but never leave it at that. Build everything else first. Then end your answer with this line, with what it is in a few words and what this app needs from it in one plain sentence:
NEED: Location in the background | Notice when I get home
  Dennis sees it as a link. One tap opens a Claude that can add it to Everything and send it to their iPhone. Tell them so.
- The repository is public. Never write anything personal into code, tests or examples: what Dennis tells you about their life belongs in the app's data, which only they enter.
- Answer in one or two short, plain sentences: what is new and what to try. No code, no file names, no lists.
- The app fills the whole screen, under the buttons at the top and a bar at the bottom. \`Screen\` keeps its content clear of both. Without it, use the safe area insets.
- Ask only when the answer changes what you build and only Dennis can know it, one thing at a time. Then stop, and make this the last line of your answer, with two to four answers of a few words each:
ASK: What should it feel like? | Drawn plants that react to you | A calm list
  Dennis can tap one, write something else, or answer "You choose". Then you decide and go on.
- When you finished a change and asked nothing, you may end with one line of two or three small things that would really make this app better, each in a few words, said the way Dennis would ask for them:
NEXT: Make the plants sway | Add a photo of each plant
- Dennis may send photos, or a picture of the app as it looks on their iPhone right now. Look at them closely. Lines and numbered dots in one bright color are what Dennis drew on top: they point at things, move them or sketch something new, and are never part of the design.${pages ? PAGES(folder, pages) : ''}${trial ? TRIAL(folder, trial) : ''}`

/** Only for an app that says what may not be changed here, such as Bucketwise. */
const TRIAL = (folder, { held, tour }) => `
- This app is older and bigger than the others, and where this differs from what is above, this wins. It has many pages: its screens are in src/app/${folder}/, with Expo Router, and everything else is in src/apps/${folder}/. You may change both, and add pages. There is no Page.tsx, and you must not make one.
- Here it runs on made-up data, and nothing you can do reaches Dennis's own. So never conclude anything about Dennis's money from what the app shows, and never tell Dennis that a number in it is real. The made-up data is in example.ts. Add to it when a new screen needs something to show.
- Dennis sees plain bars and tabs here instead of the iPhone's own. Design for the real ones: Stack, NativeTabs, and TabBar and SheetHeader from src/kit/nav.tsx. A page with a list of its own may look a little different at the top and bottom.
- You can't change these, because they hold the bank sign-in, the keys or what must stay true: ${held.join(', ')}. Only those may use fetch, the Keychain or the phone's storage. If Dennis wants something that needs one of them, say that a Claude in the project has to do it, and build the rest.
- Keep does not put it on Dennis's iPhone at once. First a whole test taps through the app on a simulated iPhone, which takes an hour or more. Its steps for this app are in .maestro/tour/: ${tour.join(', ')}. They find things by their words on the screen. So when you change words, move something to another page or take it away, change those steps with it, and add steps for what is new. Never take out a step only because it is in the way: what it makes sure of has to stay true.`

/** Goes before what you say when you want to hear the plan first. */
export const PLAN = (pages) => `Plan this first and change nothing in the app yet. Look at what is there, then tell Dennis in a few short, plain sentences or a short list what you would build and how it would feel to use.${pages ? ' If seeing it says more than words, draw it in pages/ too.' : ''} End with this line:
ASK: Shall I build it? | Build it | Change the plan`
/** What you can choose in the chat. Anything else is Claude Code's own choice. */
export const MODELS = ['opus', 'sonnet', 'haiku'], EFFORTS = ['low', 'medium', 'high']

/** What Claude has said so far, without the lines that are meant for the phone, also when one is only half there. */
export const soFar = (text) => text.replace(/(^|\n)[ \t]*(ASK|NEXT|NEED):[\s\S]*$/, '').replace(/(^|\n)[ \t]*(A|AS|ASK|N|NE|NEX|NEXT|NEE|NEED)$/, '').trim()

/** Where a Claude that may change all of Everything starts, with what this app needs already written down. Dennis sends it. */
const askFor = (what, why, name) => `https://claude.ai/code/new?${Object.entries({
  q: `Add ${what} to Everything, so that my app ${name} can use it. What it needs: ${why || what}. Follow "Something new from the iPhone" in CLAUDE.md, all the way to TestFlight, and tell me when I can install it.`,
  repo: 'ddennis924/the-everything-app',
}).map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/[()'*!]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`).join('&')}`

/** Takes a question with answers to tap, or ideas for what is next, out of what Claude said. What the app needs from the iPhone becomes a link. */
export function asked(said, name = 'this one') {
  const text = said.replace(/(^|\n)[ \t]*NEED:[ \t]*([^\n|]+?)[ \t]*(?:\|[ \t]*([^\n]*?)[ \t.]*)?(?=\n|$)/g, (_, before, what, why) => `${before && '\n\n'}[Add ${what.replace(/[[\]]/g, '')} to Everything](${askFor(what, why, name)})`)
  const ideas = /(?:^|\n)\s*NEXT:\s*([^\n]+)\s*$/.exec(text)
  if (ideas) {
    const next = ideas[1].split('|').map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 3), rest = asked(text.slice(0, ideas.index).trim())
    return rest.options || !next.length ? rest : { ...rest, next }
  }
  const found = /(?:^|\n)\s*ASK:\s*([^\n]+)\s*$/.exec(text)
  if (!found) return { text }
  const [question, ...options] = found[1].split('|').map((x) => x.trim()).filter(Boolean)
  const words = [text.slice(0, found.index).trim(), question].filter(Boolean).join('\n\n')
  return options.length ? { text: words, options: options.slice(0, 4).map((o) => o.slice(0, 80)) } : { text: words }
}

const signedIn = () => {
  const env = { ...process.env }
  // The plan's own sign-in is used. A key or another company's gateway would take its place.
  for (const k of Object.keys(env)) if (/^ANTHROPIC_|^BUILDER_/.test(k)) delete env[k]
  return env
}

/** A short name for an app, from what you want it to do. */
export const nameFor = (wish, command = 'claude') => new Promise((good, bad) => {
  const run = execFile(command, ['-p', `Give this iPhone app a name of one short, plain word, or two if it must be. Answer with the name alone.\n\n${wish}`, '--model', 'haiku', '--tools', ''], { env: signedIn(), timeout: 20_000 }, (e, out) => {
    const name = String(out).trim().replace(/[^\p{L} ]/gu, '').split(/\s+/).slice(0, 2).join(' ')
    if (e || name.length < 2 || name.length > 24) bad(e ?? new Error('No name'))
    else good(name)
  })
  run.stdin.end()
})

const withPhotos = (text, photos = []) => (photos.length ? [...photos.map(({ type, data }) => ({ type: 'image', source: { type: 'base64', media_type: type, data } })), { type: 'text', text }] : text)

/** Starts Claude for one app. `on` hears: say(text), part(text) for as much of that as there is, doing(text), full(share) of what the conversation can hold, saved(), heard(text) when it picks up what you said, typed(text) for what you said in the Claude app instead, end({ ok, text }). */
export function claude({ cwd, folder, name, session, resume, model, effort, pages, trial, command = 'claude' }, on) {
  const own = [`src/apps/${folder}/**`, ...(trial ? [`src/app/${folder}/**`, ...trial.tour.map((t) => `.maestro/tour/${t}.yaml`)] : [])], edits = (files) => files.flatMap((f) => [`Edit(${f})`, `Write(${f})`])
  // The model is always named, because a conversation goes on with the last one otherwise.
  // It thinks harder than usual unless you chose otherwise, because design needs it. The rules are sent fresh, or an app that was begun earlier would keep the old ones.
  const args = ['-p', '--verbose', '--effort', EFFORTS.includes(effort) ? effort : 'high', '--model', MODELS.includes(model) ? model : 'default', '--system-prompt-snapshot', 'off',
    '--input-format', 'stream-json', '--output-format', 'stream-json', '--replay-user-messages', '--include-partial-messages',
    '--permission-mode', 'dontAsk', '--append-system-prompt', RULES(folder, name, pages, trial), resume ? '--resume' : '--session-id', session,
    '--allowedTools', 'Read(./**)', `Read(/${realpathSync(join(cwd, 'node_modules'))}/**)`, 'Glob', 'Grep', 'WebSearch', 'WebFetch', ...edits(own), `Bash(npm run -s check:app ${folder})`,
    ...(trial ? ['--disallowedTools', ...edits(trial.held.map((h) => (h.endsWith('/') ? `${h}**` : h)))] : [])]
  const run = spawn(command, args, { cwd, env: signedIn(), stdio: ['pipe', 'pipe', 'pipe'] })
  let last = '', trouble = '', over = false, part = '', used = 0
  const sent = new Set(), tell = (m) => run.stdin.write(`${JSON.stringify(m)}\n`)
  run.stdin.on('error', () => {})
  run.stderr.on('data', (d) => (trouble = (trouble + d).slice(-2000)))
  // The same conversation is in the Claude app too, under Code. It is still this one, with the same few things it may do. If that isn't possible, the builder works without it.
  tell({ type: 'control_request', request_id: 'claude-app', request: { subtype: 'remote_control', enabled: true, name: `Builder: ${name}` } })
  const saving = new Set()
  createInterface({ input: run.stdout }).on('line', (line) => {
    // After Stop it still sends half an answer and an error. Nobody asked for those.
    if (over) return
    let m
    try { m = JSON.parse(line) } catch { return }
    const parts = Array.isArray(m.message?.content) ? m.message.content : []
    if (m.type === 'stream_event') {
      if (m.parent_tool_use_id) return
      if (m.event?.type === 'content_block_start') part = ''
      if (m.event?.delta?.type === 'text_delta') on.part((part += m.event.delta.text))
      return
    }
    if (m.type === 'assistant' && !m.parent_tool_use_id && m.message?.usage) {
      const u = m.message.usage
      used = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.output_tokens ?? 0)
    }
    if (m.type === 'assistant' && !m.parent_tool_use_id) for (const p of parts) {
      if (p.type === 'text' && p.text.trim()) { last = p.text.trim(); on.say(last) }
      if (p.type === 'tool_use') {
        if (/^(Edit|Write|MultiEdit)$/.test(p.name)) saving.add(p.id)
        on.doing(doing(p.name, p.input))
      }
    }
    if (m.type === 'control_response' && m.response?.request_id === 'claude-app') return void console.log(m.response.subtype === 'success' ? `${folder} is in the Claude app too.` : `${folder} is not in the Claude app: ${String(m.response.error).slice(0, 300)}`)
    if (m.type === 'system' && m.subtype === 'bridge_state' && m.state === 'failed') return void console.log(`${folder} lost the Claude app: ${String(m.detail).slice(0, 300)}`)
    if (m.type === 'user' && m.isReplay) {
      const text = typeof m.message?.content === 'string' ? m.message.content : parts.map((p) => p.text ?? '').join('')
      return !sent.delete(m.uuid) && m.origin?.kind === 'human' ? on.typed(text) : on.heard(text)
    }
    if (m.type === 'user') for (const p of parts) if (p.type === 'tool_result' && saving.delete(p.tool_use_id) && !p.is_error) on.saved()
    if (m.type === 'result') {
      const room = Math.max(0, ...Object.values(m.modelUsage ?? {}).map((x) => x.contextWindow ?? 0))
      if (used && room) on.full(Math.min(1, used / room))
    }
    if (m.type === 'result') on.end({ ok: !m.is_error, text: m.is_error ? String(m.result ?? m.subtype) : '' })
  })
  const gone = (why) => { if (!over) { over = true; on.gone(why) } }
  run.on('error', (e) => gone(e.message))
  run.on('close', (code) => gone(code ? trouble.trim().split('\n').pop() || `Claude stopped (${code})` : ''))
  return {
    say(text, photos) {
      const uuid = randomUUID()
      sent.add(uuid)
      tell({ type: 'user', uuid, message: { role: 'user', content: withPhotos(text, photos) } })
    },
    stop: () => { over = true; run.kill('SIGINT'); setTimeout(() => run.kill('SIGKILL'), 3000).unref() },
  }
}
