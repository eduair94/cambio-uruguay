// El texto que escribió el vendedor de un aviso (docs/app/DESCRIPCIONES.md): cómo se parte en párrafos,
// cuándo se recorta y con qué id está guardado en `advertdescriptions`.
import { isEquiparFichaCategoria } from './equiparFicha'

/** Los renglones seguidos quedan juntos; una línea en blanco separa párrafos. */
export const descriptionParagraphs = (text: string): string[] =>
  text
    .replace(/\r\n?/g, '\n')
    .split(/\n[\t ]*\n+/)
    .map(paragraph => paragraph.replace(/[\t ]+\n/g, '\n').trim())
    .filter(Boolean)

/** Más que esto se recorta: unas 14 líneas de lectura en la ficha y seis en la vista rápida. */
const LIMITS = {
  page: { chars: 900, lines: 14 },
  compact: { chars: 360, lines: 7 },
} as const

export function descriptionIsLong(text: string, compact = false): boolean {
  const { chars, lines } = LIMITS[compact ? 'compact' : 'page']
  if (text.length > chars) return true
  // Cada salto es un renglón, y entre párrafos hay algo más de medio.
  const paragraphs = descriptionParagraphs(text)
  const rows = paragraphs.reduce((total, paragraph) => total + paragraph.split('\n').length, 0)
  return rows + (paragraphs.length - 1) * 0.4 > lines
}

/** Autos, motos y computadoras escriben `ml-MLU1` lo que los demás escriben `ml:MLU1`. */
export const advertDescriptionId = (key: string): string =>
  key.replace(/^(ml|fb)-(?=(?:MLU)?\d)/, '$1:')

/** Un id de aviso de cualquier directorio; otra forma ni se busca. */
export const ADVERT_DESCRIPTION_ID = /^[\w:.\-~%/áéíóúñü ]{3,200}$/i

/** De dónde sale el texto de un aviso abierto en la vista rápida. */
export interface DescriptionSource {
  /** El directorio (`useDirectoryReview`). */
  feed: string
  id: string
  /** Alquileres: cuál de los avisos de la propiedad. */
  offer?: string | null
}

/** Directorios cuyos avisos no traen un texto que mostrar. */
const WITHOUT_TEXT = new Set([
  'repuestos',
  'locales-comida',
  'casas-contenedor',
  'contenedores',
])
/** Los negocios tienen una lista por rubro (`negocios-dentistas`). */
export const feedHasDescriptions = (feed: string): boolean =>
  !WITHOUT_TEXT.has(feed) && !feed.startsWith('negocios')

/** Los directorios donde un job lee la ficha de Mercado Libre; su tarjeta no trae el texto. */
const ML_PAGE_READ = new Set([
  'autos',
  'autos-0km',
  'motos',
  'movilidad',
  'monopatines',
  'bicicletas',
])

/**
 * Si vale la pena pedir el texto de este aviso. La vista rápida le guarda lugar mientras llega: donde
 * se sabe que no hay, ese lugar se abriría para cerrarse y correría lo de abajo.
 */
export function descriptionExpected(feed: string, id: string, categoria?: unknown): boolean {
  if (!feedHasDescriptions(feed)) return false
  if (!/^ml[:-]/.test(id) || ML_PAGE_READ.has(feed)) return true
  return feed === 'equipar' && isEquiparFichaCategoria(categoria)
}
