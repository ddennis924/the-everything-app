import { useLocalSearchParams } from 'expo-router'
import { live, send, useLine } from '../../apps/builder/link'
import { tick } from '../../kit/feel'
import { closeSheet, SheetHeader } from '../../kit/nav'
import { useStore } from '../../kit/store'
import { Body, Row, Screen, Section } from '../../kit/ui'

/** Every version of an app, newest first. Going back keeps the newer ones here. */
export default function Versions() {
  useLine()
  const { app: folder } = useLocalSearchParams<{ app: string }>(), { app } = useStore(live)
  const mine = app?.folder === folder ? app : null
  return (
    <>
      <Screen>
        {mine?.versions.length ? (
          <Section footer="Tap one to go back to it. The others stay here, and what you entered in the app stays too.">
            {mine.versions.toReversed().map((v) => (
              <Row key={v.id} label={v.what} hint={`${new Date(v.at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}${v.kept ? ', kept' : ''}`} picked={v.id === mine.at} onPress={() => { if (v.id === mine.at) return closeSheet(); if (send({ type: 'back', folder, id: v.id })) { tick(); closeSheet() } }} />
            ))}
          </Section>
        ) : <Body soft>There are no versions yet.</Body>}
      </Screen>
      <SheetHeader title="Versions" />
    </>
  )
}
