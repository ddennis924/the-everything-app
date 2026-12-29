import { Pressable, StyleSheet, Text, View } from 'react-native'
import { longDay, weekday } from '../../kit/date'
import { dollars, shortDollars } from '../../kit/text'
import { useColors } from '../../kit/theme'
import { Card } from '../../kit/ui'
import type { Month } from './core/sort'

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

/** A month where stronger color means more spent. Tap a day to see what happened on it. */
export function Calendar({ month, days, today, picked, onPick }: { month: string; days: Month['days']; today: string; picked: string | null; onPick: (day: string | null) => void }) {
  const c = useColors()
  const [year, m] = month.split('-').map(Number)
  const count = new Date(Date.UTC(year, m, 0)).getUTCDate()
  const dates = Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
  const blanks = weekday(dates[0])
  // Rent would drown out every other day on a straight scale, so days are shaded by rank: lowest, middle and highest third.
  const sizes = Object.values(days).map((d) => d.spent).filter((n) => n >= 0.5).sort((a, b) => a - b)
  const shade = (spent: number) => (spent < 0.5 ? 'transparent' : [c.low, c.mid, c.high][Math.min(2, Math.floor((sizes.indexOf(spent) / sizes.length) * 3))])
  return (
    <Card>
      <View>
        <View style={s.grid} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {LETTERS.map((l, i) => (
            <Text key={i} maxFontSizeMultiplier={1.3} style={[s.cell, s.letter, { color: c.soft }]}>
              {l}
            </Text>
          ))}
        </View>
        <View style={s.grid}>
          {Array.from({ length: blanks }, (_, i) => (
            <View key={i} style={s.cell} />
          ))}
          {dates.map((date) => {
            const { spent = 0, income = 0 } = days[date] ?? {}
            const small = (text: string) => (
              <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[s.small, { color: c.ink }]}>
                {text}
              </Text>
            )
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityState={{ selected: picked === date }}
                accessibilityLabel={[longDay(date), spent >= 0.5 && `${dollars(spent)} out`, income >= 0.5 && `${dollars(income)} in`].filter(Boolean).join(', ')}
                disabled={date > today}
                onPress={() => onPick(picked === date ? null : date)}
                style={s.cell}
              >
                <View style={[s.day, { backgroundColor: shade(spent), borderColor: picked === date ? c.tint : 'transparent' }]}>
                  <Text maxFontSizeMultiplier={1.3} style={[s.number, { color: date > today ? c.faint : c.ink }, date === today && { color: c.tint, fontWeight: '800' }]}>
                    {Number(date.slice(8))}
                  </Text>
                  {spent >= 0.5 && small(shortDollars(spent))}
                  {income >= 0.5 && small(`+${shortDollars(income)}`)}
                  {spent <= -0.5 && small(`+${shortDollars(-spent)}`)}
                </View>
              </Pressable>
            )
          })}
        </View>
      </View>
    </Card>
  )
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -8 },
  cell: { width: `${100 / 7}%`, padding: 1.5 },
  letter: { fontSize: 12, fontWeight: '600', textAlign: 'center', paddingBottom: 6 },
  day: { minHeight: 56, borderRadius: 12, borderCurve: 'continuous', borderWidth: 2, alignItems: 'center', paddingTop: 5, paddingBottom: 3 },
  number: { fontSize: 15, lineHeight: 18, fontWeight: '600' },
  small: { fontSize: 11, lineHeight: 14, fontVariant: ['tabular-nums'], letterSpacing: -0.2 },
})
