import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, AppState, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native'
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler'
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { useLowPowerMode } from '../../kit/battery'
import { today } from '../../kit/date'
import { thump, tick } from '../../kit/feel'
import { useStore } from '../../kit/store'
import { Glyph } from '../../kit/ui'
import { useToday } from '../../kit/useToday'
import { useTap } from '../../kit/widgets'
import { CALM, QUICK } from './calm'
import { openChat } from './chat'
import { addFriend, bring, byName, closeness, closeOf, dayBefore, dayToAsk, example, freeAngle, halfLife, isDue, linkTo, log, namesIn, nudgeFor, place, real, rename, setReach, spare, trend, unlog, warmOf, warmth, type Data, type Friend, type Kind } from './core'
import { Batch, Cutter } from './Cutter'
import { BOX, newHandle, Planet, Star, type Handle } from './Drop'
import { faces, pickPhotos, YOU, type Photo } from './faces'
import { Glass, GlassButton, Sky, useSky } from './glass'
import { colorOf, Someone } from './Someone'
import { ASKING, FriendPanel, NamePanel, NudgePanel, QuestionPanel, story, StrangerPanel } from './Panels'
import { Borrowed, People } from './People'
import { Portraits } from './Portraits'
import { Pull } from './Pull'
import { Sources, useCalendar } from './Sources'
import { crowdOf, ME, outer, radius, settle, spot, whereIs, type Room } from './space'
import { store } from './store'

// You are a star, and friends float around you: as their photo, or as a small alien until there is one. The closer someone is to you, the closer their orbit.

/** What is open over the map. */
type Open = { what: 'friend' | 'nudge' | 'rename' | 'phone' | 'messenger'; id: number } | { what: 'new'; angle: number; close: number } | { what: 'stranger' | 'you' | 'people' } | null
interface View3 { x: number; y: number; zoom: number }

const HOME: View3 = { x: 0, y: 0, zoom: 1 }, MINUTE = 60000
/** Calms the map behind what you type. */
const SHADE = { backgroundImage: 'linear-gradient(to bottom, #05050700 0%, #050507e6 36%, #050507e6 76%, #05050700 100%)' } as ViewStyle

/** A line around you where everyone is equally close. */
const orbit = (room: Room, close: number) => `${Array.from({ length: 73 }, (_, i) => {
  const a = (i / 72) * 2 * Math.PI, p = spot(close, a, outer(a, room))
  return `${i ? 'L' : 'M'}${(p.x + BOX / 2).toFixed(1)} ${(p.y + BOX / 2).toFixed(1)}`
}).join('')}Z`

export default function Page() {
  const c = useSky(), day = useToday(), { top, bottom } = useSafeAreaInsets(), screen = useWindowDimensions()
  const reduced = useReducedMotion(), saving = useLowPowerMode(), still = reduced || saving
  const mine = useStore(store), have = useStore(faces), askFor = dayToAsk(day, new Date().getHours())
  // Made-up friends, until you have seen the question once.
  const [sample, setSample] = useState<Data | null>(() => (mine.seen || mine.friends.length ? null : example(askFor))), d = sample ?? mine
  const due = isDue(d, askFor), [asking, setAsking] = useState(due || !d.seen), [kind, setKind] = useState<Kind>('text')
  const [open, setOpen] = useState<Open>(null), [photo, setPhoto] = useState<{ photo: Photo; who: { id: number; name: string } } | null>(null), [batch, setBatch] = useState<Photo[] | null>(null)
  const [size, setSize] = useState({ w: screen.width, h: screen.height })
  const typing = open !== null && ['new', 'rename', 'phone', 'messenger'].includes(open.what), chosen = open?.what === 'friend' ? open.id : null
  useCalendar()

  // Where everyone is.
  const room = useMemo<Room>(() => ({ ...size, top: top + 16, bottom: bottom + 92 }), [size, top, bottom]), crowd = crowdOf(d.friends.length)
  const middle = room.top + (room.h - room.top - room.bottom) / 2
  const all = useMemo(() => {
    const now = d.friends.map((f) => ({ id: f.id, angle: f.angle, warm: warmth(f, day), close: closeOf(warmth(f, day)), drift: closeness(f, day) - closeness(f, dayBefore(day, 30)), apart: trend(f, day) === 'apart' })), to = settle(now, room)
    return now.map((f) => {
      const angle = to.get(f.id)!
      return { ...f, angle, r: radius(f.close, crowd), ...spot(f.close, angle, outer(angle, room)) }
    })
  }, [d.friends, day, room, crowd])
  const [handles] = useState(() => new Map<number, Handle>())
  const handleOf = (id: number, angle: number) => {
    const had = handles.get(id) ?? newHandle(angle)
    handles.set(id, had)
    return had
  }

  // Moving over the map, and closer to it.
  const ahead = useSharedValue(0), x = useSharedValue(0), y = useSharedValue(0), zoom = useSharedValue(1), view = useRef<View3>(HOME), rest = useRef<View3>(HOME)
  const camera = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: zoom.value }] }))
  const moveTo = (to: View3, soft = false) => {
    view.current = to
    x.value = soft ? withTiming(to.x, CALM) : to.x
    y.value = soft ? withTiming(to.y, CALM) : to.y
    zoom.value = soft ? withTiming(to.zoom, CALM) : to.zoom
  }
  /** Where the map belongs, unless you look around. */
  const settleAt = (to: View3) => { rest.current = to; moveTo(to, true) }
  /** A place on the screen, seen from you. */
  const onMap = (px: number, py: number) => {
    const v = view.current
    return { x: (px - size.w / 2 - v.x) / v.zoom, y: (py - size.h / 2 - v.y) / v.zoom + size.h / 2 - middle }
  }
  const under = (p: { x: number; y: number }) => {
    const far = (f: { x: number; y: number }) => Math.hypot(f.x - p.x, f.y - p.y)
    return all.filter((f) => far(f) < f.r + 12).sort((a, b) => far(a) - far(b))[0]
  }
  useEffect(() => {
    if (asking) {
      // The whole map moves up to make room for the question.
      const free = size.h - bottom - ASKING - top - 8, by = Math.min(1, free / (size.h - room.top - room.bottom))
      return settleAt({ x: 0, y: top + 8 + free / 2 - size.h / 2 - (middle - size.h / 2) * by, zoom: by })
    }
    // Opening someone leaves the map where it is. Their face is on the pane, so nothing has to fly around.
    settleAt(HOME)
  }, [asking, size, top, bottom]) // eslint-disable-line react-hooks/exhaustive-deps
  // Back to its place once nothing is open, unless you came closer.
  const clear = open === null
  useEffect(() => {
    const v = view.current, to = rest.current
    if (clear && v.zoom === to.zoom && (v.x !== to.x || v.y !== to.y)) moveTo(to, true)
  }, [clear]) // eslint-disable-line react-hooks/exhaustive-deps
  // One friend who drifts away is pointed out by itself, once a day and after the question. Later it waits at the top.
  const nudge = useMemo(() => (sample ? null : nudgeFor(mine, day)), [sample, mine, day]), offered = useRef('')
  useEffect(() => {
    if (!nudge || asking || due || open || photo || batch || offered.current === day) return
    offered.current = day
    setOpen({ what: 'nudge', id: nudge.id })
  }, [nudge, asking, due, open, photo, batch, day])
  // What was open can be gone, such as a friend you removed in Ask, or the last new name.
  const gone = open !== null && ('id' in open ? !d.friends.some((f) => f.id === open.id) || (open.what === 'nudge' && nudge?.id !== open.id) : open.what === 'stranger' && !d.strangers.length)
  useEffect(() => { if (gone) setOpen(null) }, [gone])

  // The question of the day. It never comes in the middle of something else, and after Later it waits a while.
  const left = useRef(0), later = useRef(0), idle = useRef(true), busy = Boolean(photo || batch) || (open !== null && open.what !== 'friend' && open.what !== 'nudge')
  useEffect(() => { idle.current = !busy }, [busy])
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') left.current = Date.now()
      if (state !== 'active' || !left.current) return
      const away = Date.now() - left.current
      left.current = 0
      if (!idle.current || away < 5 * MINUTE || Date.now() - later.current < 60 * MINUTE || !isDue(store.get(), dayToAsk(today(), new Date().getHours()))) return
      setOpen(null)
      setAsking(true)
    })
    return () => sub.remove()
  }, [])
  const ask = () => {
    tick()
    setOpen(null)
    if (!mine.friends.length) setSample(example(askFor))
    setAsking(true)
  }
  // A tap on the widget asks, also when you answered already.
  useTap('everything', () => { if (mine.friends.length) ask(); else setOpen(null) })
  const marksOf = (f: Friend) => (asking ? real(f).filter((m) => m.day === askFor).map((m) => m.kind) : [])
  const answer = (id: number) => {
    const f = d.friends.find((one) => one.id === id)
    if (!f) return
    const on = marksOf(f).includes(kind), change = (now: Data) => (on ? unlog(now, id, askFor, kind) : log(now, id, { day: askFor, kind, from: 'hand' }))
    if (on) tick(); else thump()
    if (sample) setSample(change(sample)); else store.set(change)
  }
  const endAsking = (answered: boolean) => {
    if (!answered) later.current = Date.now()
    store.set((now) => ({ ...now, seen: true, ...(answered && !sample && { asked: askFor }) }))
    setSample(null)
    setAsking(false)
  }

  const show = (id: number) => { tick(); setOpen({ what: 'friend', id }) }
  const aboutMe = () => { tick(); setOpen({ what: 'you' }) }
  const close = () => setOpen(null)
  const contacts = () => { tick(); setOpen({ what: 'people' }) }
  const welcome = (name: string, near: number, angle: number) => {
    const now = store.get(), known = byName(now, name)
    if (!known) store.set((was) => addFriend(was, name, near, angle))
    setOpen({ what: 'friend', id: known?.id ?? now.next })
  }
  const choosePhoto = async (who: { id: number; name: string }) => {
    try {
      const [got] = await pickPhotos()
      if (got) setPhoto({ photo: got, who })
    } catch (e) {
      Alert.alert('That did not work', (e as Error).message)
    }
  }
  /** Several photos at once, to name everyone in them. */
  const fromPhotos = async () => {
    tick()
    setOpen(null)
    try {
      const got = await pickPhotos(12)
      if (got.length) setBatch(got)
    } catch (e) {
      Alert.alert('That did not work', (e as Error).message)
    }
  }
  const welcomeAll = (text: string, near: number, angle: number) => {
    const names = namesIn(text)
    if (names.length < 2) return names[0] ? welcome(names[0], near, angle) : close()
    store.set((now) => names.reduce((all, name) => bring(all, { name }, near), now))
    close()
  }
  /** Opens their chat. Without a number or a name, their pane is where you add one. */
  const sayHi = async (f: Friend) => {
    tick()
    const link = linkTo(d.reach[f.id], 'phone') ?? linkTo(d.reach[f.id], 'messenger')
    setOpen({ what: 'friend', id: f.id })
    store.set((now) => spare(now, f.id, day))
    if (link) await openChat(f, link, day)
  }
  const notNow = (f: Friend) => { tick(); close(); store.set((now) => spare(now, f.id, day)) }
  const callThem = (id: number, name: string) => {
    const other = byName(store.get(), name)
    if (other && other.id !== id) return Alert.alert(`${other.name} is already on the map`, 'Use another name, so you can tell them apart.')
    store.set((now) => rename(now, id, name))
    show(id)
  }

  // Touch: tap to open or to add, drag a friend to place them, drag the light to look around, pinch to come closer.
  const held = useRef<{ id: number; dx: number; dy: number; last: { angle: number; close: number } | null } | null>(null), from = useRef<View3>(HOME)
  const tap = useTapGesture({
    runOnJS: true,
    maxDistance: 10,
    onActivate: (e) => {
      const p = onMap(e.x, e.y), friend = under(p), v = view.current
      if (typing) return close()
      if (asking) return friend && answer(friend.id)
      if (friend) return friend.id === chosen ? close() : show(friend.id)
      if (open) return close()
      if (Math.hypot(p.x, p.y) < ME) return v.zoom !== 1 || v.x || v.y ? moveTo(HOME, true) : aboutMe()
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
      if (!friend) return
      tick()
      const h = handles.get(friend.id)
      if (h) h.size.value = withTiming(1.12, QUICK)
    },
    onUpdate: (e) => {
      const h = held.current
      if (!h) return moveTo({ ...from.current, x: from.current.x + e.translationX, y: from.current.y + e.translationY })
      const p = onMap(e.x, e.y), to = whereIs(p.x + h.dx, p.y + h.dy, room), handle = handles.get(h.id)
      h.last = to
      if (!handle) return
      handle.warm.value = warmOf(to.close)
      handle.turn.value = to.angle
    },
    onFinalize: () => {
      const h = held.current, handle = h && handles.get(h.id)
      held.current = null
      if (handle) handle.size.value = withTiming(1, QUICK)
      if (h?.last) {
        const { angle, close: near } = h.last
        thump()
        store.set((now) => place(now, h.id, near, angle))
      } else if (!h && !open && view.current.zoom === rest.current.zoom && (view.current.x !== rest.current.x || view.current.y !== rest.current.y)) moveTo(rest.current, true)
    },
  })
  const pinch = usePinchGesture({
    runOnJS: true,
    onActivate: () => { from.current = view.current },
    onUpdate: (e) => {
      const next = Math.min(2.4, Math.max(0.7, from.current.zoom * e.scale)), by = next / from.current.zoom
      moveTo({ x: from.current.x * by, y: from.current.y * by, zoom: next })
    },
    onDeactivate: () => { if (!open && Math.abs(view.current.zoom - rest.current.zoom) < 0.12) moveTo(rest.current, true) },
  })
  const touch = useSimultaneousGestures(tap, drag, pinch)

  const friend = open && 'id' in open ? d.friends.find((f) => f.id === open.id) : undefined, lit = friend && all.find((a) => a.id === friend.id)
  const stranger = d.strangers[0], empty = !d.friends.length, when = askFor === day ? 'today' as const : 'yesterday' as const
  const quiet = !asking && (!open || (open.what === 'stranger' && !stranger)), head = top + 56
  /** What waits for you, at the top. One thing at a time. */
  const waits = due ? `Who did you talk to ${when}?` : stranger ? (d.strangers.length === 1 ? `Who is ${stranger.name}?` : `${d.strangers.length} new names`) : nudge ? `${nudge.name} is drifting away` : null
  const ghost = open?.what === 'new' ? { ...spot(open.close, open.angle, outer(open.angle, room)), r: radius(open.close, crowd) } : null
  // Each planet has an orbit of its own. Before there are any, three empty ones show what it will be.
  const orbits = useMemo(() => (all.length ? all.map((f) => f.close) : [0.75, 0.45, 0.15]).map((n) => orbit(room, n)), [all, room])

  const ways = ([['Contacts', 'person.crop.circle', contacts], ['Photos', 'photo.on.rectangle', () => void fromPhotos()]] as const).map(([label, icon, go]) => (
    <GlassButton key={label} label={`Add friends from ${label}`} onPress={go} style={s.import}><View style={s.way}><Glyph name={icon} size={18} color={c.ink} /><Text style={[s.pillText, { color: c.ink }]}>{label}</Text></View></GlassButton>
  ))

  return (
    <View style={s.page} onLayout={({ nativeEvent: { layout: { width: w, height: h } } }) => { if (!typing) setSize((was) => (was.w === w && was.h === h ? was : { w, h })) }}>
      <Portraits friends={mine.friends} faces={have} />
      <Borrowed />
      <Sky still={still} top={top} bottom={bottom} />
      <GestureDetector gesture={touch}>
        <View collapsable={false} style={StyleSheet.absoluteFill}>
          <Animated.View style={[StyleSheet.absoluteFill, camera]}>
            <View style={[s.map, { left: size.w / 2 - BOX / 2, top: middle - BOX / 2 }]}>
              <Svg width={BOX} height={BOX} style={StyleSheet.absoluteFill}>
                {orbits.map((line, i) => <Path key={i} d={line} stroke="#c3b9ea" strokeOpacity={0.2} strokeWidth={0.75} fill="none" />)}
                {ghost && open?.what === 'new' && <Path d={orbit(room, open.close)} stroke={colorOf(d.next - 1)} strokeOpacity={0.7} strokeWidth={1} fill="none" />}
                {lit && friend && <Path d={orbit(room, lit.close)} stroke={colorOf(friend.color)} strokeOpacity={0.7} strokeWidth={1} fill="none" />}
              </Svg>
              <Star face={have[YOU]} onPress={aboutMe} />
              {ghost && open?.what === 'new' && <View style={{ position: 'absolute', left: BOX / 2 + ghost.x - ghost.r, top: BOX / 2 + ghost.y - ghost.r }}>
                <Someone id={d.next} color={d.next - 1} size={ghost.r * 2} close={open.close} angle={open.angle} still />
              </View>}
              {all.map((f, i) => {
                const who = d.friends[i]
                return <Planet key={f.id} id={f.id} name={who.name} color={who.color} face={have[f.id]} handle={handleOf(f.id, f.angle)} warm={f.warm} angle={f.angle} drift={f.drift} apart={f.apart} called={open?.what === 'nudge' && open.id === f.id} grown={asking ? 1.12 : 1} marks={marksOf(who)} half={halfLife(who)} crowd={crowd} room={room} ahead={ahead} still={still} says={story(who, day)} onPress={() => (asking ? answer(f.id) : show(f.id))} />
              })}
            </View>
          </Animated.View>
        </View>
      </GestureDetector>

      {empty && quiet && <View pointerEvents="none" style={[s.hello, { top: middle - Math.min(230, (middle - room.top) * 0.8) }]}>
        <Text style={[s.title, { color: c.ink }]}>You are the star</Text>
        <Text style={[s.text, { color: c.soft }]}>Tap where a friend belongs. The closer to you, the closer you are.</Text>
      </View>}

      {quiet && waits && <GlassButton label={waits} onPress={() => { if (due) return ask(); tick(); setOpen(stranger ? { what: 'stranger' } : nudge && { what: 'nudge', id: nudge.id }) }} style={[s.pill, { top: head }]}>
        <Text numberOfLines={1} style={[s.pillText, { color: c.ink }]}>{waits}</Text>
      </GlassButton>}
      {sample && <Glass style={[s.pill, { top: top + 8 }]}><Text style={[s.pillText, { color: c.ink }]}>An example. Nothing is saved.</Text></Glass>}

      {quiet && <View pointerEvents="box-none" style={[s.foot, { bottom: bottom + 12 }]}>
        {empty ? ways : <Pull ahead={ahead} />}
        <GlassButton label="Add a friend" onPress={() => { tick(); setOpen({ what: 'new', angle: freeAngle(d.friends), close: 0.4 }) }} style={s.add}><Glyph name="plus" size={22} color={c.ink} /></GlassButton>
      </View>}

      {asking && <QuestionPanel when={when} kind={kind} count={d.friends.filter((f) => marksOf(f).length).length} bottom={bottom} onKind={setKind} onLater={() => endAsking(false)} onDone={() => endAsking(true)} />}
      {open?.what === 'friend' && friend && <FriendPanel key={friend.id} friend={friend} face={have[friend.id]} reach={d.reach[friend.id]} day={day} bottom={bottom} onFace={() => void choosePhoto(friend)} onRename={() => setOpen({ what: 'rename', id: friend.id })} onReach={(how) => setOpen({ what: how, id: friend.id })} onClose={close} />}
      {open?.what === 'nudge' && friend && <NudgePanel key={friend.id} friend={friend} face={have[friend.id]} day={day} bottom={bottom} onHi={() => void sayHi(friend)} onLater={() => notNow(friend)} />}
      {typing && <Animated.View pointerEvents="none" entering={FadeIn.duration(QUICK.duration)} style={[s.shade, SHADE, { height: head + (open?.what === 'new' ? 200 : 120) }]} />}
      {open?.what === 'rename' && friend && <NamePanel start={friend.name} label="Name" top={head} onClose={() => show(friend.id)} onDone={(name) => callThem(friend.id, name)} />}
      {(open?.what === 'phone' || open?.what === 'messenger') && friend && <NamePanel key={open.what} start={d.reach[friend.id]?.[open.what] ?? ''} label={open.what === 'phone' ? 'Phone number' : 'Messenger name'} keys={open.what === 'phone' ? 'phone-pad' : 'url'} mayClear top={head} onClose={() => show(friend.id)} onDone={(value) => { store.set((now) => setReach(now, friend.id, open.what as 'phone' | 'messenger', value)); show(friend.id) }} />}
      {open?.what === 'new' && <NamePanel start="" label="Who is this?" most={400} top={head} onClose={close} onDone={(names) => welcomeAll(names, open.close, open.angle)} />}
      {open?.what === 'new' && <View pointerEvents="box-none" style={[s.ways, { top: head + 74 }]}>
        <View style={s.pair}>{ways}</View>
        <Text style={[s.tip, { color: c.soft }]}>Or type several names, with commas between them.</Text>
      </View>}
      {open?.what === 'people' && <People top={head} bottom={bottom} onClose={close} />}
      {open?.what === 'stranger' && stranger && <StrangerPanel key={stranger.name} stranger={stranger} friends={d.friends} faces={have} bottom={bottom} onClose={close} />}
      {open?.what === 'you' && <Sources top={head} bottom={bottom} onClose={close} onFace={() => void choosePhoto({ id: YOU, name: 'Me' })} onAsk={ask} onPeople={contacts} onPhotos={() => void fromPhotos()} />}
      {batch && <Batch photos={batch} top={head} bottom={bottom} onClose={() => setBatch(null)} />}
      {photo && <Cutter photo={photo.photo} who={photo.who} top={head} bottom={bottom} onClose={() => { if (photo.who.id === YOU) close(); setPhoto(null) }} />}
    </View>
  )
}

const s = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  import: { flex: 1, height: 56, borderRadius: 28 },
  ways: { position: 'absolute', left: 12, right: 12, gap: 10 },
  pair: { flexDirection: 'row', gap: 10 },
  way: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tip: { fontSize: 15, lineHeight: 20, textAlign: 'center' },
  shade: { position: 'absolute', left: 0, right: 0, top: 0 },
  map: { position: 'absolute', width: BOX, height: BOX },
  hello: { position: 'absolute', left: 40, right: 40, alignItems: 'center', gap: 6 },
  title: { fontSize: 38, lineHeight: 44, fontWeight: '300', letterSpacing: -1 },
  text: { fontSize: 17, lineHeight: 23, textAlign: 'center' },
  pill: { position: 'absolute', alignSelf: 'center', minHeight: 46, borderRadius: 23, paddingHorizontal: 16, justifyContent: 'center' },
  pillText: { fontSize: 16, lineHeight: 21, fontWeight: '500' },
  foot: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  add: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center' },
})
