import { router } from 'expo-router'
import { useState } from 'react'
import { store } from '../../apps/builder/store'
import { talker } from '../../apps/builder/talk'
import { confirm } from '../../kit/confirm'
import { SheetHeader } from '../../kit/nav'
import { useStore } from '../../kit/store'
import { forgetVoiceKey, hasVoiceKey, saveVoiceKey } from '../../kit/talk'
import { ActionRow, Body, Notice, PickerRow, Screen, Section, TextRow } from '../../kit/ui'
import { VOICES } from '../../kit/voices'

/** The key for talking out loud, and whose voice Claude has. */
export default function VoicePage() {
  const has = useStore(hasVoiceKey), { voice } = useStore(store), [key, setKey] = useState(''), [busy, setBusy] = useState(false), [problem, setProblem] = useState('')
  const save = async () => {
    if (busy) return
    setBusy(true)
    setProblem('')
    try {
      await saveVoiceKey(key.trim(), talker('', null))
      setKey('')
      router.back()
    } catch (e) { setProblem((e as Error).message) }
    setBusy(false)
  }
  return (
    <>
      <Screen>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        <Body soft>Talk with Claude about your app as on a phone call, and talk through it whenever you like. ElevenLabs hears you and gives Claude its voice.</Body>
        <Section footer="Make a key at elevenlabs.io, with access to Agents and Voices. It stays in this iPhone's Keychain. During a call, ElevenLabs gets what you say and what was written in this app's chat.">
          <TextRow label="Key" value={key} onChangeText={setKey} secureTextEntry autoCapitalize="none" autoCorrect={false} textContentType="none" placeholder={has ? 'Paste it again to change' : 'Paste it here'} />
          <ActionRow label={busy ? 'Trying it' : 'Save'} busy={busy} disabled={!key.trim() || busy} onPress={() => void save()} />
        </Section>
        <Section footer="It changes with your next call."><PickerRow label="Voice" value={voice} options={VOICES.map((v) => [v, v] as const)} onChange={(v) => store.set((d) => ({ ...d, voice: v }))} /></Section>
        {has && <Section><ActionRow danger label="Remove key" onPress={() => confirm('Remove your ElevenLabs key?', 'You can add it again later.', 'Remove', forgetVoiceKey)} /></Section>}
      </Screen>
      <SheetHeader title="Voice" />
    </>
  )
}
