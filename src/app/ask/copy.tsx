import * as Clipboard from 'expo-clipboard'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { apps } from '../../apps'
import { askable } from '../../ask/apps'
import { show } from '../../ask/ask'
import { forClaude } from '../../kit/actions'
import { tick } from '../../kit/feel'
import { ActionRow, Notice, Screen, Section, TextRow } from '../../kit/ui'

/** Asking without a key: the question goes to the Claude app and the answer comes back, both by copying. */
export default function CopyScreen() {
  const [question, setQuestion] = useState(useLocalSearchParams<{ q?: string }>().q ?? '')
  const [copied, setCopied] = useState(false)
  const [problem, setProblem] = useState('')
  const copy = async () => {
    await Clipboard.setStringAsync(forClaude(askable, question))
    tick()
    setProblem('')
    setCopied(true)
  }
  const paste = async () => {
    if (show(await Clipboard.getStringAsync(), "From Claude's answer")) return router.back()
    setProblem("There are no changes in what you copied. Copy Claude's whole answer and try again.")
  }
  return (
    <Screen glow>
      {problem !== '' && <Notice warning>{problem}</Notice>}
      <Section title="1. Ask" footer={copied ? 'Copied. Paste it into the Claude app.' : `Copies your question with your ${apps.map((a) => a.shares).join(', ')}.${apps.map((a) => (a.find ? ` Single ${a.find.what} are left out.` : '')).join('')}`}>
        <TextRow label="Question" placeholder="Lower Food to $500" value={question} onChangeText={(t) => { setQuestion(t); setCopied(false) }} />
        <ActionRow label="Copy for Claude" onPress={() => void copy()} />
      </Section>
      <Section title="2. Bring back the answer" footer="Copy Claude's whole answer first. You see what would change before anything does.">
        <ActionRow label="Paste Claude's answer" onPress={() => void paste()} />
      </Section>
    </Screen>
  )
}
