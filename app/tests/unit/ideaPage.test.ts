import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contentPageIssues } from '../../utils/contentPage'
import type { IdeaDossier, IdeaFact } from '../../utils/ideaDossier'
import type { IdeaDoc } from '../../utils/ideaEvaluation'
import {
  factDate,
  ideaMonth,
  ideaPage,
  ideaPageMeta,
  ideaPath,
  ideaSignals,
  isIdeaIndexable,
  stopReading,
} from '../../utils/ideaPage'

const fact = (over: Partial<IdeaFact> = {}): IdeaFact => ({
  text: 'Ganó un premio.',
  when: '2021-07',
  quote: 'ganó el premio',
  url: 'https://prensa.example/nota',
  ...over,
})

const dossier = (over: Partial<IdeaDossier> = {}): IdeaDossier => ({
  story: 'Una app para pedir turno.',
  reason: null,
  today: null,
  facts: [],
  archive: null,
  researchedAt: '2026-12-23',
  ...over,
})

const doc = (over: Partial<IdeaDoc> = {}): IdeaDoc => ({
  key: 'cie-ort:turno',
  pageSlug: 'turno',
  source: 'cie-ort',
  name: 'Turno',
  url: 'https://cie.ort.edu.uy/emprendimientos/turno',
  startYear: 2019,
  website: null,
  accounts: [],
  record: [],
  dossier: dossier(),
  site: null,
  listed: true,
  score: 70,
  path: 'probar',
  evaluation: {
    sector: 'comercio',
    outOfScope: false,
    scores: { demanda: 2, ia: 3, espacio: 1, capital: 3, permisos: 2 },
    idea: 'Una app para pedir turno en comercios.',
    payer: 'quién',
    whyNow: 'qué cambió',
    firstVersion: 'la primera',
    hardPart: 'lo difícil',
    cheapTest: 'la prueba',
    evaluatedAt: '2026-12-22',
  },
  ...over,
})
const pageOf = (over: Partial<IdeaDoc> = {}) => ideaPage(doc(over), [])!

describe('por qué se detuvo', () => {
  it('sin un motivo publicado lo dice, con el día en que se buscó, y no supone ninguno', () => {
    const reading = stopReading(pageOf())
    expect(reading.kind).toBe('unknown')
    expect(reading.title).toBe('Nadie publicó por qué se detuvo Turno')
    expect(reading.text).toMatch(/23.*2026/)
    expect(reading.fact).toBeNull()
  })

  it('con un motivo publicado lo muestra con la frase que lo prueba', () => {
    const reason = fact({ text: 'Se quedaron sin financiación.' })
    const reading = stopReading(pageOf({ dossier: dossier({ reason }) }))
    expect(reading).toMatchObject({ kind: 'published', title: reason.text, fact: reason })
  })

  it('si sigue activo, eso va antes que cualquier motivo', () => {
    const today = { ...fact({ text: 'Vende en su web.' }), status: 'active' as const }
    const page = pageOf({ dossier: dossier({ today, reason: fact() }) })
    expect(stopReading(page)).toMatchObject({ kind: 'active', text: today.text, fact: today })
    expect(ideaPageMeta(page).h1).not.toContain('por qué se detuvo')
  })

  it('que haya cerrado no es el motivo', () => {
    const today = { ...fact({ text: 'La empresa cerró.' }), status: 'closed' as const }
    const reading = stopReading(pageOf({ dossier: dossier({ today }) }))
    expect(reading.kind).toBe('unknown')
    expect(reading.text).toContain('La empresa cerró.')
  })

  it('un proyecto sin investigar no dice que se buscó', () => {
    expect(stopReading(pageOf({ dossier: null })).text).toContain('Todavía')
  })
})

describe('lo que se puede comprobar', () => {
  it('explica que «Desistido» es el estado del apoyo de ANII', () => {
    const [state, start] = ideaSignals(
      pageOf({
        source: 'anii',
        record: [{ label: 'Inicio', value: 'Sin fecha de inicio registrada' }],
      })
    )
    expect(state!.text).toContain('estado del apoyo')
    expect(start!.text).toContain('no consta que haya empezado')
  })

  it('cuenta cómo estaba su sitio, qué guardó Internet Archive y lo último publicado', () => {
    const texts = ideaSignals(
      pageOf({
        website: 'https://www.turno.example/',
        site: { status: 'down', checkedAt: '2026-12-23' },
        dossier: dossier({
          facts: [fact(), fact({ when: '2022-03' })],
          archive: { first: '2019-05', last: '2023-01', url: 'https://web.archive.org/x' },
        }),
      })
    ).map(signal => signal.text)
    expect(texts[1]).toContain('turno.example, ya no respondía')
    expect(texts[2]).toContain('entre mayo de 2019 y enero de 2023')
    expect(texts[3]).toContain('marzo de 2022')
  })
})

describe('la página', () => {
  it('enlaza las mejores de su rubro, sin ella misma', () => {
    const others = [50, 90, 60, 80].map((score, index) =>
      doc({ key: `cie-ort:o${index}`, pageSlug: `o${index}`, name: `Otra ${index}`, score })
    )
    const page = ideaPage(doc(), [doc(), ...others])!
    expect(page.related.map(idea => idea.score)).toEqual([90, 80, 60])
  })

  it('lo que no se publica no tiene página', () => {
    expect(ideaPage(doc({ listed: false }), [])).toBeNull()
    expect(ideaPage(doc({ evaluation: null, score: null, path: null }), [])).toBeNull()
  })

  it('se indexa sólo si dos páginas de afuera hablan del proyecto', () => {
    const one = pageOf({ dossier: dossier({ facts: [fact(), fact({ when: '2022' })] }) })
    const two = pageOf({
      dossier: dossier({ facts: [fact(), fact({ url: 'https://otra.example/nota' })] }),
    })
    expect(isIdeaIndexable(one)).toBe(false)
    expect(ideaPageMeta(one).robots).toBe('noindex, follow')
    expect(isIdeaIndexable(two)).toBe(true)
    expect(ideaPageMeta(two).robots).toBeUndefined()
  })

  it('una página sin fecha dice cuándo se leyó, y no cuenta como lo último publicado', () => {
    const undated = fact({ when: '2026-12', url: 'https://turno.example/' })
    expect(factDate(undated, '2026-12-23')).toBe('Leído en diciembre de 2026')
    expect(factDate(fact(), '2026-12-23')).toBe('julio de 2021')
    const signals = ideaSignals(pageOf({ dossier: dossier({ facts: [fact(), undated] }) }))
    expect(signals.at(-1)!.text).toContain('julio de 2021')
  })

  it('escribe el mes, o el año cuando es lo único que se sabe', () => {
    expect(ideaMonth('2024-01')).toBe('enero de 2024')
    expect(ideaMonth('2024')).toBe('2024')
  })
})

// The dossiers the site publishes, with the names of the sheets: a long name or a repeated source
// has to be seen here and not in the browser.
describe('las fichas revisadas del repo', () => {
  const read = (file: string) =>
    JSON.parse(
      readFileSync(new URL(`../../../classes/incubadoras/${file}`, import.meta.url), 'utf8')
    )
  const dossiers: Record<string, IdeaDossier> = read('reviewedDossiers.json')
  const evaluations: Record<string, NonNullable<IdeaDoc['evaluation']>> = read(
    'reviewedEvaluations.json'
  )
  const published = Object.entries(evaluations).filter(([, item]) => !item.outOfScope)

  it.each(published.map(([key]) => key))('%s arma una página válida', key => {
    const slug = key.split(':')[1]!.replace(/-+/g, '-').replace(/-$/, '')
    const page = pageOf({
      key,
      pageSlug: slug,
      name: slug.replaceAll('-', ' '),
      evaluation: evaluations[key]!,
      dossier: dossiers[key] ?? null,
    })
    const meta = ideaPageMeta(page)
    expect(meta.path).toBe(ideaPath(slug))
    expect(contentPageIssues(meta)).toEqual([])
  })
})
