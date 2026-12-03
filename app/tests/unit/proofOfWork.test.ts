import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import {
  createChallenge,
  powKey,
  powSecretFrom,
  verifySolution,
} from '../../server/utils/proofOfWork'
import {
  createProofSession,
  isBotCheckError,
  POW_MIN_AGE_MS,
  POW_TTL_MS,
  solveChallenge,
} from '../../utils/proofOfWork'

const key = powKey('secreto-de-prueba')!
const T0 = 1_780_000_000_000

/** Fuerza bruta en Node, igual que el navegador pero sincrónica. */
function bruteForce(c: ReturnType<typeof createChallenge>) {
  for (let number = 0; number <= c.maxnumber; number++)
    if (
      createHash('sha256')
        .update(c.salt + number)
        .digest('hex') === c.challenge
    )
      return { challenge: c.challenge, salt: c.salt, signature: c.signature, number }
  throw new Error('sin solución')
}

describe('prueba de trabajo', () => {
  it('una solución correcta, enviada después de la edad mínima, pasa', () => {
    const c = createChallenge(key, T0, 2_000)
    expect(verifySolution(key, bruteForce(c), T0 + POW_MIN_AGE_MS)).toBe('ok')
  })

  it('rechaza lo enviado antes de que una persona pueda completar el formulario', () => {
    const c = createChallenge(key, T0, 2_000)
    expect(verifySolution(key, bruteForce(c), T0 + 500)).toBe('too-fast')
  })

  it('rechaza una prueba vencida', () => {
    const c = createChallenge(key, T0, 2_000)
    expect(verifySolution(key, bruteForce(c), T0 + POW_TTL_MS + 1)).toBe('expired')
  })

  it('rechaza un número equivocado y una firma de otra clave', () => {
    const c = createChallenge(key, T0, 2_000)
    const ok = bruteForce(c)
    expect(verifySolution(key, { ...ok, number: ok.number + 1 }, T0 + 5_000)).toBe('wrong')
    expect(verifySolution(powKey('otra')!, ok, T0 + 5_000)).toBe('wrong')
  })

  it('no deja reescribir las fechas de la sal (la firma cubre la sal a través del hash)', () => {
    const c = createChallenge(key, T0, 2_000)
    const ok = bruteForce(c)
    const salt = ok.salt.replace(/issued=\d+/, `issued=${T0 - 10_000}`)
    expect(verifySolution(key, { ...ok, salt }, T0 + 1_000)).toBe('wrong')
  })

  it('rechaza formas que no son una prueba', () => {
    expect(verifySolution(key, null)).toBe('malformed')
    expect(verifySolution(key, { challenge: 'x', salt: 'y', signature: 'z', number: 1 })).toBe(
      'malformed'
    )
  })

  it('el solucionador del navegador encuentra el número', async () => {
    const c = createChallenge(key, T0, 3_000)
    const solved = await solveChallenge(c)
    expect(solved).toEqual(bruteForce(c))
  })

  it('sin secreto no hay clave (el endpoint contesta 503), y el propio gana al de la API', () => {
    expect(powKey('')).toBeNull()
    expect(powSecretFrom({})).toBeNull()
    expect(powSecretFrom({ apiAdminToken: 'a' })).toBe('a')
    expect(powSecretFrom({ botCheckSecret: 'b', apiAdminToken: 'a' })).toBe('b')
  })
})

// La sesión del navegador que comparten la alerta sin cuenta y «¿Cuánto pagás de seguro?».
describe('sesión de prueba de trabajo del formulario', () => {
  const rejected = (reason: string) =>
    // Como lo arma ofetch: el texto HTTP en `statusMessage` y el motivo de Nitro en `data`.
    Object.assign(new Error('x'), {
      statusCode: 403,
      statusMessage: 'Forbidden',
      data: { statusMessage: `bot-check:${reason}` },
    })

  it('espera la edad mínima, manda la prueba resuelta y, si el servidor la rechaza, pide otra una vez', async () => {
    const challenge = vi.fn(async () => createChallenge(key, Date.now(), 200))
    const session = createProofSession(challenge)
    session.prepare()
    session.prepare()
    expect(challenge).toHaveBeenCalledTimes(1)
    const sent: Array<{ at: number; number: number }> = []
    const started = Date.now()
    const result = await session.send(async pow => {
      sent.push({ at: Date.now(), number: pow.number })
      if (sent.length === 1) throw rejected('expired')
      return 'ok'
    })
    expect(result).toBe('ok')
    expect(sent).toHaveLength(2)
    expect(challenge).toHaveBeenCalledTimes(2)
    expect(sent[0]!.at - started).toBeGreaterThanOrEqual(POW_MIN_AGE_MS)
  }, 15_000)

  it('un error que no es de la prueba no se reintenta', async () => {
    const challenge = vi.fn(async () => createChallenge(key, Date.now(), 200))
    const post = vi.fn(async () => {
      throw Object.assign(new Error('x'), { statusCode: 500 })
    })
    await expect(createProofSession(challenge).send(post)).rejects.toMatchObject({
      statusCode: 500,
    })
    expect(post).toHaveBeenCalledTimes(1)
    expect(challenge).toHaveBeenCalledTimes(1)
  }, 10_000)

  it('sin desafío no manda nada, y `reset` hace pedir otro', async () => {
    const challenge = vi.fn(async () => {
      throw new Error('sin red')
    })
    const session = createProofSession(challenge)
    const post = vi.fn()
    const error = await session.send(post).catch(e => e)
    expect(isBotCheckError(error)).toBe(true)
    expect(post).not.toHaveBeenCalled()
    expect(challenge).toHaveBeenCalledTimes(2)
    session.reset()
    session.prepare()
    expect(challenge).toHaveBeenCalledTimes(3)
    expect(isBotCheckError({ statusMessage: 'Too many answers' })).toBe(false)
    expect(
      isBotCheckError({ statusMessage: '', data: { statusMessage: 'bot-check:reused' } })
    ).toBe(true)
    expect(
      isBotCheckError({ statusMessage: 'Forbidden', data: { statusMessage: 'Too many answers' } })
    ).toBe(false)
  })
})
