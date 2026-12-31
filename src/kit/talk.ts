import { AppState } from 'react-native'
import { secrets } from './secrets'
import { storage } from './storage'
import { createStore } from './store'
import { voice as phone, type Voice } from './voice'
import type { VoiceName } from './voices'

// A spoken conversation with Claude. ElevenLabs hears you, lends Claude a voice and knows when you talk through it. The phone talks to it directly, with your own key.

/** The test on GitHub has a stand-in, so it needs no key. */
const API = process.env.EXPO_PUBLIC_TEST_CLAUDE ?? 'https://api.elevenlabs.io'
/** Quick enough to talk with. The hard work goes to whoever the tools pass it on to. */
const MODEL = 'claude-sonnet-5-5'

export interface Tool { name: string; about: string; /** What Claude fills in, each with what it means. */ takes: Record<string, string>; /** The answer goes back to Claude. */ run: (input: Record<string, string>) => string }
export interface Talker { /** Names it at ElevenLabs. */ name: string; voice: VoiceName; /** Who Claude is here. `{{name}}` is filled in for each call. */ prompt: string; fill: Record<string, string>; tools: Tool[] }

export interface Call { on: 'off' | 'calling' | 'on'; speaking: boolean; muted: boolean; /** What was said last, and by whom. */ said: { who: 'you' | 'claude'; text: string } | null; problem: string }
export const silent: Call = { on: 'off', speaking: false, muted: false, said: null, problem: '' }
export const call = createStore<Call>(silent)
/** How loud Claude speaks, 0 to 1. Apart from the rest, because it changes ten times a second. */
export const loud = createStore(0)
export const hasVoiceKey = createStore(Boolean(secrets.get('voice.key')))

export class TalkError extends Error {}

async function ask(key: string, path: string, method = 'GET', body?: object): Promise<any> {
  let res: Response, data: any
  try {
    res = await fetch(API + path, { method, headers: { 'xi-api-key': key, ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) })
    data = await res.json().catch(() => null)
  } catch {
    throw new TalkError("Couldn't reach ElevenLabs. Check your connection and try again.")
  }
  if (res.ok) return data
  const says = typeof data?.detail?.message === 'string' ? data.detail.message : ''
  if (res.status === 401 || res.status === 403) throw new TalkError(says ? `ElevenLabs refused: ${says}` : "ElevenLabs didn't accept your key.")
  throw Object.assign(new TalkError(says || 'ElevenLabs had a problem. Try again in a minute.'), { status: res.status })
}

/** What ElevenLabs has to know about who you talk to. */
export function settings({ name, prompt, tools }: Talker, voiceId?: string) {
  const own = (id: string) => ({ type: 'system', name: id, params: { system_tool_type: id } })
  return {
    name: `Everything: ${name}`,
    conversation_config: {
      agent: {
        // Empty: you speak first, as with a person you call.
        first_message: '', language: 'en',
        prompt: {
          prompt, llm: MODEL, reasoning_effort: 'low',
          built_in_tools: { skip_turn: own('skip_turn'), end_call: own('end_call') },
          tools: tools.map((t) => ({ type: 'client', name: t.name, description: t.about, expects_response: true, response_timeout_secs: 10, parameters: { type: 'object', required: Object.keys(t.takes), properties: Object.fromEntries(Object.entries(t.takes).map(([k, description]) => [k, { type: 'string', description }])) } })),
        },
      },
      tts: { model_id: 'eleven_v3_conversational', agent_output_audio_format: 'pcm_24000', ...(voiceId && { voice_id: voiceId }) },
      asr: { user_input_audio_format: 'pcm_16000' },
      // Silence costs money too, so a forgotten call ends by itself.
      turn: { turn_timeout: 30, silence_end_call_timeout: 300 },
      conversation: { max_duration_seconds: 1800, client_events: ['conversation_initiation_metadata', 'ping', 'audio', 'interruption', 'user_transcript', 'agent_response', 'agent_response_correction', 'client_tool_call', 'client_error'] },
    },
    // Nobody can call it without the key, and no recording is kept.
    platform_settings: { auth: { enable_auth: true }, privacy: { record_voice: false, retention_days: 7 } },
  }
}

const kept = (name: string): { id: string; as: string } | null => { try { return JSON.parse(storage.get(`talk.${name}`) || 'null') } catch { return null } }
/** Makes who you talk to at ElevenLabs once, and changes it when the app has changed. */
async function ready(key: string, who: Talker): Promise<string> {
  const had = kept(who.name), as = JSON.stringify([settings(who), who.voice])
  if (had?.as === as) return had.id
  // A key that may not list voices still works, with ElevenLabs' own choice.
  const all: { name?: string; voice_id?: string }[] = await ask(key, '/v1/voices').then((r) => r?.voices ?? [], () => [])
  const body = settings(who, all.find((v) => v.name?.split(/\W/)[0] === who.voice)?.voice_id)
  let id = ''
  if (had) id = await ask(key, `/v1/convai/agents/${had.id}`, 'PATCH', body).then(() => had.id, (e) => { if ((e as { status?: number }).status === 404) return ''; throw e })
  if (!id) id = (await ask(key, '/v1/convai/agents/create', 'POST', body)).agent_id
  storage.set(`talk.${who.name}`, JSON.stringify({ id, as }))
  return id
}

/** Tries the key by getting everything ready with it, and keeps it when that worked. */
export async function saveVoiceKey(key: string, who: Talker) {
  // Another key can be another account, where nothing is ready yet.
  if (secrets.get('voice.key') !== key) storage.set(`talk.${who.name}`, '')
  await ready(key, who)
  secrets.set('voice.key', key)
  hasVoiceKey.set(() => true)
}
export function forgetVoiceKey() { hangUp(); secrets.remove('voice.key'); hasVoiceKey.set(() => false) }

let ws: WebSocket | null = null, now = 0, news: string[] = [], waits: ReturnType<typeof setTimeout> | undefined, sound: Voice = phone, sub: { remove(): void } | null = null
const change = (c: Partial<Call>) => call.set((old) => ({ ...old, ...c }))
const send = (m: object) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)) }

/** Ends the call. */
export function hangUp(problem = '') {
  now++
  clearTimeout(waits)
  news = []
  const was = ws
  ws = null
  was?.close()
  sub?.remove()
  sub = null
  sound.stop()
  loud.set(() => 0)
  call.set(() => ({ ...silent, problem }))
}
export function mute(on: boolean) { sound.mute(on); change({ muted: on }) }

/** Tells Claude what happened in the app. It says so out loud, once nobody is talking. */
export function tell(what: string) {
  if (call.get().on !== 'on') return
  news.push(what)
  soon()
}
function soon() {
  clearTimeout(waits)
  if (!news.length || call.get().speaking) return
  waits = setTimeout(() => {
    if (!news.length || call.get().speaking) return
    send({ type: 'user_message', text: `[From the app, not said by the person] ${news.join(' ')}` })
    news = []
  }, 900)
}

/** Calls Claude. Everything that happens is in `call`. */
export async function talk(who: Talker, with_: Voice = phone) {
  if (call.get().on !== 'off') return
  const key = secrets.get('voice.key'), mine = ++now, gone = () => mine !== now
  if (!key) return change({ problem: 'Add your ElevenLabs key first.' })
  sound = with_
  call.set(() => ({ ...silent, on: 'calling' }))
  try {
    if (!(await sound.allowed())) throw new TalkError('Claude needs the microphone to hear you. Allow it in Settings, under Everything.')
    if (gone()) return
    const { signed_url } = await ask(key, `/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(await ready(key, who))}`)
    if (gone()) return
    listen(new WebSocket(signed_url), who, gone)
  } catch (e) {
    if (!gone()) hangUp((e as Error).message)
  }
}

function listen(line: WebSocket, who: Talker, gone: () => boolean) {
  ws = line
  // The microphone stops when you leave the app, so the call does too.
  sub = AppState.addEventListener('change', (s) => { if (s === 'background') hangUp() })
  let cut = -1
  line.onopen = () => send({ type: 'conversation_initiation_client_data', dynamic_variables: who.fill })
  line.onclose = (e) => { if (!gone()) hangUp(call.get().on === 'calling' ? e.reason || "The call didn't start. Try again." : e.code === 1000 ? '' : e.reason || 'The call was cut off.') }
  line.onmessage = (e) => {
    if (gone()) return
    let m: any
    try { m = JSON.parse(String(e.data)) } catch { return }
    switch (m.type) {
      case 'conversation_initiation_metadata': {
        const rate = Number(/^pcm_(\d+)$/.exec(m.conversation_initiation_metadata_event?.agent_output_audio_format)?.[1])
        if (!rate) return hangUp('ElevenLabs sent a sound this app can\'t play.')
        sound.start(rate, {
          heard: (user_audio_chunk) => send({ user_audio_chunk }),
          loud: (n) => { if (!gone()) loud.set(() => n) },
          quiet: () => { if (gone()) return; loud.set(() => 0); change({ speaking: false }); soon() },
          ended: () => { if (!gone()) hangUp() },
        }).then(() => { if (gone()) sound.stop(); else change({ on: 'on' }) }, (err) => { if (!gone()) hangUp((err as Error).message) })
        return
      }
      case 'ping': return void setTimeout(() => { if (!gone()) send({ type: 'pong', event_id: m.ping_event.event_id }) }, m.ping_event.ping_ms ?? 0)
      case 'audio':
        // Sound from before you talked through it can still be on its way.
        if (m.audio_event.event_id <= cut) return
        sound.play(m.audio_event.audio_base_64)
        if (!call.get().speaking) change({ speaking: true })
        return
      case 'interruption': cut = m.interruption_event.event_id; return sound.hush()
      case 'user_transcript': return change({ said: { who: 'you', text: m.user_transcription_event.user_transcript } })
      case 'agent_response': return change({ said: { who: 'claude', text: spoken(m.agent_response_event.agent_response) } })
      case 'agent_response_correction': return change({ said: { who: 'claude', text: spoken(m.agent_response_correction_event.corrected_agent_response) } })
      case 'client_tool_call': {
        const { tool_name, tool_call_id, parameters } = m.client_tool_call
        let result = 'There is no such tool.', is_error = true
        try { const t = who.tools.find((x) => x.name === tool_name); if (t) { result = t.run(parameters ?? {}); is_error = false } } catch (err) { result = (err as Error).message }
        return send({ type: 'client_tool_result', tool_call_id, result, is_error })
      }
    }
  }
}
/** The voice can get directions in brackets, such as [laughs]. They are not for reading. */
const spoken = (text: string) => text.replace(/\[[^\]]{1,30}\]\s*/g, '').trim()
