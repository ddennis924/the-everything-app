import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useHeaderHeight } from 'expo-router/react-navigation'
import { useCallback, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { Chat } from '../../apps/builder/Chat'
import { follow, line, live, send, useLine } from '../../apps/builder/link'
import { Stage } from '../../apps/builder/Stage'
import { forgetDraft, store } from '../../apps/builder/store'
import { Bar } from '../../kit/bar'
import { confirm } from '../../kit/confirm'
import { useStore } from '../../kit/store'
import { useColors } from '../../kit/theme'

/** The app you're making, with the conversation about it right below. */
export default function Build() {
  useLine()
  const { app: folder } = useLocalSearchParams<{ app: string }>(), c = useColors(), top = useHeaderHeight()
  const l = useStore(live), state = useStore(line), app = l.app?.folder === folder ? l.app : null
  const [whole, setWhole] = useState(false), [round, setRound] = useState(0)
  useFocusEffect(useCallback(() => follow(folder), [folder]))
  const name = app?.name ?? l.apps?.find((a) => a.folder === folder)?.name ?? store.get().drafts.find((a) => a.folder === folder)?.name ?? ''
  const mine = l.apps?.find((a) => a.folder === folder)?.draft
  const problem = l.sorry || (state === 'open' ? '' : state === 'refused' ? "Your server doesn't accept this iPhone any more. Connect it again." : app ? 'Not connected. You can still use the app.' : '')

  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <KeyboardAvoidingView behavior="padding" style={[s.page, { backgroundColor: c.page, paddingTop: top }]}>
        <View style={s.page}><Stage key={`${folder} ${round}`} folder={folder} draft={app?.draft ?? null} /></View>
        {!whole && <Chat app={app} problem={problem} onSend={(text) => send({ type: 'say', folder, text })} onStop={() => send({ type: 'stop', folder })} />}
      </KeyboardAvoidingView>
      <Bar right={[
        { icon: whole ? 'rectangle.bottomhalf.inset.filled' : 'rectangle', label: whole ? 'Show the chat' : 'Hide the chat', onPress: () => setWhole(!whole) },
        { icon: 'ellipsis', label: 'More', menu: [
          { icon: 'checkmark.circle', label: 'Keep in Everything', onPress: () => router.push({ pathname: '/builder/keep', params: { app: folder } }) },
          { icon: 'clock.arrow.circlepath', label: 'Go back to a version', onPress: () => router.push({ pathname: '/builder/versions', params: { app: folder } }) },
          { icon: 'eraser', label: 'Clear what I tried', onPress: () => confirm('Clear what you tried?', 'What you put into this unfinished version is removed. The finished app keeps its own.', 'Clear', () => { forgetDraft(folder); setRound(round + 1) }) },
          ...(mine ? [{ icon: 'trash' as const, label: 'Throw away', onPress: () => confirm(`Throw away ${name}?`, 'The unfinished version, its chat and its older versions are gone for good. If you kept this app before, that one stays.', 'Throw away', () => { if (send({ type: 'remove', folder })) { forgetDraft(folder); router.back() } }) }] : []),
        ] },
      ]} />
    </>
  )
}

const s = StyleSheet.create({ page: { flex: 1 } })
