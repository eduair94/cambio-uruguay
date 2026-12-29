import { describe, expect, it } from 'vitest'
import { sharedFilterLabels } from '../../server/utils/shareFilterLabels'
import { sharedLinkText } from '../../server/utils/sharedLinks'
import { carPartsNormalizeQuery } from '../../utils/carPartsDirectory'
import { normalizeCarsQuery } from '../../utils/cars'
import { computerNormalizeQuery } from '../../utils/computadoras'
import { contenedorNormalize } from '../../utils/contenedores'
import { cortacespedNormalizeQuery } from '../../utils/cortacesped'
import { depositoNormalize } from '../../utils/depositos'
import { equiparFichaParams } from '../../utils/equiparFicha'
import { equiparProductosParams } from '../../utils/equiparProductos'
import { landEmptyQuery } from '../../utils/land'
import { monopatinFichaParams } from '../../utils/monopatinFicha'
import { motoNormalizeQuery } from '../../utils/motos'
import { pcOffersQuery } from '../../utils/pcOffers'
import { normalizePropertySalesQuery } from '../../utils/propertySales'
import { rentalQueryToParams } from '../../utils/rentals'
import { residencialesNormalizeQuery } from '../../utils/residenciales'
import { normalizeSharePath } from '../../utils/sharedLinks'
import { phoneNormalizeQuery } from '../../utils/phoneDirectory'
import { solarEquipmentNormalize } from '../../utils/solarEquipment'
import { TECNOLOGIA_PAGES, TECNOLOGIA_PARAMS } from '../../utils/tecnologia'

const CARS = '/autos-usados-uruguay'
const RENTALS = '/alquileres-uruguay'
/** The parameters a serialiser writes, read from its own source. */
const written = (...serialisers: Array<(...input: never[]) => unknown>) =>
  serialisers.flatMap(serialiser =>
    [...serialiser.toString().matchAll(/params\.(\w+)\s*=/g)].map(match => match[1]!)
  )
/** What each directory can be filtered by. */
const DIRECTORIES: Record<string, string[]> = {
  [CARS]: Object.keys(normalizeCarsQuery({})),
  '/autos-0km-uruguay': Object.keys(normalizeCarsQuery({})),
  '/motos-usadas-uruguay': Object.keys(motoNormalizeQuery({})),
  '/computadoras-usadas-uruguay': Object.keys(computerNormalizeQuery({})),
  '/celulares-uruguay': Object.keys(phoneNormalizeQuery({})),
  '/cortadoras-de-cesped-uruguay': Object.keys(cortacespedNormalizeQuery({})),
  // The brand travels in the path (carPartsLocation).
  '/repuestos-de-autos-uruguay': Object.keys(carPartsNormalizeQuery({})).filter(
    key => key !== 'marca'
  ),
  '/terrenos-en-venta-uruguay': Object.keys(landEmptyQuery()),
  '/contenedores-uruguay': Object.keys(contenedorNormalize({})),
  ...Object.fromEntries(
    Object.values(TECNOLOGIA_PAGES).map(({ path }) => [path, [...TECNOLOGIA_PARAMS]])
  ),
  '/depositos-y-galpones-en-alquiler-uruguay': Object.keys(depositoNormalize({})),
  '/componentes-pc-uruguay': Object.keys(pcOffersQuery({})),
  '/residenciales-para-adultos-mayores-uruguay': Object.keys(residencialesNormalizeQuery(null, {})),
  '/paneles-solares-uruguay/equipos': Object.keys(solarEquipmentNormalize({})),
  '/venta-viviendas-uruguay': Object.keys(normalizePropertySalesQuery({})),
  // The reference point is the reader's own address: it never travels in a link.
  [RENTALS]: written(rentalQueryToParams).filter(key => !/^ref(?:Lat|Lng|Label)$/.test(key)),
  '/monopatines-electricos-uruguay': [
    ...written(equiparProductosParams, monopatinFichaParams),
    ...Object.keys(
      equiparFichaParams({ capacidad: 'a', carga: 'a', pulgadas: 'a', rasgos: ['a'] } as never)
    ),
  ],
}

describe('a short link keeps the whole search', () => {
  it.each(Object.entries(DIRECTORIES))('%s: no filter is dropped', (path, keys) => {
    expect(keys.length).toBeGreaterThanOrEqual(7)
    const url = normalizeSharePath(`${path}?${keys.map(key => `${key}=1`).join('&')}`)
    const kept = new Set(new URL(url!, 'https://cambio-uruguay.com').searchParams.keys())
    expect(keys.filter(key => !kept.has(key))).toEqual([])
  })
})

describe('what the preview of a short link says', () => {
  it('never repeats a free text parameter under the name of the site', () => {
    const { description } = sharedLinkText(
      '/computadoras-usadas-uruguay?juego=texto-de-cualquiera&priceMax=30000'
    )
    expect(description).not.toMatch(/cualquiera/i)
  })

  it('names the body type and every other closed filter', () => {
    expect(
      sharedLinkText(`${CARS}?body=suv&kmMax=50000&priceMax=25000&yearMin=2022`).description
    ).toBe('SUV o crossover · Desde 2022 · Hasta US$ 25.000 · Hasta 50.000 km')
    expect(
      sharedFilterLabels(
        `${RENTALS}?department=Montevideo&neighborhood=Pocitos&type=apartamento&bedrooms=2&priceMax=35000&pets=1`,
        'es'
      )
    ).toEqual([
      'Montevideo',
      'Pocitos',
      'Apartamento',
      '2+ dormitorios',
      'Hasta $ 35.000',
      'Admite mascotas',
    ])
    expect(sharedFilterLabels(`/en${RENTALS}?type=casa&bedrooms=1&bedroomsExact=1`, 'en')).toEqual([
      'House',
      '1 bedroom',
    ])
    expect(
      sharedFilterLabels(
        `${RENTALS}?source=infocasas&availability=hide_multiple&sinNoche=1&multi=1`,
        'es'
      )
    ).toEqual([
      'Ocultar posibles precios por noche',
      'En más de un portal',
      'Sin reportes de 2+ usuarios',
      'InfoCasas',
    ])
    expect(sharedFilterLabels(`${RENTALS}?sinPortales=facebook`, 'es')).toHaveLength(1)
    expect(
      sharedFilterLabels('/motos-usadas-uruguay?departamento=salto&kmMax=20000', 'es')
    ).toEqual(['Salto', 'Hasta 20.000 km'])
    expect(sharedFilterLabels('/guias?q=dolar', 'es')).toEqual([])
  })

  it('never cuts a filter in half', () => {
    const { description } = sharedLinkText(
      `${RENTALS}?department=Montevideo&types=apartamento,casa,habitacion,oficina&bedrooms=2&bathrooms=2&areaMin=50&areaMax=200&priceMin=20000&priceMax=60000&monthlyMax=65000&expensesMax=9000&pets=1&parking=1&furnished=1&gc=1&dueno=1&plazo=anual&comodidades=piscina,gimnasio,ascensor`
    )
    expect(description.length).toBeLessThanOrEqual(240)
    expect(description).toMatch(/ · \+\d+$/)
  })

  // A link anyone can mint must not carry their words under the site's name.
  it('never prints what the author of the link typed', () => {
    const hostile = [
      'LLAMA099',
      'llama099',
      'chevrolet-llama099',
      'llama099,llama099',
      'gpu-llama099',
      // Names every object has: «in» took them for a filter and printed the function.
      'toString',
      'constructor',
      '__proto__',
    ]
    for (const [path, keys] of Object.entries(DIRECTORIES))
      for (const locale of ['', '/en', '/pt'])
        for (const text of hostile) {
          const all = new URLSearchParams(keys.map(key => [key, text]))
          const one = keys.map(key => new URLSearchParams([[key, text]]))
          for (const params of [all, ...one])
            expect(
              sharedLinkText(`${locale}${path}?${params}`).description,
              `${path}?${params}`
            ).not.toMatch(/llama|099|native code|\[object|toString|constructor|__proto__/i)
        }
  })

  it('takes a place only from the 19 departments', () => {
    for (const path of Object.keys(DIRECTORIES))
      expect(
        sharedLinkText(`${path}?department=Atlantis&departamento=Atlantis`).description
      ).not.toContain('Atlantis')
  })
})
