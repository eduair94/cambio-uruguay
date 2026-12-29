import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error plain ESM module of the translation scripts
import {
  componentText,
  isProse,
  scriptText,
  sourceText,
} from '../../scripts/i18n/lib/interface-text.mjs'
// @ts-expect-error plain ESM module of the translation scripts
import {
  crawlOrder,
  goneActions,
  interfaceFiles,
  interfaceTier,
  nextWaiting,
  sitemapLocPaths,
  translationGroups,
} from '../../scripts/i18n/lib/autotranslate-plan.mjs'
import { normalizeText, segmentKey } from '~/utils/autoTranslate'

const APP = join(__dirname, '..', '..')
const texts = (found: Set<string>) => [...found].map(normalizeText)
const sfc = (template: string, script = '') =>
  texts(componentText(`<template>${template}</template><script setup lang="ts">${script}</script>`))

describe('el texto de la interfaz sale del código, no de una página dibujada', () => {
  it('lee lo que está cerrado: un popup, un error, un estado vacío', () => {
    expect(
      sfc(`<VDialog v-model="open"><h2>Elegí una sección</h2><VBtn aria-label="Cerrar la lista" /></VDialog>
        <p v-if="failed">No se pudo guardar el cambio.</p><p v-else-if="!rows.length">Nada con esos filtros</p>`)
    ).toEqual([
      'Elegí una sección',
      'Cerrar la lista',
      'No se pudo guardar el cambio.',
      'Nada con esos filtros',
    ])
  })

  it('lee las props con texto de los componentes, y no sus claves ni sus clases', () => {
    expect(
      sfc(`<VBtn cta="search-see-all" prepend-icon="mdi-map" class="Una clase" data-testid="abrir">Ver todo</VBtn>
        <SectionNav label="En esta ficha" top-label="Fotos y precio" /><VIcon>mdi-map</VIcon>`)
    ).toEqual(['Ver todo', 'En esta ficha', 'Fotos y precio'])
  })

  it('un número en el medio es el mismo texto con cualquier número', () => {
    const [count] = sfc('<p>Ver los {{ rows.length }} avisos</p>')
    expect(segmentKey(count!).hash).toBe(segmentKey('Ver los 1.234 avisos').hash)
    // Meses y lugares también son números: el aviso del aporte salió mitad en español en /ar/.
    expect(
      sfc('<p>{{ founderMonths }} meses sin anuncios</p>').map(t => segmentKey(t).hash)
    ).toEqual([segmentKey('24 meses sin anuncios').hash])
    // Con una palabra en el medio el texto entero no se conoce de antemano.
    expect(sfc('<p>Avisos de {{ brand }} en venta</p>')).toEqual([])
  })

  it('lee el aviso del aporte entero, con sus meses y sus lugares', () => {
    const read = (file: string) =>
      [...sourceText(file, readFileSync(join(APP, file), 'utf8'))].map(
        (text: string) => segmentKey(normalizeText(text)).hash
      )
    const dialog = read('components/ApoyoDialog.vue')
    for (const text of [
      '24 meses sin anuncios por',
      'Quiero los 24 meses',
      '. Después de esa fecha, el mismo aporte da 12 meses: perdés un año entero.',
    ])
      expect(dialog, text).toContain(segmentKey(text).hash)
    const funnel = read('utils/adFreeFunnel.ts')
    for (const text of ['Sólo para los primeros 100', 'Quedan 40 de 100 lugares'])
      expect(funnel, text).toContain(segmentKey(text).hash)
  })

  it('lee lo que dice el ranking de lo que ya no se ofrece', () => {
    const read = (file: string) =>
      texts(sourceText(file, readFileSync(join(APP, `components/mostViewed/${file}`), 'utf8')))
    expect(read('Row.vue')).toContain('Pedía')
    expect(read('Page.vue')).toEqual(
      expect.arrayContaining([
        'El orden es por visitas en este sitio, desde Uruguay.',
        'Lo que ya no se ofrece sigue en su puesto, marcado.',
        'Sólo lo que sigue publicado hoy.',
      ])
    )
  })

  it('lee las dos caras de una condición y los textos del script', () => {
    expect(
      sfc(
        `<VBtn :aria-label="open ? 'Ocultar el mapa' : 'Mostrar el mapa'">{{ busy ? 'Guardando…' : 'Guardar' }}</VBtn>`,
        "import x from 'Un modulo'; const tabs = [{ id: 'precio', label: 'Precio' }]; if (state === 'Vendido') go()"
      )
    ).toEqual(['Precio', 'Ocultar el mapa', 'Mostrar el mapa', 'Guardando…', 'Guardar'])
  })

  it('de un catálogo escrito a mano toma sólo el español', () => {
    const source =
      "export const M = { es: { a: 'Cerrar' }, en: { a: 'Close' }, pt: { a: 'Fechar' } } as const"
    expect(texts(scriptText(source))).toEqual(['Cerrar'])
  })

  // Las respuestas de una guía están cerradas en la página: sólo se leen de acá.
  it('lee las guías y páginas escritas como JSON', () => {
    const guide = JSON.stringify({
      slug: 'una-guia',
      icon: 'mdi-car',
      faqs: [{ q: '¿Paga patente?', a: 'No, desde 1975 para atrás.' }],
      blocks: [{ type: 'text', text: 'Con **negrita** se parte en la página.' }],
    })
    expect(texts(sourceText('contenido/guias/una-guia.json', guide))).toEqual([
      '¿Paga patente?',
      'No, desde 1975 para atrás.',
    ])
    expect(interfaceTier('contenido/guias/una-guia.json')).toBe(
      interfaceTier('utils/guidesPagos.ts')
    )
    expect(interfaceTier('contenido/paginas/bonoEscolar.ts')).toBe(8)
    const job = readFileSync(join(APP, 'scripts/i18n/autotranslate-job.mjs'), 'utf8')
    expect(job).toMatch(/'ls-files'[^\]]*'contenido'/)
  })

  it('respeta lo que pide no traducirse', () => {
    expect(sfc('<p class="notranslate">Banco República</p><b translate="no">Prex</b>')).toEqual([])
  })

  it.each(['PascalCase', 'mdi-map', '/una/ruta', 'Content-Type', 'https://x.uy', 'px', 'USD'])(
    '«%s» no es texto',
    value => expect(isProse(value)).toBe(false)
  )

  it('en el sitio: los textos del índice de una ficha que sólo existen en el navegador', () => {
    const page = readFileSync(join(APP, 'pages/couriers-uruguay/[courier].vue'), 'utf8')
    expect(texts(componentText(page))).toEqual(
      expect.arrayContaining(['Resumen', 'Tu envío', 'Cuánto sale, según el peso'])
    )
  })
})

describe('qué lee el trabajo y cuándo', () => {
  it('de git toma los archivos con texto en español, con su huella', () => {
    const rows = [
      '100644 aaa111 0\tcomponents/a/B.vue',
      '100644 bbb222 0\tutils/carSheetSections.ts',
      '100644 ccc333 0\tutils/equiparEn.ts',
      '100644 ddd444 0\tpages/x/[slug].vue',
      '100644 eee555 0\tcomponents/a/icon.svg',
    ]
    expect([...interfaceFiles(rows.join('\n'))]).toEqual([
      ['components/a/B.vue', 'aaa111'],
      ['utils/carSheetSections.ts', 'bbb222'],
      ['pages/x/[slug].vue', 'ddd444'],
    ])
    expect(interfaceFiles('').size).toBe(0)
  })

  it('las páginas editoriales primero, después lo que aparece al tocar, y los textos largos de utils al final', () => {
    const rows = [
      { _id: 'utils/a.ts', tier: interfaceTier('utils/a.ts'), segs: [['largo', 9]] },
      { _id: 'components/A.vue', tier: interfaceTier('components/A.vue'), segs: [['cerrar', 6]] },
      { _id: '/blog/a', tier: 5, segs: [['post', 4]] },
      { _id: '/guias/a', tier: 1, segs: [['guia', 4]] },
    ]
    const groups = translationGroups(rows, () => false) as Array<{ hashes: string[] }>
    expect(groups.flatMap(group => group.hashes)).toEqual(['guia', 'cerrar', 'post', 'largo'])
  })

  it('un texto que comparten la interfaz y una página espera el turno de la página, no el suyo', () => {
    const rows = [
      { _id: 'utils/a.ts', tier: interfaceTier('utils/a.ts'), segs: [['ambos', 9]] },
      { _id: '/cheques', tier: 0, segs: [['ambos', 9]] },
    ]
    expect(translationGroups(rows, () => false)).toEqual([
      { key: '0:0', hashes: ['ambos'] },
      { key: '0:8', hashes: [] },
    ])
  })

  it('una página con texto nuevo pasa delante de las vencidas, y una al día no se relee', () => {
    const day = 86_400_000
    const now = Date.now()
    const at = (days: number) => new Date(now - days * day)
    const known = new Map([
      ['/vencida', { at: at(20) }],
      ['/cambio', { at: at(2), wanted: true }],
      ['/al-dia', { at: at(2) }],
    ])
    const order = crawlOrder(['/vencida', '/al-dia', '/cambio', '/nueva', '/alquileres/x'], known, {
      stale: now - 14 * day,
      isReserved: () => false,
    }) as Array<{ path: string }>
    expect(order.map(entry => entry.path)).toEqual(['/nueva', '/cambio', '/vencida'])
  })

  it('una relectura pendiente siempre llega: primero lo editorial y después lo leído hace más', () => {
    const at = (hours: number) => new Date(Date.now() - hours * 3_600_000)
    const known = new Map<string, { at: Date; wanted: boolean; failedAt?: Date }>(
      (
        [
          ['/sucursal/a', 7],
          ['/sucursal/b', 200],
          ['/precio/c', 230],
          ['/portada', 7],
          ['/reservada', 230],
        ] as const
      ).map(([path, hours]) => [path, { at: at(hours), wanted: true }])
    )
    const order = crawlOrder([...known.keys()], known, {
      stale: 0,
      isReserved: path => path === '/reservada',
    }) as Array<{ path: string }>
    expect(order.map(entry => entry.path)).toEqual([
      '/reservada',
      '/portada',
      '/precio/c',
      '/sucursal/b',
      '/sucursal/a',
    ])

    // One that keeps failing does not take a place at the head of every run.
    known.set('/precio/c', { ...known.get('/precio/c')!, failedAt: new Date() })
    const after = crawlOrder([...known.keys()], known, { stale: 0, isReserved: () => false })
    expect((after as Array<{ path: string }>).at(-1)!.path).toBe('/precio/c')
  })

  it('una página del mapa del sitio que da 404 espera un día; una que falló, una hora', () => {
    const hour = 3_600_000
    const first: Map<string, number> = nextWaiting(
      new Map(),
      { gone: ['/muerta'], failed: ['/caida'] },
      0
    )
    expect([...first]).toEqual([
      ['/muerta', 24 * hour],
      ['/caida', hour],
    ])
    expect([...nextWaiting(first, { gone: [], failed: [] }, 2 * hour).keys()]).toEqual(['/muerta'])
    expect(nextWaiting(first, { gone: [], failed: [] }, 24 * hour).size).toBe(0)
  })

  it('un 404 no le cuesta un día a una página ya leída, ni borra nada si no se pudo leer ninguna', () => {
    const isKnown = (path: string) => path === '/leida'
    expect(goneActions(['/muerta', '/leida'], isKnown, 48)).toEqual({
      wait: ['/muerta'],
      drop: ['/leida'],
      keep: [],
    })
    expect(goneActions(['/muerta', '/leida'], isKnown, 0)).toEqual({
      wait: ['/muerta'],
      drop: [],
      keep: ['/leida'],
    })
  })

  it('el mapa del sitio es XML: un apóstrofo viene escapado', () => {
    expect(
      sitemapLocPaths(
        '<url><loc>https://x.uy/local/gimnasial&apos;avenir-001</loc></url><url><loc>https://x.uy/a&amp;b/</loc></url><loc>https://x.uy/</loc>'
      )
    ).toEqual(["/local/gimnasial'avenir-001", '/a&b', '/'])
  })
})

const db = vi.hoisted(() => ({ countDocuments: vi.fn(), updateOne: vi.fn() }))
vi.mock('mongoose', () => ({ default: { connection: { db: { collection: () => db } } } }))
vi.mock('~/server/utils/db', () => ({ connectDb: () => Promise.resolve() }))

describe('una página que cambió avisa', () => {
  let requestReread: (path: string, missing: string[]) => Promise<void>
  beforeEach(async () => {
    vi.resetModules()
    vi.clearAllMocks()
    vi.stubGlobal('useRuntimeConfig', () => ({ mongoUri: 'mongodb://x' }))
    ;({ requestReread } = await import('~/server/utils/autoTranslateStore'))
  })

  it('sólo si tiene un texto que la memoria nunca vio, y una vez por hora', async () => {
    db.countDocuments.mockResolvedValue(1)
    await requestReread('/a', ['h1', 'h2'])
    expect(db.updateOne).toHaveBeenCalledTimes(1)
    expect(db.updateOne.mock.calls[0]![0]).toMatchObject({ _id: '/a' })
    await requestReread('/a', ['h1', 'h3'])
    expect(db.countDocuments).toHaveBeenCalledTimes(1)
  })

  it('un texto conocido que no se pudo traducir no pide nada', async () => {
    db.countDocuments.mockResolvedValue(2)
    await requestReread('/a', ['h1', 'h2', 'h2'])
    await requestReread('/b', [])
    expect(db.updateOne).not.toHaveBeenCalled()
  })

  it('una base caída no rompe la página', async () => {
    db.countDocuments.mockRejectedValue(new Error('down'))
    await expect(requestReread('/a', ['h1'])).resolves.toBeUndefined()
  })
})
