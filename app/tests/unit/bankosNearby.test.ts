// La aritmética de "estoy parado acá".
//
// Los casos vienen de lo medido sobre el catálogo: el descuento es de la marca y no del local, el
// radio útil son ~40 m (a 1 km la mediana es 50 marcas), y en un shopping decenas de locales
// comparten prácticamente la misma coordenada — Punta Carretas tiene 78 dentro de 30 m.
import { describe, expect, it } from 'vitest'
import {
  alertMessage,
  benefitToday,
  brandsToAlert,
  distanceLabel,
  distanceMeters,
  markAlerted,
  nearbyBrands,
  nearestDistanceM,
  nextRadius,
  nothingNearText,
  shouldRequery,
  verdictFor,
  NEARBY_RADII,
  NEARBY_WATCH_MIN_INTERVAL_MS,
  type NearbyBrand,
  type NearbyPoint,
  watchStatusText,
} from '../../utils/bankosNearby'

const HERE = { lat: -34.9059, lng: -56.1913 } // Punta Carretas

/** Desplaza una coordenada ~`m` metros al norte. 1 grado de latitud ≈ 111.320 m. */
const north = (lat: number, m: number) => lat + m / 111320

const point = (
  brandId: string,
  name: string,
  lat: number,
  lng: number,
  banks: NearbyPoint['banks'] = [],
  otherBanks: NearbyPoint['otherBanks'] = []
): NearbyPoint => ({
  locationId: `${brandId}-${lat}`,
  brandId,
  brandName: name,
  categories: ['Mercados'],
  lat,
  lng,
  banks,
  otherBanks,
})

const bank = (
  bankId: string,
  bankName: string,
  kinds: Array<'credit' | 'debit'>,
  credit = '15% con crédito',
  debit = '5% con débito'
): NearbyPoint['banks'][number] => ({
  bankId,
  bankName,
  color: '#000000',
  creditDescription: credit,
  debitDescription: debit,
  hasCredit: true,
  hasDebit: true,
  availableDays: null,
  matchedKinds: kinds,
})

describe('distanceMeters', () => {
  it('mide de verdad', () => {
    expect(distanceMeters(HERE.lat, HERE.lng, HERE.lat, HERE.lng)).toBe(0)
    expect(distanceMeters(HERE.lat, HERE.lng, north(HERE.lat, 100), HERE.lng)).toBeCloseTo(100, 0)
  })
})

describe('nearbyBrands', () => {
  it('respeta el radio', () => {
    const points = [
      point('cerca', 'Cerca', north(HERE.lat, 20), HERE.lng, [bank('itau', 'Itaú', ['debit'])]),
      point('lejos', 'Lejos', north(HERE.lat, 300), HERE.lng, [bank('itau', 'Itaú', ['debit'])]),
    ]
    expect(nearbyBrands(points, HERE.lat, HERE.lng, 40).map(b => b.name)).toEqual(['Cerca'])
    expect(nearbyBrands(points, HERE.lat, HERE.lng, 500).map(b => b.name)).toEqual([
      'Cerca',
      'Lejos',
    ])
  })

  it('agrupa por MARCA, no por local: tres Farmashop de la cuadra son una fila', () => {
    const points = [
      point('fs', 'Farmashop', north(HERE.lat, 10), HERE.lng, [bank('itau', 'Itaú', ['debit'])]),
      point('fs', 'Farmashop', north(HERE.lat, 20), HERE.lng, [bank('itau', 'Itaú', ['debit'])]),
      point('fs', 'Farmashop', north(HERE.lat, 30), HERE.lng, [bank('itau', 'Itaú', ['debit'])]),
    ]
    const out = nearbyBrands(points, HERE.lat, HERE.lng, 40)
    expect(out).toHaveLength(1)
    expect(out[0].locations).toBe(3)
    // Se queda con la distancia del más cercano.
    expect(out[0].distanceM).toBe(10)
  })

  it('ordena por distancia y desempata por nombre — en un shopping todo está a la misma', () => {
    // Punta Carretas: decenas de locales geocodificados prácticamente al mismo punto. Sin un
    // criterio estable, la lista se reordenaría sola entre dos lecturas del GPS.
    const same = north(HERE.lat, 5)
    const points = [
      point('z', 'Zara', same, HERE.lng, [bank('itau', 'Itaú', ['credit'])]),
      point('a', 'Adidas', same, HERE.lng, [bank('itau', 'Itaú', ['credit'])]),
      point('m', 'Movie', same, HERE.lng, [bank('itau', 'Itaú', ['credit'])]),
    ]
    expect(nearbyBrands(points, HERE.lat, HERE.lng, 40).map(b => b.name)).toEqual([
      'Adidas',
      'Movie',
      'Zara',
    ])
  })

  it('sólo muestra el texto del medio de pago que el visitante tiene', () => {
    const points = [
      point('x', 'X', north(HERE.lat, 5), HERE.lng, [bank('brou', 'BROU', ['debit'])]),
    ]
    const [b] = nearbyBrands(points, HERE.lat, HERE.lng, 40)
    expect(b.yours[0].debit).toBe('5% con débito')
    // El de crédito existe en el catálogo, pero él no tiene esa tarjeta.
    expect(b.yours[0].credit).toBeNull()
  })

  it('ignora coordenadas rotas en vez de ponerlas a distancia NaN', () => {
    const points = [
      point('roto', 'Roto', Number.NaN, HERE.lng, [bank('itau', 'Itaú', ['debit'])]),
      point('ok', 'OK', north(HERE.lat, 5), HERE.lng, [bank('itau', 'Itaú', ['debit'])]),
    ]
    expect(nearbyBrands(points, HERE.lat, HERE.lng, 40).map(b => b.name)).toEqual(['OK'])
  })
})

describe('verdictFor', () => {
  const at = (banks: NearbyPoint['banks'], others: NearbyPoint['otherBanks'] = []) =>
    nearbyBrands(
      [point('x', 'X', north(HERE.lat, 5), HERE.lng, banks, others)],
      HERE.lat,
      HERE.lng,
      40
    )[0]

  it('un beneficio de otro día no es un «Sí» hoy', () => {
    const fridayToSunday = { ...bank('brou', 'BROU', ['debit']), availableDays: [5, 6, 7] }
    const brand = at([fridayToSunday])
    expect(verdictFor(brand, 1)).toBe(
      'Hoy no. Con tu BROU débito, solo viernes, sábados y domingos'
    )
    expect(verdictFor(brand, 6)).toBe('Sí, con tu BROU débito')
    // Sin día (el aviso, que ya filtra por hoy), como siempre.
    expect(verdictFor(brand)).toBe('Sí, con tu BROU débito')
  })

  it('dice que sí y con cuál', () => {
    expect(verdictFor(at([bank('itau', 'Itaú', ['debit'])]))).toBe('Sí, con tu Itaú débito')
    expect(verdictFor(at([bank('itau', 'Itaú', ['credit'])]))).toBe('Sí, con tu Itaú crédito')
  })

  it('cuando no, dice con cuál sí — que es la mitad útil de la respuesta', () => {
    const brand = at([], [{ bankId: 'brou', bankName: 'BROU', color: '#000' }])
    expect(verdictFor(brand)).toBe('Con tus tarjetas no. Acá descuenta BROU')
  })

  it('enumera bien cuando hay varios', () => {
    const brand = at(
      [],
      [
        { bankId: 'brou', bankName: 'BROU', color: '#000' },
        { bankId: 'oca', bankName: 'OCA', color: '#000' },
      ]
    )
    expect(verdictFor(brand)).toBe('Con tus tarjetas no. Acá descuenta BROU o OCA')
  })

  it('no inventa nada cuando no hay marca', () => {
    expect(verdictFor(null)).toBeNull()
    expect(verdictFor(undefined)).toBeNull()
  })
})

describe('distanceLabel', () => {
  it('nunca muestra decimales de metro: el GPS de un teléfono no los sostiene', () => {
    expect(distanceLabel(12.4)).toBe('a 12 m')
    expect(distanceLabel(150)).toBe('a 150 m')
    expect(distanceLabel(1500)).toBe('a 1,5 km')
  })
})

describe('NEARBY_RADII', () => {
  it('arranca en 40 m, que es lo medido, y no en un kilómetro', () => {
    expect(NEARBY_RADII[0]).toBe(40)
  })
})

describe('aviso mientras caminás', () => {
  const fix = (m: number, at: number, accuracy = 10) => ({
    lat: north(HERE.lat, m),
    lng: HERE.lng,
    accuracy,
    at,
  })
  const later = NEARBY_WATCH_MIN_INTERVAL_MS + 1

  it('consulta la primera lectura y después sólo al moverse 40 m', () => {
    expect(shouldRequery(null, fix(0, 0, 900))).toBe(true)
    expect(shouldRequery(fix(0, 0), fix(30, later))).toBe(false)
    expect(shouldRequery(fix(0, 0), fix(45, later))).toBe(true)
  })

  it('no consulta por un salto del GPS ni dos veces seguidas', () => {
    // La antena: 300 m de error no es haberse movido.
    expect(shouldRequery(fix(0, 0), fix(200, later, 300))).toBe(false)
    expect(shouldRequery(fix(0, 0), fix(200, NEARBY_WATCH_MIN_INTERVAL_MS - 1))).toBe(false)
  })

  const brand = (
    brandId: string,
    distanceM: number,
    days: number[] | null = null,
    withBenefit = true
  ): NearbyBrand => ({
    brandId,
    name: brandId,
    categories: [],
    distanceM,
    locations: 1,
    yours: withBenefit
      ? [
          {
            bankId: 'itau',
            bankName: 'Itaú',
            color: '#EC7000',
            credit: null,
            debit: '20% de descuento',
            days,
            kinds: ['debit'],
          },
        ]
      : [],
    others: withBenefit ? [] : [{ bankId: 'brou', bankName: 'BROU' }],
  })

  it('sólo avisa lo que descuenta hoy con tus tarjetas', () => {
    expect(benefitToday(brand('a', 10), 3)).toBe(true)
    expect(benefitToday(brand('a', 10, [3]), 3)).toBe(true)
    expect(benefitToday(brand('a', 10, [6, 7]), 3)).toBe(false)
    expect(benefitToday(brand('a', 10, null, false), 3)).toBe(false)
  })

  it('avisa una vez por marca y por día, la más cercana primero', () => {
    const brands = [brand('lejos', 120), brand('cerca', 15), brand('ya', 5), brand('otro', 8, [7])]
    const alerted = { ya: '2026-12-19', viejo: '2026-12-18' }
    const toAlert = brandsToAlert(brands, alerted, '2026-12-19', 6)
    expect(toAlert.map(b => b.brandId)).toEqual(['cerca', 'lejos'])
    expect(markAlerted(alerted, ['cerca', 'lejos'], '2026-12-19')).toEqual({
      ya: '2026-12-19',
      cerca: '2026-12-19',
      lejos: '2026-12-19',
    })
  })

  it('arma el texto con la más cercana y cuántas más hay', () => {
    expect(alertMessage([])).toBeNull()
    expect(alertMessage([brand('Tienda', 15)])).toEqual({
      title: 'Tenés descuento en Tienda, a 15 m',
      body: 'Sí, con tu Itaú débito.',
    })
    expect(alertMessage([brand('Tienda', 15), brand('B', 40), brand('C', 90)])?.body).toBe(
      'Sí, con tu Itaú débito. Y 2 comercios más cerca.'
    )
  })
})

describe('watchStatusText: lo que promete el aviso prendido', () => {
  it('con pantalla y notificaciones, promete las dos', () => {
    expect(watchStatusText({ radius: 40, screenKept: true, systemNotify: true })).toBe(
      'Prendido: cuando pases a 40 m de un comercio con descuento hoy, te aviso. La pantalla queda encendida y se apaga solo en 45 minutos.'
    )
  })

  it('sin permiso de notificaciones, dice que el aviso sale sólo con la página a la vista', () => {
    const text = watchStatusText({ radius: 150, screenKept: true, systemNotify: false })
    expect(text).toContain('a 150 m')
    expect(text).toContain('sólo con esta página a la vista')
  })

  it('sin bloqueo de pantalla, no promete que la pantalla quede encendida', () => {
    const text = watchStatusText({ radius: 40, screenKept: false, systemNotify: true })
    expect(text).not.toMatch(/pantalla queda encendida/)
    expect(text).toContain('Se apaga solo en 45 minutos.')
  })
})

// Fuera del radio más grande (interior, o fuera de Uruguay) la página repetía «probá con un radio
// más grande» hasta quedarse sin radios (21/12/2026).
describe('nada cerca', () => {
  const at = (lat: number, lng: number) =>
    ({ locationId: 'x-001', brandId: 'x', brandName: 'X', lat, lng }) as unknown as NearbyPoint

  it('mide el local más cercano e ignora los que no tienen coordenada', () => {
    const points = [at(Number.NaN, 0), at(HERE.lat, HERE.lng + 0.01), at(HERE.lat, HERE.lng + 0.5)]
    const d = nearestDistanceM(points, HERE.lat, HERE.lng)!
    expect(d).toBeGreaterThan(900)
    expect(d).toBeLessThan(1000)
    expect(nearestDistanceM([], HERE.lat, HERE.lng)).toBeNull()
  })

  it('ofrece el radio que alcanza al más cercano, no uno que tampoco llega', () => {
    expect(nextRadius(40, 300)).toBe(500)
    expect(nextRadius(40, 120)).toBe(150)
    expect(nextRadius(40, null)).toBe(150)
    expect(nextRadius(40, 3_000)).toBe(0)
  })

  it('dice dónde está el más cercano cuando ningún radio alcanza', () => {
    expect(nothingNearText(null)).toBeNull()
    expect(nothingNearText(400)).toBeNull()
    expect(nothingNearText(3_240)).toBe(
      'El comercio con descuento más cercano para tus tarjetas está a 3,2 km.'
    )
    // Buenos Aires: el catálogo es uruguayo, y la página lo dice.
    expect(nothingNearText(212_400)).toBe(
      'El comercio con descuento más cercano para tus tarjetas está a 212 km. El catálogo es de comercios en Uruguay.'
    )
  })
})
