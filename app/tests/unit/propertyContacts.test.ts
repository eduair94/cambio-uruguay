import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { carContactHash } from '../../server/utils/carContacts'
import {
  PROPERTY_CONTACT_MAX_AGE_DAYS,
  publicPropertyContact,
  rentalContactListing,
  saleContactListing,
} from '../../server/utils/propertyContacts'
import { publicAdvertiserHasPhone } from '../../utils/propertyAdvertiser'
import { propertyContactEndpoint, propertyContactOperation } from '../../utils/propertyContact'

const NOW = new Date('2026-12-09T12:00:00.000Z')
const IC_URL = 'https://www.infocasas.com.uy/alquiler-apartamento-pocitos/123456'
const ML_URL = 'https://apartamento.mercadolibre.com.uy/MLU-987-apartamento-_JM'
const listing = rentalContactListing('casa-en-pocitos', [
  { listingId: '123456', url: IC_URL },
  { listingId: 'MLU987', url: ML_URL },
])
const doc = {
  listingId: '123456',
  propertyKey: 'casa-en-pocitos',
  operation: 'rent',
  phone: '+59897090772',
  origin: 'ui_whatsapp',
  agency: '  Inmobiliaria   del Sur ',
  observedAt: '2026-12-08T10:00:00.000Z',
  url: 'https://evil.example/123456',
  sellerType: 'inmobiliaria',
}
const options = { now: NOW, optedOut: new Set<string>() }

describe('publicPropertyContact', () => {
  it('rebuilds the answer field by field, with the live advert as provenance', () => {
    expect(publicPropertyContact([{ ...doc, private: 'x' }], listing, options)).toEqual({
      key: 'casa-en-pocitos',
      operation: 'rent',
      phones: [{ value: '+59897090772', display: '097 090 772', mobile: true }],
      // La URL es la del aviso vigente, nunca la que quedó guardada.
      sources: [{ url: IC_URL, name: 'InfoCasas', observedAt: doc.observedAt }],
      agency: 'Inmobiliaria del Sur',
    })
  })

  it('offers WhatsApp only to mobiles and keeps landlines callable', () => {
    const contact = publicPropertyContact([{ ...doc, phone: '+59829012345' }], listing, options)
    expect(contact?.phones).toEqual([
      { value: '+59829012345', display: '2901 2345', mobile: false },
    ])
  })

  it('drops numbers whose advert is no longer on the property', () => {
    expect(publicPropertyContact([{ ...doc, listingId: 'gone' }], listing, options)).toBeNull()
  })

  it('drops numbers of another property or another operation', () => {
    expect(publicPropertyContact([{ ...doc, propertyKey: 'other' }], listing, options)).toBeNull()
    expect(publicPropertyContact([{ ...doc, operation: 'sale' }], listing, options)).toBeNull()
  })

  it('needs the origin to match the portal of the advert', () => {
    // Un número "de Mercado Libre" sobre un aviso de InfoCasas no prueba nada.
    expect(publicPropertyContact([{ ...doc, origin: 'ml_session' }], listing, options)).toBeNull()
    const ml = publicPropertyContact(
      [{ ...doc, listingId: 'MLU987', origin: 'ml_session' }],
      listing,
      options
    )
    expect(ml?.sources).toEqual([
      { url: ML_URL, name: 'Mercado Libre', observedAt: doc.observedAt },
    ])
  })

  it('shows the phone a Marketplace seller wrote, only on that advert', () => {
    const url = 'https://www.facebook.com/marketplace/item/900000006/'
    const rental = rentalContactListing('casa-en-pocitos', [
      { listingId: 'facebook:900000006', url },
      { listingId: '123456', url: IC_URL },
    ])
    const written = { ...doc, listingId: 'facebook:900000006', origin: 'advert_text', agency: null }
    expect(publicPropertyContact([written], rental, options)?.sources).toEqual([
      { url, name: 'Facebook Marketplace', observedAt: doc.observedAt },
    ])
    expect(publicPropertyContact([{ ...written, listingId: '123456' }], rental, options)).toBeNull()
  })

  it('expires numbers read more than 30 days ago, like the backend prune', () => {
    const old = new Date(NOW.getTime() - (PROPERTY_CONTACT_MAX_AGE_DAYS + 1) * 86_400_000)
    expect(
      publicPropertyContact([{ ...doc, observedAt: old.toISOString() }], listing, options)
    ).toBeNull()
    expect(publicPropertyContact([{ ...doc, observedAt: 'nope' }], listing, options)).toBeNull()
  })

  it('never shows an opted-out number', () => {
    const optedOut = new Set([carContactHash(doc.phone)])
    expect(publicPropertyContact([doc], listing, { now: NOW, optedOut })).toBeNull()
  })

  it('rejects anything that is not a Uruguayan phone', () => {
    for (const phone of ['', '097090772', '+5491123456789', '+598970907721', 'javascript:x'])
      expect(publicPropertyContact([{ ...doc, phone }], listing, options)).toBeNull()
  })

  it('needs an https advert of a known portal', () => {
    const insecure = rentalContactListing('casa-en-pocitos', [
      { listingId: '123456', url: 'http://www.infocasas.com.uy/x/123456' },
    ])
    expect(publicPropertyContact([doc], insecure, options)).toBeNull()
    const lookalike = rentalContactListing('casa-en-pocitos', [
      { listingId: '123456', url: 'https://infocasas.com.uy.evil.example/123456' },
    ])
    expect(publicPropertyContact([doc], lookalike, options)).toBeNull()
  })

  it('dedupes phones and sources, newest first, at most four numbers', () => {
    const docs = [
      { ...doc, observedAt: '2026-12-01T10:00:00.000Z' },
      { ...doc, listingId: 'MLU987', origin: 'ml_session', phone: '+59899111222' },
      { ...doc, phone: '+59899111222', observedAt: '2026-12-02T10:00:00.000Z' },
      ...['+59899000001', '+59899000002', '+59899000003', '+59899000004'].map(phone => ({
        ...doc,
        phone,
        observedAt: '2026-11-20T10:00:00.000Z',
      })),
    ]
    const contact = publicPropertyContact(docs, listing, options)
    expect(contact?.phones.map(phone => phone.value)).toEqual([
      '+59899111222',
      '+59897090772',
      '+59899000001',
      '+59899000002',
    ])
    expect(contact?.sources.map(source => source.name)).toEqual(['Mercado Libre', 'InfoCasas'])
  })

  it('answers null without a listing', () => {
    expect(publicPropertyContact([doc], null, options)).toBeNull()
  })
})

describe('the listings the fichas already read', () => {
  it('keeps only offers with an id and a url', () => {
    expect(
      rentalContactListing('k', [{ listingId: '1', url: IC_URL }, { listingId: 2 }, { url: 'x' }])
        .offers
    ).toEqual([{ listingId: '1', url: IC_URL }])
  })

  it('stores a sale by its catalog id', () => {
    expect(
      saleContactListing({ key: 'infocasas-1', id: 'abc', listingId: '1', url: IC_URL })
    ).toEqual({
      key: 'infocasas-1',
      operation: 'sale',
      propertyKey: 'abc',
      offers: [{ listingId: '1', url: IC_URL }],
    })
    expect(saleContactListing({ key: 'infocasas-1' })).toBeNull()
  })
})

describe('the shared contract', () => {
  it('builds the three endpoints', () => {
    expect(propertyContactEndpoint('rent', 'pocitos abc')).toBe(
      '/api/property-contact/rent/pocitos%20abc'
    )
    expect(propertyContactEndpoint('sale', 'infocasas-1', 'exists')).toBe(
      '/api/property-contact/sale/infocasas-1/exists'
    )
    expect(propertyContactEndpoint('sale', 'infocasas-1', 'optout')).toBe(
      '/api/property-contact/sale/infocasas-1/optout'
    )
    expect(propertyContactOperation('rent')).toBe('rent')
    expect(propertyContactOperation('venta')).toBeNull()
  })

  it('keeps the backend prune and the public expiry in step', () => {
    const backend = readFileSync(
      resolve(__dirname, '../../../classes/propertycontacts/store.ts'),
      'utf8'
    )
    expect(backend).toContain(
      `export const PROPERTY_CONTACT_MAX_AGE_DAYS = ${PROPERTY_CONTACT_MAX_AGE_DAYS};`
    )
  })

  it('knows when the public contact already shows a phone', () => {
    const now = Date.parse('2026-12-09T12:00:00.000Z')
    const publisher = (kind: string, value = '+59897090772') => ({
      source: 'infocasas',
      url: IC_URL,
      publicContact: {
        version: 1,
        name: 'Inmobiliaria',
        channels: [{ kind, value, sourceUrl: IC_URL, observedAt: doc.observedAt }],
      },
    })
    expect(publicAdvertiserHasPhone(publisher('phone'), now)).toBe(true)
    expect(publicAdvertiserHasPhone(publisher('whatsapp'), now)).toBe(true)
    expect(publicAdvertiserHasPhone(publisher('email', 'ventas@inmobiliaria.uy'), now)).toBe(false)
    expect(publicAdvertiserHasPhone({}, now)).toBe(false)
  })
})
