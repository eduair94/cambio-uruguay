// «Contá cuánto pagaste» del lado del servidor (server/api/dentista/precios): las guardas en su orden, lo
// que se guarda y lo que sale.
import { createHash } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { uruguayToday } from '../../utils/bankosTerms'
import { dentalReportMonths } from '../../utils/dentalPrices'
import { installNitroGlobals } from './helpers/nitro'

const mocks = vi.hoisted(() => ({
  bulkWrite: vi.fn(),
  find: vi.fn(),
  spendPow: vi.fn(),
  connectDb: vi.fn(),
}))
// Whose request it is: tests/unit/visitorIp.test.ts.
vi.mock('../../server/utils/ipRateLimit', async importOriginal => ({
  ...(await importOriginal<typeof import('../../server/utils/ipRateLimit')>()),
  visitorIp: () => ip,
}))
vi.mock('../../server/utils/db', () => ({ connectDb: mocks.connectDb }))
vi.mock('../../server/models/PowSpend', () => ({ spendPow: mocks.spendPow }))
vi.mock('../../server/models/DentalPriceReport', () => ({
  DentalPriceReportModel: { bulkWrite: mocks.bulkWrite, find: mocks.find },
}))

const { readBody, useRuntimeConfig } = installNitroGlobals()
const setResponseHeader = vi.fn()
vi.stubGlobal('setResponseHeaders', vi.fn())
vi.stubGlobal('setResponseHeader', setResponseHeader)
vi.stubGlobal('getRequestHeader', vi.fn())

const { createChallenge, powKey } = await import('../../server/utils/proofOfWork')
const post = (await import('../../server/api/dentista/precios/reportar.post')).default
const get = (await import('../../server/api/dentista/precios/index.get')).default

const SECRET = 'secreto'
function solvedPow() {
  const c = createChallenge(powKey(SECRET)!, Date.now() - 10_000, 500)
  for (let number = 0; number <= 500; number++)
    if (
      createHash('sha256')
        .update(c.salt + number)
        .digest('hex') === c.challenge
    )
      return { challenge: c.challenge, salt: c.salt, signature: c.signature, number }
  throw new Error('sin solución')
}

const MONTH = dentalReportMonths(uruguayToday())[0]!
const valid = () => ({
  rows: [
    { treatment: 'limpieza', amount: 2_000, currency: 'UYU' },
    { treatment: 'implante', amount: 700, currency: 'USD' },
  ],
  department: 'montevideo',
  place: 'particular',
  month: MONTH,
  website: '',
  pow: solvedPow(),
})

let counter = 0
let ip = ''
beforeEach(() => {
  Object.values(mocks).forEach(mock => mock.mockReset())
  setResponseHeader.mockReset()
  readBody.mockReset()
  useRuntimeConfig.mockReturnValue({ botCheckSecret: SECRET })
  // Una conexión distinta por test: el límite es estado del módulo.
  ip = `198.51.100.${++counter}`
  mocks.spendPow.mockResolvedValue(true)
})

describe('POST /api/dentista/precios/reportar', () => {
  it('guarda una fila por tratamiento, sin la IP ni nada que no esté en la lista', async () => {
    readBody.mockResolvedValue({ ...valid(), clinica: 'Clínica X', nombre: 'Ana' })
    await expect(post({} as never)).resolves.toEqual({ ok: true })
    expect(mocks.spendPow).toHaveBeenCalledTimes(1)
    const [operations] = mocks.bulkWrite.mock.calls[0]!
    expect(operations).toHaveLength(2)
    const { filter, update, upsert } = operations[0].updateOne
    expect(upsert).toBe(true)
    expect(filter).toEqual({
      person: expect.stringMatching(/^[0-9a-f]{64}$/),
      treatment: 'limpieza',
      month: MONTH,
    })
    expect(update).toEqual({
      $set: {
        person: filter.person,
        treatment: 'limpieza',
        amount: 2_000,
        currency: 'UYU',
        department: 'montevideo',
        place: 'particular',
        month: MONTH,
      },
    })
    expect(JSON.stringify(operations)).not.toMatch(/198\.51|Clínica|Ana/)
  })

  it('la misma conexión corrige su dato; otra suma uno nuevo', async () => {
    const send = async () => {
      readBody.mockResolvedValue(valid())
      await post({} as never)
      return mocks.bulkWrite.mock.calls.at(-1)![0][0].updateOne.filter.person
    }
    const first = await send()
    expect(await send()).toBe(first)
    ip = `203.0.113.${counter}`
    expect(await send()).not.toBe(first)
  })

  it('un dato inválido contesta 400 con los campos y no gasta la prueba', async () => {
    readBody.mockResolvedValue({ ...valid(), place: 'x', month: '2020-01' })
    await expect(post({} as never)).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'invalid:place,month',
    })
    readBody.mockRejectedValue(new Error('cuerpo roto'))
    await expect(post({} as never)).rejects.toMatchObject({ statusCode: 400 })
    expect(mocks.spendPow).not.toHaveBeenCalled()
    expect(mocks.bulkWrite).not.toHaveBeenCalled()
  })

  it('sin prueba de trabajo, con una usada o sin secreto no guarda nada', async () => {
    readBody.mockResolvedValue({ ...valid(), pow: undefined })
    await expect(post({} as never)).rejects.toMatchObject({ statusCode: 403 })
    mocks.spendPow.mockResolvedValueOnce(false)
    readBody.mockResolvedValue(valid())
    await expect(post({} as never)).rejects.toMatchObject({ statusMessage: 'bot-check:reused' })
    useRuntimeConfig.mockReturnValue({})
    await expect(post({} as never)).rejects.toMatchObject({ statusCode: 503 })
    expect(mocks.bulkWrite).not.toHaveBeenCalled()
  })

  it('la trampa finge que salió', async () => {
    readBody.mockResolvedValue({ ...valid(), website: 'http://spam' })
    await expect(post({} as never)).resolves.toEqual({ ok: true })
    expect(mocks.bulkWrite).not.toHaveBeenCalled()
  })

  it('al quinto envío del minuto contesta 429', async () => {
    readBody.mockResolvedValue({ website: 'x' })
    for (let sent = 0; sent < 4; sent++) await post({} as never)
    await expect(post({} as never)).rejects.toMatchObject({ statusCode: 429 })
  })
})

describe('GET /api/dentista/precios', () => {
  const stored = (result: Promise<unknown>) =>
    mocks.find.mockReturnValue({
      select: () => ({
        sort: () => ({ limit: () => ({ maxTimeMS: () => ({ lean: () => result }) }) }),
      }),
    })
  const row = (person: string, treatment: string, amount: number) => ({
    person,
    treatment,
    amount,
    currency: 'UYU',
    place: 'particular',
    month: MONTH,
  })

  it('sólo agregados con cinco personas, nunca quién', async () => {
    stored(
      Promise.resolve([
        ...[1, 2, 3, 4, 5].map(n => row(`persona-${n}`, 'limpieza', n * 1_000)),
        row('persona-6', 'corona', 20_000),
      ])
    )
    const response = await get({} as never)
    expect(response.items).toEqual([
      {
        treatment: 'limpieza',
        place: 'particular',
        currency: 'UYU',
        count: 5,
        p25: 2_000,
        median: 3_000,
        p75: 4_000,
      },
    ])
    expect(JSON.stringify(response)).not.toMatch(/persona|corona/)
    expect(mocks.find).toHaveBeenCalledWith({
      month: { $gte: dentalReportMonths(uruguayToday()).at(-1) },
    })
    expect(setResponseHeader).toHaveBeenCalledWith(
      expect.anything(),
      'cache-control',
      expect.stringContaining('public')
    )
  })

  it('con la base caída contesta 503 y no se guarda en la caché', async () => {
    stored(Promise.reject(new Error('sin base')))
    await expect(get({} as never)).rejects.toMatchObject({ statusCode: 503 })
    expect(setResponseHeader).toHaveBeenLastCalledWith(
      expect.anything(),
      'cache-control',
      'no-store'
    )
  })
})
