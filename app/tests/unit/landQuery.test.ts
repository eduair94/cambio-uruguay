import { describe, expect, it } from 'vitest'
import {
  LAND_CARDS_MAX,
  landEmptyQuery,
  landFilterParams,
  landKeys,
  landNormalizeQuery,
  landOneDepartment,
  landQueryParams,
  landValidKey,
  landWithout,
} from '../../utils/land'
import { landInHectares, landMetres } from '../../utils/landFilters'

const canonical = (input: Record<string, unknown>) => landQueryParams(landNormalizeQuery(input))

describe('a land search read from an address', () => {
  it('has no parameters when nothing was asked', () => {
    expect(canonical({})).toEqual({})
    expect(landQueryParams(landEmptyQuery())).toEqual({})
  })

  it.each([
    ['prototype names', '__proto__'],
    ['a constructor', 'constructor'],
    ['an unknown id', 'galaxia'],
    ['a number', 7],
    ['null', null],
    ['an object', { $gt: '' }],
    ['an empty list', []],
    ['a list of nothing', [null, undefined]],
    ['commas alone', ',,,'],
  ])('ignores %s in every closed filter', (_name, value) => {
    const names = ['departamento', 'zona', 'tipo', 'tiene', 'mar', 'suelo', 'vende', 'inmobiliaria']
    const more = ['motivo', 'dias', 'fuente', 'claves', 'orden', 'vista']
    const flags = ['oportunidades', 'firmes', 'bajo', 'libre', 'seco', 'fotos']
    const input = Object.fromEntries([...names, ...more, ...flags].map(name => [name, value]))
    expect(canonical(input)).toEqual({})
  })

  it('does not read a filter from the prototype of the parameters', () => {
    const input = JSON.parse('{"__proto__":{"tipo":"campo"},"constructor":"x","tipo":"chacra"}')
    expect(canonical(input)).toEqual({ tipo: 'chacra' })
  })

  it.each(['preciomin', 'preciomax', 'supmin', 'supmax', 'm2min', 'm2max', 'frente', 'debajo'])(
    'reads %s only when it limits something',
    name => {
      for (const value of ['0', '-5', 'NaN', 'abc', '', ' ', 'Infinity', null, true, {}, [], [[]]])
        expect(canonical({ [name]: value }), JSON.stringify(value)).toEqual({})
      expect(canonical({ [name]: '50' })).toEqual({ [name]: '50' })
      expect(canonical({ [name]: ['50', '70'] })).toEqual({ [name]: '50' })
    }
  )

  it('cuts a huge amount instead of writing it as 1e+300', () => {
    expect(canonical({ preciomax: '1e300', m2max: '9'.repeat(40), debajo: '400' })).toEqual({
      preciomax: '1000000000',
      m2max: '1000000',
      debajo: '90',
    })
  })

  it('turns an inverted range around', () => {
    expect(
      canonical({ preciomin: '90000', preciomax: '20000', supmin: '800', supmax: '1' })
    ).toEqual({ preciomin: '20000', preciomax: '90000', supmin: '1', supmax: '800' })
    expect(canonical({ preciomin: '20000', preciomax: '0' })).toEqual({ preciomin: '20000' })
  })

  it('keeps the first of a repeated text and searches for nothing with signs alone', () => {
    expect(canonical({ q: ['chacra', 'campo'] })).toEqual({ q: 'chacra' })
    for (const q of ['   ', '...', '%', '🏡', '\u0000', 42, { a: 1 }])
      expect(canonical({ q })).toEqual({})
  })

  it('cuts a long text where an address can still carry it', () => {
    const emoji = landNormalizeQuery({ q: `${'a'.repeat(99)}🏡 frente al mar` }).q
    expect(emoji).toBe(`${'a'.repeat(99)}🏡`)
    expect(() => encodeURIComponent(emoji)).not.toThrow()
    // The cut falls on a space: read again it must be the same search.
    expect(landNormalizeQuery({ q: `${'a'.repeat(99)} mar` }).q).toBe('a'.repeat(99))
  })

  it('opens the page and the view it can, never a broken one', () => {
    expect(landNormalizeQuery({ pagina: '-1' }).pagina).toBe(1)
    expect(landNormalizeQuery({ pagina: '2.5' }).pagina).toBe(1)
    expect(landNormalizeQuery({ pagina: ['3', '9'] }).pagina).toBe(3)
    expect(landNormalizeQuery({ pagina: '9'.repeat(30) }).pagina).toBe(10_000)
    expect(landNormalizeQuery({ vista: ['mapa', 'lista'] }).vista).toBe('mapa')
    expect(landNormalizeQuery({ vista: 'MAPA' }).vista).toBe('lista')
  })
})

describe('one search has one address', () => {
  it.each([
    ['the order of a list', { tipo: 'campo,chacra' }, { tipo: 'chacra,campo' }],
    ['a list repeated in the address', { tipo: ['campo', 'chacra'] }, { tipo: 'chacra,campo' }],
    ['a value twice', { tiene: 'luz,luz,agua' }, { tiene: 'agua,luz' }],
    ['the order of two places', { zona: 'rocha/b1,rocha/a1' }, { zona: 'rocha/a1,rocha/b1' }],
    ['the case of a place', { zona: 'Maldonado/La-Barra' }, { zona: 'maldonado/la-barra' }],
    ['a department without accent', { departamento: 'rio negro' }, { departamento: 'Río Negro' }],
    [
      'a department by its slug',
      { departamento: 'treinta-y-tres' },
      { departamento: 'Treinta y Tres' },
    ],
    ['a yes', { fotos: 'true' }, { fotos: '1' }],
    [
      'the reason names its opportunity',
      { motivo: 'precio', oportunidades: '1' },
      { motivo: 'precio' },
    ],
    ['a firm one is an opportunity', { firmes: '1', oportunidades: '1' }, { firmes: '1' }],
    ['the default order', { orden: 'oportunidad', vista: 'lista', pagina: '1' }, {}],
    ['spaces in the text', { q: '  frente   al mar ' }, { q: 'frente al mar' }],
    [
      'the order of the adverts',
      { claves: 'infocasas-2,infocasas-1' },
      { claves: ['infocasas-1', 'infocasas-2'] },
    ],
    ['an amount written long', { preciomax: '50000.0' }, { preciomax: '50000' }],
  ])('whatever %s', (_name, a, b) => {
    expect(canonical(a)).toEqual(canonical(b))
    expect(Object.keys(canonical(a)).length).toBe(Object.keys(b).length)
  })

  it('reads its own address again as the same search', () => {
    const messy: Record<string, unknown>[] = [
      {
        q: `${'terreno '.repeat(30)}`,
        preciomin: '1e9',
        preciomax: '3',
        pagina: '40',
        vista: 'mapa',
      },
      { departamento: 'rocha,MALDONADO', zona: 'rocha/la-paloma,salto/salto', debajo: '33.3' },
      { motivo: 'crece,precio', firmes: 'true', orden: 'm2', dias: '7', mar: '200' },
      {
        inmobiliaria: 'infocasas:20,infocasas:3',
        claves: 'casasweb-cw9,x,infocasas-4',
        frente: '12',
      },
      {
        bajo: '1',
        libre: '1',
        seco: '1',
        fotos: '1',
        suelo: 'rural',
        vende: 'dueno',
        fuente: 'casasweb',
      },
    ]
    for (const input of messy) {
      const once = canonical(input)
      expect(Object.keys(once).length).toBeGreaterThan(1)
      expect(canonical(once)).toEqual(once)
      expect(landNormalizeQuery(once)).toEqual(landNormalizeQuery(input))
    }
  })

  it('drops the places of a department that is not named', () => {
    expect(
      canonical({ departamento: 'Rocha', zona: 'maldonado/la-barra,rocha/la-paloma' })
    ).toEqual({
      departamento: 'Rocha',
      zona: 'rocha/la-paloma',
    })
    expect(canonical({ departamento: 'San José', zona: 'san-jose/libertad' }).zona).toBe(
      'san-jose/libertad'
    )
    expect(canonical({ zona: 'maldonado/la-barra' })).toEqual({ zona: 'maldonado/la-barra' })
  })
})

describe('taking a filter away', () => {
  it('takes with it the ones that depend on it and goes back to the first page', () => {
    const query = landNormalizeQuery({
      departamento: 'Rocha',
      zona: 'rocha/la-paloma',
      motivo: 'precio',
      firmes: '1',
      tipo: 'campo',
      pagina: '4',
    })
    expect(landQueryParams(landWithout(query, ['departamento', 'oportunidades']))).toEqual({
      tipo: 'campo',
    })
    // The reason alone leaves the opportunities on.
    expect(landWithout(query, ['motivo', 'firmes']).oportunidades).toBe(true)
  })

  it('tells the filters from how they are looked at', () => {
    const query = landNormalizeQuery({ tipo: 'campo', orden: 'm2', vista: 'mapa', pagina: '3' })
    expect(landFilterParams(query)).toEqual({ tipo: 'campo' })
    expect(landOneDepartment(landNormalizeQuery({ departamento: 'rocha' }))).toBe('Rocha')
    expect(landOneDepartment(landNormalizeQuery({ departamento: 'rocha,salto' }))).toBe('')
  })
})

describe('the keys of the adverts', () => {
  it('accepts the ones the portals give and nothing else', () => {
    for (const key of ['infocasas-194549623', 'casasweb-cw258856', 'casasweb-tkv14565232'])
      expect(landValidKey(key), key).toBe(true)
    const wrong = ['', 'infocasas-', 'INFOCASAS-1', 'infocasas-1/..', 'infocasas:1', 'otro-1', null]
    for (const key of [...wrong, `infocasas-${'1'.repeat(31)}`, ['infocasas-1'], '__proto__'])
      expect(landValidKey(key), String(key)).toBe(false)
  })

  it('reads them repeated, joined, once each, and up to the limit', () => {
    const three = ['infocasas-3', 'infocasas-1', 'infocasas-2']
    expect(landKeys(['infocasas-3,infocasas-1', 'infocasas-2'], 9)).toEqual(three)
    expect(landKeys('infocasas-3,infocasas-3,,x,infocasas-1,infocasas-2', 9)).toEqual(three)
    const many = Array.from({ length: 200 }, (_, index) => `infocasas-${index}`).join(',')
    expect(landKeys(many, LAND_CARDS_MAX)).toHaveLength(LAND_CARDS_MAX)
    for (const value of [undefined, null, {}, 5]) expect(landKeys(value, 9)).toEqual([])
  })
})

describe('a surface typed in hectares', () => {
  it('is searched in whole m²', () => {
    // 0.57 * 10_000 is 5699.999…: the land of 5.700 m² would be left out.
    expect(landMetres(0.57, true)).toBe(5_700)
    expect(landMetres(3.5, true)).toBe(35_000)
    expect(landMetres(300, false)).toBe(300)
    expect(landMetres(null, true)).toBeNull()
  })

  it('only when no lot is being looked for', () => {
    expect(landInHectares([])).toBe(false)
    expect(landInHectares(['chacra', 'campo'])).toBe(true)
    expect(landInHectares(['chacra', 'terreno'])).toBe(false)
  })
})
