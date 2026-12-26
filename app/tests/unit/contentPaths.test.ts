import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// `scripts/content-paths.txt` lists what a deploy publishes WITHOUT a build. A file on that list that
// the rest of the app also compiles would change and never reach the reader, with every deploy green.
// So: only the catalogue may import them. docs/app/CONTENIDO_SIN_BUILD.md.
const APP = join(__dirname, '..', '..')
const read = (file: string) => readFileSync(join(APP, file), 'utf8')
const entries = read('scripts/content-paths.txt').split(/\r?\n/).filter(Boolean)
const isContent = (file: string) =>
  entries.some(entry => (entry.endsWith('/') ? file.startsWith(entry) : file === entry))

/** Files outside the list that import one of it, and why each one may. */
const IMPORTERS: Record<string, string> = {
  'utils/guides.ts': 'arma el catálogo de guías',
  'utils/guideHubs.ts': 'suma los temas de contenido/temas.json',
  'utils/contentCatalog.ts': 'el catálogo que se publica',
  'utils/engagementMeasurement.ts': 'la lista de guías que se miden: vale desde el próximo build',
  'utils/temaVecinos.ts':
    'el tema de cada guía en «Más sobre este tema»: vale desde el próximo build',
  'utils/requestedFeatures.ts': 'sólo cuenta cuántas guías salieron de Reddit',
}

const SKIP = new Set(['node_modules', 'public', 'dist', 'test-results', 'playwright-report'])
function sources(dir = ''): string[] {
  return readdirSync(join(APP, dir), { withFileTypes: true }).flatMap(entry => {
    if (entry.name.startsWith('.') || SKIP.has(entry.name)) return []
    const path = posix.join(dir, entry.name)
    if (entry.isDirectory()) return sources(path)
    return /\.(?:vue|ts|js|mjs)$/.test(entry.name) ? [path] : []
  })
}

const SPECIFIER = /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\(\s*)['"]([^'"]+)['"]/g
/** The files of the app a source imports, as they are on disk. */
function importsOf(file: string, code: string): string[] {
  return [...code.matchAll(SPECIFIER)].flatMap(([, specifier]) => {
    const alias = /^[~@]\/(.*)$/.exec(specifier!)?.[1]
    const path =
      alias ?? (specifier!.startsWith('.') ? posix.join(posix.dirname(file), specifier!) : null)
    if (!path) return []
    const found = ['', '.ts', '.json', '/index.ts']
      .map(end => path + end)
      .find(candidate => /\.\w+$/.test(candidate) && existsSync(join(APP, candidate)))
    return found ? [found] : []
  })
}

describe('lo que se publica sin compilar', () => {
  const importers = sources()
    .filter(file => !isContent(file))
    .map(file => {
      const code = read(file)
      return { file, code, content: importsOf(file, code).filter(isContent) }
    })
    .filter(({ content }) => content.length)

  it('cada línea de la lista existe', () => {
    expect(entries.filter(entry => !existsSync(join(APP, entry)))).toEqual([])
  })

  it('sólo lo importan el catálogo y las páginas que se dibujan desde él', () => {
    const strangers = importers
      .filter(({ file, code }) => !IMPORTERS[file] && !/<JsonPage[\s/>]/.test(code))
      .map(({ file, content }) => `${file} importa ${content.join(', ')}`)
    expect(strangers, 'sacá ese archivo de scripts/content-paths.txt o dejá de importarlo').toEqual(
      []
    )
  })

  // `utils/` se importa solo en Nuxt: un componente puede usar una constante sin ninguna línea `import`.
  it('nadie usa por auto-import algo que exporta un archivo de la lista', () => {
    const names = entries
      .filter(entry => /^utils\/.*\.ts$/.test(entry))
      .flatMap(entry =>
        [...read(entry).matchAll(/^export (?:const|function|async function) (\w+)/gm)].map(
          ([, name]) => name!
        )
      )
    expect(names.length).toBeGreaterThan(30)
    const used = new RegExp(`\\b(?:${names.join('|')})\\b`)
    const strangers = sources()
      .filter(file => !isContent(file) && !IMPORTERS[file])
      .flatMap(file => {
        const name = used.exec(read(file))?.[0]
        return name ? [`${file} usa ${name}`] : []
      })
    expect(strangers).toEqual([])
  })

  it('cada excepción sigue haciendo falta', () => {
    const found = new Set(importers.map(({ file }) => file))
    expect(Object.keys(IMPORTERS).filter(file => !found.has(file))).toEqual([])
  })

  it('las guías que cuenta /pediste-lo-hicimos son sólo una cantidad', () => {
    const uses = read('utils/requestedFeatures.ts').match(/redditGuides\b[.\w]*/g) ?? []
    expect(new Set(uses)).toEqual(new Set(['redditGuides', 'redditGuides.length']))
  })

  it('todo módulo de guías está en la lista', () => {
    const modules = [...read('utils/guides.ts').matchAll(/from '\.\/(guides?[A-Z]\w*)'/g)].map(
      ([, name]) => `utils/${name}.ts`
    )
    expect(modules.length).toBeGreaterThan(30)
    expect(modules.filter(file => !isContent(file))).toEqual([])
  })
})

describe('build-tree.sh', () => {
  const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash'
  let repo = ''
  const git = (...args: string[]) =>
    execFileSync(
      'git',
      [
        '-C',
        repo,
        '-c',
        'user.name=t',
        '-c',
        'user.email=t@t',
        '-c',
        'commit.gpgsign=false',
        ...args,
      ],
      { encoding: 'utf8', stdio: 'pipe' }
    )
  const write = (file: string, text: string) => {
    mkdirSync(dirname(join(repo, file)), { recursive: true })
    writeFileSync(join(repo, file), text)
  }
  const commit = () => {
    git('add', '-A')
    git('commit', '-qm', 'x')
  }
  const hash = () =>
    spawnSync(bash, [join(APP, 'scripts/build-tree.sh').replaceAll('\\', '/'), repo], {
      encoding: 'utf8',
    })
  const value = () => {
    const result = hash()
    expect(result.status, result.stderr).toBe(0)
    expect(result.stdout.trim()).toMatch(/^[0-9a-f]{64}$/)
    return result.stdout.trim()
  }

  beforeAll(() => {
    repo = mkdtempSync(join(tmpdir(), 'cu-build-tree-')).replaceAll('\\', '/')
    git('init', '-q')
    write('app/scripts/content-paths.txt', 'contenido/\nutils/guidesA.ts\n')
    write('app/contenido/guias/x.json', '{}')
    write('app/utils/guidesA.ts', 'export const a = 1')
    write('app/pages/índice ñ.vue', '<template />')
    write('README.md', 'x')
    commit()
  })
  afterAll(() => rmSync(repo, { recursive: true, force: true }))

  it('no cambia cuando sólo cambia el contenido, y cambia con todo lo demás', () => {
    const base = value()

    write('app/contenido/guias/x.json', '{"a":1}')
    write('app/contenido/guias/new.json', '{}')
    write('app/utils/guidesA.ts', 'export const a = 2')
    write('README.md', 'y')
    expect(value(), 'lee el commit, no el disco').toBe(base)
    commit()
    expect(value()).toBe(base)

    // A name that only starts like a listed one is code.
    write('app/utils/guidesA.tsx', '')
    commit()
    const sibling = value()
    expect(sibling).not.toBe(base)

    write('app/pages/índice ñ.vue', '<template>1</template>')
    commit()
    const page = value()
    expect(page).not.toBe(sibling)

    write('app/scripts/content-paths.txt', 'contenido/\n')
    commit()
    expect(value(), 'cambiar la lista compila').not.toBe(page)
  }, 60_000)

  it('sin la lista, o sin repositorio, falla y no imprime nada', () => {
    rmSync(join(repo, 'app/scripts/content-paths.txt'))
    commit()
    const result = hash()
    expect(result.status).not.toBe(0)
    expect(result.stdout).toBe('')
  }, 30_000)
})
