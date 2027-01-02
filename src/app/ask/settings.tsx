import { router } from 'expo-router'
import { useState } from 'react'
import { apps } from '../../apps'
import { asking, forgetKey, saveKey } from '../../ask/ask'
import { own } from '../../ask/own'
import { server } from '../../ask/server'
import { Bar } from '../../kit/bar'
import { confirm } from '../../kit/confirm'
import { useStore } from '../../kit/store'
import { ActionRow, Notice, Row, Screen, Section, SwitchRow, TextRow } from '../../kit/ui'
import { version } from '../../kit/updates'

export default function AskSettings() {
  const { hasKey } = useStore(asking), { details } = useStore(own)
  const finds = apps.flatMap((a) => a.find ?? [])
  const { url } = useStore(server)
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const save = async () => {
    if (busy) return
    if (!key.trim()) return setProblem('Paste your key first.')
    setBusy(true)
    setProblem('')
    try {
      await saveKey(key.trim())
      router.back()
    } catch (e) {
      setProblem((e as Error).message)
    }
    setBusy(false)
  }
  const remove = () => {
    setProblem('')
    try {
      forgetKey()
    } catch {
      setProblem("Your key couldn't be removed. Try again.")
    }
  }
  return (
    <>
      <Screen glow>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        <Section footer="Make a key at platform.claude.com. It is kept in this iPhone's Keychain and sent only to Anthropic. A question costs a few cents at most, and Claude Max comes with API credit you can turn on for it.">
          <TextRow label="Claude key" value={key} onChangeText={setKey} secureTextEntry autoCapitalize="none" autoCorrect={false} textContentType="none" placeholder={hasKey ? 'Paste it again to change' : 'Paste it here'} />
        </Section>
        {hasKey && (
          <Section footer={`Each question sends Claude your ${apps.map((a) => a.shares).join(', ')}. With this on, it can also look up single ${finds.map((f) => `${f.what}: ${f.detail}`).join(', and ')}.`}>
            <SwitchRow label={`Let Claude look at ${finds.map((f) => f.what).join(' and ')}`} value={details} onChange={(details) => own.set(() => ({ details }))} />
          </Section>
        )}
        <Section footer="Lets the Claude app see and change your setup without copying and pasting.">
          <Row label="Your server" value={url ? 'On' : 'Off'} onPress={() => router.push('/ask/server')} />
        </Section>
        <Section footer="Your camera, contacts, health and more, for all your apps together.">
          <Row label="What apps may use" onPress={() => router.push('/ask/allowed')} />
        </Section>
        <Section footer={version.wentBack ? "The newest version didn't start, so this is the one before it." : undefined}>
          <Row label="Version" value={version.at ? version.at.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'From TestFlight'} />
        </Section>
        {hasKey && (
          <Section>
            <ActionRow danger label="Remove key" onPress={() => confirm('Remove your Claude key?', 'You can add it again later.', 'Remove', remove)} />
          </Section>
        )}
      </Screen>
      <Bar right={[{ icon: 'checkmark', label: 'Save', main: true, disabled: busy, onPress: () => void save() }]} />
    </>
  )
}
