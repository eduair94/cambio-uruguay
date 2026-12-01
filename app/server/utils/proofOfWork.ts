// Emisión y verificación de la prueba de trabajo (ver utils/proofOfWork.ts por el porqué).
// Puro salvo `node:crypto`: la reutilización de una prueba se ataja aparte, en Mongo
// (server/models/PowSpend.ts), porque la app corre en cluster ×2 y un Set en memoria
// dejaría pasar la misma prueba una vez por instancia.
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import {
  POW_ALGORITHM,
  POW_MAX_NUMBER,
  POW_MIN_AGE_MS,
  POW_TTL_MS,
  type PowChallenge,
  type PowSolution,
} from '../../utils/proofOfWork'

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')
const sign = (key: Buffer, challenge: string) =>
  createHmac('sha256', key).update(challenge).digest('hex')

/**
 * La clave de firma, derivada del secreto (nunca se usa el secreto tal cual: el mismo valor puede
 * firmar otras cosas). Null sin secreto: el endpoint contesta 503 en vez de firmar con una clave
 * por proceso, que en cluster ×2 rechazaría la mitad de las pruebas.
 */
export function powKey(secret: string | undefined | null): Buffer | null {
  if (!secret) return null
  return createHmac('sha256', secret).update('cambio-uruguay/pow/v1').digest()
}

/** El secreto configurado: uno propio si existe, si no el token de administración de la API. */
export function powSecretFrom(config: { botCheckSecret?: unknown; apiAdminToken?: unknown }) {
  const own = typeof config.botCheckSecret === 'string' ? config.botCheckSecret : ''
  const admin = typeof config.apiAdminToken === 'string' ? config.apiAdminToken : ''
  return own || admin || null
}

export function createChallenge(
  key: Buffer,
  now = Date.now(),
  maxnumber = POW_MAX_NUMBER
): PowChallenge {
  const salt = `${randomBytes(12).toString('hex')}?issued=${now}&expires=${now + POW_TTL_MS}`
  const challenge = sha256(salt + randomInt(0, maxnumber + 1))
  return { algorithm: POW_ALGORITHM, challenge, maxnumber, salt, signature: sign(key, challenge) }
}

export type PowVerdict = 'ok' | 'malformed' | 'expired' | 'too-fast' | 'wrong'

const HEX64 = /^[a-f\d]{64}$/
const SALT = /^[a-f\d]{24}\?issued=(\d{13})&expires=(\d{13})$/

export function verifySolution(key: Buffer, input: unknown, now = Date.now()): PowVerdict {
  if (!input || typeof input !== 'object') return 'malformed'
  const s = input as Partial<PowSolution>
  if (
    typeof s.challenge !== 'string' ||
    typeof s.signature !== 'string' ||
    typeof s.salt !== 'string' ||
    !HEX64.test(s.challenge) ||
    !HEX64.test(s.signature) ||
    !Number.isInteger(s.number) ||
    (s.number as number) < 0 ||
    (s.number as number) > POW_MAX_NUMBER
  )
    return 'malformed'
  const match = SALT.exec(s.salt)
  if (!match) return 'malformed'
  const issued = Number(match[1])
  const expires = Number(match[2])
  // La firma se comprueba ANTES de creerle a las fechas: sin ella, issued/expires son del cliente.
  const expected = Buffer.from(sign(key, s.challenge), 'hex')
  const given = Buffer.from(s.signature, 'hex')
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return 'wrong'
  if (sha256(s.salt + s.number) !== s.challenge) return 'wrong'
  if (now > expires || expires - issued !== POW_TTL_MS) return 'expired'
  if (now - issued < POW_MIN_AGE_MS) return 'too-fast'
  return 'ok'
}
