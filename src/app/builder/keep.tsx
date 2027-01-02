import { useLocalSearchParams } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useState } from 'react'
import { keep, keeping } from '../../apps/builder/github'
import { live, useLine } from '../../apps/builder/link'
import { pen, testing } from '../../apps/builder/store'
import { openable, trials } from '../../kit/app'
import { SheetHeader } from '../../kit/nav'
import { useStore } from '../../kit/store'
import { startNewest } from '../../kit/updates'
import { ActionRow, Body, Notice, Row, Screen, Section, TextRow } from '../../kit/ui'

const NEW_KEY = 'https://github.com/settings/personal-access-tokens/new?name=Everything&description=Lets+my+iPhone+keep+apps&contents=write'

/** Makes an unfinished app a real one. */
export default function Keep() {
  useLine()
  const { app: folder } = useLocalSearchParams<{ app: string }>(), { app } = useStore(live), key = useStore(pen), all = useStore(keeping)
  const [text, setText] = useState(''), [problem, setProblem] = useState('')
  const mine = app?.folder === folder ? app : null, now = all[folder], going = Boolean(now && !now.done)
  // What GitHub has already isn't offered again, until you change something.
  const there = useStore(testing).find((t) => t.folder === folder), same = now?.done === 'saved' && Boolean(there?.at) && there?.at === mine?.at
  const trial = Boolean(useStore(trials)[folder])
  // Keeping it again changes the app you have. It never makes another one.
  const again = useStore(openable).includes(folder)
  const save = () => {
    const t = text.trim()
    if (!/^github_pat_\w{40,}$/.test(t)) return setProblem('That is not the kind of key this needs. It starts with github_pat_.')
    setProblem('')
    setText('')
    pen.set(() => t)
  }
  return (
    <>
      <Screen>
        {problem !== '' && <Notice warning>{problem}</Notice>}
        {key ? (
          <>
            <Body soft>{trial ? `First, a test on GitHub taps through all of ${mine?.name ?? 'the app'} on a simulated iPhone. Your iPhone gets your changes only if it passes, with your own data as it was. It takes an hour or more. The code goes in your public repository.` : again ? `This updates the ${mine?.name ?? 'app'} you already have. It stays one app, in the same place, and what you put into it stays as it is. The code goes in your public repository.` : `${mine?.name ?? 'This app'} becomes a real app in Everything, and shows up on your home screen. The code goes in your public repository. What you put into the app does not.`}</Body>
            <Section>
              {now && <Row label={now.says} />}
              {now?.done === 'ready' ? <ActionRow label="Open it now" onPress={() => void startNewest()} /> : same ? null : <ActionRow label={now?.done === 'failed' ? 'Try again' : now?.done === 'saved' ? (trial ? 'Test this version instead' : 'Keep this version instead') : trial ? 'Test and keep' : again ? 'Update the app' : 'Keep in Everything'} busy={going} disabled={!mine || Boolean(mine.busy)} onPress={() => void keep(folder, mine!.name)} />}
            </Section>
            <Section><ActionRow danger label="Remove the GitHub key" disabled={going} onPress={() => pen.set(() => null)} /></Section>
          </>
        ) : (
          <>
            <Body soft>Only this iPhone can add a finished app to your repository. It needs a key from GitHub for that, once. The server never gets it.</Body>
            <Section title="1. Make the key" footer="Under Repository access, choose Only select repositories, then the-everything-app. Contents is already set to Read and write. Tap Generate token at the bottom and copy it.">
              <ActionRow label="Open GitHub" onPress={() => void openBrowserAsync(NEW_KEY)} />
            </Section>
            <Section title="2. Paste it here" footer="It stays in this iPhone's Keychain.">
              <TextRow label="Key" value={text} onChangeText={setText} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="github_pat_" />
              <ActionRow label="Save" disabled={!text.trim()} onPress={save} />
            </Section>
          </>
        )}
      </Screen>
      <SheetHeader title="Keep" />
    </>
  )
}
