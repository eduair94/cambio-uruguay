/**
 * «juan@gmail.con» pasa cualquier validación de forma (una @, un punto) y el correo de
 * confirmación nunca llega: la persona espera un aviso que no va a venir, y la doble confirmación,
 * que es la validación de verdad, no tiene a quién avisarle. Medido el 21/12/2026 en el aviso de
 * descuentos sin cuenta: «.con», «gmial» y «hotmial» se aceptaban sin una palabra.
 *
 * Sólo se SUGIERE, nunca se cambia: la dirección puede ser real. Por eso los dominios reales que
 * están a una letra de uno común (mail.com, me.com, gmx.com) están en la lista y no se corrigen.
 */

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

/** Distancia de edición con transposiciones («gmial» → «gmail» es una). */
function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1)
    }
  }
  return d[a.length]![b.length]!
}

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
