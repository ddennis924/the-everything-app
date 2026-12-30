import { fromList, nextYear, type Data } from './core/card'

/** A made-up card with some of the year behind it: one line finished, and a few that are close. */
export function exampleData(day: string): Data {
  const year = nextYear(day), all = ['Run a 5k', 'Host a dinner', 'See the ocean', 'Read 12 books', 'Fix the bike', 'Learn a song', 'Try pottery', 'Cook 20 new meals', 'Plant herbs', 'Swim outside', 'Bake bread', 'Visit a new city', 'Camp one night', 'Write a letter', 'Learn chess', 'Phone-free day', 'See a play', 'Volunteer', 'Print photos', 'Sleep by 11', 'Hike 5 trails', 'Knit a scarf', 'Try karaoke', 'Watch a sunrise']
  const counts: Record<string, [count: number, target: number]> = { 'Read 12 books': [5, 12], 'Cook 20 new meals': [13, 20], 'Hike 5 trails': [2, 5] }
  const done: Record<string, string> = { 'Run a 5k': '05-16', 'Try pottery': '02-08', 'Bake bread': '01-11', 'Visit a new city': '03-21', 'Camp one night': '06-06', 'Write a letter': '01-24', 'Fix the bike': '04-03', 'Print photos': '02-27', 'Swim outside': '05-30' }
  let n = 0
  const card = fromList(year, all, undefined, 5, () => `example-${n++}`)
  return {
    example: true,
    cards: [{ ...card, squares: card.squares.map((s) => {
      const [count, target] = counts[s.text] ?? [done[s.text] ? 1 : 0, 1]
      return { ...s, count, target, on: done[s.text] ? `${year}-${done[s.text]}` : null }
    }) }],
  }
}
