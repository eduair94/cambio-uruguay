import { describe, expect, it } from 'vitest'
import { BANKOS_CATEGORY_PAGES } from '~/utils/bankosPages'
import {
  SEARCH_SYNONYMS,
  foldSearchText,
  isNonTextToken,
  matchesSearch,
  offerSearchTerms,
  searchCardKinds,
  searchDays,
  searchHaystack,
  searchIssuers,
  searchTokens,
} from '~/utils/bankosSearch'
import { BANKOS_BANKS, bankPaysWith } from '~/utils/bankos'

const find = (fields: string[], query: string) =>
  matchesSearch(searchHaystack(fields), searchTokens(query))

describe('bankosSearch', () => {
  it('pliega tildes, mayúsculas, apóstrofos y signos', () => {
    expect(foldSearchText('McDonald’s  Piriápolis!')).toBe('mcdonalds piriapolis')
    expect(foldSearchText('Guapa!')).toBe('guapa')
  })

  it('encuentra una marca escrita sin apóstrofo, separada o pegada', () => {
    const mc = ["McDonald's", 'Restaurantes']
    expect(find(mc, 'mcdonalds')).toBe(true)
    expect(find(mc, 'mc donalds')).toBe(true)
    expect(find(mc, "McDonald's")).toBe(true)
    expect(find(['Tienda Inglesa', 'Supermercados'], 'tiendainglesa')).toBe(true)
    expect(find(['TiendaInglesa'], 'tienda inglesa')).toBe(true)
  })

  it('cada palabra puede estar en otro campo', () => {
    const farmacia = ['Farmacia Pocitos', 'Farmacias']
    expect(find(farmacia, 'farmacia pocitos')).toBe(true)
    expect(find(['Farmashop', 'Farmacias', 'Montevideo'], 'farmacias montevideo')).toBe(true)
    expect(find(['Farmashop', 'Farmacias'], 'farmacia salto')).toBe(false)
  })

  it('encuentra por el emisor', () => {
    expect(find(['Grido', 'Heladerías', 'BROU'], 'brou')).toBe(true)
  })

  it('una palabra corta sólo cuenta al comienzo de una palabra', () => {
    expect(find(['La Despensa', 'el mejor local de la zona'], 'oca')).toBe(false)
    expect(find(['Wikimusculos', 'OCA'], 'oca')).toBe(true)
    expect(find(['Ocaso Bar'], 'oca')).toBe(true)
  })

  it('las palabras largas siguen encontrando dentro de otra', () => {
    expect(find(['Hamburguesería Rudy'], 'hamburgues')).toBe(true)
    expect(find(['Pizzería Flama'], 'pizza')).toBe(false)
    expect(find(['Pizzería Flama'], 'pizzeria')).toBe(true)
  })

  it('una búsqueda vacía o de signos no filtra; basura no encuentra', () => {
    expect(searchTokens('   ')).toEqual([])
    expect(searchTokens('.*')).toEqual([])
    expect(find(['Grido'], '')).toBe(true)
    expect(find(['Grido'], 'zzzzqq')).toBe(false)
  })

  it('encuentra por lo que promete el beneficio: «2x1», «20%», «20 %»', () => {
    const grido = ['Grido', ...offerSearchTerms(['2x1 en helados de kilo con débito'])]
    expect(find(grido, '2x1')).toBe(true)
    expect(find(grido, '2 x 1')).toBe(true)
    const super20 = ['Disco', ...offerSearchTerms(['20% de descuento los martes'], [15])]
    expect(find(super20, '20%')).toBe(true)
    expect(find(super20, '20 %')).toBe(true)
    expect(find(super20, '20 por ciento')).toBe(true)
    expect(find(super20, '15%')).toBe(true)
    expect(find(super20, '25%')).toBe(false)
  })

  it('«20%» es el descuento, no el número suelto ni el «120 %»', () => {
    expect(find(['Carnicería 20 de Febrero'], '20%')).toBe(false)
    expect(find(['Local', ...offerSearchTerms(['120 % de reintegro'])], '20%')).toBe(false)
    // Sin el signo sigue siendo un número: «18» encuentra «18 de Julio».
    expect(find(['Farmacia 18 de Julio'], '18')).toBe(true)
  })

  it('del texto del beneficio sólo toma la promesa, no sus exclusiones', () => {
    expect(offerSearchTerms(['15% off. No válido en bebidas alcohólicas'])).toEqual(['15pct'])
    expect(offerSearchTerms([null, ''], [0, null, 150])).toEqual([])
  })
})

describe('bankosSearch: lo que se compra encuentra el rubro que lo vende', () => {
  it('productos que daban 0 encuentran su rubro (medido el 21/12/2026)', () => {
    expect(find(['Mundo Mágico', 'Jugueterías'], 'juguetes')).toBe(true)
    expect(find(['San Roque', 'Farmacias'], 'remedios')).toBe(true)
    expect(find(['Calzados Mingo', 'Moda'], 'zapatos')).toBe(true)
    expect(find(['Indra Melo', 'Moda'], 'ropa')).toBe(true)
    expect(find(['Ancel', 'Tecnología'], 'celular')).toBe(true)
    expect(find(['Pet Shop', 'Mascotas'], 'perro')).toBe(true)
    expect(find(['Pando Neumáticos', 'Vehículos'], 'taller')).toBe(true)
    expect(find(['Sport 78', 'Deporte'], 'gimnasio')).toBe(true)
    expect(find(['Freddo', 'Heladerías'], 'helado')).toBe(true)
    expect(find(['Starbucks', 'Cafeterías'], 'café')).toBe(true)
    expect(find(['ANCAP Rivera', 'Vehículos', 'combustible'], 'nafta')).toBe(true)
  })

  it('«super», electrodomésticos y consolas encuentran su rubro (medido el 21/12/2026)', () => {
    expect(find(['Tienda Inglesa', 'Mercados'], 'super')).toBe(true)
    expect(find(['Tienda Inglesa', 'Mercados'], 'supers')).toBe(true)
    expect(find(['Nicolini', 'Hogar', 'Electrodomésticos'], 'heladera')).toBe(true)
    expect(find(['Electro Bazar', 'Hogar', 'electrodomésticos'], 'tv')).toBe(true)
    expect(find(['IPlace', 'Tecnología'], 'iphone')).toBe(true)
    expect(find(['On Gamer Technology', 'Tecnología'], 'playstation')).toBe(true)
    // Un local de Hogar sin electrodomésticos no vende heladeras.
    expect(find(['Casa Deco', 'Hogar'], 'heladera')).toBe(false)
  })

  it('el nombre sigue mandando, y un sinónimo no abre todo', () => {
    expect(find(['Café Brasilero', 'Restaurantes'], 'cafe')).toBe(true)
    expect(find(['San Roque', 'Farmacias'], 'juguetes')).toBe(false)
    // Un zapato no es cualquier local de ropa.
    expect(find(['Indra Melo', 'Moda'], 'zapatos')).toBe(false)
    // Todas las palabras siguen siendo obligatorias.
    expect(find(['Mundo Mágico', 'Jugueterías', 'Pocitos'], 'juguetes pocitos')).toBe(true)
    expect(find(['Mundo Mágico', 'Jugueterías', 'Centro'], 'juguetes pocitos')).toBe(false)
  })

  it('una palabra corta no vale dentro de otra palabra, salvo en el nombre de la marca', () => {
    const at = (fields: string[], name: string, query: string) =>
      matchesSearch(searchHaystack(fields, name), searchTokens(query))
    // «dona» encontraba 96 marcas por «Maldonado»; «ramen» las de Colonia del Sacramento.
    expect(at(['Café de Playa', 'Restaurantes', 'Maldonado'], 'Café de Playa', 'dona')).toBe(false)
    expect(at(['Las Liebres', 'Otros', 'Colonia del Sacramento'], 'Las Liebres', 'ramen')).toBe(
      false
    )
    expect(at(['Lola', 'Cafeterías', 'Postres caseros'], 'Lola', 'tres')).toBe(false)
    // Dentro del nombre de la marca sí: los nombres pegan palabras.
    expect(at(['Chivipizza', 'Restaurantes'], 'Chivipizza', 'pizza')).toBe(true)
    expect(at(['Farmashop', 'Farmacias'], 'Farmashop', 'shop')).toBe(true)
    expect(at(['Ta-Ta', 'Mercados'], 'Ta-Ta', 'tata')).toBe(true)
    // Pero sólo como comienzo o final de una palabra del nombre, no en su medio.
    expect(at(["L'Auberge", 'Hoteles'], "L'Auberge", 'uber')).toBe(false)
    expect(at(['Cinemateca', 'Entretenimiento'], 'Cinemateca', 'mate')).toBe(false)
    expect(at(['Uber', 'Otros'], 'Uber', 'uber')).toBe(true)
    expect(at(['Pizzería Chivipizza Centro', 'Restaurantes'], 'Chivipizza Centro', 'pizza')).toBe(
      true
    )
    // Al comienzo de una palabra, como siempre; y desde 6 letras también por dentro.
    expect(at(['Farmacia San Roque', 'Farmacias'], 'Farmacia San Roque', 'farma')).toBe(true)
    expect(at(['Minimercado Sol', 'Otros'], 'Minimercado Sol', 'mercado')).toBe(true)
  })

  it('un dentista, una barbería o un «restoran» encuentran cómo se llaman los locales', () => {
    expect(find(['Odontología Central', 'Otros'], 'dentista')).toBe(true)
    expect(find(['Consultorio dental', 'Otros'], 'odontologo')).toBe(true)
    expect(find(['Consultorio Odontológico', 'Otros'], 'dentistas')).toBe(true)
    expect(find(['Gold Barber', 'Otros'], 'barberia')).toBe(true)
    expect(find(['Late Resto', 'Restaurantes'], 'restoran')).toBe(true)
    expect(find(['Farmacia Central', 'Farmacias'], 'dentista')).toBe(false)
  })

  it('cada sinónimo apunta a un rubro que existe (o a una palabra que el catálogo usa)', () => {
    const rubros = BANKOS_CATEGORY_PAGES.map(p => foldSearchText(p.category))
    const keywordsOnly = new Set([
      'calzado',
      'zapateria',
      'nafta',
      'combustible',
      'electrodomesticos',
      'odontolog',
      'dental',
      'barber',
    ])
    for (const [word, also] of SEARCH_SYNONYMS) {
      expect(word, word).toBe(foldSearchText(word))
      for (const term of also) {
        if (keywordsOnly.has(term)) continue
        expect(
          rubros.some(r => r.includes(term)),
          `${word} → ${term}`
        ).toBe(true)
      }
    }
  })
})

// Medido el 21/12/2026 sobre los 7.270 locales con todas las tarjetas: «farmacias con descuento»
// daba 0, «pizzerias» 2 (contra 20 de «pizzeria») y «bares» 2 (contra 56 bares de verdad).
describe('búsquedas escritas como frase', () => {
  const farmacia = ['Farmacia San Roque', 'Farmacias']

  it('las palabras de relleno no filtran', () => {
    expect(find(farmacia, 'farmacias con descuento')).toBe(true)
    expect(find(farmacia, 'descuentos en farmacia')).toBe(true)
    expect(find(['Heladería Las Delicias', 'Heladerías'], 'promociones de heladerías')).toBe(true)
    // El relleno no inventa coincidencias: la otra palabra sigue mandando.
    expect(find(farmacia, 'descuentos en heladerias')).toBe(false)
  })

  it('un plural encuentra el singular como palabra entera', () => {
    expect(find(['Pizzería Trouville', 'Restaurantes'], 'pizzerias')).toBe(true)
    expect(find(['Bar Facal', 'Restaurantes'], 'bares')).toBe(true)
    expect(find(['Ferretería Americana', 'Hogar'], 'ferreterias')).toBe(true)
    // «flores» no es el «flor» de «Florida», ni «bares» el «bar» de «Barraca».
    expect(find(['Supermercado Florida', 'Mercados'], 'flores')).toBe(false)
    expect(find(['Barraca Europa', 'Hogar'], 'bares')).toBe(false)
  })
})

describe('searchDays', () => {
  it('lee los días nombrados, con o sin tilde y en plural', () => {
    expect(searchDays(searchTokens('pizza el sábado'))).toEqual([6])
    expect(searchDays(searchTokens('Miércoles y viernes'))).toEqual([3, 5])
    expect(searchDays(searchTokens('domingos'))).toEqual([7])
    expect(searchDays(searchTokens('farmacia'))).toEqual([])
  })

  it('«finde» y «fin de semana» son sábado y domingo', () => {
    expect(searchDays(searchTokens('finde'))).toEqual([6, 7])
    expect(searchDays(searchTokens('restaurantes fin de semana'))).toEqual([6, 7])
  })

  it('un día no filtra por texto: lo filtra la página con los días del beneficio', () => {
    expect(find(['Pizza Uno', 'Restaurantes'], 'pizza sábado')).toBe(true)
    expect(find(['Pizza Uno', 'Restaurantes'], 'restaurantes fin de semana')).toBe(true)
  })
})

describe('emoji en la búsqueda', () => {
  it('un emoji de un rubro del mapa se lee como la palabra', () => {
    expect(searchTokens('🍕')).toEqual(['pizza'])
    expect(searchTokens('☕️ con 20%')).toEqual(['cafe', 'con', '20pct'])
    expect(searchTokens('✈️')).toEqual(['pasaje'])
  })

  it('y encuentra lo que encuentra la palabra', () => {
    const hay = searchHaystack(['Farmashop', 'Farmacias'])
    expect(matchesSearch(hay, searchTokens('💊'))).toBe(true)
    expect(matchesSearch(hay, searchTokens('🍕'))).toBe(false)
  })

  it('un emoji sin palabra sigue sin filtrar', () => {
    expect(searchTokens('🦄')).toEqual([])
  })
})

describe('letras sueltas', () => {
  const hay = (...fields: string[]) => searchHaystack(fields)
  it('«h&m» no encuentra cualquier local con una palabra que empieza con h y otra con m', () => {
    expect(matchesSearch(hay('Fish Market', 'Restaurantes'), searchTokens('h&m'))).toBe(false)
    expect(matchesSearch(hay('Casa Proa', 'Bares'), searchTokens('c&a'))).toBe(false)
  })
  it('pero sí al local que se llama así', () => {
    expect(matchesSearch(hay('H&M', 'Indumentaria'), searchTokens('h&m'))).toBe(true)
    expect(matchesSearch(hay('B&B Variedades'), searchTokens('b&b'))).toBe(true)
  })
  it('la primera tecla sigue siendo un comienzo', () => {
    expect(matchesSearch(hay('Pizzería Trouville'), searchTokens('p'))).toBe(true)
  })
  it('la última letra de una búsqueda con otras palabras es la que se está escribiendo', () => {
    expect(matchesSearch(hay('Farmacia San Roque'), searchTokens('farmacia s'))).toBe(true)
    expect(matchesSearch(hay('Farmacia Albisu'), searchTokens('s farmacia'))).toBe(false)
  })
  it('la búsqueda pegada sin espacios no vale para dos letras', () => {
    expect(matchesSearch(hay('Bahmann'), searchTokens('h m'))).toBe(false)
    expect(matchesSearch(hay('tiendainglesa'), searchTokens('tienda inglesa'))).toBe(true)
  })
})

describe('cómo se pregunta en una página de descuentos', () => {
  const hay = (...fields: string[]) => searchHaystack(fields)
  const farmacia = hay('Farmacia San Roque', 'Farmacias')

  it('«hoy» es el día de hoy, no un texto', () => {
    // «hoy farmacia» daba 0 al lado de los 541 locales de «farmacia» (21/12/2026).
    expect(matchesSearch(farmacia, searchTokens('hoy farmacia'))).toBe(true)
    expect(searchDays(searchTokens('farmacia hoy'), 1)).toEqual([1])
    expect(searchDays(searchTokens('farmacia hoy'))).toEqual([])
    expect(isNonTextToken('hoy')).toBe(true)
  })

  it('las palabras de una pregunta no filtran', () => {
    for (const q of [
      'farmacia cerca',
      'farmacias abiertas',
      'donde hay descuento en farmacias',
      'que farmacia tiene descuento',
    ])
      expect(matchesSearch(farmacia, searchTokens(q)), q).toBe(true)
  })

  it('dos letras antes de otra palabra son una palabra entera', () => {
    // «ta-ta» encontraba «tarjeta» y «Tacuarembó»: 143 locales contra los 84 de «tata».
    expect(matchesSearch(hay('Ta-Ta', 'Supermercados'), searchTokens('ta-ta'))).toBe(true)
    expect(matchesSearch(hay('Tata', 'Supermercados'), searchTokens('ta-ta'))).toBe(true)
    expect(matchesSearch(hay('Tienda Tacuarembó', 'Tarjetas'), searchTokens('ta-ta'))).toBe(false)
    expect(matchesSearch(hay('Farmacia el Túnel'), searchTokens('tu farma'))).toBe(false)
    expect(matchesSearch(hay('Di Pasta'), searchTokens('di pasta'))).toBe(true)
    expect(matchesSearch(hay("McDonald's"), searchTokens('mc donalds'))).toBe(true)
    // La última sigue siendo un comienzo: es la que se está escribiendo.
    expect(matchesSearch(hay('Farmacia San Roque'), searchTokens('farmacia sa'))).toBe(true)
  })
})

describe('«débito» y «crédito» en la búsqueda', () => {
  const farmacia = searchHaystack(['Farmacia San Roque', 'Farmacias', 'Itaú'])

  it('son el medio de pago, no un texto', () => {
    // «farmacia débito», «brou débito» y «oca crédito» daban 0 (21/12/2026): ningún local lo dice.
    for (const q of ['farmacia débito', 'farmacia con tarjeta de debito', 'farmacia crédito'])
      expect(matchesSearch(farmacia, searchTokens(q)), q).toBe(true)
    expect(searchCardKinds(searchTokens('farmacia débito'))).toEqual(['debit'])
    expect(searchCardKinds(searchTokens('Créditos'))).toEqual(['credit'])
    expect(searchCardKinds(searchTokens('crédito o débito'))).toEqual(['credit', 'debit'])
    expect(searchCardKinds(searchTokens('farmacia'))).toEqual([])
    expect(isNonTextToken('debito')).toBe(true)
    // «o» es la de «crédito o débito», no una palabra que buscar.
    expect(matchesSearch(farmacia, searchTokens('crédito o débito'))).toBe(true)
  })

  it('el emisor nombrado es el que tiene que pagar con ese medio', () => {
    expect(searchIssuers(searchTokens('brou débito'), BANKOS_BANKS)).toEqual(['brou'])
    expect(searchIssuers(searchTokens('farmacia Itaú'), BANKOS_BANKS)).toEqual(['itau'])
    expect(searchIssuers(searchTokens('mercado pago débito'), BANKOS_BANKS)).toEqual([
      'mercadopago',
    ])
    expect(searchIssuers(searchTokens('Club El País'), BANKOS_BANKS)).toEqual(['clubelpais'])
    // «mercado» solo es un rubro, no Mercado Pago.
    expect(searchIssuers(searchTokens('mercado'), BANKOS_BANKS)).toEqual([])
  })

  it('el medio de pago sigue la misma regla que el mapa', () => {
    const base = {
      hasCredit: true,
      hasDebit: false,
      creditDescription: '15% con crédito',
      debitDescription: null,
    }
    expect(bankPaysWith(base, 'credit')).toBe(true)
    expect(bankPaysWith(base, 'debit')).toBe(false)
    // Bankos lo publica sólo en crédito; la segunda fuente trae una oferta de débito.
    expect(bankPaysWith({ ...base, offerKinds: ['debit'] }, 'debit')).toBe(true)
    // La marca sin texto no alcanza.
    expect(bankPaysWith({ ...base, hasDebit: true }, 'debit')).toBe(false)
  })
})
