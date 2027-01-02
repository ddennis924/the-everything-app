import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { askAll, DOORS, openSettings, PLACES, stateOf, type Place, type State } from '../../kit/doors'
import { ActionRow, Body, Row, Screen, Section } from '../../kit/ui'

const SAYS: Record<State, string> = { yes: 'Allowed', no: 'Not allowed', ask: 'Not asked yet', asked: 'Asked', gone: '' }

/** What the apps here may use of the iPhone. iOS asks once for all of them, and only what was asked about has a switch in Settings. */
export default function Allowed() {
  const [now, setNow] = useState<Partial<Record<Place, State>> | null>(null), [asking, setAsking] = useState<Place | 'all' | null>(null)
  const look = async () => setNow(Object.fromEntries(await Promise.all(PLACES.map(async (p) => [p, await stateOf(p)]))))
  useEffect(() => {
    void look()
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void look() })
    return () => sub.remove()
  }, [])
  const ask = async (what: () => Promise<unknown>, which: Place | 'all') => {
    if (asking) return
    setAsking(which)
    await what().catch(() => {})
    await look()
    setAsking(null)
  }
  const shown = PLACES.filter((p) => now && now[p] !== 'gone'), left = shown.filter((p) => now![p] === 'ask')
  return (
    <Screen glow>
      <Body>{left.length ? 'Your iPhone asks about each of these once, for all your apps together. After that, each has a switch in Settings.' : 'Your iPhone asked about everything. You can change your mind in Settings.'}</Body>
      <Section footer={left.length ? 'Say no to anything you like. Nothing is read until an app needs it.' : undefined}>
        {left.length > 0 && <ActionRow label="Ask for everything" busy={asking !== null} onPress={() => void ask(() => askAll((p) => setAsking(p)), 'all')} />}
        <ActionRow label="Open Settings" onPress={() => void openSettings()} />
      </Section>
      {now && (
        <Section>
          {shown.map((p) => (
            <Row key={p} label={DOORS[p].name} hint={DOORS[p].for} value={asking === p ? 'Asking' : SAYS[now[p]!]} onPress={() => (now[p] === 'ask' ? void ask(DOORS[p].ask, p) : void openSettings())} />
          ))}
        </Section>
      )}
    </Screen>
  )
}
