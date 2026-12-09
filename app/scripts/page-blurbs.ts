// Baja la meta-descripción de cada página del menú (NAV_SECTIONS) desde el sitio PUBLICADO y la
// escribe en `utils/pageBlurbs.generated.ts`, que dibuja las tarjetas de /paginas y /paginas/<tema>.
//
//   cd app && npx jiti scripts/page-blurbs.ts            # todas
//   cd app && npx jiti scripts/page-blurbs.ts --missing  # sólo las que todavía no tienen
//
// POR QUÉ DEL SITIO PUBLICADO y no de los archivos de página: la descripción se arma de mil
// maneras (literal, `t('x.metaDescription')`, plantillas con la cotización del día). La que ve
// Google es la que sale en el HTML, y es la que sirve de bajada. Una página que no contesta o no
// trae descripción conserva la anterior (o queda sin bajada: la tarjeta se dibuja igual).
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NAV_SECTIONS } from '../utils/siteNav'

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(APP, 'utils/pageBlurbs.generated.ts')
const ORIGIN = 'https://cambio-uruguay.com'
const CONCURRENCY = 4
const onlyMissing = process.argv.includes('--missing')

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n =
        code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1))
      return Number.isFinite(n) ? String.fromCodePoint(n) : match
    }
    return ENTITIES[code.toLowerCase()] ?? match
  })
}

/** La `content` de `<meta name="description">`, en cualquier orden de atributos. */
function metaDescription(html: string): string {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/\bname\s*=\s*["']description["']/i.test(tag)) continue
    const content = /\bcontent\s*=\s*"([^"]*)"|\bcontent\s*=\s*'([^']*)'/i.exec(tag)
    const value = content?.[1] ?? content?.[2] ?? ''
    return decodeEntities(value).replace(/\s+/g, ' ').trim()
  }
  return ''
}

/** Un monto: `$ 1.234`, `US$ 800`, `U$S 1,90`, `R$ 5`, `€ 3`. */
const MONEY = /(?:US\$|U\$S|R\$|\$|€)\s?\d/
/** Una oración que ata un monto o una cifra en UR/UI a "hoy" ("18 UR (hoy $ 35.118)"). */
const TODAY = /\bhoy\b/i
const FIGURE = /\$\s?\d|\d\s?(?:UR|UI)\b/
const isTodayFigure = (sentence: string) => TODAY.test(sentence) && FIGURE.test(sentence)
/**
 * Bajadas escritas a mano para las páginas cuya meta-descripción ES la cifra del momento (la
 * portada: "se vende desde $41,61…"). Sin esto la página más visitada del sitio saldría sin bajada.
 */
const MANUAL: Readonly<Record<string, string>> = {
  '/': 'El dólar, el euro, el real y el peso argentino en más de 40 casas de cambio de Uruguay, comparados y actualizados cada 10 minutos.',
}
/** Más corta que esto, una bajada no dice nada: mejor ninguna. */
const MIN_BLURB = 40

/**
 * Lo que una tarjeta estática no puede repetir: en una página que cambia cada hora (la
 * cotización), una oración con un monto es verdad el día que se bajó y falsa al día siguiente; y
 * en cualquier página, una cifra atada a "hoy" (la UR de hoy). Se sacan esas oraciones; si no
 * queda una bajada útil, ninguna. Las cifras de ley o de tarifa anual (la franquicia de US$ 800)
 * se quedan: cambian cuando cambia la página y el script se vuelve a correr.
 */
function stableBlurb(text: string, hourly: boolean): string {
  const sentences = text.split(/(?<=[.!?])\s+(?=[¿¡A-ZÁÉÍÓÚÑ0-9])/)
  const kept = sentences.filter(
    sentence => !isTodayFigure(sentence) && !(hourly && MONEY.test(sentence))
  )
  const out = kept.join(' ').trim()
  return out.length >= MIN_BLURB ? out : ''
}

async function readCurrent(): Promise<Record<string, string>> {
  try {
    const mod = (await import('../utils/pageBlurbs.generated')) as {
      PAGE_BLURBS?: Record<string, string>
    }
    return { ...(mod.PAGE_BLURBS ?? {}) }
  } catch {
    return {}
  }
}

async function fetchBlurb(path: string): Promise<string> {
  const res = await fetch(`${ORIGIN}${path}`, {
    headers: { 'user-agent': 'CambioUruguayBlurbs/1.0 (+https://cambio-uruguay.com)' },
    redirect: 'follow',
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return metaDescription(await res.text())
}

async function main() {
  const entries = NAV_SECTIONS.flatMap(s => s.entries).filter(e => !!e.to)
  const hourly = new Set(
    entries.filter(e => e.changefreq === 'hourly' || e.changefreq === 'always').map(e => e.to!)
  )
  const paths = [...new Set(entries.map(e => e.to!))].sort()
  const blurbs = await readCurrent()
  const queue = paths.filter(path => !onlyMissing || !blurbs[path])
  let failed = 0
  async function worker() {
    for (let path = queue.shift(); path; path = queue.shift()) {
      try {
        const text = MANUAL[path] ?? stableBlurb(await fetchBlurb(path), hourly.has(path))
        // Vacía = sin bajada: la escritura de abajo deja afuera las vacías.
        blurbs[path] = text
        if (!text) console.warn(`sin bajada estable: ${path}`)
      } catch (error) {
        failed++
        console.warn(`falló ${path}: ${(error as Error).message}`)
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))

  const kept = Object.fromEntries(
    paths.filter(path => blurbs[path]).map(path => [path, blurbs[path]!])
  )
  const body = JSON.stringify(kept, null, 2)
  writeFileSync(
    OUT,
    `// GENERADO por scripts/page-blurbs.ts desde el sitio publicado: no editar a mano.\n` +
      `// La meta-descripción de cada página del menú, para las tarjetas de /paginas y /paginas/<tema>.\n` +
      `// Lo lee sólo el servidor (server/api/site-pages.get.ts): no entra al bundle del navegador.\n` +
      `export const PAGE_BLURBS: Readonly<Record<string, string>> = ${body}\n`
  )
  console.log(
    `${Object.keys(kept).length}/${paths.length} páginas con descripción, ${failed} fallas`
  )
}

await main()
