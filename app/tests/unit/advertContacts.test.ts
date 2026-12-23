import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findAdvertContact } from '../../server/utils/advertContactStore'
import { ADVERT_CONTACT_MAX_AGE_DAYS } from '../../server/utils/advertContacts'
import { carContactHash } from '../../server/utils/carContacts'
import {
  ADVERT_CONTACT_ID,
  advertContactEndpoint,
  advertContactId,
} from '../../utils/advertContact'

const db = vi.hoisted(() => ({
  contacts: [] as Record<string, unknown>[],
  items: [] as Record<string, unknown>[],
  optOuts: [] as string[],
}))
const query = (rows: () => unknown[]) => {
  const chain: Record<string, unknown> = {}
  for (const step of ['select', 'limit', 'maxTimeMS']) chain[step] = () => chain
  chain.lean = async () => rows()
  return chain
}
vi.mock('../../server/models/AdvertContact', () => ({
  AdvertContactModel: {
    find: (filter: { advertId: { $in: string[] } }) =>
      query(() => db.contacts.filter(row => filter.advertId.$in.includes(String(row.advertId)))),
  },
}))
vi.mock('../../server/models/PropertyContact', () => ({ PropertyContactModel: {} }))
vi.mock('../../server/models/CarContactOptOut', () => ({
  CarContactOptOutModel: { find: () => query(() => db.optOuts.map(_id => ({ _id }))) },
}))
vi.mock('mongoose', () => ({
  default: {
    connection: { db: { collection: () => ({ find: () => ({ toArray: async () => db.items }) }) } },
  },
}))

const NOW = new Date('2026-12-23T12:00:00.000Z')
const PHONE = '+59899123456' // invented
const MOTO = 'https://moto.mercadolibre.com.uy/MLU-900000006-moto-de-prueba-_JM'
const facebook = {
  advertId: 'fb:900000006',
  phones: [PHONE, '+59829012345'],
  observedAt: '2026-12-22T10:00:00.000Z',
  url: 'https://evil.example/',
}
const find = (id = 'fb:900000006') => findAdvertContact(id, NOW)

beforeEach(() => {
  db.contacts = [facebook]
  db.items = []
  db.optOuts = []
})

describe('which adverts can have a phone of their own', () => {
  it('reads the id from a Marketplace or a moto link, and asks about nothing else', () => {
    expect(advertContactId(facebook.url)).toBeNull()
    expect(advertContactId('https://www.facebook.com/marketplace/item/900000006/')).toBe(
      'fb:900000006'
    )
    expect(advertContactId(MOTO)).toBe('ml:MLU900000006')
    expect(advertContactId('https://articulo.mercadolibre.com.uy/MLU-900000006-x')).toBeNull()
    expect(advertContactId(null)).toBeNull()
    expect(ADVERT_CONTACT_ID.test('fb:1 or 1')).toBe(false)
    expect(advertContactEndpoint('fb:900000006', 'exists')).toBe(
      '/api/advert-contact/fb%3A900000006/exists'
    )
  })
})

describe('findAdvertContact', () => {
  it('rebuilds the answer, with the link made from the id', async () => {
    expect(await find()).toEqual({
      id: 'fb:900000006',
      phones: [
        { value: PHONE, display: '099 123 456', mobile: true },
        { value: '+59829012345', display: '2901 2345', mobile: false },
      ],
      source: {
        name: 'Facebook Marketplace',
        url: 'https://www.facebook.com/marketplace/item/900000006/',
        observedAt: facebook.observedAt,
      },
    })
  })

  it('takes a moto link only when it is of that advert', async () => {
    db.contacts = [{ ...facebook, advertId: 'ml:MLU900000006', url: MOTO }]
    expect((await find('ml:MLU900000006'))?.source.url).toBe(MOTO)
    db.contacts = [{ ...facebook, advertId: 'ml:MLU900000007', url: MOTO }]
    expect(await find('ml:MLU900000007')).toBeNull()
  })

  it.each([
    ['sold', { state: 'sold' }],
    ['reserved', { state: 'reserved' }],
    ['gone, read before the states', { gone: true }],
  ])('offers no phone of an advert that is %s', async (_, item) => {
    db.items = [{ id: '900000006', ...item }]
    expect(await find()).toBeNull()
  })

  it('keeps the phone of an advert still for sale', async () => {
    db.items = [{ id: '900000006', state: 'live' }]
    expect(await find()).not.toBeNull()
  })

  it('drops an opted-out number and hides the button when none is left', async () => {
    db.optOuts = [carContactHash(PHONE)]
    expect((await find())?.phones.map(phone => phone.value)).toEqual(['+59829012345'])
    db.contacts = [{ ...facebook, phones: [PHONE] }]
    expect(await find()).toBeNull()
  })

  it('expires a number that was read too long ago', async () => {
    const old = new Date(NOW.getTime() - (ADVERT_CONTACT_MAX_AGE_DAYS + 1) * 86_400_000)
    db.contacts = [{ ...facebook, observedAt: old.toISOString() }]
    expect(await find()).toBeNull()
  })

  it('answers null for an advert without a contact', async () => {
    db.contacts = []
    expect(await find()).toBeNull()
  })
})
