import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'
import { carLeadPipeline, type CarLeadQuery } from '../../server/utils/carLeadQuery'
import { leadPipeline, type LeadQuery } from '../../server/utils/propertyLeadQuery'
import {
  WA_CHECK_COLLECTION,
  whatsappCell,
  whatsappDetail,
  type StoredWaCheck,
} from '../../server/utils/leadWhatsapp'
import { categoryLabel, waGreeting, waMeUrl } from '../../utils/leadWhatsapp'

const propertyQuery = (over: Partial<LeadQuery> = {}): LeadQuery => ({
  q: null,
  operation: null,
  department: null,
  neighborhood: null,
  propertyType: null,
  bedrooms: null,
  priceMin: null,
  priceMax: null,
  currency: null,
  agency: null,
  sellerType: null,
  origin: null,
  days: null,
  whatsapp: null,
  sort: 'observedAt',
  order: -1,
  ...over,
})

const carQuery = (over: Partial<CarLeadQuery> = {}): CarLeadQuery => ({
  q: null,
  brand: null,
  model: null,
  yearMin: null,
  yearMax: null,
  kmMax: null,
  priceMin: null,
  priceMax: null,
  currency: null,
  fuel: null,
  bodyType: null,
  sellerType: null,
  agency: null,
  origin: null,
  department: null,
  days: null,
  whatsapp: null,
  sort: 'observedAt',
  order: -1,
  ...over,
})

type Stage = Record<string, any>
const isWaLookup = (stage: Stage) => stage.$lookup?.from === WA_CHECK_COLLECTION
const facetOf = (pipeline: Stage[]) => pipeline[pipeline.length - 1]!.$facet

const contacts = vi.hoisted(() => ({
  find: vi.fn(() => ({ maxTimeMS: () => ({ lean: async () => [] }) })),
  findOne: vi.fn(() => ({ lean: async () => null })),
}))
// Whose request it is: tests/unit/visitorIp.test.ts.
vi.mock('../../server/utils/ipRateLimit', async importOriginal => ({
  ...(await importOriginal<typeof import('../../server/utils/ipRateLimit')>()),
  visitorIp: () => 'local',
}))
vi.mock('../../server/models/CarContact', () => ({ CarContactModel: contacts }))
vi.mock('mongoose', () => ({ default: { connection: {} } }))
vi.mock('../../server/utils/carContacts', () => ({ carContactRateOk: () => true }))
vi.mock('../../server/models/PropertyContact', () => ({
  PropertyContactModel: { find: () => ({ maxTimeMS: () => ({ lean: async () => [] }) }) },
}))
vi.mock('../../server/models/AdvertContact', () => ({
  AdvertContactModel: { find: () => ({ maxTimeMS: () => ({ lean: async () => [] }) }) },
}))
vi.mock('../../server/utils/db', () => ({ connectDb: async () => {} }))
vi.mock('../../server/utils/propertyLeadAccess', () => ({
  leadAccess: async () => ({ full: true }),
}))

describe('las líneas de sucursal sólo se consultan desde la ficha del auto', () => {
  it('las excluye antes de contar o exportar, aun con un origen explícito o claves de alerta', () => {
    for (const origin of [null, 'dealer_branch', 'dealer_site', 'advert_text', 'ml_session']) {
      const [first] = carLeadPipeline(carQuery({ origin }), null, null, ['ml-MLU1']) as Stage[]
      expect(first!.$match.origin).toEqual({
        $ne: 'dealer_branch',
        ...(origin ? { $eq: origin } : {}),
      })
    }
  })

  it('las excluye del inventario de alertas', async () => {
    const { readLeadAlertInventory } = await import('../../server/utils/leadAlertSource')
    await readLeadAlertInventory()
    expect(contacts.find).toHaveBeenCalledWith(
      expect.objectContaining({ origin: { $ne: 'dealer_branch' } }),
      expect.anything()
    )
  })

  it('el popup de la mesa rechaza una consulta directa por clave incluso con acceso completo', async () => {
    const { getQuery } = installNitroGlobals()
    vi.stubGlobal('setResponseHeader', vi.fn())
    try {
      getQuery.mockReturnValue({ vertical: 'autos', id: 'ml-MLU1' })
      const { default: popup } = await import('../../server/api/lead-whatsapp.get')
      await expect(popup({} as never)).rejects.toMatchObject({ statusCode: 404 })
      expect(contacts.findOne).toHaveBeenCalledWith(
        { key: 'ml-MLU1', origin: { $ne: 'dealer_branch' } },
        expect.anything()
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe.each([
  [
    'viviendas',
    (wa: LeadQuery['whatsapp']) => leadPipeline(propertyQuery({ whatsapp: wa }), 0, 25),
  ],
  ['autos', (wa: CarLeadQuery['whatsapp']) => carLeadPipeline(carQuery({ whatsapp: wa }), 0, 25)],
])('mesa de %s: cruce con phonewachecks', (_name, build) => {
  it('sin filtro cruza sólo la página: el lookup va después del $limit', () => {
    const pipeline = build(null) as Stage[]
    expect(pipeline.some(isWaLookup)).toBe(false)
    const rows = facetOf(pipeline).rows as Stage[]
    const limit = rows.findIndex(stage => '$limit' in stage)
    const lookup = rows.findIndex(isWaLookup)
    expect(limit).toBeGreaterThanOrEqual(0)
    expect(lookup).toBeGreaterThan(limit)
    expect(rows[rows.length - 1]!.$project).toMatchObject({ whatsapp: 1, whatsappCheckedAt: 1 })
  })

  it('con filtro cruza y filtra ANTES de paginar, así la página y el total cuentan lo mismo', () => {
    for (const [wa, value] of [
      ['yes', true],
      ['no', false],
      ['unknown', null],
    ] as const) {
      const pipeline = build(wa) as Stage[]
      const lookup = pipeline.findIndex(isWaLookup)
      expect(lookup).toBeGreaterThanOrEqual(0)
      expect(pipeline[lookup + 3]).toEqual({ $match: { whatsapp: value } })
      expect((facetOf(pipeline).rows as Stage[]).some(isWaLookup)).toBe(false)
    }
  })

  it('el lookup usa localField/foreignField (el Mongo del VPS no acepta pipeline junto con ellos)', () => {
    const lookup = (facetOf(build(null) as Stage[]).rows as Stage[]).find(isWaLookup)!
    expect(lookup.$lookup).toEqual({
      from: 'phonewachecks',
      localField: 'phone',
      foreignField: 'phone',
      as: 'wa',
    })
  })
})

describe('whatsappCell', () => {
  it('se lee en una planilla', () => {
    expect(whatsappCell(true)).toBe('si')
    expect(whatsappCell(false)).toBe('no')
    expect(whatsappCell(null)).toBe('sin verificar')
    expect(whatsappCell(undefined)).toBe('sin verificar')
  })
})

describe('paridad con el job del backend', () => {
  it('la colección es la misma que escribe currency-wa-check', () => {
    const backend = fs.readFileSync(
      path.resolve(__dirname, '../../../classes/wacheck/store.ts'),
      'utf8'
    )
    expect(backend).toContain(`WA_CHECK_COLLECTION = "${WA_CHECK_COLLECTION}"`)
  })
})

const stored = (over: Partial<StoredWaCheck> = {}): StoredWaCheck => ({
  phone: '+59899123456',
  status: 'yes',
  type: 'MOBILE',
  checkedAt: '2026-12-09T11:42:00.000Z',
  profileAt: '2026-12-09T12:00:00.000Z',
  profile: {
    name: 'Inmobiliaria Ejemplo',
    about: 'Atendemos de lunes a viernes',
    aboutHistory: [],
    photoUrl: 'https://whatsapp-db.checkleaked.com/59899123456.jpg',
    isBusiness: true,
    isEnterprise: false,
    isVerified: false,
    business: {
      name: 'Inmobiliaria Ejemplo',
      description: null,
      categories: ['Real Estate'],
      email: 'contacto@ejemplo.com.uy',
      websites: [],
      address: 'Calle Falsa 123',
      location: null,
      hours: null,
      memberSince: null,
      verifiedLevel: null,
      official: false,
      linkedToFacebook: false,
    },
  },
  ...over,
})

describe('whatsappDetail: el popup tiene el permiso del teléfono', () => {
  it('con el número completo viajan el perfil y el botón, con el aviso en el primer mensaje', () => {
    const detail = whatsappDetail('+59899123456', stored(), true, 'Apartamento en Pocitos')
    expect(detail).toMatchObject({
      phone: '+59899123456',
      masked: false,
      status: 'yes',
      isBusiness: true,
    })
    expect(detail.profile?.business?.email).toBe('contacto@ejemplo.com.uy')
    expect(detail.waUrl).toBe(
      `https://wa.me/59899123456?text=${encodeURIComponent('Hola, te escribo por el aviso «Apartamento en Pocitos».')}`
    )
  })

  it('censurado: sólo el veredicto, la línea, la fecha y si es empresa; nada que identifique', () => {
    const detail = whatsappDetail('+59899123456', stored(), false, 'x')
    expect(detail).toMatchObject({
      masked: true,
      status: 'yes',
      lineType: 'MOBILE',
      isBusiness: true,
      profile: null,
      profileAt: null,
      waUrl: null,
    })
    const wire = JSON.stringify(detail)
    for (const leak of ['99123456', '123456', 'checkleaked', 'Ejemplo', 'contacto@', 'Falsa']) {
      expect(wire).not.toContain(leak)
    }
  })

  it('el perfil de un número que ya no tiene WhatsApp no se muestra, ni hay botón', () => {
    const detail = whatsappDetail('+59899123456', stored({ status: 'no' }), true, null)
    expect(detail).toMatchObject({ status: 'no', profile: null, isBusiness: null, waUrl: null })
  })

  it('un número sin consultar todavía', () => {
    expect(whatsappDetail('+59899123456', null, true, null)).toMatchObject({
      status: null,
      lineType: null,
      profile: null,
      waUrl: null,
    })
  })
})

describe('waMeUrl / waGreeting / categoryLabel', () => {
  it('sólo números uruguayos enteros', () => {
    expect(waMeUrl('+598 99 123 456')).toBe('https://wa.me/59899123456')
    expect(waMeUrl('+598 99 *** 456')).toBeNull()
    expect(waMeUrl('08002525')).toBeNull()
  })
  it('el saludo nombra el aviso, sin saltos de línea ni títulos interminables', () => {
    expect(waGreeting('  Auto\n usado  ')).toBe('Hola, te escribo por el aviso «Auto usado».')
    expect(waGreeting(null)).toBe('Hola, te escribo por tu aviso.')
    expect(waGreeting('x'.repeat(500)).length).toBeLessThan(170)
  })
  it('los rubros comunes en castellano y el resto tal cual', () => {
    expect(categoryLabel('Real Estate')).toBe('Inmobiliaria')
    expect(categoryLabel('Bakery')).toBe('Bakery')
  })
})
