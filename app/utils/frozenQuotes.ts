/**
 * Lo que la página de UNA casa necesita del informe de pizarras quietas (`/api/frozen-quotes`).
 *
 * La portada pregunta por fila (origen + moneda + tipo) y le alcanza `useFrozenQuotes().frozenFor`.
 * La página de la casa no: su tabla trae una fila por MONEDA, sin el tipo, y el aviso de arriba
 * habla de la casa entera. Por eso estas dos funciones, puras, para probarlas sin Nuxt.
 */
import type { FrozenEntry } from '~/server/api/frozen-quotes.get'

type Entries = Readonly<Record<string, FrozenEntry>>

/** La cotización quieta de esa moneda de la casa: la del tipo pedido, si no mostrador, si no cualquiera. */
export function frozenForCode(
  entries: Entries | null | undefined,
  origin: string,
  code: string,
  type?: string | null
): FrozenEntry | null {
  if (!entries || !origin || !code) return null
  const prefix = `${origin}|${code}|`
  const exact = type ? entries[`${prefix}${type}`] : undefined
  if (exact) return exact
  if (entries[prefix]) return entries[prefix]!
  for (const [key, entry] of Object.entries(entries)) if (key.startsWith(prefix)) return entry
  return null
}

/**
 * La que encabeza el aviso de la página de la casa: el dólar si está quieto (es lo que la gente va
 * a cambiar), si no la moneda quieta hace más tiempo. `null` si ninguna está quieta.
 */
export function casaFrozenNotice(
  entries: Entries | null | undefined,
  origin: string
): FrozenEntry | null {
  if (!entries || !origin) return null
  const usd = frozenForCode(entries, origin, 'USD')
  if (usd) return usd
  let oldest: FrozenEntry | null = null
  for (const [key, entry] of Object.entries(entries)) {
    if (!key.startsWith(`${origin}|`)) continue
    if (!oldest || entry.days > oldest.days) oldest = entry
  }
  return oldest
}
