import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { secrets } from './secrets'
import { storage } from './storage'
import { call, forgetVoiceKey, hangUp, mute, saveVoiceKey, settings, talk, tell, type Talker } from './talk'
import type { Voice } from './voice'

type On = Parameters<Voice['start']>[1]
let on: On, did: string[], asked: { path: string; method: string; body: any }[], line: Line, answers: Record<string, [number, unknown]>
class Line {
  readyState = 1; sent: any[] = []; onopen = () => {}; onclose = (_: { code: number; reason: string }) => {}; onmessage = (_: { data: string }) => {}
  constructor(public url: string) { line = this }
  send(t: string) { this.sent.push(JSON.parse(t)) }
  close() { this.readyState = 3 }
  says(m: object) { this.onmessage({ data: JSON.stringify(m) }) }
}
const sound: Voice = { allowed: async () => true, start: async (rate, o) => { did.push(`start ${rate}`); on = o }, play: (s) => void did.push(`play ${s}`), hush: () => { did.push('hush'); on.quiet() }, mute: (m) => void did.push(`mute ${m}`), stop: () => void did.push('stop') }
const who: Talker = { name: 'Test', voice: 'Sarah', prompt: 'Hi {{app}}', fill: { app: 'Plants' }, tools: [{ name: 'change', about: 'Changes it.', takes: { request: 'What' }, run: ({ request }) => { if (!request) throw new Error('What?'); return `ok ${request}` } }] }

beforeEach(() => {
  did = []; asked = []
  answers = { '/v1/voices': [200, { voices: [{ name: 'Sarah - Soft', voice_id: 'v1' }] }], '/v1/convai/agents/create': [200, { agent_id: 'a1' }], '/v1/convai/agents/a1': [200, {}], '/v1/convai/conversation/get-signed-url?agent_id=a1': [200, { signed_url: 'wss://here' }] }
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', Line)
  vi.stubGlobal('fetch', async (url: string, { method, body }: { method: string; body?: string }) => {
    const path = url.replace(/^https:\/\/[^/]+/, ''), [status, data] = answers[path] ?? [404, {}]
    asked.push({ path, method, body: body && JSON.parse(body) })
    return { ok: status < 300, status, json: async () => data }
  })
  secrets.set('voice.key', 'k'); storage.set('talk.Test', '')
})
afterEach(() => { hangUp(); vi.useRealTimers(); vi.unstubAllGlobals() })
const pickUp = async () => {
  await talk(who, sound)
  line.onopen()
  line.says({ type: 'conversation_initiation_metadata', conversation_initiation_metadata_event: { agent_output_audio_format: 'pcm_24000' } })
  await vi.advanceTimersByTimeAsync(0)
}

it('gets everything ready once, and changes it only when something is different', async () => {
  await saveVoiceKey('k', who)
  expect(asked.at(-1)!.body.conversation_config.tts.voice_id).toBe('v1')
  await saveVoiceKey('k', who)
  expect(asked.filter((a) => a.path.includes('agents'))).toHaveLength(1)
  await saveVoiceKey('k', { ...who, prompt: 'New' })
  expect(asked.at(-1)).toMatchObject({ method: 'PATCH', path: '/v1/convai/agents/a1' })
  answers['/v1/convai/agents/a1'] = [404, {}]
  await saveVoiceKey('k', who)
  expect(asked.at(-1)!.path).toBe('/v1/convai/agents/create')
})
it('keeps a key only when it works', async () => {
  secrets.set('voice.key', '')
  answers['/v1/convai/agents/create'] = [401, { detail: { message: 'Missing permission.' } }]
  await expect(saveVoiceKey('bad', who)).rejects.toThrow('ElevenLabs refused: Missing permission.')
  expect(secrets.get('voice.key')).toBeFalsy()
})
it('lets nobody call without the key, and keeps no recording', () => {
  expect(settings(who).platform_settings).toMatchObject({ auth: { enable_auth: true }, privacy: { record_voice: false } })
})
it('hears you, speaks, and stops when you talk through it', async () => {
  await pickUp()
  expect([call.get().on, did.at(-1)]).toEqual(['on', 'start 24000'])
  expect(line.sent[0]).toEqual({ type: 'conversation_initiation_client_data', dynamic_variables: { app: 'Plants' } })
  on.heard('abc')
  expect(line.sent.at(-1)).toEqual({ user_audio_chunk: 'abc' })
  line.says({ type: 'audio', audio_event: { event_id: 3, audio_base_64: 'x' } })
  expect(call.get().speaking).toBe(true)
  line.says({ type: 'interruption', interruption_event: { event_id: 4 } })
  expect([did.at(-1), call.get().speaking]).toEqual(['hush', false])
  line.says({ type: 'audio', audio_event: { event_id: 4, audio_base_64: 'late' } })
  expect(did.at(-1)).toBe('hush')
  line.says({ type: 'audio', audio_event: { event_id: 5, audio_base_64: 'new' } })
  expect(did.at(-1)).toBe('play new')
  line.says({ type: 'agent_response', agent_response_event: { agent_response: '[laughs] Sure.' } })
  expect(call.get().said).toEqual({ who: 'claude', text: 'Sure.' })
  mute(true)
  expect(call.get().muted).toBe(true)
})
it('answers a ping, and gives every tool call an answer', async () => {
  await pickUp()
  line.says({ type: 'ping', ping_event: { event_id: 9, ping_ms: 50 } })
  await vi.advanceTimersByTimeAsync(60)
  expect(line.sent.at(-1)).toEqual({ type: 'pong', event_id: 9 })
  const use = (tool_name: string, parameters: object) => { line.says({ type: 'client_tool_call', client_tool_call: { tool_name, tool_call_id: 't', parameters } }); return line.sent.at(-1) }
  expect(use('change', { request: 'blue' })).toMatchObject({ result: 'ok blue', is_error: false })
  expect(use('change', {})).toMatchObject({ result: 'What?', is_error: true })
  expect(use('other', {})).toMatchObject({ is_error: true })
})
it('waits with news until nobody speaks', async () => {
  await pickUp()
  const news = () => line.sent.filter((m) => m.type === 'user_message')
  line.says({ type: 'audio', audio_event: { event_id: 1, audio_base_64: 'x' } })
  tell('It is done.'); tell('It asks something.')
  await vi.advanceTimersByTimeAsync(5000)
  expect(news()).toHaveLength(0)
  on.quiet()
  await vi.advanceTimersByTimeAsync(1000)
  expect(news().map((m) => m.text)).toEqual(['[From the app, not said by the person] It is done. It asks something.'])
})
it('ends cleanly, whoever ends it', async () => {
  await pickUp()
  on.ended()
  expect([call.get().on, did.at(-1), line.readyState]).toEqual(['off', 'stop', 3])
  await pickUp()
  line.onclose({ code: 1006, reason: '' })
  expect(call.get()).toMatchObject({ on: 'off', problem: 'The call was cut off.' })
  await pickUp()
  line.onclose({ code: 1000, reason: '' })
  expect(call.get().problem).toBe('')
  const calling = talk(who, sound)
  hangUp()
  await calling
  expect(call.get().on).toBe('off')
  await talk(who, { ...sound, allowed: async () => false })
  expect(call.get().problem).toContain('microphone')
  forgetVoiceKey()
  await talk(who, sound)
  expect(call.get().problem).toContain('key')
})
