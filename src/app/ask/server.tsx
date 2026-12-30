import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { claudeAddress, connectServer, disconnectServer, keyForClaude, server, serverKey, Which } from '../../ask/server'
import { Bar } from '../../kit/bar'
import { confirm } from '../../kit/confirm'
import { tick } from '../../kit/feel'
import { useStore } from '../../kit/store'
import { ActionRow, Notice, Row, Screen, Section, TextRow } from '../../kit/ui'

/** Connects the phone to a server of your own, and the Claude app to that server. */
export default function ServerScreen() {
  const { url, problem: trouble, last } = useStore(server)
  const [address, setAddress] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [copied, setCopied] = useState('')
  const [asking, setAsking] = useState(false)

  const copy = async (what: string, text: string | Promise<string>) => {
    await Clipboard.setStringAsync(await text)
    tick()
    setCopied(what)
  }
  const run = async (work: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setProblem('')
    setAsking(false)
    try {
      await work()
    } catch (e) {
      if (e instanceof Which) setAsking(true)
      else setProblem((e as Error).message)
    }
    setBusy(false)
  }
  const copyRow = (what: string, text: () => string | Promise<string>) => <ActionRow label={copied === what ? `${what}: copied` : what} onPress={() => void copy(what, text())} />
  const shown = problem || trouble

  return (
    <>
      <Screen glow>
        {shown !== '' && <Notice warning>{shown}</Notice>}
        {url ? (
          <>
            <Section footer="Claude can see everything in your apps, including single payments, and change what Ask can change. Each change shows up in Ask with an Undo.">
              <Row label="Connected" hint={last ? `Last copied at ${last.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : undefined} />
            </Section>
            <Section title="Add it to Claude" footer="In Claude's settings, open Connectors and add a custom connector. Paste the address, then add a request header named x-api-key and paste Claude's key.">
              {copyRow('Copy address', () => claudeAddress(url))}
              {copyRow("Copy Claude's key", keyForClaude)}
            </Section>
            <Section footer="Deletes the copy on your server. Everything stays on this iPhone.">
              <ActionRow danger busy={busy} label="Disconnect" onPress={() => confirm('Disconnect your server?', "Its copy of your data is deleted, and Claude can't reach it any more.", 'Disconnect', () => void run(disconnectServer))} />
            </Section>
          </>
        ) : asking ? (
          <Section title="Which one do you want to keep?" footer="Your server already has a copy from before, and this iPhone has its own setup. The one you don't choose is replaced.">
            <ActionRow busy={busy} label="Keep the server's copy" onPress={() => void run(() => connectServer(address, 'server'))} />
            <ActionRow busy={busy} label="Keep what is on this iPhone" onPress={() => void run(() => connectServer(address, 'phone'))} />
            <ActionRow label="Cancel" onPress={() => setAsking(false)} />
          </Section>
        ) : (
          <>
            <Section title="1. Give your server a key" footer="In Supabase, open Edge Functions, then Secrets. Save this key there with the name EVERYTHING_KEY.">
              {copyRow('Copy key', serverKey)}
            </Section>
            <Section title="2. Enter its address" footer="Your setup, balances and payments are copied to your own server. Your bank and Claude keys stay on this iPhone.">
              <TextRow label="Address" value={address} onChangeText={setAddress} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="Your Supabase project URL" />
            </Section>
          </>
        )}
      </Screen>
      <Bar right={url || asking ? [] : [{ icon: 'checkmark', label: 'Connect', main: true, disabled: busy, onPress: () => void run(async () => (address.trim() ? connectServer(address) : Promise.reject(new Error('Paste the address first.')))) }]} />
    </>
  )
}
