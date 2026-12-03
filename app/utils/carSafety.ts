import type { PublicCarSafety, PublicCarSafetyTest } from './carsPublic'

/**
 * Lo que dibuja el bloque «Seguridad» (components/cars/Safety.vue) con las estrellas de Latin NCAP
 * (comp aprobado el 3/12/2026). Se publica sólo estrellas, año, título y enlace: nada de porcentajes,
 * textos ni fotos del ensayo. Los protocolos 2010 y 2016 no tienen una nota única: califican al
 * ocupante adulto y al niño por separado, y así se muestran.
 */

export const NCAP_PROTOCOL_NOTE =
  'Los ensayos se endurecieron en 2016, 2020 y 2026: estrellas de años distintos no se comparan.'

/** "Chevrolet New Onix Plus" de "Chevrolet New Onix Plus + 6 Airbags (desde …) VIN …". */
export function safetyTestName(title: string): string {
  return title
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s*(?:[-+]\s*)?(?:no|\d+)\s+airbags?\b.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** "6 airbags", "1 airbag", "sin airbags", o null si el título no lo dice. */
export function safetyAirbags(title: string): string | null {
  const match = /\b(no|\d+)\s+airbags?\b/i.exec(title)
  if (!match) return null
  if (match[1]!.toLowerCase() === 'no') return 'sin airbags'
  const count = Number(match[1])
  return `${count} ${count === 1 ? 'airbag' : 'airbags'}`
}

/** "Ensayo 2019 del Chevrolet New Onix Plus con 6 airbags." */
export function safetyTestSentence(test: Pick<PublicCarSafetyTest, 'title' | 'year'>): string {
  const airbags = safetyAirbags(test.title)
  const tail = airbags === 'sin airbags' ? ', sin airbags' : airbags ? ` con ${airbags}` : ''
  return `Ensayo ${test.year} del ${safetyTestName(test.title)}${tail}.`
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * Cómo se distingue una versión de otra del mismo año: la aclaración del título ("desde agosto de
 * 2013") o la de Latin NCAP sobre el VIN, más los airbags. Sin aclaración: «Antes» si la otra versión
 * dice «desde», si no «Otra versión».
 */
export function safetyVersionLabel(
  test: PublicCarSafetyTest,
  siblings: PublicCarSafetyTest[]
): string {
  const aside = /\(([^)]+)\)/.exec(test.title)?.[1]?.trim() ?? test.note ?? null
  const airbags = safetyAirbags(test.title)
  const otherSaysSince = siblings.some(other => other !== test && /\(\s*desde/i.test(other.title))
  const head = aside ? capitalize(aside) : otherSaysSince ? 'Antes' : 'Otra versión'
  return airbags ? `${head} · ${airbags}` : head
}

/** "5 de 5 estrellas"; "1 de 5 estrellas" también en plural, como lo dice Latin NCAP. */
export const starsLabel = (value: number): string => `${value} de 5 estrellas`

/** La línea de la tarjeta: sólo con un único ensayo que aplica (ni versiones ni re-ensayos). */
export type SafetyCardLine =
  | { kind: 'single'; stars: number; year: number }
  | { kind: 'split'; adult: number; child: number; year: number }

export function safetyCardLine(safety: PublicCarSafety | null | undefined): SafetyCardLine | null {
  if (!safety || safety.current.length !== 1 || safety.older.length) return null
  const [test] = safety.current
  if (test!.stars !== null) return { kind: 'single', stars: test!.stars, year: test!.year }
  if (test!.adult !== null && test!.child !== null)
    return { kind: 'split', adult: test!.adult, child: test!.child, year: test!.year }
  return null
}

/** El texto para lectores de pantalla de la línea de la tarjeta. */
export function safetyCardLabel(line: SafetyCardLine): string {
  return line.kind === 'single'
    ? `Latin NCAP ${line.year}: ${starsLabel(line.stars)}`
    : `Latin NCAP ${line.year}: ocupante adulto ${starsLabel(line.adult)}, ocupante infantil ${starsLabel(line.child)}`
}
