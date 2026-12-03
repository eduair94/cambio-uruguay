import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const PAGES = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'pages')

// Páginas que piden sesión o son de administración: sin sesión no dibujan lo que se mide.
const SKIP = /^\/(?:estadisticas-|cuenta(?:\/|$)|admin(?:\/|$)|analiticas$|widget$)/

/** Las rutas sin parámetros cuya página contiene `has`, para los specs que recorren el sitio. */
export function staticRoutes(has: RegExp, dir = PAGES, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.includes('[')) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      staticRoutes(has, full, out)
      continue
    }
    if (!entry.name.endsWith('.vue')) continue
    if (!has.test(readFileSync(full, 'utf8'))) continue
    const route =
      '/' +
      relative(PAGES, full)
        .split('\\')
        .join('/')
        .replace(/\.vue$/, '')
        .replace(/(?:^|\/)index$/, '')
    if (!SKIP.test(route)) out.push(route === '/' ? route : route.replace(/\/$/, ''))
  }
  return out.sort()
}
