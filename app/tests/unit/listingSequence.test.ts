import { describe, expect, it } from 'vitest'
import {
  LISTING_SEQUENCE_MAX_AGE_MS,
  LISTING_SEQUENCE_MAX_ITEMS,
  buildListingSequence,
  isSequenceArrowTarget,
  listingNeighbors,
  parseListingSequence,
  type ListingSequenceItem,
} from '~/utils/listingSequence'

const item = (key: string): ListingSequenceItem => ({
  key,
  title: `Auto ${key}`,
  price: 'US$ 10.000',
  picture: null,
  meta: '2018 · 90.000 km',
})
const NOW = 1_800_000_000_000

describe('buildListingSequence', () => {
  it('keeps the list order, the search, the offset and the total', () => {
    const sequence = buildListingSequence({
      path: '/autos-usados-uruguay?brand=toyota#top',
      offset: 24,
      total: 120,
      items: [item('a'), item('b')],
      now: NOW,
    })
    expect(sequence).toEqual({
      path: '/autos-usados-uruguay?brand=toyota',
      offset: 24,
      total: 120,
      items: [item('a'), item('b')],
      at: NOW,
    })
  })

  it('caps a long infinite feed so the storage stays small', () => {
    const items = Array.from({ length: LISTING_SEQUENCE_MAX_ITEMS + 50 }, (_, i) => item(`k${i}`))
    const sequence = buildListingSequence({ path: '/x', offset: 0, total: null, items, now: NOW })
    expect(sequence.items).toHaveLength(LISTING_SEQUENCE_MAX_ITEMS)
  })
})

describe('parseListingSequence', () => {
  it('reads back what was built', () => {
    const built = buildListingSequence({
      path: '/x',
      offset: 0,
      total: 3,
      items: [item('a')],
      now: NOW,
    })
    expect(parseListingSequence(JSON.stringify(built))).toEqual(built)
  })

  it.each([null, '', 'nope', '{}', JSON.stringify({ path: '/x', items: 'a', at: NOW })])(
    'rejects %j',
    raw => {
      expect(parseListingSequence(raw)).toBeNull()
    }
  )

  it('drops entries without a key or a title instead of failing the whole list', () => {
    const raw = JSON.stringify({
      path: '/x',
      offset: 0,
      total: null,
      at: NOW,
      items: [item('a'), { key: '', title: 'x' }, { key: 'c' }, item('d')],
    })
    expect(parseListingSequence(raw)?.items.map(entry => entry.key)).toEqual(['a', 'd'])
  })
})

describe('listingNeighbors', () => {
  const sequence = buildListingSequence({
    path: '/autos-usados-uruguay?sort=price_asc',
    offset: 24,
    total: 120,
    items: [item('a'), item('b'), item('c')],
    now: NOW,
  })

  it('gives the previous and the next car and the position in the whole search', () => {
    expect(listingNeighbors(sequence, 'b', NOW)).toEqual({
      position: 26,
      total: 120,
      prev: item('a'),
      next: item('c'),
      back: '/autos-usados-uruguay?sort=price_asc',
      more: false,
    })
  })

  it('has no previous on the first one and no next on the last one', () => {
    expect(listingNeighbors(sequence, 'a', NOW)?.prev).toBeNull()
    const last = listingNeighbors(sequence, 'c', NOW)
    expect(last?.next).toBeNull()
    // There are more results than the ones that were loaded: the reader can go back for them.
    expect(last?.more).toBe(true)
  })

  it('says nothing for a car that was not in the list (a similar car, a shared link)', () => {
    expect(listingNeighbors(sequence, 'zz', NOW)).toBeNull()
  })

  it('forgets an old search', () => {
    expect(listingNeighbors(sequence, 'b', NOW + LISTING_SEQUENCE_MAX_AGE_MS + 1)).toBeNull()
  })

  it('says nothing without a list', () => {
    expect(listingNeighbors(null, 'b', NOW)).toBeNull()
  })

  it('does not offer more when the last loaded one is the last of the search', () => {
    const whole = buildListingSequence({
      path: '/x',
      offset: 0,
      total: 2,
      items: [item('a'), item('b')],
      now: NOW,
    })
    expect(listingNeighbors(whole, 'b', NOW)?.more).toBe(false)
  })
})

describe('isSequenceArrowTarget', () => {
  const key = (over: Partial<KeyboardEvent> = {}) =>
    ({
      key: 'ArrowRight',
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      defaultPrevented: false,
      ...over,
    }) as KeyboardEvent

  it('takes a plain left or right arrow', () => {
    expect(isSequenceArrowTarget(key(), false)).toBe('next')
    expect(isSequenceArrowTarget(key({ key: 'ArrowLeft' }), false)).toBe('prev')
  })

  it('leaves the arrows to whatever already used them or to a modifier', () => {
    expect(isSequenceArrowTarget(key({ defaultPrevented: true }), false)).toBeNull()
    expect(isSequenceArrowTarget(key({ altKey: true }), false)).toBeNull()
    expect(isSequenceArrowTarget(key({ shiftKey: true }), false)).toBeNull()
    expect(isSequenceArrowTarget(key({ key: 'ArrowDown' }), false)).toBeNull()
  })

  it('leaves them to a field, the gallery, a tab list or an open dialog', () => {
    expect(isSequenceArrowTarget(key(), true)).toBeNull()
  })
})
