import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'
import { carLeadPipeline, carLeadQueryFrom } from '../../server/utils/carLeadQuery'
import { leadPipeline, leadQueryFrom } from '../../server/utils/propertyLeadQuery'
import { facebookAdvertId, facebookLeadId } from '../../server/utils/facebookLeads'

const adverts = vi.hoisted(() => ({
  findOne: vi.fn((_filter: Record<string, unknown>, _fields: unknown) => ({
    lean: async (): Promise<{ phone: string } | null> => ({ phone: '+59899123456' }),
  })),
}))
const others = vi.hoisted(() => ({ findOne: vi.fn(() => ({ lean: async () => null })) }))
// Whose request it is: tests/unit/visitorIp.test.ts.
vi.mock('../../server/utils/ipRateLimit', async importOriginal => ({
  ...(await importOriginal<typeof import('../../server/utils/ipRateLimit')>()),
  visitorIp: () => 'local',
}))
vi.mock('../../server/models/AdvertContact', () => ({ AdvertContactModel: adverts }))
vi.mock('../../server/models/CarContact', () => ({ CarContactModel: others }))
vi.mock('../../server/models/PropertyContact', () => ({ PropertyContactModel: others }))
vi.mock('mongoose', () => ({ default: { connection: {} } }))
vi.mock('../../server/utils/db', () => ({ connectDb: async () => {} }))
vi.mock('../../server/utils/carContacts', () => ({ carContactRateOk: () => true }))
vi.mock('../../server/utils/propertyLeadAccess', () => ({
  leadAccess: async () => ({ full: false }),
}))

type Stage = Record<string, any>
const cars = (raw: Record<string, unknown> = {}, only?: string[]) =>
  carLeadPipeline(carLeadQueryFrom(raw), 0, 25, only) as Stage[]
const homes = (raw: Record<string, unknown> = {}, only?: string[]) =>
  leadPipeline(leadQueryFrom(raw), 0, 25, only) as Stage[]
const unionOf = (pipeline: Stage[]) => pipeline.find(stage => stage.$unionWith)?.$unionWith

describe('Marketplace en las mesas de autos y viviendas', () => {
  beforeEach(() => vi.clearAllMocks())

  it('entra antes de cruzar, filtrar y contar, con la forma de los otros contactos', () => {
    for (const [pipeline, vertical, field, prefix] of [
      [cars(), 'autos', 'key', 'fb-'],
      [homes(), 'alquileres', 'listingId', 'facebook:'],
    ] as const) {
      expect(pipeline.findIndex(stage => stage.$unionWith)).toBe(1)
      const { coll, pipeline: inner } = unionOf(pipeline)
      expect(coll).toBe('advertcontacts')
      expect(inner[0].$match).toMatchObject({
        vertical,
        source: 'facebook',
        phone: { $type: 'string' },
      })
      expect(inner[1].$set).toMatchObject({ origin: 'facebook', phones: [{ value: '$phone' }] })
      expect(inner[1].$set[field].$concat[0]).toBe(prefix)
    }
  })

  it('un auto de Marketplace vence como los demás de su mesa', () => {
    const [base] = cars()
    expect(unionOf(cars({ days: 7 })).pipeline[0].$match.observedAt.$gte).toBeTypeOf('string')
    expect(base!.$match.observedAt.$gte).toBeTypeOf('string')
    expect(unionOf(cars()).pipeline[0].$match).toHaveProperty('observedAt')
    expect(unionOf(homes()).pipeline[0].$match).not.toHaveProperty('observedAt')
    expect(unionOf(homes({ days: 7 })).pipeline[0].$match).toHaveProperty('observedAt')
  })

  it('cada filtro que no puede cumplir lo deja afuera, y el suyo lo deja solo', () => {
    for (const raw of [{ origin: 'ml_session' }, { agency: 'Sur' }]) {
      expect(unionOf(cars(raw))).toBeUndefined()
      expect(unionOf(homes(raw))).toBeUndefined()
    }
    expect(unionOf(homes({ operation: 'sale' }))).toBeUndefined()
    expect(unionOf(homes({ operation: 'rent' }))).toBeDefined()
    expect(unionOf(homes({ origin: 'facebook' }))).toBeDefined()
    expect(homes({ origin: 'facebook' })[0]!.$match.origin).toBe('facebook')
    expect(unionOf(cars({ sellerType: 'dealer' })).pipeline.at(-1)).toEqual({
      $match: { sellerType: 'dealer' },
    })
  })

  it('el cruce con la vivienda va por su clave, nunca por el id del aviso', () => {
    // El índice de `offers.listingId` tiene intercalación: un $lookup no lo usa (27 s medidos).
    const pipeline = homes()
    expect(JSON.stringify(pipeline)).not.toContain('offers.listingId')
    // Y con un valor siempre: cruzar por uno ausente también recorre el directorio entero.
    expect(unionOf(pipeline).pipeline[1].$set.propertyKey).toEqual({
      $ifNull: ['$listing.propertyKey', ''],
    })
  })

  it('el aviso diario trae sólo los suyos', () => {
    expect(unionOf(homes({}, ['p1', 'facebook:100100'])).pipeline[0].$match.advertId).toEqual({
      $in: ['fb:100100'],
    })
    expect(unionOf(cars({}, ['ml-MLU1']))).toBeUndefined()
  })

  it('el id de la fila va y vuelve, y no confunde otro aviso con uno de Marketplace', () => {
    for (const desk of ['autos', 'alquileres'] as const)
      expect(facebookAdvertId(desk, facebookLeadId(desk, 'fb:100100'))).toBe('fb:100100')
    for (const id of ['ml-MLU1', 'infocasas:1234567', 'fb-', 'fb-12x', ''])
      expect(facebookAdvertId('autos', id)).toBeNull()
  })

  it('el popup de WhatsApp encuentra el número y lo devuelve censurado sin el plan', async () => {
    const { getQuery } = installNitroGlobals()
    vi.stubGlobal('setResponseHeader', vi.fn())
    try {
      const { default: popup } = await import('../../server/api/lead-whatsapp.get')
      for (const [vertical, id, desk] of [
        ['autos', 'fb-100100', 'autos'],
        ['viviendas', 'facebook:100100', 'alquileres'],
      ]) {
        getQuery.mockReturnValue({ vertical, id })
        await expect(popup({} as never)).resolves.toMatchObject({
          phone: '+598 99 *** 456',
          masked: true,
        })
        expect(adverts.findOne).toHaveBeenLastCalledWith(
          expect.objectContaining({ vertical: desk, advertId: 'fb:100100' }),
          expect.anything()
        )
      }
      expect(others.findOne).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
