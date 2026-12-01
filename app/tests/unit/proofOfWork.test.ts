import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  createChallenge,
  powKey,
  powSecretFrom,
  verifySolution,
} from '../../server/utils/proofOfWork'
import { POW_MIN_AGE_MS, POW_TTL_MS, solveChallenge } from '../../utils/proofOfWork'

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
