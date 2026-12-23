import { describe, expect, it } from 'vitest'
import {
  addEntry,
  needsFollowUp,
  sanitizeEntries,
  sinceText,
  tally,
  type JobEntry,
} from '../../utils/jobTracker'

const entry = (id: string, over: Partial<JobEntry> = {}): JobEntry => ({
  id,
  name: id,
  href: 'https://example.com/',
  status: 'enviado',
  on: '2026-12-10',
  ...over,
})

describe('jobTracker', () => {
  it('throws away what is not an entry, and an address that would run code', () => {
    const good = entry('empresa:a')
    expect(
      sanitizeEntries([
        good,
        good,
        null,
        'x',
        entry('b', { href: 'javascript:alert(1)' }),
        entry('c', { href: '//evil.example' }),
        entry('d', { status: 'otro' as JobEntry['status'] }),
        entry('e', { on: 'ayer' }),
        entry('propio:f', { href: '' }),
      ]).map(item => item.id)
    ).toEqual(['empresa:a', 'propio:f'])
    expect(sanitizeEntries('nada')).toEqual([])
  })

  it('does not reset one that was already there', () => {
    const list = [entry('a', { status: 'entrevista' })]
    expect(addEntry(list, entry('a'))).toEqual(list)
    expect(addEntry(list, entry('b')).map(item => item.id)).toEqual(['b', 'a'])
  })

  it('asks for one follow-up after ten days without an answer', () => {
    expect(needsFollowUp(entry('a'), '2026-12-19')).toBe(false)
    expect(needsFollowUp(entry('a'), '2026-12-20')).toBe(true)
    expect(needsFollowUp(entry('a', { status: 'cerrado' }), '2027-01-20')).toBe(false)
  })

  it('counts and says how long ago', () => {
    const list = [
      entry('a'),
      entry('b', { status: 'entrevista' }),
      entry('c', { status: 'cerrado' }),
    ]
    expect(tally(list, '2026-12-23')).toEqual({ sent: 3, answered: 1, interviews: 1, followUps: 1 })
    expect(sinceText('2026-12-22', '2026-12-23')).toBe('ayer')
    expect(sinceText('2026-12-11', '2026-12-23')).toBe('hace 12 días')
  })
})
