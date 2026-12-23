import { describe, expect, it } from 'vitest'
import {
  IDEA_SOURCES,
  NO_IDEA_FILTERS,
  filterIdeas,
  ideaBrief,
  ideaDetail,
  ideaOptions,
  ideaOrigin,
  ideasResponse,
  type IdeaDoc,
} from '../../utils/ideaEvaluation'

type DocOverrides = Partial<Omit<IdeaDoc, 'evaluation'>> & {
  evaluation?: Partial<NonNullable<IdeaDoc['evaluation']>> | null
}

const doc = (name: string, { evaluation, ...over }: DocOverrides = {}): IdeaDoc => ({
  key: `cie-ort:${name}`,
  source: 'cie-ort',
  name,
  url: `https://cie.ort.edu.uy/emprendimientos/${name}`,
  startYear: 2019,
  pageSlug: name,
  website: null,
  accounts: [],
  record: [],
  dossier: null,
  site: null,
  listed: true,
  score: 70,
  path: 'probar',
  ...over,
  evaluation:
    evaluation === null
      ? null
      : {
          sector: 'comercio',
          outOfScope: false,
          scores: { demanda: 2, ia: 3, espacio: 1, capital: 3, permisos: 2 },
          idea: `La idea de ${name}`,
          payer: 'quién',
          whyNow: 'qué cambió',
          firstVersion: 'la primera',
          hardPart: 'lo difícil',
          cheapTest: 'la prueba',
          evaluatedAt: '2026-12-23',
          ...evaluation,
        },
})

describe('lo que manda la API', () => {
  it('publica sólo lo que está en la lista, evaluado y dentro de lo que cubre el sitio', () => {
    const response = ideasResponse({ checkedAt: '2026-12-23', counts: {} }, [
      doc('a'),
      doc('fuera-de-lista', { listed: false }),
      doc('sin-evaluar', { evaluation: null, score: null, path: null }),
      doc('apuestas', { evaluation: { outOfScope: true } }),
    ])
    expect(response.ideas.map(idea => idea.name)).toEqual(['a'])
    expect(response.outOfScope).toBe(1)
    expect(response.checkedAt).toBe('2026-12-23')
  })

  it('manda enteras las seis mejores para probar y del resto sólo la tarjeta', () => {
    const docs = Array.from({ length: 8 }, (_, index) =>
      doc(`idea-${index}`, { score: 60 + index })
    )
    const { picks, ideas } = ideasResponse(null, [
      ...docs,
      doc('cara', { score: 99, path: 'invertir' }),
    ])
    expect(picks.map(pick => pick.score)).toEqual([67, 66, 65, 64, 63, 62])
    expect(picks[0]).toHaveProperty('cheapTest')
    expect(ideas).toHaveLength(9)
    expect(ideas[0]!.name).toBe('cara')
    for (const idea of ideas) expect(idea).not.toHaveProperty('cheapTest')
  })

  it('no deja salir lo que la página no usa', () => {
    const stored = { ...doc('a'), slug: 'a', _id: 'x' }
    expect(ideaDetail(stored)).not.toHaveProperty('_id')
    expect(ideaDetail(stored)).not.toHaveProperty('listed')
    expect(ideaDetail(stored)).not.toHaveProperty('dossier')
  })
})

describe('los filtros de la lista', () => {
  const { ideas } = ideasResponse(null, [
    doc('Huerta', { score: 50, startYear: 2024, evaluation: { sector: 'agro' } }),
    doc('Pedidos', { score: 80, path: 'vender', evaluation: { idea: 'Logística para almacenes' } }),
    doc('Aula', { source: 'anii', startYear: null, evaluation: { sector: 'educacion' } }),
  ])
  const names = (filters: Partial<typeof NO_IDEA_FILTERS>, sort?: 'recientes' | 'nombre') =>
    filterIdeas(ideas, { ...NO_IDEA_FILTERS, ...filters }, sort).map(idea => idea.name)

  it('sin filtros, por puntaje', () => {
    expect(names({})).toEqual(['Pedidos', 'Aula', 'Huerta'])
  })

  it('acepta varias opciones en un mismo filtro y las cruza con los demás', () => {
    expect(names({ sector: 'agro,educacion' })).toEqual(['Aula', 'Huerta'])
    expect(names({ sector: 'agro,educacion', source: 'anii' })).toEqual(['Aula'])
    expect(names({ path: 'vender' })).toEqual(['Pedidos'])
  })

  it('busca sin acentos en el nombre, la idea y el rubro', () => {
    expect(names({ search: 'logistica' })).toEqual(['Pedidos'])
    expect(names({ search: 'EDUCACION aula' })).toEqual(['Aula'])
    expect(names({ search: 'nada de esto' })).toEqual([])
  })

  it('ordena por año, con las que no lo dicen al final, y por nombre', () => {
    expect(names({}, 'recientes')).toEqual(['Huerta', 'Pedidos', 'Aula'])
    expect(names({}, 'nombre')).toEqual(['Aula', 'Huerta', 'Pedidos'])
  })

  it('cuenta las opciones y no ofrece las vacías', () => {
    expect(ideaOptions(IDEA_SOURCES, ideas, 'source')).toEqual([
      { value: 'cie-ort', label: 'CIE de la ORT', title: 'CIE de la ORT (2)' },
      { value: 'anii', label: 'ANII', title: 'ANII (1)' },
    ])
  })
})

describe('los textos armados', () => {
  it('dice de dónde sale, con el año si lo hay', () => {
    expect(ideaOrigin({ startYear: 2019, source: 'cie-ort' })).toBe('2019 · CIE de la ORT')
    expect(ideaOrigin({ startYear: null, source: 'anii' })).toBe('ANII')
  })

  it('la consigna para la IA lleva la evaluación y pide la prueba primero', () => {
    const brief = ideaBrief(ideaDetail(doc('a'))!)
    for (const part of ['La idea de a', 'quién', 'la primera', 'lo difícil', 'la prueba'])
      expect(brief).toContain(part)
    expect(brief).toContain('Antes de programar nada')
  })
})
