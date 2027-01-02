import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder } from 'expo-audio'
import { useEffect, useState } from 'react'
import { Pressable, Share, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native'
import { confirm } from '../../kit/confirm'
import { longDay } from '../../kit/date'
import { tick } from '../../kit/feel'
import { Sheet } from '../../kit/Sheet'
import { useStore } from '../../kit/store'
import { Look, SERIF, useColors } from '../../kit/theme'
import { Body, Card, Glyph } from '../../kit/ui'
import { Tap } from './Bits'
import { removeDream, setDream, type Clip, type Dream } from './core'
import { useSheetLook } from './look'
import { Memo } from './Memo'
import { store } from './store'
import { folderOf, lengthOf, VOICE } from './voice'
import { StillWave } from './Wave'

function Small({ name, label, onPress }: { name: 'square.and.arrow.up' | 'trash'; label: string; onPress: () => void }) {
  const c = useColors()
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.small, pressed && s.dim]}><Glyph name={name} size={17} color={c.soft} /></Pressable>
}

function List({ day }: { day: string }) {
  const c = useColors(), dreams = useStore(store).dreams ?? []
  // One player for all of them. The recorder only says which folder they are in.
  const folder = folderOf(useAudioRecorder(VOICE).uri), player = useAudioPlayer(null, { updateInterval: 100 }), { playing, didJustFinish, currentTime } = useAudioPlayerStatus(player), [name, setName] = useState('')
  useEffect(() => { if (didJustFinish) setName('') }, [didJustFinish])
  const load = async (clip: Clip) => {
    setName(clip.name)
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {})
    player.replace({ uri: folder + clip.name })
  }
  const play = async (clip: Clip) => {
    tick()
    if (name === clip.name) return playing ? player.pause() : player.play()
    await load(clip)
    player.play()
  }
  const seek = async (clip: Clip, to: number) => {
    tick()
    if (name !== clip.name) await load(clip)
    await player.seekTo(to * clip.secs).catch(() => {})
    player.play()
  }
  /** iOS asks where to: an app, a message or Files. With more than one recording, it goes one after the other. */
  const send = async (x: Dream) => {
    for (const clip of x.clips ?? []) if ((await Share.share({ url: folder + clip.name })).action === Share.dismissedAction) return
    if (!x.clips?.length) await Share.share({ message: x.text.trim() })
  }
  const remove = (x: Dream) => confirm('Delete this dream?', "You can't undo this.", 'Delete', () => {
    if (x.clips?.some((clip) => clip.name === name)) { player.pause(); setName('') }
    store.set(removeDream(x.day))
  })
  return dreams.map((x) => (
    <Card key={x.day}>
      <View style={s.top}>
        <Body bold style={s.day}>{x.day === day ? 'Last night' : longDay(x.day)}</Body>
        <Small name="square.and.arrow.up" label="Send" onPress={() => void send(x).catch(() => {})} />
        <Small name="trash" label="Delete" onPress={() => remove(x)} />
      </View>
      {x.clips?.map((clip) => {
        const mine = name === clip.name, on = mine && playing
        return (
          <View key={clip.name} style={s.clip}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${on ? 'Pause' : 'Play'}, ${lengthOf(clip.secs)}`} onPress={() => void play(clip)} style={({ pressed }) => [s.play, { backgroundColor: c.ink }, pressed && s.dim]}>
              <Glyph name={on ? 'pause.fill' : 'play.fill'} size={17} color={c.card} />
            </Pressable>
            <StillWave wave={clip.wave} played={mine ? currentTime / clip.secs : 0} onSeek={(to) => void seek(clip, to)} />
            <Body small soft style={s.length}>{lengthOf(mine ? currentTime : clip.secs)}</Body>
          </View>
        )
      })}
      {!!x.text.trim() && (x.day === day ? <Words key={x.day} day={day} text={x.text} /> : <Body style={s.text}>{x.text.trim()}</Body>)}
    </Card>
  ))
}

/** What you wrote this morning can still be changed. */
function Words({ day, text }: { day: string; text: string }) {
  const c = useColors(), [now, setNow] = useState(text)
  return <TextInput multiline scrollEnabled={false} accessibilityLabel="Last night's dream" value={now} onChangeText={(v) => { setNow(v); if (v.trim()) store.set(setDream(v, day)) }} style={[s.text, { color: c.ink }]} />
}

/** All your dreams, the newest on top, and a button for one that comes back to you later. */
export function Dreams({ day, onClose }: { day: string; onClose: () => void }) {
  const { height } = useWindowDimensions(), [saying, setSaying] = useState(false), [off, setOff] = useState(false), back = () => setSaying(false)
  return (
    <Look.Provider value={useSheetLook()}>
      <Sheet title="Dreams" onClose={onClose}>
        {saying ? <View style={[s.memo, { height: height * 0.56 }]}><Memo day={day} onDone={back} onNothing={back} onOff={() => { setOff(true); back() }} /></View> : (
          <>
            {off ? <Body soft>Microphone is off in Settings</Body> : <Tap label="Record" onPress={() => { tick(); setSaying(true) }} />}
            <List day={day} />
          </>
        )}
      </Sheet>
    </Look.Provider>
  )
}

const s = StyleSheet.create({
  memo: { paddingHorizontal: 12 },
  top: { flexDirection: 'row', alignItems: 'center', marginVertical: -8, marginRight: -12 },
  day: { flex: 1 },
  small: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  clip: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  play: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  length: { minWidth: 36, textAlign: 'right', fontVariant: ['tabular-nums'] },
  text: { fontFamily: SERIF, fontSize: 19, lineHeight: 28 },
  dim: { opacity: 0.5 },
})
