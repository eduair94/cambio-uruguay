import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { routeExists } from './socialCopy'

const PAGES = join(__dirname, '..', '..', '..', 'pages')

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

/** `alquiler/[departamento]/index.vue` → a pattern: a link to one value of a family is a real page. */
const FAMILIES = vueFiles(PAGES)
  .map(file => relative(PAGES, file).replaceAll('\\', '/'))
  .filter(file => file.includes('['))
  .map(file => {
    const route = file.replace(/(?:\/index)?\.vue$/, '').replace(/\[[^\]]+\]/g, '[^/]+')
    return new RegExp(`^/${route}$`)
  })

/** Whether a path of the site has a page. A guide has to be in the catalogue. */
export const pageExists = (path: string): boolean =>
  routeExists(path) || (!path.startsWith('/guias/') && FAMILIES.some(family => family.test(path)))
