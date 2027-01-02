import { expect, it } from 'vitest'
import { today } from '../../../kit/date'
import { dollars } from '../../../kit/text'
import { monthOf } from '../core/sort'
import { spendingOf } from '../core/work'
import { exampleData } from '../example'
import { front } from '../front'
import { emptyData } from '../core/changes'

it('says on its tile what the month page says', () => {
  const d = exampleData(), now = new Date(), m = monthOf(spendingOf(d, today(now)).sorted, today(now).slice(0, 7)), says = front(d, now)
  expect(says.big).toBe(dollars(m.kept))
  expect(says.line).toMatch(/so far in \w+ \(example\)$/)
  expect(says.badge).toBe(m.questions.length ? `${m.questions.length} to sort` : undefined)
})
it('shows no amount before there are payments', () => {
  expect(front(emptyData(), new Date())).toMatchObject({ line: 'See what each month costs' })
  expect(front(emptyData(), new Date()).big).toBeUndefined()
})
