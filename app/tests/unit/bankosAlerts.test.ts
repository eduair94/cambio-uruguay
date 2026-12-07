import { describe, expect, it } from 'vitest'
import {
  currentPairs,
  discountPairKey,
  groupByBank,
  newPairs,
  notificationFor,
  parsePairKey,
  trimSeen,
  MAX_SEEN_PAIRS,
  emailGroups,
  bankosAlertEmail,
  describeDiscount,
} from '../../utils/bankosAlerts'

const BANK_NAMES: Record<string, string> = { itau: 'Itaú', brou: 'BROU', oca: 'OCA' }
const BRAND_NAMES: Record<string, string> = {
  superx: 'Super X',
  cafey: 'Café Y',
  barz: 'Bar Z',
  farmaw: 'Farmacia W',
}
const bankName = (id: string) => BANK_NAMES[id] ?? id
const brandName = (id: string) => BRAND_NAMES[id] ?? id

describe('discount pair keys', () => {
  it('round-trips a bank and a brand', () => {
    const key = discountPairKey('itau', 'superx')
    expect(parsePairKey(key)).toEqual({ bankId: 'itau', brandId: 'superx' })
  })

  it('survives a brandId that itself contains a colon', () => {
    const key = discountPairKey('brou', 'weird::brand')
    expect(parsePairKey(key)).toEqual({ bankId: 'brou', brandId: 'weird::brand' })
  })

  it('rejects malformed keys instead of inventing a pair', () => {
    expect(parsePairKey('nope')).toBeNull()
    expect(parsePairKey('::orphan')).toBeNull()
  })

  it('lists every (bank, brand) in the catalog', () => {
    const pairs = currentPairs({ itau: { superx: {}, cafey: {} }, brou: { superx: {} } })
    expect(pairs.sort()).toEqual(['brou::superx', 'itau::cafey', 'itau::superx'])
  })
})

describe('detecting what is new', () => {
  it('returns only pairs missing from the seen set', () => {
    expect(newPairs(['a::1', 'b::2', 'c::3'], ['b::2'])).toEqual(['a::1', 'c::3'])
  })

  it('returns nothing when the catalog has not moved', () => {
    expect(newPairs(['a::1', 'b::2'], ['b::2', 'a::1'])).toEqual([])
  })

  it('never treats a REMOVED discount as news', () => {
    expect(newPairs(['a::1'], ['a::1', 'gone::9'])).toEqual([])
  })

  it('groups by issuer, biggest first', () => {
    const groups = groupByBank(['itau::superx', 'brou::cafey', 'itau::barz'])
    expect(groups[0]).toEqual({ bankId: 'itau', brandIds: ['barz', 'superx'] })
    expect(groups[1]).toEqual({ bankId: 'brou', brandIds: ['cafey'] })
  })
})

describe('what a subscriber gets told', () => {
  const news = groupByBank(['itau::superx', 'itau::cafey', 'brou::barz'])

  it('says nothing when none of the news touches the cards they hold', () => {
    expect(notificationFor(news, ['oca'], bankName, brandName)).toBeNull()
    expect(notificationFor([], ['itau'], bankName, brandName)).toBeNull()
  })

  it('mentions only the issuers that user actually carries', () => {
    const msg = notificationFor(news, ['brou'], bankName, brandName)!
    expect(msg.title).toBe('Nuevo descuento con BROU')
    expect(msg.body).toContain('Bar Z')
    expect(msg.body).not.toContain('Super X') // Itaú news is not theirs
  })

  it('pluralises and joins issuers when several of theirs moved', () => {
    const msg = notificationFor(news, ['itau', 'brou'], bankName, brandName)!
    expect(msg.title).toBe('3 descuentos nuevos con Itaú y BROU')
  })

  it('caps the brands it names and counts the rest', () => {
    const many = groupByBank([
      'itau::superx',
      'itau::cafey',
      'itau::barz',
      'itau::farmaw',
      'itau::extra',
    ])
    const msg = notificationFor(many, ['itau'], bankName, brandName, 3)!
    expect(msg.title).toBe('5 descuentos nuevos con Itaú')
    expect(msg.body).toMatch(/ y 2 más\.$/)
  })
})

describe('the seen ledger stays bounded', () => {
  it('dedupes', () => {
    expect(trimSeen(['a::1', 'a::1', 'b::2'])).toEqual(['a::1', 'b::2'])
  })

  it('keeps the most recent entries when it overflows', () => {
    const many = Array.from({ length: MAX_SEEN_PAIRS + 10 }, (_, i) => `b::${i}`)
    const trimmed = trimSeen(many)
    expect(trimmed).toHaveLength(MAX_SEEN_PAIRS)
    expect(trimmed.at(-1)).toBe(`b::${MAX_SEEN_PAIRS + 9}`)
  })
})

describe('discount email', () => {
  const news = groupByBank([
    discountPairKey('itau', 'superx'),
    discountPairKey('itau', 'cafey'),
    discountPairKey('brou', 'barz'),
  ])
  const texts: Record<string, string> = {
    'itau::superx': '15% con crédito Itaú',
    'itau::cafey': '<b>20%</b> los martes',
  }
  const describeOne = (bank: string, brand: string) => texts[`${bank}::${brand}`] ?? null
  const unsub = 'https://cambio-uruguay.com/api/bankos-alerts/unsubscribe?token=a'

  it('only includes the issuers the subscriber carries', () => {
    const groups = emailGroups(news, ['itau'], bankName, brandName, describeOne)
    expect(groups.map(g => g.bankId)).toEqual(['itau'])
    expect(groups[0]!.items.map(i => i.brand)).toEqual(['Café Y', 'Super X'])
  })

  it('never builds an email with nothing new for this subscriber', () => {
    const groups = emailGroups(news, ['oca'], bankName, brandName, describeOne)
    expect(groups).toEqual([])
    expect(bankosAlertEmail(groups, unsub)).toBeNull()
  })

  it('caps the stores per issuer and says how many more', () => {
    const groups = emailGroups(news, ['itau'], bankName, brandName, describeOne, 1)
    expect(groups[0]!.items).toHaveLength(1)
    expect(groups[0]!.more).toBe(1)
    const mail = bankosAlertEmail(groups, unsub)!
    expect(mail.subject).toBe('2 descuentos nuevos con Itaú')
    expect(mail.text).toContain('Y 1 más.')
  })

  it('escapes catalog text and carries the unsubscribe and bank links', () => {
    const groups = emailGroups(news, ['itau', 'brou'], bankName, brandName, describeOne)
    const mail = bankosAlertEmail(groups, unsub)!
    expect(mail.subject).toBe('3 descuentos nuevos con Itaú y BROU')
    expect(mail.html).not.toContain('<b>20%</b>')
    expect(mail.html).toContain('&lt;b&gt;20%&lt;/b&gt;')
    expect(mail.html).toContain('/descuentos-con-tarjeta-uruguay?banco=itau')
    expect(mail.html).toContain(unsub)
    expect(mail.text).toContain(unsub)
    expect(mail.listUnsubscribeUrl).toBe(unsub)
  })

  it('reads credit text first, then debit, and never invents one', () => {
    expect(describeDiscount({ creditDescription: ' 10% ', debitDescription: '5%' })).toBe('10%')
    expect(describeDiscount({ creditDescription: '', debitDescription: '5%' })).toBe('5%')
    expect(describeDiscount({})).toBeNull()
    expect(describeDiscount(null)).toBeNull()
  })
})
