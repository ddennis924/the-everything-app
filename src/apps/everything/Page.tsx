import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { useLowPowerMode } from '../../kit/battery'
import { today } from '../../kit/date'
import { thump, tick } from '../../kit/feel'
import { useStore } from '../../kit/store'
import { Glyph } from '../../kit/ui'
import { useToday } from '../../kit/useToday'
import { Ahead } from './Ahead'
import { Blob, BOX, Me, type Handle } from './Blob'
import { FriendCard, NameCard, story, StrangerCard } from './Cards'
import { addFriend, closeOf, dayToAsk, freeAngle, halfLife, isDue, log, place, real, rename, setReach, unlog, warmOf, warmth, type Friend, type Kind } from './core'
import { Cutter } from './Cutter'
import { Daily, DAILY } from './Daily'
import { faces, pickPhoto, YOU, type Photo } from './faces'
import { colorOf, INK, ROUND, useLook } from './look'
import { Sources, useCalendar } from './Sources'
import { crowdOf, ME, outer, radius, settle, spot, whereIs, type Room } from './space'
import { store } from './store'

/** What is open over the map. */
type Open = { what: 'friend' | 'rename' | 'phone' | 'messenger'; id: number } | { what: 'new'; angle: number; close: number } | { what: 'stranger' | 'sources' } | null

const SOFT = { damping: 18, stiffness: 110 }

/** Lines of the same closeness. */
function rings(room: Room) {
  return [0.75, 0.5, 0.25].map((close) => `${Array.from({ length: 73 }, (_, i) => {
    const a = (i / 72) * 2 * Math.PI, p = spot(close, a, outer(a, room))
    return `${i ? 'L' : 'M'}${(p.x + BOX / 2).toFixed(1)} ${(p.y + BOX / 2).toFixed(1)}`
  }).join('')}Z`)
}

export default function Page() {
  const c = useLook(), d = useStore(store), day = useToday(), { top, bottom } = useSafeAreaInsets(), screen = useWindowDimensions()
  const reduced = useReducedMotion(), saving = useLowPowerMode(), still = reduced || saving
  const [open, setOpen] = useState<Open>(null), [size, setSize] = useState({ w: screen.width, h: screen.height })
  // A keyboard may take room. The map stays where it is.
  const typing = open !== null && ['new', 'rename', 'phone', 'messenger'].includes(open.what)
  useCalendar()

  const room = useMemo<Room>(() => ({ ...size, top: top + 16, bottom: bottom + 92 }), [size, top, bottom])
  const middle = room.top + (room.h - room.top - room.bottom) / 2, lines = useMemo(() => rings(room), [room])
  const crowd = crowdOf(d.friends.length)
  const all = useMemo(() => {
    const warm = d.friends.map((f) => ({ id: f.id, angle: f.angle, warm: warmth(f, day), close: closeOf(warmth(f, day)) })), to = settle(warm, room)
    return warm.map((f) => {
      const angle = to.get(f.id)!
      return { ...f, angle, r: radius(f.close, crowd), ...spot(f.close, angle, outer(angle, room)) }
    })
  }, [d.friends, day, room, crowd])

  const handles = useRef(new Map<number, Handle>())
  const hold = useCallback((id: number, h: Handle | null) => { if (h) handles.current.set(id, h); else handles.current.delete(id) }, [])

  // Moving over the map, and closer to it.
  const ahead = useSharedValue(0), x = useSharedValue(0), y = useSharedValue(0), zoom = useSharedValue(1), view = useRef({ x: 0, y: 0, zoom: 1 })
  const camera = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: zoom.value }] }))
  const moveTo = (to: { x: number; y: number; zoom: number }, soft = false) => {
    view.current = to
    x.value = soft ? withSpring(to.x, SOFT) : to.x
    y.value = soft ? withSpring(to.y, SOFT) : to.y
    zoom.value = soft ? withSpring(to.zoom, SOFT) : to.zoom
  }
  /** A place on the screen, seen from you. */
  const onMap = (px: number, py: number) => {
    const v = view.current
    return { x: (px - size.w / 2 - v.x) / v.zoom, y: (py - size.h / 2 - v.y) / v.zoom + size.h / 2 - middle }
  }
  const under = (p: { x: number; y: number }) => all.filter((f) => Math.hypot(f.x - p.x, f.y - p.y) < f.r + 12).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]

  const pick = (id: number) => {
    tick()
    setOpen({ what: 'friend', id })
    // Nobody hides behind their own card.
    const f = all.find((a) => a.id === id)
    if (!f) return
    const v = view.current, at = (f.y + middle - size.h / 2) * v.zoom + size.h / 2 + v.y, low = size.h - bottom - 430
    if (at > low) moveTo({ ...v, y: v.y + low - at }, true)
  }
  // The question of the day. The whole map moves up to make room for it.
  const askFor = dayToAsk(day, new Date().getHours()), due = isDue(d, askFor), [asking, setAsking] = useState(due), [kind, setKind] = useState<Kind>('text')
  const [photo, setPhoto] = useState<{ photo: Photo; who: { id: number; name: string } } | null>(null), have = useStore(faces)
  useEffect(() => {
    const free = size.h - bottom - DAILY - top - 8, by = Math.min(1, free / (size.h - room.top - room.bottom))
    moveTo(asking ? { x: 0, y: top + 8 + free / 2 - size.h / 2 - (middle - size.h / 2) * by, zoom: by } : { x: 0, y: 0, zoom: 1 }, true)
  }, [asking, size, top, bottom]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active' && isDue(store.get(), dayToAsk(today(), new Date().getHours()))) { setOpen(null); setAsking(true) } })
    return () => sub.remove()
  }, [])
  const marksOf = (f: Friend) => (asking ? real(f).filter((x) => x.day === askFor).map((x) => x.kind) : [])
  const answer = (id: number) => {
    const f = d.friends.find((x) => x.id === id)!, on = marksOf(f).includes(kind)
    if (on) tick(); else thump()
    store.set((now) => (on ? unlog(now, id, askFor, kind) : log(now, id, { day: askFor, kind, from: 'hand' })))
  }
  const fromPhoto = async (who: { id: number; name: string }) => {
    try {
      const got = await pickPhoto()
      if (!got) return
      setOpen(null)
      setPhoto({ photo: got, who })
    } catch (e) {
      Alert.alert('That did not work', (e as Error).message)
    }
  }

  const close = () => {
    setOpen(null)
    if (!asking && view.current.zoom === 1) moveTo({ x: 0, y: 0, zoom: 1 }, true)
  }
  const aboutMe = () => { tick(); setOpen({ what: 'sources' }) }

  const held = useRef<{ id: number; dx: number; dy: number; last: { angle: number; close: number } | null } | null>(null), from = useRef({ x: 0, y: 0, zoom: 1 })
  const tap = useTapGesture({
    runOnJS: true,
    maxDistance: 10,
    onActivate: (e) => {
      const p = onMap(e.x, e.y), friend = under(p), v = view.current
      if (typing) return close()
      if (Math.hypot(p.x, p.y) < ME) {
        if (open) return close()
        if (asking) return
        return v.zoom !== 1 || v.x || v.y ? moveTo({ x: 0, y: 0, zoom: 1 }, true) : aboutMe()
      }
      if (friend) return asking ? answer(friend.id) : pick(friend.id)
      if (open) return close()
      tick()
      setOpen({ what: 'new', ...whereIs(p.x, p.y, room) })
    },
  })
  const drag = usePanGesture({
    runOnJS: true,
    minDistance: 8,
    maxPointers: 1,
    onActivate: (e) => {
      const p = onMap(e.x - e.translationX, e.y - e.translationY), friend = asking ? undefined : under(p)
      from.current = view.current
      held.current = friend ? { id: friend.id, dx: friend.x - p.x, dy: friend.y - p.y, last: null } : null
      if (friend) tick()
    },
    onUpdate: (e) => {
      const h = held.current
      if (!h) return moveTo({ ...from.current, x: from.current.x + e.translationX, y: from.current.y + e.translationY })
      const p = onMap(e.x, e.y), to = whereIs(p.x + h.dx, p.y + h.dy, room), handle = handles.current.get(h.id)
      h.last = to
      if (!handle) return
      handle.warm.value = warmOf(to.close)
      handle.turn.value = to.angle
    },
    onDeactivate: () => {
      const h = held.current
      held.current = null
      if (h?.last) {
        const { angle, close: near } = h.last
        thump()
        store.set((now) => place(now, h.id, near, angle))
      } else if (!h && view.current.zoom === 1) moveTo({ x: 0, y: 0, zoom: 1 }, true)
    },
  })
  const pinch = usePinchGesture({
    runOnJS: true,
    onActivate: () => { from.current = view.current },
    onUpdate: (e) => {
      const next = Math.min(2.4, Math.max(0.7, from.current.zoom * e.scale)), by = next / from.current.zoom
      moveTo({ x: from.current.x * by, y: from.current.y * by, zoom: next })
    },
    onDeactivate: () => { if (Math.abs(view.current.zoom - 1) < 0.12) moveTo({ x: 0, y: 0, zoom: 1 }, true) },
  })
  const touch = useSimultaneousGestures(tap, drag, pinch)

  const friend = open && 'id' in open ? d.friends.find((f) => f.id === open.id) : undefined, shown = friend && all.find((a) => a.id === friend.id)
  const stranger = d.strangers[0], empty = !d.friends.length, card = top + 56
  const ghost = open?.what === 'new' ? { ...spot(open.close, open.angle, outer(open.angle, room)), r: radius(open.close, crowd) } : null
  const quiet = !asking && (!open || open.what === 'sources' || (open.what === 'stranger' && !stranger))
  const when = askFor === day ? 'today' as const : 'yesterday' as const

  return (
    <View style={[s.page, { backgroundColor: c.sky }]} onLayout={({ nativeEvent: { layout: { width: w, height: h } } }) => { if (!typing) setSize((was) => (was.w === w && was.h === h ? was : { w, h })) }}>
      <GestureDetector gesture={touch}>
        <View collapsable={false} style={StyleSheet.absoluteFill}>
          <Animated.View style={[StyleSheet.absoluteFill, camera]}>
            <View style={[s.map, { left: size.w / 2 - BOX / 2, top: middle - BOX / 2 }]}>
              <Svg width={BOX} height={BOX} style={StyleSheet.absoluteFill}>{lines.map((l) => <Path key={l} d={l} stroke={c.ring} strokeWidth={1.5} strokeDasharray="1 9" strokeLinecap="round" fill="none" />)}</Svg>
              {all.map((f, i) => {
                const who = d.friends[i]
                return <Blob key={f.id} face={have[f.id]} marks={marksOf(who)} id={f.id} name={who.name} color={who.color} says={story(who, day)} warm={f.warm} angle={f.angle} half={halfLife(who)} crowd={crowd} room={room} ahead={ahead} faded={Boolean(friend) && friend!.id !== f.id} still={still} hold={hold} onPress={() => (asking ? answer(f.id) : pick(f.id))} />
              })}
              {ghost && <View style={[s.ghost, { left: BOX / 2 + ghost.x - ghost.r, top: BOX / 2 + ghost.y - ghost.r, width: ghost.r * 2, height: ghost.r * 2, borderRadius: ghost.r, backgroundColor: colorOf(d.next - 1) }]} />}
              <Me face={have[YOU]} at={shown ? shown.angle : ghost && open?.what === 'new' ? open.angle : null} still={still} onPress={aboutMe} />
            </View>
          </Animated.View>
        </View>
      </GestureDetector>

      {empty && quiet && <View pointerEvents="none" style={[s.hello, { top: middle - Math.min(230, (middle - room.top) * 0.8) }]}>
        <Text style={[s.title, { color: c.ink }]}>This is you.</Text>
        <Text style={[s.text, { color: c.soft }]}>Tap where a friend belongs. The closer to you, the closer you are.</Text>
      </View>}

      {quiet && due && <Pressable accessibilityRole="button" onPress={() => { tick(); setOpen(null); setAsking(true) }} style={[s.pill, { top: card, backgroundColor: '#ffb443' }]}>
        <Text style={[s.pillText, { color: INK }]}>Who did you talk to {when}?</Text>
      </Pressable>}

      {quiet && !due && stranger && <Pressable accessibilityRole="button" onPress={() => { tick(); setOpen({ what: 'stranger' }) }} style={[s.pill, { top: card, backgroundColor: c.me }]}>
        <Text style={[s.pillText, { color: c.eye }]}>{d.strangers.length === 1 ? `Who is ${stranger.name}?` : `${d.strangers.length} new names`}</Text>
      </Pressable>}

      {quiet && <View pointerEvents="box-none" style={[s.foot, { bottom: bottom + 12 }]}>
        {empty ? <View style={s.fill} /> : <Ahead ahead={ahead} />}
        <Pressable accessibilityRole="button" accessibilityLabel="Add a friend" onPress={() => { tick(); setOpen({ what: 'new', angle: freeAngle(d.friends), close: 0.4 }) }} style={({ pressed }) => [s.add, { backgroundColor: c.me }, pressed && { transform: [{ scale: 0.92 }] }]}>
          <Glyph name="plus" size={22} color={c.eye} />
        </Pressable>
      </View>}

      {asking && !typing && <Daily when={when} kind={kind} count={d.friends.filter((f) => marksOf(f).length).length} bottom={bottom} onKind={setKind} onLater={() => setAsking(false)} onDone={() => { store.set((now) => ({ ...now, asked: askFor })); setAsking(false) }} />}
      {open?.what === 'friend' && friend && <FriendCard key={friend.id} face={have[friend.id]} onFace={() => void fromPhoto(friend)} friend={friend} reach={d.reach[friend.id]} onReach={(how) => setOpen({ what: how, id: friend.id })} day={day} bottom={bottom} onClose={close} onRename={() => setOpen({ what: 'rename', id: friend.id })} />}
      {open?.what === 'rename' && friend && <NameCard start={friend.name} label="Name" top={card} onClose={close} onDone={(name) => { store.set((now) => rename(now, friend.id, name)); setOpen({ what: 'friend', id: friend.id }) }} />}
      {(open?.what === 'phone' || open?.what === 'messenger') && friend && <NameCard key={open.what} start={d.reach[friend.id]?.[open.what] ?? ''} label={open.what === 'phone' ? 'Phone number' : 'Messenger name'} keys={open.what === 'phone' ? 'phone-pad' : 'url'} mayClear top={card} onClose={() => setOpen({ what: 'friend', id: friend.id })} onDone={(value) => { store.set((now) => setReach(now, friend.id, open.what as 'phone' | 'messenger', value)); setOpen({ what: 'friend', id: friend.id }) }} />}
      {open?.what === 'new' && <NameCard start="" label="Who is this?" top={card} onClose={close} onDone={(name) => { store.set((now) => addFriend(now, name, open.close, open.angle)); close() }} />}
      {open?.what === 'stranger' && stranger && <StrangerCard key={stranger.name} stranger={stranger} friends={d.friends} bottom={bottom} onClose={close} />}
      {open?.what === 'sources' && <Sources onClose={() => setOpen(null)} onFace={() => void fromPhoto({ id: YOU, name: 'Me' })} onAsk={() => { setOpen(null); setAsking(true) }} />}
      {photo && <Cutter photo={photo.photo} who={photo.who} top={card} bottom={bottom} onClose={() => setPhoto(null)} />}
    </View>
  )
}

const s = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
  map: { position: 'absolute', width: BOX, height: BOX },
  ghost: { position: 'absolute', opacity: 0.55 },
  hello: { position: 'absolute', left: 40, right: 40, alignItems: 'center', gap: 6 },
  title: { fontFamily: ROUND, fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.5 },
  text: { fontFamily: ROUND, fontSize: 17, lineHeight: 23, fontWeight: '500', textAlign: 'center' },
  pill: { position: 'absolute', alignSelf: 'center', minHeight: 44, paddingHorizontal: 20, borderRadius: 22, justifyContent: 'center' },
  pillText: { fontFamily: ROUND, fontSize: 16, fontWeight: '700' },
  foot: { position: 'absolute', left: 20, right: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 18 },
  add: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
})
