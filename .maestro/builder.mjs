// Stands in for the builder's server in the iPhone test. The drafts are real ones, from tools/record-drafts.mjs. What it says is not.
import { readFileSync } from 'node:fs'
import { wire } from './socket.mjs'

const drafts = JSON.parse(readFileSync(new URL('./drafts.json', import.meta.url), 'utf8'))
const draft = (name) => ({ id: name, ...drafts[name] })
const KEY = 'only-for-the-iphone-test-only-for-the-iphone-test'

export function builder(req, socket) {
  const send = wire(req, socket, (m) => does[m.type]?.(m))
  const folder = 'plants', card = { folder, name: 'Plants', symbol: 'leaf.fill', color: '#2f8f5b', draft: true }
  const later = (ms, m) => setTimeout(() => send(m), ms)
  const does = {
    hello: (m) => (m.key === KEY ? send({ type: 'apps', can: ['photos', 'plan', 'model', 'mid'], apps: Object.keys(state.shown).length ? [card] : [] }) : socket.end(Buffer.from([0x88, 2, 0x0f, 0xa1]))),
    open: () => send({ type: 'app', ...state.app(), draft: draft(state.now) }),
    new: ({ wish }) => {
      Object.assign(state, { shown: { plants: true }, now: 'new', chat: [], versions: [], photos: {} })
      send({ type: 'app', ...state.app(), draft: draft('new') })
      send({ type: 'apps', can: ['photos', 'plan', 'model', 'mid'], apps: [card] })
      does.say({ text: wish })
    },
    say: ({ text, photos = [], plan, mid }) => {
      const mine = state.say('you', text || 'Have a look at this.', send, { ...(photos.length && { photos: photos.length }), ...(plan && { plan }), ...(mid && { mid }) })
      photos.forEach((p, i) => (state.photos[`${mine.id} ${i}`] = p))
      if (photos.length) return state.say('claude', `I see ${photos.length} photo.`, send)
      if (/^ask me/i.test(text)) return state.say('claude', 'Which color?', send, { options: ['Green', 'Blue'] })
      if (text === 'Green') return state.say('claude', 'Green it is.', send)
      const next = /counter/i.test(text) ? 'counter' : /break/i.test(text) ? 'broken' : 'words'
      send({ type: 'busy', folder, busy: 'Changing the screen' })
      const steps = ['Looking at the code', 'Changing how it works', 'Changing the screen']
      steps.forEach((_, i) => later(200 * (i + 1), { type: 'steps', folder, steps: steps.slice(0, i + 1) }))
      later(1200, { type: 'part', folder, text: 'Done.' })
      setTimeout(() => {
        state.now = next
        send({ type: 'draft', folder, draft: draft(next) })
        if (next === 'broken') return
        state.versions.push({ id: next, what: text, at: Date.now() })
        send({ type: 'versions', folder, versions: state.versions, at: next })
        state.say('claude', 'Done. Have a look.', send, { steps, made: next, next: ['Make the words bigger', 'Add a picture'] })
        send({ type: 'full', folder, full: 0.12 })
        later(100, { type: 'busy', folder, busy: '' })
      }, 1500)
    },
    failed: ({ id, message }) => {
      state.say('claude', `The iPhone said: ${message}`, send)
      if (id === 'broken') { state.now = 'counter'; later(1500, { type: 'draft', folder, draft: draft('counter') }) }
      later(1600, { type: 'busy', folder, busy: '' })
    },
    photo: ({ id, n }) => state.photos[`${id} ${n}`] && send({ type: 'photo', folder, id, n, data: state.photos[`${id} ${n}`] }),
    look: ({ id }) => send({ type: 'look', folder, id, draft: draft(id) }),
    back: ({ id }) => { state.now = id; send({ type: 'draft', folder, draft: draft(id) }); send({ type: 'versions', folder, versions: state.versions, at: id }) },
  }
}
const state = {
  shown: {}, now: 'new', chat: [], versions: [], photos: {},
  app() { return { folder: 'plants', name: 'Plants', chat: this.chat, versions: this.versions, at: this.versions.at(-1)?.id ?? null, busy: '' } },
  say(who, text, send, more) { const entry = { id: this.chat.length + 1, who, text, at: Date.now(), ...more }; this.chat.push(entry); send({ type: 'chat', folder: 'plants', entry }); return entry },
}
