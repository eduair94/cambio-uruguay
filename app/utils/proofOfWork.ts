// Prueba de trabajo para los formularios públicos que mandan correo (alertas sin cuenta).
//
// Por qué esto y no un captcha: el formulario pide un correo y manda otro correo a esa dirección,
// así que un bot que lo use puede llenar la casilla de un tercero DESDE nuestro dominio (y quemar
// la reputación del envío). Un captcha de terceros agrega un script, cookies y un consentimiento
// más; Turnstile no está configurado en la cuenta. La prueba de trabajo es el esquema de ALTCHA: el
// servidor elige un número al azar, publica sha256(sal + número) firmado con HMAC, y el navegador
// prueba números hasta encontrarlo (~30.000 hashes en promedio: un segundo en un teléfono, nada para
// una persona, y un costo por envío para quien quiera mandar miles). La sal lleva cuándo se emitió y
// cuándo vence, y la firma cubre la sal a través del hash, así que no se puede reescribir.
//
// No alcanza sola y no es la única guarda: el endpoint suma campo trampa, tiempo mínimo, límite por
// IP, tope por dirección y tope diario global (server/api/alerts/subscribe.post.ts).
//
// PURO del lado del cliente: este archivo lo importan el navegador (solveChallenge) y el servidor
// (los tipos y las constantes). Lo que usa `node:crypto` vive en server/utils/proofOfWork.ts.

export const POW_ALGORITHM = 'SHA-256'
/** Techo del número secreto: ~30.000 hashes en promedio. */
export const POW_MAX_NUMBER = 60_000
/** Una prueba vale 15 minutos desde que se emitió. */
export const POW_TTL_MS = 15 * 60_000
/**
 * Una persona no completa precio y correo en menos de esto. La prueba se pide al empezar a
 * completar el formulario, así que lo que mide es el tiempo entre empezar y enviar.
 */
export const POW_MIN_AGE_MS = 2_500

export interface PowChallenge {
  algorithm: typeof POW_ALGORITHM
  challenge: string
  maxnumber: number
  salt: string
  signature: string
}

export interface PowSolution {
  challenge: string
  salt: string
  signature: string
  number: number
}

const hexOf = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('')

/**
 * Busca el número del desafío en el navegador. Cede el hilo entre hashes (cada `digest` es una
 * promesa), así que la página no se traba. Null si se canceló o no lo encontró.
 */
export async function solveChallenge(
  challenge: PowChallenge,
  signal?: AbortSignal
): Promise<PowSolution | null> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) return null
  const encoder = new TextEncoder()
  const max = Math.min(challenge.maxnumber, POW_MAX_NUMBER)
  for (let number = 0; number <= max; number++) {
    if (number % 1000 === 0 && signal?.aborted) return null
    const digest = await subtle.digest('SHA-256', encoder.encode(challenge.salt + number))
    if (hexOf(digest) === challenge.challenge)
      return {
        challenge: challenge.challenge,
        salt: challenge.salt,
        signature: challenge.signature,
        number,
      }
  }
  return null
}

/**
 * El servidor rechazó la prueba (vencida, ya usada, sin resolver): el motivo empieza con «bot-check». ofetch
 * pone en `statusMessage` el texto HTTP («Forbidden», o nada detrás de Cloudflare); el de Nitro viene en
 * `data`. El error que arma el propio navegador («bot-check:unsolved») no trae `data`.
 */
export const isBotCheckError = (error: unknown): boolean => {
  const failure = error as { data?: { statusMessage?: string }; statusMessage?: string } | null
  return String(failure?.data?.statusMessage ?? failure?.statusMessage ?? '').startsWith(
    'bot-check'
  )
}

export interface PowSession {
  /** Pide y resuelve un desafío si todavía no hay uno: se llama cuando la persona entra al formulario. */
  prepare(): void
  /**
   * Manda con la prueba (la espera si no terminó, y respeta la edad mínima). Si el servidor la rechaza
   * (la página quedó abierta y venció, o ya se usó) pide otra y reintenta una sola vez.
   */
  send<T>(post: (pow: PowSolution) => Promise<T>): Promise<T>
  /** Descarta la prueba actual: después de un error, la próxima vez se pide otra. */
  reset(): void
}

/**
 * La prueba de trabajo de un formulario público, del lado del navegador: la comparten la alerta sin
 * cuenta (components/GuestRateAlert.vue) y «¿Cuánto pagás de seguro?» (components/cars/InsuranceAnswer.vue).
 * `fetchChallenge` es quien pide `/api/pow/challenge`, para que este archivo siga sin depender de Nuxt.
 */
export function createPowSession(
  fetchChallenge: () => Promise<PowChallenge>,
  signal?: AbortSignal
): PowSession {
  type Proof = { solution: Promise<PowSolution | null>; fetchedAt: number }
  let proof: Proof | null = null
  const fresh = (): Proof => {
    const fetchedAt = Date.now()
    const solution = fetchChallenge()
      .then(challenge => solveChallenge(challenge, signal))
      .catch(() => null)
    return { solution, fetchedAt }
  }
  async function attempt<T>(current: Proof, post: (pow: PowSolution) => Promise<T>): Promise<T> {
    const pow = await current.solution
    if (!pow) throw Object.assign(new Error('no proof'), { statusMessage: 'bot-check:unsolved' })
    // El servidor rechaza una prueba más nueva que POW_MIN_AGE_MS: con margen por el reloj.
    const wait = current.fetchedAt + POW_MIN_AGE_MS + 300 - Date.now()
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait))
    return post(pow)
  }
  return {
    prepare() {
      proof ??= fresh()
    },
    async send(post) {
      proof ??= fresh()
      try {
        return await attempt(proof, post)
      } catch (error) {
        if (!isBotCheckError(error)) throw error
        proof = fresh()
        return await attempt(proof, post)
      }
    },
    reset() {
      proof = null
    },
  }
}
