import { useState, type ReactNode } from 'react'
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import Animated, { SlideInDown, SlideInUp } from 'react-native-reanimated'
import { confirm } from '../../kit/confirm'
import { done, thump, tick } from '../../kit/feel'
import { Glyph } from '../../kit/ui'
import { dayBefore, daysBetween, ignore, isFriend, lastTime, linkTo, log, real, remove, rhythm, takeBack, trend, unlog, WEIGHT, addFriend, type Friend, type Kind, type Reach, type Stranger } from './core'
import { dropFace } from './faces'
import { colorOf, INK, ROUND, useLook } from './look'
import { store } from './store'

const WAYS: [Kind, string, 'person.2.fill' | 'phone.fill' | 'message.fill', number][] = [['seen', 'Saw', 'person.2.fill', 68], ['call', 'Called', 'phone.fill', 56], ['text', 'Texted', 'message.fill', 46]]
const ago = (n: number) => (n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 60 ? `${n} days ago` : `${Math.round(n / 30)} months ago`)
const LAST: Record<Kind, string> = { seen: 'You saw each other', call: 'You called', text: 'You texted' }

/** How it is going with someone, in words. */
export function story(f: Friend, day: string): string {
  const last = lastTime(f), way = trend(f, day), often = rhythm(f)
  return [
    last ? `${LAST[last.kind]} ${ago(daysBetween(last.day, day))}.` : 'Nothing counted yet.',
    way === 'closer' ? 'Coming closer.' : way === 'apart' ? 'Drifting away.' : '',
    often ? `Usually in touch every ${often === 1 ? 'day' : `${often} days`}.` : '',
  ].filter(Boolean).join(' ')
}

function Word({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" hitSlop={10} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.5 }}><Text style={s.word}>{label}</Text></Pressable>
}

/** The last twelve weeks with someone. Bigger dots count for more. */
function Trail({ friend, day }: { friend: Friend; day: string }) {
  const from = dayBefore(day, 84)
  return (
    <View accessible accessibilityLabel={`In touch on ${new Set(real(friend).filter((c) => c.day > from).map((c) => c.day)).size} days in the last 12 weeks`} style={s.trail}>
      <View style={s.thread} />
      {real(friend).filter((c) => c.day > from && c.day <= day).map((c) => {
        const big = 8 + WEIGHT[c.kind] * 14
        return <View key={c.day + c.kind} style={[s.dot, { left: `${(daysBetween(from, c.day) / 84) * 100}%`, width: big, height: big, borderRadius: big / 2, marginLeft: -big, marginTop: -big / 2 }]} />
      })}
    </View>
  )
}

export function FriendCard({ friend, face, reach, day, bottom, onRename, onFace, onReach, onClose }: { friend: Friend; face?: string; onFace: () => void; reach?: Reach; day: string; bottom: number; onRename: () => void; /** Asks for a number or a name. */ onReach: (how: keyof Reach) => void; onClose: () => void }) {
  const fill = colorOf(friend.color)
  // It can't see whether you sent something. Opening the chat counts, and the button above takes it back.
  const write = async (how: keyof Reach) => {
    const link = linkTo(reach, how)
    if (!link) return onReach(how)
    try {
      await Linking.openURL(link)
      store.set((d) => log(d, friend.id, { day, kind: 'text', from: 'hand', by: 'me' }))
    } catch {
      Alert.alert('That chat did not open', `Hold the button to change how to reach ${friend.name}.`)
    }
  }
  return (
    <Animated.View entering={SlideInDown.springify().damping(17)} style={[s.card, { backgroundColor: fill, bottom: bottom + 10 }]}>
      <View style={s.head}>
        {face && <Image source={{ uri: face }} style={s.face} />}
        <Text numberOfLines={1} style={[s.big, { color: INK }]}>{friend.name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={onClose}><Glyph name="xmark" size={18} color={INK} /></Pressable>
      </View>
      <Text style={[s.text, { color: INK }]}>{story(friend, day)}</Text>
      <Trail friend={friend} day={day} />
      <View style={s.ways}>
        {WAYS.map(([kind, label, icon, size]) => {
          const on = real(friend).some((c) => c.day === day && c.kind === kind)
          return (
            <Pressable
              key={kind} accessibilityRole="button" accessibilityLabel={`${label} today`} accessibilityState={{ selected: on }}
              onPress={() => {
                if (on) tick(); else thump()
                store.set((d) => (on ? unlog(d, friend.id, day, kind) : log(d, friend.id, { day, kind, from: 'hand' })))
              }}
              style={({ pressed }) => [s.way, pressed && { transform: [{ scale: 0.93 }] }]}
            >
              <View style={s.seat}><View style={[s.round, { width: size, height: size, borderRadius: size / 2 }, on && { backgroundColor: INK }]}><Glyph name={on ? 'checkmark' : icon} size={size * 0.38} color={on ? fill : INK} /></View></View>
              <Text style={[s.word, { textAlign: 'center' }]}>{label}</Text>
            </Pressable>
          )
        })}
      </View>
      <View style={s.choices}>
        {([['phone', 'iMessage'], ['messenger', 'Messenger']] as const).map(([how, label]) => (
          <Pressable key={how} accessibilityRole="button" accessibilityLabel={`Write to ${friend.name} on ${label}`} onPress={() => void write(how)} onLongPress={() => onReach(how)} style={({ pressed }) => [s.chip, s.write, pressed && { opacity: 0.7 }]}>
            <Glyph name={reach?.[how] ? 'arrow.up.right' : 'plus'} size={14} color={fill} />
            <Text style={[s.chipText, { color: fill }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.foot}>
        {lastTime(friend) && <Word label="Take back last" onPress={() => { tick(); store.set((d) => takeBack(d, friend.id)) }} />}
        <Word label="Rename" onPress={onRename} />
        <Word label="Photo" onPress={onFace} />
        <Word label="Remove" onPress={() => confirm(`Remove ${friend.name}?`, 'Everything counted for them goes too.', 'Remove', () => { onClose(); dropFace(friend.id); store.set((d) => remove(d, friend.id)) })} />
      </View>
    </Animated.View>
  )
}

/** Sits at the top, where a keyboard never covers it. */
export function NameCard({ start, top, label, keys = 'default', mayClear, onDone, onClose }: { start: string; top: number; label: string; keys?: 'default' | 'phone-pad' | 'url'; /** Saving it empty takes it away. */ mayClear?: boolean; onDone: (name: string) => void; onClose: () => void }) {
  const c = useLook(), [name, setName] = useState(start), ready = Boolean(name.trim()) || Boolean(mayClear && start)
  const go = () => { if (ready) { done(); onDone(name.trim()) } else onClose() }
  return (
    <Animated.View entering={SlideInUp.springify().damping(17)} style={[s.card, s.naming, { backgroundColor: c.card, top }]}>
      <TextInput autoFocus accessibilityLabel={label} value={name} onChangeText={setName} placeholder={label} placeholderTextColor={c.soft} maxLength={keys === 'default' ? 40 : 120} keyboardType={keys} autoCapitalize={keys === 'default' ? 'words' : 'none'} autoCorrect={false} returnKeyType="done" onSubmitEditing={go} style={[s.input, { color: c.ink }]} />
      <Pressable accessibilityRole="button" accessibilityLabel={ready ? 'Save' : 'Cancel'} onPress={go} style={[s.go, { backgroundColor: c.me }]}><Glyph name={ready ? 'checkmark' : 'xmark'} size={17} color={c.eye} /></Pressable>
    </Animated.View>
  )
}

/** A name that got in touch. The app asks once, and remembers. */
export function StrangerCard({ stranger, friends, bottom, onClose }: { stranger: Stranger; friends: Friend[]; bottom: number; onClose: () => void }) {
  const c = useLook(), first = stranger.name.split(' ')[0].toLowerCase(), days = new Set(stranger.hits.map((h) => h.day)).size
  const likely = [...friends].sort((a, b) => Number(b.name.toLowerCase().startsWith(first)) - Number(a.name.toLowerCase().startsWith(first)))
  const chip = (key: string, label: ReactNode, color: string, ink: string, onPress: () => void) => <Pressable key={key} accessibilityRole="button" onPress={() => { tick(); onPress() }} style={({ pressed }) => [s.chip, { backgroundColor: color }, pressed && { opacity: 0.6 }]}><Text style={[s.chipText, { color: ink }]}>{label}</Text></Pressable>
  return (
    <Animated.View entering={SlideInDown.springify().damping(17)} style={[s.card, { backgroundColor: c.card, bottom: bottom + 10 }]}>
      <View style={s.head}>
        <Text numberOfLines={2} style={[s.big, { color: c.ink }]}>Who is {stranger.name}?</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Later" hitSlop={12} onPress={onClose}><Glyph name="xmark" size={18} color={c.ink} /></Pressable>
      </View>
      <Text style={[s.text, { color: c.soft }]}>{`Got in touch on ${days} ${days === 1 ? 'day' : 'days'}${stranger.source ? `, through ${stranger.source}` : ''}.`}</Text>
      <View style={s.choices}>
        {chip('new', 'A new friend', c.me, c.eye, () => store.set((d) => addFriend(d, stranger.name)))}
        {chip('no', 'Leave out', c.sky, c.ink, () => store.set((d) => ignore(d, stranger.name)))}
      </View>
      {friends.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.list}>
        {likely.map((f) => chip(String(f.id), f.name, colorOf(f.color), INK, () => store.set((d) => isFriend(d, stranger.name, f.id))))}
      </ScrollView>}
    </Animated.View>
  )
}

const s = StyleSheet.create({
  card: { position: 'absolute', left: 12, right: 12, borderRadius: 32, borderCurve: 'continuous', padding: 20, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  big: { flex: 1, fontFamily: ROUND, fontSize: 28, lineHeight: 33, fontWeight: '800', letterSpacing: -0.4 },
  face: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: INK },
  text: { fontFamily: ROUND, fontSize: 16, lineHeight: 21, fontWeight: '500' },
  word: { fontFamily: ROUND, fontSize: 15, lineHeight: 20, fontWeight: '700', color: INK },
  trail: { height: 26, marginRight: 2 },
  thread: { position: 'absolute', left: 0, right: 0, top: 12, height: 2, borderRadius: 1, backgroundColor: 'rgba(32,20,58,0.25)' },
  dot: { position: 'absolute', top: 13, backgroundColor: INK },
  ways: { flexDirection: 'row', justifyContent: 'space-around' },
  way: { width: 92, gap: 4 },
  seat: { height: 68, alignItems: 'center', justifyContent: 'flex-end' },
  round: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.42)' },
  foot: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 },
  naming: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingRight: 10 },
  input: { flex: 1, fontFamily: ROUND, fontSize: 24, fontWeight: '700', paddingVertical: 6 },
  go: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  choices: { flexDirection: 'row', gap: 8 },
  bleed: { marginHorizontal: -20 },
  list: { gap: 8, paddingHorizontal: 20 },
  chip: { minHeight: 44, paddingHorizontal: 18, borderRadius: 22, justifyContent: 'center' },
  write: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: INK },
  chipText: { fontFamily: ROUND, fontSize: 16, fontWeight: '700' },
})
