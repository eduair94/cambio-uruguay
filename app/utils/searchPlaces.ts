// The pages that come from the database, for the site search: car, phone and motorbike models,
// brands with discounts, shops, dentists, homes for the elderly, branches.
//
// They are in the sitemap and nowhere in the code, so the server turns its addresses into search
// documents (`/api/site/suggest`). The words of an address are the words people type: "toyota
// hilux", "mcdonalds", "dentista pocitos". A family that is not listed here is not offered.
//
// PURE module: relative imports only. Spanish only, like those pages.
import { PC_ROLE_TITLE } from './pcBuilder'
import { pcCapital, pcPieceOfSlug } from './pcModels'
import { makeDoc, type SearchDoc } from './siteNav'

/** Words of an address whose written form is not "first letter up, no accent". */
const WRITTEN: Readonly<Record<string, string>> = Object.fromEntries(
  `iPhone iPad BMW BYD KTM GWM JAC JMC DFSK MG KIA RAM CFMoto SUV BROU BBVA OCA HP LG TCL AOC RGB USB LED
   GPS NCAP km años dólares Itaú Citroën Skoda automático automáticos automática automáticas eléctrico
   eléctricos eléctrica eléctricas híbrido híbridos híbrida híbridas diésel Río Cordón Colón Malvín
   Rodó Tacuarembó Paysandú José Unión Peñarol Piriápolis Maroñas Jardín Atlántida Batlle básica
   dúplex café ópticas librerías papelerías cafeterías heladerías panadería farmacia vehículos niños
   artesanías impresión 3D láser tecnología jardinería joyería cerámica Atahualpa Belvedere Solís
   RTX GTX RX XT XTX SSD NVMe HDD DDR3 DDR4 DDR5 i3 i5 i7 i9
   clínica odontología odontológica odontológico médica médico Martínez González Rodríguez López
   Pérez García Gómez Sánchez Fernández Hernández Díaz Suárez Ramírez básico plástico`
    .split(/\s+/)
    .map(word => [
      word
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase(),
      word,
    ])
)
const LOWER = new Set(
  'a al con de del desde e el en hasta la las lo los o para por sin u vs y'.split(' ')
)

/** `los-pocitos` → `los Pocitos`: a name inside a title. */
const slugName = (slug: string): string =>
  slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map(word => {
      if (WRITTEN[word]) return WRITTEN[word]
      if (LOWER.has(word)) return word
      const size = /^(\d+)(gb|tb)$/.exec(word)
      if (size) return `${size[1]} ${size[2]!.toUpperCase()}`
      return word.charAt(0).toUpperCase() + word.slice(1)
    })
    .join(' ')

/** `apple-iphone-13-128gb` → `Apple iPhone 13 128 GB`. */
export function slugTitle(slug: string): string {
  const title = slugName(slug)
  // «iPhone» keeps its small letter; «el Clon» does not.
  return LOWER.has(title.split(' ')[0]!) ? title.charAt(0).toUpperCase() + title.slice(1) : title
}

/** `autos-automaticos-hasta-25000-dolares` → `Autos automáticos hasta 25.000 dólares`. */
const slugNeed = (slug: string): string =>
  slugTitle(slug).replace(/\b(\d{1,3})(\d{3})(?= (?:dólares|km))/g, '$1.$2')

const pieceTitle = (slug: string): string => {
  const piece = pcPieceOfSlug(slug)
  return piece ? PC_ROLE_TITLE[piece.role] : pcCapital(slug)
}

/** `ryzen-5-5600x` → `Ryzen 5 5600X`; a size or a chipset alone says what it is: `Fuente 650 W`. */
function slugPart(piece: string, slug: string): string {
  const kind = pcPieceOfSlug(piece)
  const name = slugTitle(slug)
    .replace(/^i\d/, 'Core $&')
    .replace(/\b(\d+)w\b/g, '$1 W')
    .replace(/\b(?:gt|sodimm|[a-z]*\d{3,5}[a-z]\w*)\b/gi, word => word.toUpperCase())
  return kind?.role === 'psu' || kind?.role === 'motherboard'
    ? `${pcCapital(kind.singular)} ${name}`
    : name
}

type Family = readonly [
  pattern: RegExp,
  section: string,
  icon: string,
  /** The captured slugs → title, what the page answers and another way people write its name. */
  write: (
    ...slugs: string[]
  ) => readonly [title: string, description: string, ...aliases: string[]],
]

const CARS = '/autos-usados-uruguay'
const DISCOUNTS = '/descuentos-con-tarjeta-uruguay'
const SLUG = '([^/]+)'
/** An address of the site as a pattern: `*` is one slug. */
const at = (path: string) => new RegExp(`^${path.replaceAll('*', SLUG)}$`)

const FAMILIES: readonly Family[] = [
  [
    at(`${CARS}/precios/*`),
    'cars',
    'mdi-car-outline',
    model => [`${slugTitle(model)} usado`, 'Precio por año, avisos publicados y qué revisar.'],
  ],
  [
    at(`${CARS}/marcas/*`),
    'cars',
    'mdi-car-multiple',
    brand => [`Autos ${slugName(brand)} usados`, 'Modelos, precios y avisos de la marca.'],
  ],
  [
    at(`${CARS}/preguntas/*`),
    'cars',
    'mdi-car-search-outline',
    need => [slugNeed(need), 'Qué modelos cumplen y cuánto piden por ellos hoy.'],
  ],
  [
    at(`${CARS}/hasta-*-dolares`),
    'cars',
    'mdi-cash-multiple',
    usd => [
      `Autos usados hasta US$ ${Number(usd).toLocaleString('es-UY')}`,
      'Qué se compra con ese presupuesto.',
    ],
  ],
  [
    at('/repuestos-de-autos-uruguay/*'),
    'cars',
    'mdi-car-wrench',
    brand => [`Repuestos ${slugName(brand)}`, 'Piezas usadas y nuevas, y autos por partes.'],
  ],
  [
    at('/motos-usadas-uruguay/*'),
    'cars',
    'mdi-motorbike',
    model => [`${slugTitle(model)} usada`, 'Precio de la moto por año y avisos publicados.'],
  ],
  [
    at('/celulares-uruguay/*'),
    'consumer',
    'mdi-cellphone',
    model => [slugTitle(model), 'Precio del celular nuevo y usado en Uruguay.'],
  ],
  [
    at('/componentes-pc-uruguay/*'),
    'consumer',
    'mdi-expansion-card-variant',
    piece => [`${pieceTitle(piece)}, por modelo`, 'Cuántos avisos hay de cada uno y desde cuánto.'],
  ],
  [
    at('/componentes-pc-uruguay/*/*'),
    'consumer',
    'mdi-expansion-card-variant',
    (piece, model) => [
      slugPart(piece, model),
      // Not the title: «Discos SSD y HDD» would make every hard disk answer "ssd 1tb".
      `${pcCapital(pcPieceOfSlug(piece)?.plural ?? piece)}: avisos de hoy, y si por esa plata hay algo mejor.`,
      // "fuente de 750w", "disco ssd 1tb": the title says "750 W" and "1 TB", and not what it is.
      // An NVMe drive is also written "ssd nvme 1tb"; the bare name keeps "ssd 1tb" on the SSD first.
      `${pcPieceOfSlug(piece)?.singular ?? ''} de ${model.replace(/^nvme/, 'ssd nvme').replace(/-/g, ' ')}`,
      model.replace(/-/g, ' '),
    ],
  ],
  [
    at('/monopatines-electricos-uruguay/*'),
    'cars',
    'mdi-scooter',
    model => [`Monopatín ${slugName(model)}`, 'Precio, autonomía y ficha del modelo.'],
  ],
  [
    at('/bicicletas-electricas-uruguay/*'),
    'cars',
    'mdi-bicycle-electric',
    model => [`Bicicleta eléctrica ${slugName(model)}`, 'Precio, autonomía y ficha del modelo.'],
  ],
  [
    at('/sillas-escritorio-uruguay/*'),
    'consumer',
    'mdi-chair-rolling',
    model => [`Silla ${slugName(model)}`, 'Precio de la silla de escritorio en cada tienda.'],
  ],
  [
    at('/equipar-casa-uruguay/productos/*/*'),
    'consumer',
    'mdi-sofa-outline',
    (thing, brand) => [
      `${slugTitle(thing)} ${slugName(brand)}`,
      'Avisos nuevos y usados de la marca, con precio.',
    ],
  ],
  [
    at('/precio/*'),
    'consumer',
    'mdi-cart-outline',
    item => [`Precio de ${slugName(item)}`, 'Cuánto sale en cada supermercado.'],
  ],
  [
    at('/tiendas-online-uruguay/*'),
    'consumer',
    'mdi-store-outline',
    shop => [slugTitle(shop), 'Tienda online: antigüedad, opiniones y qué dice la gente.'],
  ],
  [
    at('/emprendimientos-de-instagram-uruguay/*'),
    'consumer',
    'mdi-storefront-outline',
    kind => [`Emprendimientos: ${slugName(kind)}`, 'Quiénes venden por Instagram en Uruguay.'],
  ],
  [
    at('/apps-hechas-en-uruguay/*'),
    'site',
    'mdi-application-outline',
    app => [slugTitle(app), 'App o juego hecho en Uruguay.'],
  ],
  [
    at(`${DISCOUNTS}/marca/*`),
    'banking',
    'mdi-sale-outline',
    brand => [`Descuentos en ${slugName(brand)}`, 'Con qué tarjeta y qué día conviene pagar.'],
  ],
  [
    at(`${DISCOUNTS}/rubro/*`),
    'banking',
    'mdi-sale-outline',
    kind => [
      `Descuentos en ${slugName(kind).toLowerCase()}`,
      'Todos los comercios del rubro, por tarjeta y día.',
    ],
  ],
  [
    at(`${DISCOUNTS}/*`),
    'banking',
    'mdi-credit-card-outline',
    bank => [`Descuentos con ${slugName(bank)}`, 'Dónde y qué días descuenta la tarjeta.'],
  ],
  [
    at('/services-oficiales-de-autos-uruguay/*'),
    'cars',
    'mdi-shield-car',
    brand => [
      `Service oficial de ${slugName(brand)}`,
      'Los talleres que nombra la marca, con teléfono y mapa.',
    ],
  ],
  [
    at('/negocios-uruguay/*/local/*'),
    'consumer',
    'mdi-map-marker-outline',
    (kind, name) => [slugTitle(name), `${slugTitle(kind)}: dirección, horario y opiniones.`],
  ],
  [
    at('/negocios-uruguay/*/*'),
    'consumer',
    'mdi-map-marker-outline',
    (kind, zone) => [
      `${slugTitle(kind)} en ${slugName(zone)}`,
      'Dirección, horario, opiniones y mapa.',
    ],
  ],
  [
    at('/negocios-uruguay/*'),
    'consumer',
    'mdi-map-marker-outline',
    kind => [`${slugTitle(kind)} en Uruguay`, 'Dirección, horario, opiniones y mapa.'],
  ],
  [
    at('/residenciales-para-adultos-mayores-uruguay/residencial/*'),
    'housing',
    'mdi-home-heart',
    name => [
      `Residencial ${slugName(name)}`,
      'Residencial de ancianos: habilitación, teléfono y dirección.',
    ],
  ],
  [
    at('/residenciales-para-adultos-mayores-uruguay/*'),
    'housing',
    'mdi-home-heart',
    zone => [
      `Residenciales de ancianos en ${slugName(zone)}`,
      'Habilitación, teléfono y dirección de cada uno.',
    ],
  ],
  [
    at('/alquiler/*/*'),
    'housing',
    'mdi-home-city-outline',
    (department, zone) => [
      `Alquileres en ${slugName(zone)}, ${slugName(department)}`,
      'Cuánto se paga en el barrio y qué hay publicado.',
    ],
  ],
  [
    at('/supermercado/*'),
    'consumer',
    'mdi-cart-outline',
    shop => [
      slugTitle(shop.replace(/-\d+$/, '')),
      'Precios de este supermercado contra los demás.',
    ],
  ],
  [
    at('/sucursales/*/*'),
    'houses',
    'mdi-map-marker-outline',
    (casa, department) => [
      `Sucursales de ${slugName(casa)} en ${slugName(department)}`,
      'Dirección y horario.',
    ],
  ],
  [
    at('/sucursal/*'),
    'houses',
    'mdi-map-marker-outline',
    branch => [slugTitle(branch), 'Sucursal: horario, teléfono y cómo llegar.'],
  ],
  [
    at('/dolar/*'),
    'market',
    'mdi-cash',
    department => [`Dólar en ${slugName(department)}`, 'Qué casa paga mejor en el departamento.'],
  ],
  [
    at('/mutualista/*'),
    'claims',
    'mdi-hospital-building',
    name => [`Mutualista ${slugName(name)}`, 'Tickets, órdenes y sedes.'],
  ],
  [
    at('/couriers-uruguay/*'),
    'imports',
    'mdi-truck-fast-outline',
    name => [`Courier ${slugName(name)}`, 'Tarifas, plazos y opiniones.'],
  ],
  [
    at('/tarjetas-de-(?:credito|debito)-uruguay/*'),
    'banking',
    'mdi-credit-card-outline',
    card => [`Tarjeta ${slugName(card)}`, 'Costo, beneficios y requisitos.'],
  ],
  [
    at('/como-sacar-tarjeta/*'),
    'banking',
    'mdi-credit-card-plus-outline',
    card => [`Cómo sacar la tarjeta ${slugName(card)}`, 'Requisitos y pasos.'],
  ],
]

/** Pages of a directory that are not one of its things: the list of the sold ones, the top, and the
 * search pages under a model's address, which `searchListings.ts` writes. */
const NOT_A_PLACE =
  /\/(?:(?:motos|celulares)-[^/]+|vendid[oa]s|alquilados|mas-vist[oa]s|mercado|precios|preguntas|marcas|productos|comparar|equipos|records)$/

/** The search documents of a list of addresses, without the ones no family writes. */
export function placeDocs(paths: readonly string[]): SearchDoc[] {
  return paths.flatMap(path => {
    if (NOT_A_PLACE.test(path)) return []
    for (const [pattern, section, icon, write] of FAMILIES) {
      const match = pattern.exec(path)
      if (!match) continue
      const [title, description, ...aliases] = write(...match.slice(1))
      return makeDoc({
        id: `listing:${path}`,
        type: 'listing',
        section,
        title,
        description,
        icon,
        to: path,
        keywords: aliases,
      })
    }
    return []
  })
}
