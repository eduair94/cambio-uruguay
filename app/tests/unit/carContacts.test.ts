import { describe, expect, it } from 'vitest'
import { carContactHash as backendHash } from '../../../classes/autos/contacts/optout'
import { displayCarPhone as backendDisplay } from '../../../classes/autos/contacts/phones'
import { CAR_BRANCH_RULES } from '../../utils/carBranchRules'
import {
  carContactHash,
  carContactMobile,
  carContactRateOk,
  displayCarPhone,
  publicCarContact,
} from '../../server/utils/carContacts'

const NOW = new Date('2026-09-21T12:00:00.000Z')
const row = {
  key: 'ml-MLU1',
  source: 'mercadolibre',
  permalink: 'https://auto.mercadolibre.com.uy/MLU-1-peugeot-_JM',
}
const doc = {
  key: 'ml-MLU1',
  origin: 'advert_text',
  phones: [
    { value: '+59899123456', mobile: true },
    { value: '+59829012345', mobile: false },
  ],
  sourceUrl: row.permalink,
  observedAt: '2026-09-20T12:00:00.000Z',
}
const options = { now: NOW, optedOut: new Set<string>() }

describe('publicCarContact', () => {
  it('rebuilds the answer field by field', () => {
    expect(publicCarContact({ ...doc, private: 'x', sellerId: 'S' }, row, options)).toEqual({
      key: 'ml-MLU1',
      origin: 'advert_text',
      phones: [
        { value: '+59899123456', display: '099 123 456', mobile: true },
        { value: '+59829012345', display: '2901 2345', mobile: false },
      ],
      sourceUrl: row.permalink,
      observedAt: doc.observedAt,
      dealerName: null,
      accountTwins: null,
    })
  })

  it('refuses facebook, foreign urls, stale reads, mismatched keys and junk numbers', () => {
    const facebookRow = {
      ...row,
      source: 'facebook',
      permalink: 'https://www.facebook.com/marketplace/item/1234567890/',
    }
    expect(
      publicCarContact({ ...doc, sourceUrl: facebookRow.permalink }, facebookRow, options)
    ).toBeNull()
    expect(
      publicCarContact({ ...doc, sourceUrl: 'https://evil.example/' }, row, options)
    ).toBeNull()
    expect(
      publicCarContact({ ...doc, observedAt: '2026-08-20T12:00:00.000Z' }, row, options)
    ).toBeNull()
    expect(publicCarContact({ ...doc, key: 'ml-MLU2' }, row, options)).toBeNull()
    expect(
      publicCarContact(
        { ...doc, phones: [{ value: 'javascript:alert(1)', mobile: true }] },
        row,
        options
      )
    ).toBeNull()
    expect(publicCarContact({ ...doc, origin: 'guess' }, row, options)).toBeNull()
    expect(publicCarContact(null, row, options)).toBeNull()
    expect(publicCarContact(doc, null, options)).toBeNull()
  })

  it("accepts a dealer's number only from that source's contact page", () => {
    const dealerRow = {
      key: 'julio-1',
      source: 'julio',
      permalink: 'https://julioautomoviles.com.uy/vehiculo/fiat-uno/',
    }
    const dealerDoc = {
      ...doc,
      key: 'julio-1',
      origin: 'dealer_site',
      sourceUrl: 'https://julioautomoviles.com.uy/contacto/',
    }
    expect(publicCarContact(dealerDoc, dealerRow, options)?.sourceUrl).toBe(
      'https://julioautomoviles.com.uy/contacto/'
    )
    expect(
      publicCarContact({ ...dealerDoc, sourceUrl: dealerRow.permalink }, dealerRow, options)
    ).toBeNull()
    expect(publicCarContact({ ...dealerDoc, key: 'ml-MLU1' }, row, options)).toBeNull()
    expect(publicCarContact(dealerDoc, dealerRow, options)).toMatchObject({
      dealerName: 'Julio Automóviles',
      accountTwins: null,
    })
  })

  it('accepts an ml_session number only on a Mercado Libre advert and its own permalink', () => {
    const mlDoc = { ...doc, origin: 'ml_session' }
    expect(publicCarContact(mlDoc, row, options)).toMatchObject({
      origin: 'ml_session',
      sourceUrl: row.permalink,
    })
    const julio = {
      key: 'julio-1',
      source: 'julio',
      permalink: 'https://julioautomoviles.com.uy/vehiculo/fiat-uno/',
    }
    expect(publicCarContact({ ...mlDoc, key: 'julio-1' }, julio, options)).toBeNull()
    expect(
      publicCarContact({ ...mlDoc, sourceUrl: 'https://evil.example/' }, row, options)
    ).toBeNull()
  })

  it("gives a Mercado Libre advert a dealer's number only with the account evidence", () => {
    const carperDoc = {
      ...doc,
      origin: 'dealer_site',
      sourceUrl: 'https://usados.carper.com.uy/contacto/',
      accountTwins: 61,
    }
    expect(publicCarContact(carperDoc, row, options)).toMatchObject({
      dealerName: 'Carper',
      accountTwins: 61,
      sourceUrl: 'https://usados.carper.com.uy/contacto/',
    })
    expect(publicCarContact({ ...carperDoc, accountTwins: null }, row, options)).toBeNull()
    expect(publicCarContact({ ...carperDoc, accountTwins: -3 }, row, options)).toBeNull()
    // A dealer page is never valid for another dealer's own adverts.
    const julioRow = {
      key: 'ml-MLU1',
      source: 'julio',
      permalink: 'https://julioautomoviles.com.uy/vehiculo/x/',
    }
    expect(publicCarContact(carperDoc, julioRow, options)).toBeNull()
  })

  it('never offers WhatsApp for a landline or a toll-free number', () => {
    const contact = publicCarContact(
      {
        ...doc,
        phones: [
          { value: '+59829012345', mobile: true },
          { value: '08002525', mobile: true },
        ],
      },
      row,
      options
    )
    expect(contact?.phones.map(phone => phone.mobile)).toEqual([false, false])
  })

  it('drops opted-out numbers, and the whole answer when none is left', () => {
    const optedOut = new Set([carContactHash('+59899123456')])
    expect(
      publicCarContact(doc, row, { now: NOW, optedOut })?.phones.map(phone => phone.value)
    ).toEqual(['+59829012345'])
    optedOut.add(carContactHash('+59829012345'))
    expect(publicCarContact(doc, row, { now: NOW, optedOut })).toBeNull()
  })

  it('hashes and formats exactly like the backend', () => {
    for (const value of ['+59899123456', '+59829012345', '08002525']) {
      expect(carContactHash(value)).toBe(backendHash(value))
      expect(displayCarPhone(value)).toBe(backendDisplay(value))
    }
  })
})

describe('publicCarContact — sucursal comercial de un aviso de Mercado Libre', () => {
  function fixture(id: keyof typeof CAR_BRANCH_RULES) {
    const rule = CAR_BRANCH_RULES[id]
    const listing = {
      ...row,
      sellerType: 'dealer',
      dealerName: rule.name,
      department: rule.department,
      neighborhood: rule.neighborhood,
    }
    const record = {
      ...doc,
      source: listing.source,
      sellerType: listing.sellerType,
      origin: 'dealer_branch',
      dealer: null,
      accountTwins: null,
      branchId: id,
      branchEvidence: rule.evidence,
      branchAds: rule.evidence === 'catalog_link' ? 1 : 10,
      sourceUrl: rule.url,
    }
    return { listing, record }
  }

  it('identifica la sucursal con los datos de la regla y aplica las bajas', () => {
    for (const id of Object.keys(CAR_BRANCH_RULES) as (keyof typeof CAR_BRANCH_RULES)[]) {
      const { listing, record } = fixture(id)
      const stored = { ...record, branchOffice: 'otra', sellerId: 'privado', dealerName: 'falso' }
      const optedOut = new Set([carContactHash('+59899123456')])
      expect(publicCarContact(stored, listing, { now: NOW, optedOut })).toEqual({
        key: listing.key,
        origin: 'dealer_branch',
        dealerName: listing.dealerName,
        branchOffice: CAR_BRANCH_RULES[id].office,
        sourceUrl: record.sourceUrl,
        observedAt: record.observedAt,
        accountTwins: null,
        phones: [{ value: '+59829012345', display: '2901 2345', mobile: false }],
      })
      optedOut.add(carContactHash('+59829012345'))
      expect(publicCarContact(stored, listing, { now: NOW, optedOut })).toBeNull()
    }
  })

  it('rechaza fichas, sucursales o ubicaciones distintas aunque compartan URL', () => {
    const { record, listing } = fixture('silca-cruces')
    for (const changed of [
      { key: 'ml-MLU2' },
      { source: 'julio' },
      { sellerType: 'private' },
      { dealerName: 'Suartil' },
      { department: 'Canelones' },
      { neighborhood: 'Las Piedras' },
      { permalink: 'https://auto.mercadolibre.com.uy/MLU-12-otro-_JM' },
      { permalink: 'https://auto.mercadolibre.com.uy/MLU-otro/MLU-1' },
    ]) {
      expect(publicCarContact(record, { ...listing, ...changed }, options)).toBeNull()
    }
    expect(publicCarContact(fixture('silca-piedras').record, listing, options)).toBeNull()
  })

  it('exige una fuente conocida, evidencia suficiente y fecha vigente', () => {
    const { record, listing } = fixture('fidocar-costa')
    for (const changed of [
      { branchId: 'constructor' },
      { branchId: 'desconocida' },
      { sourceUrl: 'https://ejemplo.uy/' },
      { source: 'facebook' },
      { sellerType: 'private' },
      { accountTwins: 20 },
      { dealer: 'fidocar' },
      { branchEvidence: 'catalog_link' },
      { branchAds: 9 },
      { branchAds: 10.5 },
      { branchAds: '15' },
      { observedAt: '2026-08-20T12:00:00Z' },
      { observedAt: '2026-10-20T12:00:00Z' },
    ]) {
      expect(publicCarContact({ ...record, ...changed }, listing, options)).toBeNull()
    }
    const direct = fixture('arispe-prado')
    expect(publicCarContact({ ...direct.record, branchAds: 0 }, direct.listing, options)).toBeNull()
  })
})

describe('carContactRateOk', () => {
  it('limits per ip and window', () => {
    const bucket = new Map()
    for (let i = 0; i < 3; i++) expect(carContactRateOk(bucket, 'ip', 3, 1000, 0)).toBe(true)
    expect(carContactRateOk(bucket, 'ip', 3, 1000, 10)).toBe(false)
    expect(carContactRateOk(bucket, 'other', 3, 1000, 10)).toBe(true)
    expect(carContactRateOk(bucket, 'ip', 3, 1000, 2000)).toBe(true)
  })
})

describe('carContactMobile', () => {
  const contact = publicCarContact(doc, row, options)

  it('accepts only a mobile the listing already publishes', () => {
    expect(carContactMobile(contact, '+59899123456')).toBe('+59899123456')
    expect(carContactMobile(contact, '+598 99 123 456')).toBe('+59899123456')
  })

  it('refuses a landline, another number, garbage and a missing contact', () => {
    expect(carContactMobile(contact, '+59829012345')).toBeNull()
    expect(carContactMobile(contact, '+59899000000')).toBeNull()
    expect(carContactMobile(contact, ['+59899123456'])).toBeNull()
    expect(carContactMobile(contact, undefined)).toBeNull()
    expect(carContactMobile(null, '+59899123456')).toBeNull()
  })
})
