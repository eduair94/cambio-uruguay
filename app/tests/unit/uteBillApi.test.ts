import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'
import { createChallenge, powKey } from '../../server/utils/proofOfWork'

// POST /api/solar/factura: la factura de UTE de la calculadora solar. Las personas y los números son
// inventados; Mongo y el backend son falsos en memoria.

const spent = new Set<string>()
// Whose request it is: tests/unit/visitorIp.test.ts.
vi.mock('../../server/utils/ipRateLimit', async importOriginal => ({
  ...(await importOriginal<typeof import('../../server/utils/ipRateLimit')>()),
  visitorIp: () => ip,
}))
vi.mock('../../server/models/PowSpend', () => ({
  spendPow: vi.fn(async (signature: string) => {
    if (spent.has(signature)) return false
    spent.add(signature)
    return true
  }),
}))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn(async () => {}) }))

interface AdminOptions {
  method?: string
  body?: { files: string[] }
  timeoutMs?: number
}
const backend = vi.fn(async (_path: string, _opts: AdminOptions): Promise<unknown> => ({}))
vi.mock('../../server/utils/apiAdmin', () => ({
  apiAdminFetch: (path: string, opts: AdminOptions) => backend(path, opts),
}))

let body: unknown = null
const readBody = vi.fn(
  async (_event: unknown, opts: { maxBytes: number; fail: (s: number) => Error }) => {
    if (JSON.stringify(body ?? null).length > opts.maxBytes) throw opts.fail(413)
    return body
  }
)
vi.mock('../../server/utils/boundedJsonBody', () => ({
  readBoundedJsonBody: (event: unknown, opts: never) => readBody(event, opts),
}))

vi.stubGlobal('useRuntimeConfig', () => ({ botCheckSecret: 'secreto' }))
installNitroGlobals()
const headers = vi.fn()
let ip = ''
vi.stubGlobal('setResponseHeaders', headers)
vi.stubGlobal('getRequestHeader', () => undefined)

const handler = (await import('../../server/api/solar/factura.post')).default as unknown as (
  event: unknown
) => Promise<{ status: string; reading: Record<string, unknown> }>

const key = powKey('secreto')!
function solved() {
  const c = createChallenge(key, Date.now() - 10_000, 500)
  for (let number = 0; number <= c.maxnumber; number++)
    if (
      createHash('sha256')
        .update(c.salt + number)
        .digest('hex') === c.challenge
    )
      return { challenge: c.challenge, salt: c.salt, signature: c.signature, number }
  throw new Error('sin solución')
}

const dataUrl = (bytes: Buffer, type = 'application/pdf') =>
  `data:${type};base64,${bytes.toString('base64')}`
const pdf = Buffer.from('%PDF-1.4 factura inventada')
/** Un JPEG mínimo de 1200 × 900 con un bloque EXIF que trae una ubicación. */
const jpeg = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x0c]),
  Buffer.from('GPS-34.9,-5', 'latin1').subarray(0, 10),
  Buffer.from([0xff, 0xc0, 0x00, 0x0b, 8, 0x03, 0x84, 0x04, 0xb0, 1, 1, 0x11, 0]),
  Buffer.from([0xff, 0xda, 0x00, 0x08, 1, 1, 0, 0, 0x3f, 0, 1, 2, 3, 0xff, 0xd9]),
])
const reading = {
  tariff: 'doble',
  contractedKw: 6,
  periodFrom: '2026-09-30',
  periodTo: '2026-10-31',
  kwhTotal: 1360,
  kwhPeak: 40,
  kwhFlat: 1320,
  kwhValley: null,
  totalUyu: 9353,
  monthlyKwh: [],
}

let counter = 0
const logged: string[] = []
beforeEach(() => {
  backend.mockReset()
  backend.mockResolvedValue({ status: 'ok', source: 'text', reading })
  readBody.mockClear()
  ip = `203.0.113.${++counter}`
  logged.length = 0
  for (const method of ['log', 'info', 'warn', 'error'] as const)
    vi.spyOn(console, method).mockImplementation((...args) => void logged.push(args.join(' ')))
})
afterEach(() => vi.restoreAllMocks())

const send = (payload: Record<string, unknown>) => {
  body = payload
  return handler({})
}

describe('POST /api/solar/factura', () => {
  it('manda el PDF al backend y devuelve la lectura, sin caché', async () => {
    await expect(send({ files: [dataUrl(pdf)], pow: solved() })).resolves.toEqual({
      status: 'ok',
      reading,
    })
    const [path, opts] = backend.mock.calls[0]!
    expect(path).toBe('/admin/ute-bill')
    expect(opts.body).toEqual({ files: [pdf.toString('base64')] })
    expect(opts.timeoutMs).toBeGreaterThan(48_000)
    expect(headers.mock.calls.at(-1)![1]).toMatchObject({ 'cache-control': 'no-store' })
  })

  it('manda varias fotos sin sus metadatos', async () => {
    await send({ files: [dataUrl(jpeg, 'image/jpeg'), dataUrl(jpeg)], pow: solved() })
    const { files } = backend.mock.calls[0]![1].body!
    expect(files).toHaveLength(2)
    for (const file of files)
      expect(Buffer.from(file, 'base64').toString('latin1')).not.toContain('GPS')
  })

  it('no deja pasar nada que no sea del contrato, aunque el backend lo mande', async () => {
    backend.mockResolvedValue({
      status: 'ok',
      reading: { ...reading, tariff: 'Fulana Inventada', titular: 'Fulana Inventada' },
      nombre: 'Fulana Inventada',
    })
    const answer = await send({ files: [dataUrl(pdf)], pow: solved() })
    expect(answer.reading.tariff).toBeNull()
    expect(JSON.stringify(answer)).not.toContain('Fulana')
  })

  it.each([
    ['ningún archivo', []],
    ['cuatro fotos', Array(4).fill(dataUrl(jpeg))],
    ['un PDF y una foto', [dataUrl(pdf), dataUrl(jpeg)]],
    ['un programa que dice ser un PDF', [dataUrl(Buffer.from('MZ programa'))]],
    ['un PDF de más de 4 MB', [dataUrl(Buffer.concat([pdf, Buffer.alloc(4_000_100)]))]],
    ['una foto de más de 1,5 MB', [dataUrl(Buffer.concat([jpeg, Buffer.alloc(1_500_100)]))]],
    ['algo que no es un archivo', ['hola']],
    ['otra cosa', 'hola'],
  ])('rechaza %s sin gastar la prueba ni llamar al backend', async (_name, files) => {
    const pow = solved()
    await expect(send({ files, pow })).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: expect.stringMatching(/^bill:/),
    })
    expect(backend).not.toHaveBeenCalled()
    await expect(send({ files: [dataUrl(pdf)], pow })).resolves.toMatchObject({ status: 'ok' })
  })

  it('un pedido más grande que el tope no se lee', async () => {
    await expect(send({ files: ['x'.repeat(6_400_000)] })).rejects.toMatchObject({
      statusCode: 413,
      statusMessage: 'bill:size',
    })
  })

  it('pide la prueba de trabajo, y cada una sirve una vez', async () => {
    const files = [dataUrl(pdf)]
    await expect(send({ files })).rejects.toMatchObject({ statusCode: 403 })
    const pow = solved()
    await send({ files, pow })
    await expect(send({ files, pow })).rejects.toMatchObject({
      statusCode: 403,
      statusMessage: 'bot-check:reused',
    })
    expect(backend).toHaveBeenCalledOnce()
  })

  it('a un bot que llena el campo trampa no le lee nada', async () => {
    const answer = await send({ files: [dataUrl(pdf)], website: 'x', pow: solved() })
    expect(answer).toMatchObject({ status: 'unavailable', reading: { kwhTotal: null } })
    expect(backend).not.toHaveBeenCalled()
  })

  it('el backend caído es «no disponible», sin error ni registro', async () => {
    backend.mockRejectedValue(new Error('502 Fulana Inventada'))
    await expect(send({ files: [dataUrl(pdf)], pow: solved() })).resolves.toMatchObject({
      status: 'unavailable',
      reading: { kwhTotal: null, monthlyKwh: [] },
    })
    expect(logged).toEqual([])
  })

  it('con la IA sin cupo llega lo que leyeron las reglas', async () => {
    backend.mockResolvedValue({ status: 'unavailable', reading: { ...reading, kwhPeak: null } })
    await expect(send({ files: [dataUrl(pdf)], pow: solved() })).resolves.toMatchObject({
      status: 'unavailable',
      reading: { kwhTotal: 1360, kwhPeak: null },
    })
  })

  it('limita por IP antes de leer el cuerpo', async () => {
    for (let i = 0; i < 4; i++) {
      await send({ files: [dataUrl(pdf)], pow: solved() })
    }
    readBody.mockClear()
    await expect(send({ files: [dataUrl(pdf)], pow: solved() })).rejects.toMatchObject({
      statusCode: 429,
    })
    expect(readBody).not.toHaveBeenCalled()
  })

  it('lee pocas a la vez, y libera el lugar al terminar', async () => {
    let open!: () => void
    const gate = new Promise<void>(resolve => (open = resolve))
    backend.mockImplementation(async () => {
      await gate
      return { status: 'ok', reading }
    })
    const pending = Array.from({ length: 4 }, (_item, i) => {
      ip = `198.18.0.${i}`
      return send({ files: [dataUrl(pdf)], pow: solved() })
    })
    ip = '198.18.1.1'
    await expect(send({ files: [dataUrl(pdf)], pow: solved() })).rejects.toMatchObject({
      statusCode: 503,
    })
    open()
    await Promise.all(pending)
    ip = '198.18.1.2'
    await expect(send({ files: [dataUrl(pdf)], pow: solved() })).resolves.toMatchObject({
      status: 'ok',
    })
  })
})
