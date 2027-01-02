import { useState, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { confirm } from '../../kit/confirm'
import { done, thump, tick } from '../../kit/feel'
import { Look } from '../../kit/theme'
import { Glyph, MenuButton } from '../../kit/ui'
import { fromAbove, fromBelow } from './calm'
import { openChat } from './chat'
import { addFriend, closeness, dayBefore, daysBetween, ignore, isFriend, lastTime, linkTo, log, real, remove, rhythm, takeBack, trend, unlog, WEIGHT, type Friend, type Kind, type Reach, type Stranger } from './core'
import { photoFromContacts } from './Contacts'
import { dropFace, forgetFace } from './faces'
import { Glass, ICON, useSky } from './glass'
import { colorOf, Someone } from './Someone'
import { store } from './store'

// Everything that opens over the map: one pane of glass at a time, with only plain color on it.

const WAYS: [Kind, string][] = [['text', 'Texted'], ['call', 'Called'], ['seen', 'Saw']]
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

function Off({ label = 'Close', onPress }: { label?: string; onPress: () => void }) {
  const c = useSky()
  return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={onPress} style={[s.off, { backgroundColor: c.fill }]}><Glyph name="xmark" size={14} color={c.ink} /></Pressable>
}

/** The last twelve weeks with someone. Bigger dots count for more. */
function Trail({ friend, day }: { friend: Friend; day: string }) {
  const c = useSky(), from = dayBefore(day, 84), recent = real(friend).filter((x) => x.day > from && x.day <= day)
  return (
    <View accessible accessibilityLabel={`In touch on ${new Set(recent.map((x) => x.day)).size} days in the last 12 weeks`} style={s.trail}>
      <View style={[s.thread, { backgroundColor: c.fill }]} />
      {recent.map((x) => {
        const big = 8 + WEIGHT[x.kind] * 14
        return <View key={x.day + x.kind} style={[s.dot, { backgroundColor: colorOf(friend.color), left: `${(daysBetween(from, x.day) / 84) * 100}%`, width: big, height: big, borderRadius: big / 2, marginLeft: -big, marginTop: -big / 2 }]} />
      })}
    </View>
  )
}

interface FriendProps { friend: Friend; face?: string; reach?: Reach; day: string; bottom: number; onFace: () => void; onRename: () => void; /** Asks for a number or a name. */ onReach: (how: keyof Reach) => void; onClose: () => void }
export function FriendPanel({ friend, face, reach, day, bottom, onFace, onRename, onReach, onClose }: FriendProps) {
  const c = useSky()
  const write = async (how: keyof Reach) => {
    const link = linkTo(reach, how)
    if (link) await openChat(friend, link, day); else onReach(how)
  }
  return (
    <Animated.View pointerEvents="box-none" entering={fromBelow()} style={[s.place, { bottom: bottom + 10 }]}>
      <Glass style={[s.pane, s.under]}>
        <View style={s.corners}>
          <Look.Provider value={{ soft: c.ink }}><MenuButton label={`More about ${friend.name}`} items={[
            { label: 'Rename', icon: 'pencil', onPress: onRename },
            { label: 'Change number', icon: 'message', onPress: () => onReach('phone') },
            { label: 'Change Messenger name', icon: 'bubble.left.and.bubble.right', onPress: () => onReach('messenger') },
            { label: 'Take back last time', icon: 'arrow.uturn.backward', disabled: !lastTime(friend), onPress: () => { tick(); store.set((d) => takeBack(d, friend.id)) } },
            { label: 'Use photo from Contacts', icon: 'person.crop.circle', onPress: () => void photoFromContacts(friend) },
            { label: 'Remove photo', icon: 'person.crop.circle.badge.xmark', disabled: !face, onPress: () => dropFace(friend.id) },
            { label: 'Remove friend', icon: 'trash', danger: true, onPress: () => confirm(`Remove ${friend.name}?`, 'Everything counted for them goes too.', 'Remove', () => { onClose(); forgetFace(friend.id); store.set((d) => remove(d, friend.id)) }) },
          ]} /></Look.Provider>
          <Off onPress={onClose} />
        </View>
        <Text numberOfLines={1} style={[s.name, { color: c.ink }]}>{friend.name}</Text>
        <Text style={[s.text, s.center, { color: c.soft }]}>{story(friend, day)}</Text>
        <Trail friend={friend} day={day} />
        <View style={s.row}>
          {WAYS.map(([kind, label]) => {
            const on = real(friend).some((x) => x.day === day && x.kind === kind)
            return (
              <Pressable
                key={kind} accessibilityRole="button" accessibilityLabel={`${label} today`} accessibilityState={{ selected: on }}
                onPress={() => {
                  if (on) tick(); else thump()
                  store.set((d) => (on ? unlog(d, friend.id, day, kind) : log(d, friend.id, { day, kind, from: 'hand' })))
                }}
                style={({ pressed }) => [s.way, { backgroundColor: on ? c.on : c.fill }, pressed && s.pressed]}
              >
                <Glyph name={on ? 'checkmark' : ICON[kind]} size={20} color={on ? c.onInk : c.ink} />
                <Text style={[s.small, { color: on ? c.onInk : c.ink }]}>{label}</Text>
              </Pressable>
            )
          })}
        </View>
        <View style={s.row}>
          {([['phone', 'iMessage'], ['messenger', 'Messenger']] as const).map(([how, label]) => (
            <Pressable key={how} accessibilityRole="button" accessibilityLabel={`Write to ${friend.name} on ${label}`} onPress={() => void write(how)} style={({ pressed }) => [s.write, { backgroundColor: c.fill }, pressed && s.pressed]}>
              <Glyph name={reach?.[how] ? 'arrow.up.right' : 'plus'} size={14} color={c.soft} />
              <Text style={[s.strong, { color: c.ink }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </Glass>
      <Pressable accessibilityRole="button" accessibilityLabel={face ? `Change the photo of ${friend.name}` : `Add a photo of ${friend.name}`} onPress={onFace} style={({ pressed }) => [s.portrait, pressed && s.pressed]}>
        <Someone id={friend.id} color={friend.color} face={face} size={PORTRAIT} close={closeness(friend, day)} still />
        <View style={[s.camera, { backgroundColor: c.plain, borderColor: c.edge }, !face && s.wide]}>
          <Glyph name="camera.fill" size={14} color={c.ink} />
          {!face && <Text style={[s.small, { color: c.ink }]}>Add photo</Text>}
        </View>
      </Pressable>
    </Animated.View>
  )
}

const every = (n: number) => (n === 1 ? 'every day' : n === 7 ? 'every week' : `every ${n} days`)
/** Points out one friend who drifts away, and helps to do something about it. */
export function NudgePanel({ friend, face, day, bottom, onHi, onLater }: { friend: Friend; face?: string; day: string; bottom: number; onHi: () => void; onLater: () => void }) {
  const c = useSky(), last = lastTime(friend), often = rhythm(friend), days = last ? daysBetween(last.day, day) : 0
  return (
    <Animated.View entering={fromBelow()} style={[s.place, { bottom: bottom + 10 }]}>
      <Glass style={s.pane}>
        <View style={s.head}>
          <Someone id={friend.id} color={friend.color} face={face} size={60} close={closeness(friend, day)} still />
          <View style={s.grow}>
            <Text numberOfLines={2} style={[s.asks, s.whole, { color: c.ink }]}>{friend.name} is drifting away</Text>
            <Text style={[s.text, { color: c.soft }]}>{!last ? 'Nothing counted with them yet.' : often ? `Usually in touch ${every(often)}. Now it has been ${days} days.` : `It has been ${days} days since you were in touch.`}</Text>
          </View>
        </View>
        <View style={s.row}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Say hi to ${friend.name}`} onPress={onHi} style={({ pressed }) => [s.write, { backgroundColor: c.on }, pressed && s.pressed]}><Text style={[s.strong, { color: c.onInk }]}>Say hi</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={onLater} style={({ pressed }) => [s.write, { backgroundColor: c.fill }, pressed && s.pressed]}><Text style={[s.strong, { color: c.ink }]}>Not now</Text></Pressable>
        </View>
      </Glass>
    </Animated.View>
  )
}

/** Sits at the top, where a keyboard never covers it. */
export function NamePanel({ start, top, label, keys = 'default', most = keys === 'default' ? 40 : 120, mayClear, onDone, onClose }: { start: string; top: number; label: string; /** How many letters fit. */ most?: number; keys?: 'default' | 'phone-pad' | 'url'; /** Saving it empty takes it away. */ mayClear?: boolean; onDone: (name: string) => void; onClose: () => void }) {
  const c = useSky(), [name, setName] = useState(start), ready = Boolean(name.trim()) || Boolean(mayClear && start)
  const go = () => { if (ready) { done(); onDone(name.trim()) } else onClose() }
  return (
    <Animated.View entering={fromAbove()} style={[s.place, { top }]}>
      <Glass style={s.naming}>
        <TextInput autoFocus keyboardAppearance="dark" accessibilityLabel={label} value={name} onChangeText={setName} placeholder={label} placeholderTextColor={c.soft} maxLength={most} keyboardType={keys} autoCapitalize={keys === 'default' ? 'words' : 'none'} autoCorrect={false} returnKeyType="done" onSubmitEditing={go} style={[s.input, { color: c.ink }]} />
        <Pressable accessibilityRole="button" accessibilityLabel={ready ? 'Save' : 'Cancel'} onPress={go} style={[s.go, { backgroundColor: c.on }]}><Glyph name={ready ? 'checkmark' : 'xmark'} size={17} color={c.onInk} /></Pressable>
      </Glass>
    </Animated.View>
  )
}

/** A name that got in touch. The app asks once, and remembers. */
export function StrangerPanel({ stranger, friends, faces, bottom, onClose }: { stranger: Stranger; friends: Friend[]; faces: Record<string, string>; bottom: number; onClose: () => void }) {
  const c = useSky(), first = stranger.name.split(' ')[0].toLowerCase(), days = new Set(stranger.hits.map((h) => h.day)).size
  const likely = [...friends].sort((a, b) => Number(b.name.toLowerCase().startsWith(first)) - Number(a.name.toLowerCase().startsWith(first)))
  return (
    <Animated.View entering={fromBelow()} style={[s.place, { bottom: bottom + 10 }]}>
      <Glass style={s.pane}>
        <View style={s.head}>
          <Text numberOfLines={2} style={[s.title, { color: c.ink }]}>Who is {stranger.name}?</Text>
          <Off label="Later" onPress={onClose} />
        </View>
        <Text style={[s.text, { color: c.soft }]}>{`Got in touch on ${days} ${days === 1 ? 'day' : 'days'}${stranger.source ? `, through ${stranger.source}` : ''}.`}</Text>
        {friends.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.list}>
          {likely.map((f) => (
            <Pressable key={f.id} accessibilityRole="button" onPress={() => { tick(); store.set((d) => isFriend(d, stranger.name, f.id)) }} style={({ pressed }) => [s.someone, pressed && s.pressed]}>
              <Someone id={f.id} color={f.color} face={faces[f.id]} size={60} close={0.5} still />
              <Text numberOfLines={1} style={[s.small, { color: c.ink }]}>{f.name}</Text>
            </Pressable>
          ))}
        </ScrollView>}
        <View style={s.row}>
          <Pressable accessibilityRole="button" onPress={() => { tick(); store.set((d) => addFriend(d, stranger.name)) }} style={[s.write, { backgroundColor: c.on }]}><Text style={[s.strong, { color: c.onInk }]}>A new friend</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={() => { tick(); store.set((d) => ignore(d, stranger.name)) }} style={[s.write, { backgroundColor: c.fill }]}><Text style={[s.strong, { color: c.ink }]}>Leave out</Text></Pressable>
        </View>
      </Glass>
    </Animated.View>
  )
}

/** How tall the question is, so the map can make room. */
export const ASKING = 214
/** The question of the day. The map is the answer: pick how, then tap everyone it goes for. */
export function QuestionPanel({ when, kind, count, bottom, onKind, onDone, onLater }: { when: 'today' | 'yesterday'; kind: Kind; count: number; bottom: number; onKind: (k: Kind) => void; onDone: () => void; onLater: () => void }) {
  const c = useSky()
  return (
    <Animated.View entering={fromBelow()} style={[s.place, { bottom: bottom + 10 }]}>
      <Glass style={[s.pane, s.question]}>
        <View style={s.head}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[s.asks, { color: c.ink }]}>Who did you talk to {when}?</Text>
          <Off label="Later" onPress={onLater} />
        </View>
        <View style={[s.segments, { backgroundColor: c.fill }]}>
          {WAYS.map(([k, label]) => (
            <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: k === kind }} onPress={() => { tick(); onKind(k) }} style={[s.segment, k === kind && { backgroundColor: c.on }]}>
              <Glyph name={ICON[k]} size={15} color={k === kind ? c.onInk : c.ink} />
              <Text style={[s.small, { color: k === kind ? c.onInk : c.ink }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityRole="button" onPress={() => { done(); onDone() }} style={({ pressed }) => [s.finish, { backgroundColor: count ? c.on : c.fill }, pressed && s.pressed]}>
          <Text style={[s.strong, { color: count ? c.onInk : c.ink }]}>{count ? `That's everyone (${count})` : 'Nobody'}</Text>
        </Pressable>
      </Glass>
    </Animated.View>
  )
}

/** A tall pane for longer things. The kit's rows take on its colors. */
export function TallPanel({ title, top, bottom, onClose, children }: { title: string; top: number; bottom: number; onClose: () => void; children: ReactNode }) {
  const c = useSky()
  return (
    <Animated.View entering={fromBelow()} style={[s.place, { top, bottom: bottom + 10 }]}>
      <Glass style={s.tall}>
        <View style={[s.head, s.tallHead]}>
          <Text style={[s.title, { color: c.ink }]}>{title}</Text>
          <Off onPress={onClose} />
        </View>
        <Look.Provider value={{ card: c.fill, ink: c.ink, soft: c.soft, faint: c.soft, line: c.fill, tint: c.ink }}>
          <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={s.inside}>{children}</ScrollView>
        </Look.Provider>
      </Glass>
    </Animated.View>
  )
}

const PORTRAIT = 124
const s = StyleSheet.create({
  place: { position: 'absolute', left: 12, right: 12 },
  pane: { borderRadius: 36, borderCurve: 'continuous', padding: 18, gap: 14 },
  pressed: { opacity: 0.6 },
  off: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },

  under: { marginTop: PORTRAIT / 2, paddingTop: PORTRAIT / 2 + 14 },
  corners: { position: 'absolute', left: 12, right: 14, top: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  portrait: { position: 'absolute', top: 0, alignSelf: 'center', width: PORTRAIT, height: PORTRAIT, alignItems: 'center' },
  camera: { position: 'absolute', right: 0, bottom: 2, width: 34, height: 34, borderRadius: 17, borderWidth: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  wide: { right: undefined, bottom: -6, width: 116 },

  name: { fontSize: 36, lineHeight: 42, fontWeight: '300', letterSpacing: -0.9, textAlign: 'center' },
  title: { flex: 1, fontSize: 28, lineHeight: 34, fontWeight: '300', letterSpacing: -0.6 },
  asks: { flex: 1, fontSize: 24, lineHeight: 30, fontWeight: '300', letterSpacing: -0.5 },
  grow: { flex: 1, gap: 2 },
  whole: { flex: undefined },
  text: { fontSize: 16, lineHeight: 21 },
  center: { textAlign: 'center' },
  small: { fontSize: 14, lineHeight: 18, fontWeight: '500' },
  strong: { fontSize: 17, lineHeight: 22, fontWeight: '500' },

  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', gap: 8 },
  way: { flex: 1, height: 66, borderRadius: 22, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', gap: 5 },
  write: { flex: 1, height: 50, borderRadius: 25, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },

  trail: { height: 24, marginRight: 2 },
  thread: { position: 'absolute', left: 0, right: 0, top: 10, height: 4, borderRadius: 2 },
  dot: { position: 'absolute', top: 12 },

  naming: { flexDirection: 'row', alignItems: 'center', height: 64, borderRadius: 32, paddingLeft: 22, paddingRight: 9 },
  input: { flex: 1, fontSize: 24, fontWeight: '300', paddingVertical: 6 },
  go: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },

  bleed: { marginHorizontal: -18 },
  list: { gap: 14, paddingHorizontal: 18 },
  someone: { width: 64, alignItems: 'center', gap: 5 },

  question: { height: ASKING - 20, justifyContent: 'space-between' },
  segments: { flexDirection: 'row', height: 46, borderRadius: 23, padding: 4 },
  segment: { flex: 1, borderRadius: 19, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  finish: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },

  tall: { flex: 1, borderRadius: 36, borderCurve: 'continuous', overflow: 'hidden' },
  tallHead: { paddingLeft: 22, paddingRight: 16, paddingTop: 16, paddingBottom: 8 },
  inside: { padding: 14, gap: 26, paddingBottom: 28 },
})
