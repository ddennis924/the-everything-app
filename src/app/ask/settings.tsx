import { router } from 'expo-router'
import { useState } from 'react'
import { asking, forgetKey, saveKey, setPayments } from '../../ask/ask'
import { server } from '../../ask/server'
import { Bar } from '../../kit/bar'
import { confirm } from '../../kit/confirm'
import { useStore } from '../../kit/store'
import { ActionRow, Notice, Row, Screen, Section, SwitchRow, TextRow } from '../../kit/ui'

export default function AskSettings() {
  const { hasKey, payments } = useStore(asking)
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
  return (
    <>
      <Screen glow>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        <Section footer="Make a key at platform.claude.com. It is kept in this iPhone's Keychain and sent only to Anthropic. A question costs a few cents at most, and Claude Max comes with API credit you can turn on for it.">
          <TextRow label="Claude key" value={key} onChangeText={setKey} secureTextEntry autoCapitalize="none" autoCorrect={false} textContentType="none" placeholder={hasKey ? 'Paste it again to change' : 'Paste it here'} />
        </Section>
        {hasKey && (
          <Section footer="Each question sends Claude your groups, goals, income, account balances and monthly totals. With this on, it can also look up single payments: name, date, amount and account.">
            <SwitchRow label="Let Claude look at payments" value={payments} onChange={setPayments} />
          </Section>
        )}
        <Section footer="Lets the Claude app see and change your setup without copying and pasting.">
          <Row label="Your server" value={url ? 'On' : 'Off'} onPress={() => router.push('/ask/server')} />
        </Section>
        {hasKey && (
          <Section>
            <ActionRow danger label="Remove key" onPress={() => confirm('Remove your Claude key?', 'You can add it again later.', 'Remove', () => void forgetKey())} />
          </Section>
        )}
      </Screen>
      <Bar right={[{ icon: 'checkmark', label: 'Save', main: true, disabled: busy, onPress: () => void save() }]} />
    </>
  )
}
