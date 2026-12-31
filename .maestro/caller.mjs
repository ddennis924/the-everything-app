// Stands in for ElevenLabs in the iPhone test: it picks up, hears a wish nobody said, passes it on, and speaks a soft tone.
import { wire } from './socket.mjs'

const RATE = 24000
/** A tone with soft edges, as 16-bit sound. */
const tone = (seconds) => { const n = RATE * seconds, b = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(6000 * Math.sin((i / RATE) * 2 * Math.PI * 330) * Math.sin((i / n) * Math.PI)), i * 2); return b.toString('base64') }

export function caller(req, socket) {
  let id = 0
  const later = (ms, m) => setTimeout(() => send(m), ms)
  const speak = (ms, text) => { later(ms, { type: 'audio', audio_event: { event_id: ++id, audio_base_64: tone(2) } }); later(ms, { type: 'agent_response', agent_response_event: { agent_response: text } }) }
  const send = wire(req, socket, (m) => {
    if (m.type === 'conversation_initiation_client_data') {
      send({ type: 'conversation_initiation_metadata', conversation_initiation_metadata_event: { conversation_id: 'test', agent_output_audio_format: `pcm_${RATE}`, user_input_audio_format: 'pcm_16000' } })
      // Long enough for a picture of the bar while it only listens.
      later(9000, { type: 'user_transcript', user_transcription_event: { user_transcript: 'Add a counter' } })
      later(9500, { type: 'client_tool_call', client_tool_call: { tool_name: 'change_app', tool_call_id: 'one', parameters: { request: 'Add a counter' }, event_id: 1 } })
    }
    if (m.type === 'client_tool_result') speak(500, m.is_error ? `That failed: ${m.result}` : 'I passed it on.')
    // It says this only when the app told it, after it was done talking itself.
    if (m.type === 'user_message') speak(500, 'Your counter is there.')
  })
}
