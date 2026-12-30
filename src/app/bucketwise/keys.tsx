import { useState } from 'react'
import { banks, forgetKeys, saveKeys } from '../../apps/bucketwise/banks'
import type { Keys } from '../../apps/bucketwise/plaid'
import { store } from '../../apps/bucketwise/store'
import { confirm } from '../../kit/confirm'
import { closeSheet, SheetHeader } from '../../kit/nav'
import { ActionRow, Notice, Screen, Section, Segments, TextRow } from '../../kit/ui'
import { useStore } from '../../kit/store'

export default function KeysScreen() {
  const { keys } = useStore(banks)
  const connected = useStore(store).items.length > 0
  const [env, setEnv] = useState<Keys['env']>(keys?.env ?? 'sandbox')
  const [clientId, setClientId] = useState(keys?.clientId ?? '')
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const save = async () => {
    if (busy) return
    if (!clientId.trim() || !secret.trim()) return setProblem('Enter both the client ID and the secret.')
    if (connected && env !== keys?.env) return setProblem('Disconnect your banks before switching between test and real accounts.')
    setBusy(true)
    setProblem('')
    try {
      await saveKeys({ clientId: clientId.trim(), secret: secret.trim(), env })
      closeSheet()
    } catch (e) {
      setProblem((e as Error).message)
    }
    setBusy(false)
  }
  const remove = () => {
    try {
      forgetKeys()
      closeSheet()
    } catch {
      setProblem("Your keys couldn't be removed. Try again.")
    }
  }

  return (
    <>
      <Screen>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        <Segments
          label="Mode"
          value={env}
          options={[
            ['sandbox', 'Test'],
            ['production', 'Real accounts'],
          ]}
          onChange={setEnv}
        />
        <Section
          footer={`Copy these from Developers, then Keys, at dashboard.plaid.com. Use the ${env === 'sandbox' ? 'Sandbox' : 'Production'} secret. They are kept in this iPhone's Keychain and sent only to Plaid.`}
        >
          <TextRow label="Client ID" value={clientId} onChangeText={setClientId} autoCapitalize="none" autoCorrect={false} placeholder="Paste it here" />
          <TextRow
            label="Secret"
            value={secret}
            onChangeText={setSecret}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            textContentType="none"
            placeholder={keys ? 'Paste it again to change' : 'Paste it here'}
          />
        </Section>
        {keys && !connected && (
          <Section>
            <ActionRow danger label="Remove keys" onPress={() => confirm('Remove your Plaid keys?', 'You can add them again later.', 'Remove', remove)} />
          </Section>
        )}
      </Screen>
      <SheetHeader title="Plaid keys" busy={busy} onSave={() => void save()} />
    </>
  )
}
