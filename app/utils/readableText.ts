/**
 * La tinta que se lee sobre un color de marca arbitrario: blanco o la tinta oscura del sitio,
 * la que dé más contraste (WCAG 2.x).
 *
 * La comparación va contra la tinta que se PINTA, no contra negro puro: comparando con negro,
 * el rojo de Scotiabank (#EC111A) elegía la tinta oscura por 4,62 contra 4,54 y se pintaba con
 * `#1a2027`, que sobre ese rojo da 3,64:1 (medido en producción el 19/12/2026, 42 fichas de la
 * lista). El blanco le da 4,54.
 */
export const READABLE_LIGHT = '#ffffff'
export const READABLE_DARK = '#1a2027'

const linear = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)

/** Luminancia relativa de un `#rrggbb` (con o sin `#`); `null` si no es un hex de seis dígitos. */
export function relativeLuminance(hex: string): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return null
  const n = m[1]!
  const channel = (at: number) => linear(parseInt(n.slice(at, at + 2), 16) / 255)
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4)
}

/** Contraste WCAG entre dos colores hex; 1 si alguno no se puede leer. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  if (la == null || lb == null) return 1
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

export function readableText(background: string): string {
  if (relativeLuminance(background) == null) return READABLE_LIGHT
  return contrastRatio(background, READABLE_LIGHT) >= contrastRatio(background, READABLE_DARK)
    ? READABLE_LIGHT
    : READABLE_DARK
}
