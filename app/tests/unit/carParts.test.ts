import { describe, expect, it } from 'vitest'
import { CAR_PARTS_USED_SEARCH, carPartsRow, carPartsUsedOffers } from '../../utils/carParts'
import { CAR_PART_PIECES } from '../../utils/carPartsTaxonomy'

const valid = {
  ease: 'facil',
  cost: 'caro',
  easeRank: 0.9,
  costIndex: 1.3,
  hitUyu: 25_000,
  readAt: '2026-12-21T02:11:00.000Z',
}

describe('carPartsRow', () => {
  it('devuelve lo que el job pudo haber escrito', () => {
    expect(carPartsRow(valid)).toEqual(valid)
  })
  it('acepta una calificación parcial: facilidad sin costo o al revés', () => {
    expect(carPartsRow({ ...valid, ease: null, easeRank: null })).toMatchObject({
      ease: null,
      easeRank: null,
      cost: 'caro',
    })
    expect(carPartsRow({ ...valid, cost: null, costIndex: null, hitUyu: null })).toMatchObject({
      ease: 'facil',
      cost: null,
      hitUyu: null,
    })
  })
  it('rechaza lo que no es una calificación', () => {
    expect(carPartsRow(null)).toBeNull()
    expect(carPartsRow('facil')).toBeNull()
    expect(carPartsRow({ ...valid, ease: 'x' })).toBeNull()
    expect(carPartsRow({ ...valid, cost: 'gratis' })).toBeNull()
    expect(carPartsRow({ ...valid, easeRank: 2 })).toBeNull()
    expect(carPartsRow({ ...valid, costIndex: -1 })).toBeNull()
    expect(carPartsRow({ ...valid, ease: null, cost: null })).toBeNull()
  })
})

describe('filtros y órdenes por repuestos', async () => {
  const {
    carsFilterChips,
    carsMatch,
    carsSort,
    carsSortField,
    normalizeCarsQuery,
    carsQueryParams,
  } = await import('../../utils/cars')
  const { carPartsCardText } = await import('../../utils/carParts')
  const now = new Date('2026-12-21T00:00:00.000Z')

  it('lee rep y repcosto como listas de valores conocidos y los vuelve a la URL', () => {
    const query = normalizeCarsQuery({ rep: 'facil,x', repcosto: 'economico' })
    expect(query.rep).toEqual(['facil'])
    expect(query.repcosto).toEqual(['economico'])
    expect(carsQueryParams(query)).toMatchObject({ rep: 'facil', repcosto: 'economico' })
  })

  it('un aviso sin calificación no cumple ningún filtro de repuestos', () => {
    const match = carsMatch(normalizeCarsQuery({ rep: 'facil,regular', repcosto: 'caro' }), now, 4)
    expect(match['parts.ease']).toEqual({ $in: ['facil', 'regular'] })
    expect(match['parts.cost']).toEqual({ $in: ['caro'] })
  })

  it('ordena: más fáciles de mayor a menor; más baratos por índice, sin nulos', () => {
    expect(carsSort(normalizeCarsQuery({ sort: 'parts_easy' }))).toEqual({
      'parts.easeRank': -1,
      'parts.costIndex': 1,
      priceUsd: 1,
      key: 1,
    })
    expect(carsSortField(normalizeCarsQuery({ sort: 'parts_easy' }))).toBe('parts.easeRank')
    expect(carsSortField(normalizeCarsQuery({ sort: 'parts_cheap' }))).toBe('parts.costIndex')
    expect(carsSort(normalizeCarsQuery({ sort: 'parts_cheap' }))).toEqual({
      'parts.costIndex': 1,
      priceUsd: 1,
      key: 1,
    })
  })

  it('chips de filtros activos', () => {
    const labels = carsFilterChips(
      normalizeCarsQuery({ rep: 'facil,regular', repcosto: 'economico,promedio' })
    ).map(chip => chip.label)
    expect(labels).toContain('Repuestos fáciles de conseguir o regulares')
    expect(labels).toContain('Repuestos económicos o de precio promedio')
  })

  it('texto de la tarjeta con uno o dos ejes', () => {
    const base = { easeRank: 0.9, costIndex: 1, hitUyu: null, readAt: '' }
    expect(carPartsCardText({ ...base, ease: 'facil', cost: 'economico' })).toBe(
      'Repuestos fáciles · económicos'
    )
    expect(carPartsCardText({ ...base, ease: 'dificil', cost: null })).toBe(
      'Repuestos difíciles de conseguir'
    )
    expect(carPartsCardText({ ...base, ease: null, cost: 'caro' })).toBe('Repuestos caros')
    expect(carPartsCardText({ ...base, ease: 'regular', cost: 'promedio' })).toBe(
      'Repuestos regulares · precio promedio'
    )
    expect(carPartsCardText(null)).toBeNull()
  })
})

describe('informe por año y frases', async () => {
  const { publicPartsYear, carPartsCardValue, carPartsIndexPhrase, carPartsStateText } =
    await import('../../utils/carParts')
  const group = { ease: 'facil', easeScore: 1, cost: 'promedio', costIndex: 1.02 }
  const year = {
    year: 2018,
    groups: {
      choque: group,
      mecanica: group,
      mantenimiento: { ...group, ease: null, easeScore: null },
    },
    parts: [
      {
        key: 'capot',
        state: 'disponible',
        offers: 4,
        sellers: 2,
        median: 9000,
        p25: 8000,
        p75: 9500,
        title: 'X',
      },
      { key: 'radiador', state: 'raro', offers: 1, sellers: 1, median: null, p25: null, p75: null },
    ],
    grade: {
      ease: 'facil',
      cost: 'promedio',
      easeRank: 1,
      costIndex: 1.02,
      hitUyu: 14500,
      readAt: '2026-12-21',
    },
    seller: 'nombre',
  }
  const doc = {
    marketSlug: 'chevrolet-onix',
    model: 'Onix',
    readAt: '2026-12-21',
    years: [year],
    _id: 'x',
  }

  it('proyecta campo por campo y descarta lo desconocido', () => {
    const out = publicPartsYear(doc, 2018)!
    expect(out.marketSlug).toBe('chevrolet-onix')
    expect(out.year.parts).toEqual([
      {
        key: 'capot',
        state: 'disponible',
        offers: 4,
        sellers: 2,
        median: 9000,
        p25: 8000,
        p75: 9500,
      },
    ])
    expect(JSON.stringify(out)).not.toMatch(/nombre|"_id"|"title"/)
    expect(out.year.grade.hitUyu).toBe(14500)
  })

  it('un año ausente o un documento roto devuelven null', () => {
    expect(publicPartsYear(doc, 2010)).toBeNull()
    expect(publicPartsYear(null, 2018)).toBeNull()
    expect(publicPartsYear({ ...doc, years: 'x' }, 2018)).toBeNull()
  })

  it('frases', () => {
    expect(
      carPartsCardValue({
        ease: 'facil',
        cost: 'economico',
        easeRank: 1,
        costIndex: 0.8,
        hitUyu: null,
        readAt: '',
      })
    ).toBe('fáciles · económicos')
    expect(carPartsIndexPhrase(1.02)).toBe(
      'cuestan más o menos lo mismo que los de un auto promedio'
    )
    expect(carPartsIndexPhrase(0.8)).toBe('salen 20 % menos que los de un auto promedio')
    expect(carPartsIndexPhrase(1.3)).toBe('salen 30 % más que los de un auto promedio')
    expect(carPartsStateText('sin_dato')).toBe('sin medir')
    expect(carPartsStateText('sin_oferta')).toBe('no se encontró')
  })
})

describe('usadas publicadas hoy por pieza', () => {
  const row = (piece: string, priceUyu: number | null, position: string | null = null) => ({
    piece,
    position,
    priceUyu,
  })
  it('cuenta los avisos con precio y se queda con el más barato', () => {
    expect(
      carPartsUsedOffers([row('capot', 4500), row('capot', 3000), row('capot', null)])
    ).toEqual([{ key: 'capot', count: 2, fromUyu: 3000 }])
  })
  it('un paragolpe trasero no es la oferta del delantero, y sin posición no se sabe cuál es', () => {
    expect(
      carPartsUsedOffers([row('paragolpes', 5000, 'trasero'), row('paragolpes', 900)])
    ).toEqual([{ key: 'paragolpe_trasero', count: 1, fromUyu: 5000 }])
  })
  it('busca piezas que el directorio tiene', () => {
    const known = CAR_PART_PIECES.map(piece => piece.slug)
    for (const search of Object.values(CAR_PARTS_USED_SEARCH)) expect(known).toContain(search.pieza)
  })
})
