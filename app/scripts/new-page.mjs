#!/usr/bin/env node
// Creates an editorial page with everything it has to be registered in.
//
//   npm run new:page -- --example          prints a brief to fill in
//   npm run new:page -- brief.json --dry   says what it would write
//   npm run new:page -- brief.json         writes it
//
// It creates the page, its catalogue and its test, and adds it to the menu, the search, the topic
// hub, the value tiers and the ledger of changes. What it cannot decide it leaves as COMPLETAR, and
// contentPages.test.ts fails while one is left. Recipe: docs/app/PAGINAS_DE_CONTENIDO.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import prettier from 'prettier'
import { planPage } from './lib/new-page.mjs'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

const EXAMPLE = {
  path: '/carne-de-pesca-uruguay',
  topic: 'fishingLicense',
  h1: 'Permiso de pesca en Uruguay: quién lo precisa y cuánto sale',
  title: 'Permiso de pesca: quién lo precisa y costo',
  description:
    'La respuesta primero, con la cifra. De 70 a 155 caracteres: es lo que Google muestra entero.',
  eyebrow: 'TRÁMITES',
  icon: 'mdi-fish',
  lead: 'La respuesta en una o dos oraciones.',
  section: 'paperwork',
  navLabel: { es: 'Permiso de pesca', en: 'Fishing licence', pt: 'Licença de pesca' },
  keywords: ['permiso de pesca', 'carne de pescador deportivo'],
  hub: { slug: 'slug de utils/guideHubs.ts', description: 'Qué encuentra el lector.' },
  tier: 'contenido',
  sources: [{ label: 'Nombre de la norma o ficha', url: 'https://…', publisher: 'Organismo' }],
  faqs: [{ id: 'quien', question: '¿…?', answer: 'Texto plano, sin HTML.' }],
  related: [{ to: '/otra-pagina-del-sitio', label: 'Qué encuentra ahí' }],
  // The body as data: the page comes out whole, with nothing to write in the .vue. The blocks are
  // those of utils/pageBlocks.ts, the same an article of /actualidad has. Without it, the page is
  // created with an empty section to write.
  sections: [
    {
      id: 'cuales-hay',
      title: 'Cuál te toca',
      intro: 'Las opciones, con foto: el lector elige la suya.',
      blocks: [
        {
          type: 'cards',
          cards: [
            {
              title: 'Costa',
              to: '/otra-pagina',
              image: '/img/….webp',
              value: '$ 502',
              note: 'por año',
            },
            { title: 'Embarcado', image: '/img/….webp', value: '$ 1.004', note: 'por año' },
          ],
        },
        { type: 'text', text: 'Texto con **negrita** y [enlaces](/otra-pagina).' },
      ],
    },
  ],
  // Only for what no piece of the kit draws; most pages need none.
  components: [],
  queries: ['permiso de pesca uruguay'],
  hypothesis: 'Qué se espera y cómo se sabrá en 28 días.',
}

const args = process.argv.slice(2)
const file = args.find(arg => !arg.startsWith('--'))
if (args.includes('--example') || !file) {
  console.log(JSON.stringify(EXAMPLE, null, 2))
  process.exit(file || args.length ? 0 : 1)
}

const read = path => (existsSync(join(REPO, path)) ? readFileSync(join(REPO, path), 'utf8') : null)
/** As the app's lint wants it. The root's files and the ledger keep the format they have. */
const formatted = async (target, content) =>
  /[\\/]app[\\/]/.test(target.slice(REPO.length)) && !target.endsWith('.json')
    ? prettier.format(content, { ...(await prettier.resolveConfig(target)), filepath: target })
    : content
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format()

try {
  const brief = JSON.parse(readFileSync(resolve(file), 'utf8'))
  const plan = planPage(brief, read, today)
  for (const { path, content, created } of plan) {
    const target = join(REPO, path)
    if (!args.includes('--dry')) {
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, await formatted(target, content))
    }
    console.log(`${created ? 'crea  ' : 'agrega'} ${path}`)
  }
  console.log(`
Falta:
1. Escribir el contenido: buscá COMPLETAR en los archivos nuevos.
2. Enlazarla desde el texto de una o dos páginas del tema.
3. npm run i18n:translate                          (el nombre del menú en los demás idiomas)
4. npx vitest run tests/unit/temaIndex.test.ts -u  (el índice de temas)
5. npx vitest run tests/unit/contentPages.test.ts tests/unit/enlacesDeContexto.test.ts`)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
