import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain ESM module of the translation scripts
import {
  FAILURE_LIMIT,
  embargoRoutes,
  familyOf,
  giveUp,
  isCoreOnlyGroup,
  segmentNumbers,
  translationGroups,
  translationOrder,
} from '../../scripts/i18n/lib/autotranslate-plan.mjs'
// @ts-expect-error plain ESM module of the translation scripts
import {
  asciiDigits,
  bracketsKept,
  cleanPlainText,
  numbersIn,
  CURRENCY_SIGNS,
  figuresKept,
  spelledFigures,
  templatize,
} from '../../scripts/i18n/lib/machine-translate.mjs'

// Real pairs from the memory on 2026-11-08: the segment ends before a link or a figure, and Google
// fills the gap with an invented bracket.
describe('auto-translate job: invented placeholders', () => {
  it('refuses a translation that adds a bracket the Spanish does not have', () => {
    for (const [source, translation] of [
      [
        'Y si ya te lo retuvieron, el paso a paso está en',
        "And if they've already held it, the step-by-step instructions are available at [link missing].",
      ],
      [
        'Entre lo que una casa te vende el peso y lo que te lo compra hay hoy hasta',
        'There is currently up to [amount missing] between what a broker sells and buys.',
      ],
      [
        'Para cualquier consulta sobre privacidad podés escribirnos a',
        'Para qualquer dúvida sobre privacidade, escreva para [inserir endereço de e-mail aqui].',
      ],
      ['Pagás $U {0} por mes', 'You pay $[U] {0} a month'],
    ])
      expect(bracketsKept(translation, source), translation).toBe(false)
  })

  it('keeps brackets the source already had, and plain translations', () => {
    expect(bracketsKept('See note [1] below', 'Ver la nota [1] abajo')).toBe(true)
    expect(
      bracketsKept('The full plan is on this page.', 'El plan completo está en esta página.')
    ).toBe(true)
  })
})

describe('auto-translate job: what it translates', () => {
  it('starts with the editorial core and leaves the data catalogues for last', () => {
    expect(familyOf('/vivir-con-25000-pesos-uruguay')).toBe(0)
    expect(familyOf('/guias/abogado-gratis-uruguay')).toBe(1)
    expect(familyOf('/herramientas/calculadora-irpf')).toBe(2)
    expect(familyOf('/sucursal/brou-centro')).toBe(4)
    expect(familyOf('/blog/un-post')).toBe(5)
    expect(familyOf('/newsletter/2026-11-01')).toBe(5)
    expect(familyOf('/precio/arroz')).toBe(6)
    expect(familyOf('/descuentos-con-tarjeta-uruguay/tienda-inglesa')).toBe(6)
    expect(familyOf('/autos-usados-uruguay/toyota-hilux')).toBe(7)
    expect(familyOf('/sillas-escritorio-uruguay/una')).toBe(7)
    expect(familyOf('/alquileres/abc')).toBeNull()
  })

  it('fills every locale with a family before any locale gets the next one', () => {
    const pages = [
      {
        _id: '/a',
        tier: 0,
        segs: [
          ['h1', 10],
          ['h2', 5],
        ],
      },
      {
        _id: '/guias/b',
        tier: 1,
        segs: [
          ['h2', 5],
          ['h3', 7],
        ],
      },
      { _id: '/reservada', tier: 0, segs: [['h4', 3]] },
      { _id: '/blog/c', tier: 5, segs: [['h5', 4]] },
    ]
    const groups = translationGroups(pages, (path: string) => path === '/reservada')
    expect(groups).toEqual([
      { key: '0:0', hashes: ['h1', 'h2'] },
      { key: '0:1', hashes: ['h3'] },
      { key: '0:5', hashes: ['h5'] },
      { key: '1:0', hashes: ['h4'] },
    ])
  })

  it('takes English and Portuguese through every family before the other locales', () => {
    const groups = [
      { key: '0:0', hashes: ['a'] },
      { key: '0:5', hashes: ['b'] },
    ]
    const order = translationOrder(groups, ['en', 'pt', 'fr', 'de']).map(
      ({ group, locale }: { group: { key: string }; locale: string }) => `${locale}@${group.key}`
    )
    expect(order).toEqual([
      'en@0:0',
      'en@0:5',
      'pt@0:0',
      'pt@0:5',
      'fr@0:0',
      'de@0:0',
      'fr@0:5',
      'de@0:5',
    ])
  })

  it('translates a store branch only into English and Portuguese, sharing nothing it should not', () => {
    const local = (path: string) => path.includes('/local/')
    const pages = [
      // The branch comes first in the crawl order, but its template line is also on a brand page.
      {
        _id: '/descuentos-con-tarjeta-uruguay/local/a-001',
        tier: 6,
        segs: [
          ['tpl', 9],
          ['own', 4],
        ],
      },
      { _id: '/descuentos-con-tarjeta-uruguay/marca/a', tier: 6, segs: [['tpl', 9]] },
    ]
    const groups = translationGroups(pages, () => false, local)
    // The shared line stays with the brand page, which is still served in every locale.
    expect(groups).toEqual([
      { key: '0:6', hashes: ['tpl'] },
      { key: '0:6:core', hashes: ['own'] },
    ])
    expect(groups.map(isCoreOnlyGroup)).toEqual([false, true])
    const order = translationOrder(groups, ['en', 'pt', 'fr', 'de']).map(
      ({ group, locale }: { group: { key: string }; locale: string }) => `${locale}@${group.key}`
    )
    expect(order).toEqual(['en@0:6', 'en@0:6:core', 'pt@0:6', 'pt@0:6:core', 'fr@0:6', 'de@0:6'])
  })

  it('stops paying for a segment that keeps failing, and retries it a month later', () => {
    const now = Date.parse('2026-11-06T00:00:00Z')
    const retryAfter = now - 30 * 86_400_000
    const recent = new Date(now - 86_400_000)
    expect(giveUp({ n: FAILURE_LIMIT - 1, at: recent }, retryAfter)).toBe(false)
    expect(giveUp({ n: FAILURE_LIMIT, at: recent }, retryAfter)).toBe(true)
    expect(giveUp({ n: FAILURE_LIMIT, at: new Date(now - 31 * 86_400_000) }, retryAfter)).toBe(
      false
    )
    expect(giveUp(null, retryAfter)).toBe(false)
  })

  it('reserves the routes of recent change-log rows, but not the rollout itself', () => {
    const rows = [
      { id: 'titulos', shippedOn: '2026-11-01', routes: ['/retirar-efectivo-uruguay', '/en/x'] },
      { id: 'viejo', shippedOn: '2026-09-01', routes: ['/viejo'] },
      { id: 'idiomas-traducidos-por-maquina', shippedOn: '2026-11-02', routes: ['/fr/*'] },
      { id: 'traduccion-por-maquina-del-cuerpo', shippedOn: '2026-11-04', routes: ['/en/*'] },
      { id: 'otro', shippedOn: '2026-11-03', routes: ['/de/*', '/historico/*'] },
    ]
    expect(embargoRoutes(rows, new Date('2026-11-04T12:00:00Z'))).toEqual([
      '/retirar-efectivo-uruguay',
      '/en/x',
      '/historico/*',
    ])
  })
})

describe('auto-translate job: figures', () => {
  it('turns a translation with real figures back into the stored template', () => {
    expect(
      templatize(
        'Is it possible to live on 25,000 or 30,000 pesos for 9 hours?',
        numbersIn('con 25.000 o 30.000 pesos por 9 horas')
      )
    ).toBe('Is it possible to live on {0} or {1} pesos for {2} hours?')
    expect(templatize('avec 25 000 pesos', ['25.000'])).toBe('avec {0} pesos')
    expect(templatize('Today 40.63, yesterday 40,10', ['40,63', '40,10'])).toBe(
      'Today {0}, yesterday {1}'
    )
  })

  it('refuses a translation that lost a figure or invented one', () => {
    expect(templatize('Some pesos', ['25.000'])).toBeNull()
    expect(templatize('Pay 45 now', [])).toBeNull()
    expect(templatize('Only 1 gram', [])).toBe('Only 1 gram')
  })

  // Sources refused on 2026-11-30 (5.489 Japanese, 5.361 Korean): Spanish numbers past ten,
  // ordinals and months come back as digits in Japanese, Korean, Chinese and Vietnamese.
  it('reads the figures a Spanish source spells out: past ten, ordinals, months', () => {
    const got = spelledFigures(
      'mayores de dieciocho y menores de veintiún años, la tercera, el 6 de junio, treinta y cinco'
    )
    for (const figure of ['18', '21', '3', '6', '30', '35']) expect(got.has(figure)).toBe(true)
    expect(spelledFigures('Diecisiete puntos de castigo').has('17')).toBe(true)
    expect(spelledFigures('sin números').size).toBe(0)
  })

  it('accepts a digit the source spells out, and still refuses an invented one', () => {
    expect(
      figuresKept('18歳以上21歳未満', 'mayores de dieciocho y menores de veintiún años', 0)
    ).toBe(true)
    expect(figuresKept('17ポイントのペナルティ', 'Diecisiete puntos de castigo', 0)).toBe(true)
    expect(figuresKept('45ポイント', 'Diecisiete puntos de castigo', 0)).toBe(false)
    // The [n] token style still may not add any figure: that is how "1 $U ([1])" got in.
    expect(figuresKept('18歳', 'dieciocho años', 2)).toBe(false)
  })

  it('keeps a spelled month as text in the template', () => {
    expect(templatize('2026年6月10日から', ['2026', '10'], 'desde el 10 de junio de 2026')).toBe(
      '{0}年6月{1}日から'
    )
    expect(templatize('6月の売上', [], 'ventas de junio')).toBe('6月の売上')
    expect(templatize('12月の売上', [], 'ventas de enero')).toBeNull()
  })

  it('shields the peso sign: Google reads a bare "$" as the US dollar', () => {
    // Audit of 2026-11-30: "$ {1} por mes" → "US$ {1}" (pt), "{1} đô la Mỹ" (vi), 24.563 in memory.
    expect(CURRENCY_SIGNS).toEqual(['US$', 'U$S', '$U', '$'])
    const job = readFileSync(
      fileURLToPath(new URL('../../scripts/i18n/autotranslate-job.mjs', import.meta.url)),
      'utf8'
    )
    expect(job).toMatch(/\.\.\.CURRENCY_SIGNS,/)
  })

  it('refuses a template where a real figure and a spelled one share digits', () => {
    // "el 6 de junio": which 6 is the day? Guessing stores the month in place of the day.
    expect(templatize('6月6日', ['6'], 'el 6 de junio')).toBeNull()
  })
})

describe('auto-translate job: right-to-left scripts', () => {
  it('reads Arabic-Indic and Persian figures as the ASCII digits the page prints', () => {
    expect(asciiDigits('٢٥٬٠٠٠ و ۴۰٫۶۳')).toBe('25,000 و 40.63')
    expect(templatize(cleanPlainText('بـ ٢٥٬٠٠٠ بيزو', 'x'), numbersIn('con 25.000 pesos'))).toBe(
      'بـ {0} بيزو'
    )
  })
})

describe('auto-translate job: segments by number', () => {
  async function* rows(...ids: string[]) {
    for (const _id of ids) yield { _id, n: _id.endsWith('bb') ? 1 : 0 }
  }

  it('gives a hash the same number on every page and keeps its length', () => {
    const segments = segmentNumbers()
    expect(segments.compact([['aa', 10], ['bb', 20]])).toEqual([[0, 10], [1, 20]]) // prettier-ignore
    expect(segments.compact([['cc', 5], ['aa', 10]])).toEqual([[2, 5], [0, 10]]) // prettier-ignore
    expect(segments.compact(undefined)).toEqual([])
    expect(segments.hashes).toEqual(['aa', 'bb', 'cc'])
  })

  it('marks what a locale has, and ignores the segments no page has any more', async () => {
    const segments = segmentNumbers()
    segments.compact([['aa', 1], ['bb', 1], ['cc', 1]]) // prettier-ignore
    expect([...(await segments.marked(rows('fr|cc', 'fr|gone', 'fr|aa')))]).toEqual([1, 0, 1])
    const accepted = await segments.marked(
      rows('fr|aa', 'fr|bb'),
      (row: { n: number }) => row.n > 0
    )
    expect([...accepted]).toEqual([0, 1, 0])
  })

  it('groups pages by number as it groups them by hash', () => {
    const pages = [
      { _id: '/guias/a', tier: 1, segs: [['aa', 3], ['bb', 4]] }, // prettier-ignore
      { _id: '/precio/b', tier: 6, segs: [['bb', 4], ['cc', 5]] }, // prettier-ignore
      { _id: '/glosario/c', tier: 2, segs: [['dd', 6], ['aa', 3]] }, // prettier-ignore
    ]
    const segments = segmentNumbers()
    const compacted = pages.map(page => ({ ...page, segs: segments.compact(page.segs) }))
    const reserved = (path: string) => path === '/glosario/c'
    const byNumber = translationGroups(compacted, reserved).map(
      (group: { key: string; hashes: number[] }) => ({
        ...group,
        hashes: group.hashes.map(number => segments.hashes[number]),
      })
    )
    expect(byNumber).toEqual(translationGroups(pages, reserved))
  })
})
