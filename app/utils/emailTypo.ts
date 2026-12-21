/**
 * «juan@gmail.con» pasa cualquier validación de forma (una @, un punto) y el correo de
 * confirmación nunca llega: la persona espera un aviso que no va a venir, y la doble confirmación,
 * que es la validación de verdad, no tiene a quién avisarle. Medido el 21/12/2026 en el aviso de
 * descuentos sin cuenta: «.con», «gmial» y «hotmial» se aceptaban sin una palabra.
 *
 * Sólo se SUGIERE, nunca se cambia: la dirección puede ser real. Por eso los dominios reales que
 * están a una letra de uno común (mail.com, me.com, gmx.com) están en la lista y no se corrigen.
 */

import { editDistance } from './editDistance'

/** Dominios que se escriben a mano en Uruguay, más los reales que se parecen a alguno de ellos. */
const KNOWN_DOMAINS: readonly string[] = [
  'gmail.com',
  'hotmail.com',
  'hotmail.es',
  'outlook.com',
  'outlook.es',
  'live.com',
  'live.com.ar',
  'yahoo.com',
  'yahoo.es',
  'yahoo.com.ar',
  'icloud.com',
  'me.com',
  'msn.com',
  'mail.com',
  'gmx.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'adinet.com.uy',
  'vera.com.uy',
  'montevideo.com.uy',
]

/** «gmail.com.uy» no existe y es el error más uruguayo de todos. */
const WRONG_SUFFIX: ReadonlyMap<string, string> = new Map([
  ['gmail.com.uy', 'gmail.com'],
  ['icloud.com.uy', 'icloud.com'],
])

/** El código de país del dominio («uy» de «vera.com.uy»), o null si termina en .com/.es/.me… */
function countryOf(domain: string): string | null {
  const last = domain.slice(domain.lastIndexOf('.') + 1)
  return last.length === 2 && domain.split('.').length > 2 ? last : null
}

/**
 * La dirección con el dominio corregido, o null si no hay nada que sugerir. Un dominio corto
 * admite una letra de diferencia y uno largo dos, y tiene que haber un único candidato más cercano.
 */
export function emailDomainSuggestion(raw: string): string | null {
  const address = raw.trim()
  const at = address.lastIndexOf('@')
  if (at <= 0 || at === address.length - 1) return null
  const local = address.slice(0, at)
  const domain = address.slice(at + 1).toLowerCase()
  if (KNOWN_DOMAINS.includes(domain)) return null
  const fixed = WRONG_SUFFIX.get(domain)
  if (fixed) return `${local}@${fixed}`
  const limit = domain.length < 9 ? 1 : 2
  let best: string | null = null
  let bestDistance = Infinity
  let tie = false
  const country = countryOf(domain)
  for (const known of KNOWN_DOMAINS) {
    // «yahoo.com.uy» no se vuelve «yahoo.com.ar»: otro país no es un error de tipeo.
    const knownCountry = countryOf(known)
    if (country && knownCountry && country !== knownCountry) continue
    const distance = editDistance(domain, known)
    if (distance < bestDistance) {
      best = known
      bestDistance = distance
      tie = false
    } else if (distance === bestDistance) tie = true
  }
  if (best === null || bestDistance > limit || tie) return null
  return `${local}@${best}`
}
