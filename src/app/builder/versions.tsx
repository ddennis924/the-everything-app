import { useLocalSearchParams } from 'expo-router'
import { live, lookAt, useLine } from '../../apps/builder/link'
import { tick } from '../../kit/feel'
import { closeSheet, SheetHeader } from '../../kit/nav'
import { useStore } from '../../kit/store'
import { Body, Row, Screen, Section } from '../../kit/ui'

/** Every version of an app, newest first. You look at one before you go back to it. */
export default function Versions() {
  useLine()
  const { app: folder } = useLocalSearchParams<{ app: string }>(), { app } = useStore(live)
  const mine = app?.folder === folder ? app : null
  return (
    <>
      <Screen>
        {mine?.versions.length ? (
          <Section footer="Tap one to look at it first. Nothing changes until you choose it, and the others stay here.">
            {mine.versions.toReversed().map((v) => (
              <Row key={v.id} label={v.what} hint={`${new Date(v.at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}${v.kept ? ', kept' : ''}`} picked={v.id === mine.at} onPress={() => { if (v.id === mine.at) return closeSheet(); if (lookAt(v.id)) { tick(); closeSheet() } }} />
            ))}
          </Section>
        ) : <Body soft>There are no versions yet.</Body>}
      </Screen>
      <SheetHeader title="Versions" />
    </>
  )
}
