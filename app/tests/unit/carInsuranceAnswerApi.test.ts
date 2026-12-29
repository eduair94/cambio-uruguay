// «¿Cuánto pagás de seguro?» del lado del servidor (server/api/cars/seguro.post.ts y seguro.get.ts): la
// respuesta pasa por la misma prueba de trabajo que la alerta sin cuenta (server/utils/botCheck.ts), se
// guarda campo por campo sin nada de la persona, y la lectura devuelve sólo agregados.
import { createHash } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'

const mocks = vi.hoisted(() => ({
  updateOne: vi.fn(),
  find: vi.fn(),
  spendPow: vi.fn(),
  connectDb: vi.fn(),
}))
// Whose request it is: tests/unit/visitorIp.test.ts.
vi.mock('../../server/utils/ipRateLimit', async importOriginal => ({
  ...(await importOriginal<typeof import('../../server/utils/ipRateLimit')>()),
  visitorIp: () => `198.51.100.${++ip}`,
}))
vi.mock('../../server/utils/db', () => ({ connectDb: mocks.connectDb }))
vi.mock('../../server/models/PowSpend', () => ({ spendPow: mocks.spendPow }))
vi.mock('../../server/models/CarInsuranceAnswer', () => ({
  CarInsuranceAnswerModel: { updateOne: mocks.updateOne, find: mocks.find },
}))

const { readBody, getQuery, useRuntimeConfig } = installNitroGlobals()
vi.stubGlobal('setResponseHeaders', vi.fn())
vi.stubGlobal('setResponseHeader', vi.fn())

const { createChallenge, powKey } = await import('../../server/utils/proofOfWork')
const post = (await import('../../server/api/cars/seguro.post')).default
const get = (await import('../../server/api/cars/seguro.get')).default

const SECRET = 'secreto'
function solvedPow(issuedAgoMs = 10_000) {
  const c = createChallenge(powKey(SECRET)!, Date.now() - issuedAgoMs, 500)
  for (let number = 0; number <= 500; number++)
    if (
      createHash('sha256')
        .update(c.salt + number)
        .digest('hex') === c.challenge
    )
      return { challenge: c.challenge, salt: c.salt, signature: c.signature, number }
  throw new Error('sin solución')
}

const valid = () => ({
  marketSlug: 'nissan-kicks',
  year: 2022,
  cover: 'total',
  deductible: '1',
  insurer: 'BSE',
  department: 'Canelones',
  payment: 'cuotas',
  annualUyu: 42_000,
  clientId: 'abcdef123456',
  website: '',
  pow: solvedPow(),
})

let ip = 0
beforeEach(() => {
  Object.values(mocks).forEach(m => m.mockReset())
  readBody.mockReset()
  useRuntimeConfig.mockReturnValue({ botCheckSecret: SECRET })
  // Una IP distinta por test: el límite por IP es estado del módulo.
  mocks.spendPow.mockResolvedValue(true)
})

describe('POST /api/cars/seguro', () => {
  it('guarda la respuesta con deducible y forma de pago, y gasta la prueba', async () => {
    readBody.mockResolvedValue({ ...valid(), cedula: '1.234.567-8', email: 'ana@example.com' })
    await expect(post({} as never)).resolves.toEqual({ ok: true })
    expect(mocks.spendPow).toHaveBeenCalledTimes(1)
    expect(mocks.connectDb).toHaveBeenCalled()
    const [filter, update] = mocks.updateOne.mock.calls[0]!
    expect(filter).toEqual({ clientId: 'abcdef123456', marketSlug: 'nissan-kicks', cover: 'total' })
    // Campo por campo: ni la prueba ni lo que la persona no debe dar llegan a la base.
    expect(update).toEqual({
      $set: {
        marketSlug: 'nissan-kicks',
        year: 2022,
        cover: 'total',
        deductible: '1',
        insurer: 'BSE',
        department: 'Canelones',
        payment: 'cuotas',
        annualUyu: 42_000,
        clientId: 'abcdef123456',
      },
    })
  })

  it('sin prueba de trabajo, o con una ya usada, no guarda nada', async () => {
    readBody.mockResolvedValue({ ...valid(), pow: undefined })
    await expect(post({} as never)).rejects.toMatchObject({
      statusCode: 403,
      statusMessage: 'bot-check:malformed',
    })
    readBody.mockResolvedValue({ ...valid(), pow: solvedPow(100) })
    await expect(post({} as never)).rejects.toMatchObject({ statusMessage: 'bot-check:too-fast' })
    mocks.spendPow.mockResolvedValueOnce(false)
    readBody.mockResolvedValue(valid())
    await expect(post({} as never)).rejects.toMatchObject({ statusMessage: 'bot-check:reused' })
    expect(mocks.updateOne).not.toHaveBeenCalled()
  })

  it('sin secreto configurado contesta 503 y no guarda', async () => {
    useRuntimeConfig.mockReturnValue({})
    readBody.mockResolvedValue(valid())
    await expect(post({} as never)).rejects.toMatchObject({ statusCode: 503 })
    expect(mocks.updateOne).not.toHaveBeenCalled()
  })

  it('el departamento, el deducible y la forma de pago son obligatorios; no se gasta la prueba', async () => {
    for (const [field, value] of [
      ['department', null],
      ['deductible', undefined],
      ['payment', 'mensual'],
    ] as const) {
      readBody.mockResolvedValue({ ...valid(), [field]: value })
      await expect(post({} as never)).rejects.toMatchObject({ statusCode: 400 })
    }
    expect(mocks.spendPow).not.toHaveBeenCalled()
  })

  it('la trampa para bots finge que salió, sin tocar la base', async () => {
    readBody.mockResolvedValue({ ...valid(), website: 'http://spam' })
    await expect(post({} as never)).resolves.toEqual({ ok: true })
    expect(mocks.spendPow).not.toHaveBeenCalled()
    expect(mocks.updateOne).not.toHaveBeenCalled()
  })
})

describe('GET /api/cars/seguro', () => {
  function stored(rows: unknown[]) {
    const select = vi.fn(() => ({
      limit: () => ({ maxTimeMS: () => ({ lean: () => Promise.resolve(rows) }) }),
    }))
    mocks.find.mockReturnValue({ select })
    return select
  }

  it('devuelve el rango por cobertura con cuántos departamentos, nunca las respuestas', async () => {
    getQuery.mockReturnValue({ modelo: 'nissan-kicks' })
    // Mezcla las respuestas viejas (sin deducible, forma de pago ni departamento) con las nuevas.
    const select = stored([
      { cover: 'total', annualUyu: 30_000, department: null },
      { cover: 'total', annualUyu: 32_000 },
      { cover: 'total', annualUyu: 35_000, department: 'Montevideo' },
      { cover: 'total', annualUyu: 40_000, department: 'Montevideo' },
      { cover: 'total', annualUyu: 60_000, department: 'Salto' },
      { cover: 'terceros', annualUyu: 12_000, department: 'Salto' },
    ])
    const response = await get({} as never)
    expect(response).toEqual({
      items: [
        {
          cover: 'total',
          n: 5,
          departments: 2,
          p25: 32_000,
          median: 35_000,
          p75: 40_000,
        },
      ],
    })
    expect(select).toHaveBeenCalledWith({ _id: 0, cover: 1, annualUyu: 1, department: 1 })
    expect(JSON.stringify(response)).not.toMatch(/Montevideo|Salto|clientId|insurer/)
  })
})
