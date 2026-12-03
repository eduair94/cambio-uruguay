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
 * The reason a failed `$fetch` carries: the status text, and the JSON body's `statusMessage` that
 * h3 also sends — over HTTP/2 there is no status text, so the body is the one that survives.
 */
export function requestErrorReasons(error: unknown): string[] {
  const e = error as {
    statusMessage?: unknown
    data?: { statusMessage?: unknown; message?: unknown }
  } | null
  return [e?.data?.statusMessage, e?.data?.message, e?.statusMessage]
    .map(value => (typeof value === 'string' ? value : ''))
    .filter(Boolean)
}

/** Whether a failed request was refused by the bot check (`403 bot-check:<motivo>`). */
export const isBotCheckError = (error: unknown): boolean =>
  requestErrorReasons(error).some(reason => reason.startsWith('bot-check'))

export interface ProofSession {
  /** Starts solving a challenge now (on the first focus in the form), if none is in flight. */
  prepare(): void
  /**
   * Sends with a solved proof, waiting out POW_MIN_AGE_MS if the form was quick. A proof the
   * server refuses (expired or already used: the page stayed open) is replaced once and the
   * request sent again.
   */
  send<T>(post: (pow: PowSolution) => Promise<T>): Promise<T>
  /** Forgets the current proof: the next send asks for a new one. */
  reset(): void
}

/**
 * The client side of a form guarded by the proof of work, shared by every public form that uses it
 * (the guest rate alert, the detailed site review). `fetchChallenge` is the page's own `$fetch` of
 * /api/pow/challenge, so this file stays free of Nuxt.
 */
export function createProofSession(
  fetchChallenge: () => Promise<PowChallenge>,
  signal?: AbortSignal
): ProofSession {
  let proof: { solution: Promise<PowSolution | null>; fetchedAt: number } | null = null
  const fresh = () => {
    const fetchedAt = Date.now()
    const solution = fetchChallenge()
      .then(challenge => solveChallenge(challenge, signal))
      .catch(() => null)
    return { solution, fetchedAt }
  }
  const attempt = async <T>(
    current: NonNullable<typeof proof>,
    post: (pow: PowSolution) => Promise<T>
  ) => {
    const pow = await current.solution
    if (!pow) throw Object.assign(new Error('no proof'), { statusMessage: 'bot-check:unsolved' })
    // The server refuses a proof younger than POW_MIN_AGE_MS: with a margin for the clock.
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
