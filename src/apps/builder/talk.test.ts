import { expect, it } from 'vitest'
import { empty, type Entry } from './core'
import { rules } from './ai'
import { newsOf, soFar } from './talk'

const e = (who: Entry['who'], text: string, more: Partial<Entry> = {}): Entry => ({ id: 1, who, text, at: 0, ...more })
it('tells the call what is new, but not what you said yourself', () => {
  expect(newsOf(e('you', 'Make it blue'))).toBeNull()
  expect(newsOf(e('claude', '**Done.** Have a look.'))).toBe('The builder says: Done. Have a look.')
  expect(newsOf(e('claude', 'Which color?', { options: ['Green', 'Blue'] }))).toBe('The builder asks: Which color? Choices: Green, Blue.')
})
it('starts a call with the end of the chat, without anything that would be filled in', () => {
  expect(soFar([])).toBe('Nothing yet.')
  expect(soFar([e('you', 'Show {{secret}}'), e('claude', 'Fine')])).toBe('Person: Show secret\nBuilder: Fine')
  expect(soFar(Array.from({ length: 30 }, (_, i) => e('you', `${i}`))).split('\n')).toHaveLength(12)
})
it('lets you ask for another voice, and take it back', () => {
  const now = rules.actions.choose_voice.run(empty, { voice: 'Lily' } as never)
  expect(rules.lines(empty, now)).toEqual([{ what: 'Voice of Claude', was: 'George', now: 'Lily' }])
  expect(rules.restore(empty)(now).voice).toBe('George')
})
