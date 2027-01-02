import { Image } from 'expo-image'
import { useEffect, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { thump, tick } from '../../kit/feel'
import { useStore } from '../../kit/store'
import { setCalls } from './calls'
import { callsFor, complete, finish, left, stepsOf, streakOn, thisDay, type Step } from './core'
import { Dreams } from './Dreams'
import { Home } from './Home'
import { useInk } from './look'
import { addressOf, photoOf, softOf, VIEWS } from './photos'
import { Routine } from './Routine'
import { Run } from './Run'
import { store } from './store'
import { useNow } from './useNow'

export default function Page() {
  const { width, height } = useWindowDimensions(), { top, bottom } = useSafeAreaInsets(), c = useInk()
  const d = useStore(store), day = thisDay(useNow()), of = stepsOf(d, day).length, todo = left(d, day), over = complete(d, day)
  const [mode, setMode] = useState<'home' | 'run' | 'won'>('home'), [sheet, setSheet] = useState<'dreams' | 'routine' | null>(null), running = mode === 'run' ? todo[0] : undefined

  // Photos stay on the phone once seen. Without internet, it goes on to one that is there.
  const wanted = photoOf(day, d.view), [tries, setTries] = useState({ wanted, n: 0 }), n = tries.wanted === wanted ? tries.n : 0, photo = n < VIEWS.length ? wanted + n : null

  // The calls for the days ahead are made again each morning, and today's stop once everything is done.
  const { wake } = d
  useEffect(() => { setCalls(callsFor(store.get())) }, [wake, over, day])

  const pass = (step: Step) => {
    store.set(finish(step.id))
    thump()
    if (complete(store.get())) setMode('won')
  }
  return (
    <View style={[s.page, { backgroundColor: c.paper }]}>
      {running ? (
        <Animated.View key="run" entering={FadeIn.duration(500)} style={[s.run, { paddingTop: top + 6, paddingBottom: bottom + 14 }]}>
          <Run step={running} at={of - todo.length} of={of} day={day} photo={photo} size={Math.min(width - 96, height * 0.31)} onDone={pass} onLeave={() => setMode('home')} />
        </Animated.View>
      ) : (
        <Home
          key={mode === 'won' ? 'won' : 'home'} day={day} full={d.full} streak={streakOn(d, day)} over={over} fresh={mode === 'won' && over} left={todo.length} of={of} photo={photo} bottom={bottom} calls={wake !== null}
          onPhoto={() => void Image.prefetch([addressOf((photo ?? 0) + 1), softOf((photo ?? 0) + 1)], 'disk').catch(() => false)} onMissing={() => setTries({ wanted, n: n + 1 })}
          onStart={() => { tick(); setMode('run') }} onCall={() => setSheet('routine')} onChange={() => setSheet('routine')} onDreams={() => setSheet('dreams')}
        />
      )}
      {sheet === 'dreams' && <Dreams day={day} onClose={() => setSheet(null)} />}
      {sheet === 'routine' && <Routine onClose={() => setSheet(null)} />}
    </View>
  )
}

const s = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  run: { flex: 1, paddingHorizontal: 28 },
})
