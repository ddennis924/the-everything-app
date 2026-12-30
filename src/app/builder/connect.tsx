import { useState } from 'react'
import { readCode } from '../../apps/builder/core'
import { line, reconnect, useLine } from '../../apps/builder/link'
import { door } from '../../apps/builder/store'
import { confirm } from '../../kit/confirm'
import { SheetHeader } from '../../kit/nav'
import { useStore } from '../../kit/store'
import { ActionRow, Body, Notice, Row, Screen, Section, TextRow } from '../../kit/ui'

const SAYS = { off: 'Not connected', trying: 'Connecting', open: 'Connected', refused: "It doesn't accept the code any more" }

/** Connects the builder to the server Claude works on. */
export default function Connect() {
  useLine()
  const way = useStore(door), state = useStore(line), [text, setText] = useState(''), [problem, setProblem] = useState('')
  const save = () => {
    const found = readCode(text)
    if (!found) return setProblem('That code is not complete. Copy all of it, from evb1 to the end.')
    setProblem('')
    setText('')
    door.set(() => found)
    reconnect()
  }
  return (
    <>
      <Screen>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        {way && <Section><Row label={SAYS[state]} /></Section>}
        {(!way || state === 'refused') && (
          <>
            <Body soft>Setting up the builder on your server ends with a code. Copy it and paste it here.</Body>
            <Section footer="It stays in this iPhone's Keychain.">
              <TextRow label="Code" value={text} onChangeText={setText} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="evb1" />
              <ActionRow label="Connect" disabled={!text.trim()} onPress={save} />
            </Section>
          </>
        )}
        {way && <Section footer="Your unfinished apps stay on the server."><ActionRow danger label="Disconnect" onPress={() => confirm('Disconnect the builder?', 'You need a new code to connect again.', 'Disconnect', () => { door.set(() => null); reconnect() })} /></Section>}
      </Screen>
      <SheetHeader title="Your server" />
    </>
  )
}
