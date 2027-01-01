/**
 * The directory that answers a search, with the filters the words name already set.
 *
 * The header search indexes pages, guides, currencies and casas, never a car, motorbike or phone
 * model: "hyundai creta" typed on the Hyundai Creta price page dead-ended (GA4, 28 days: 54
 * `search_no_results` against 42 `search_select`, 12 of them from car price pages). The
 * directories that do list those models already filter by the URL, so the dead end only has to
 * hand the query over.
 *
 * Pure and deterministic: the palette (client) and `/buscar` (SSR) render the same links.
 *
 * Only the directory the query names is offered — three unrelated directories under every dead
 * end is noise. The order of evidence: words of the query (brands, models, product words), then
 * the page the search was opened on. With neither, nothing is offered: a currency typo on the
 * home page (17 of the 54 dead ends started on `/`) has no directory to go to. `basis` says which
 * of the two decided, so a caller can also show the links under a "¿Quisiste decir…?": a single
 * word like "impreza" is rescued into an unrelated page before it ever reaches the empty state.
 *
 * The words that name a filter set it ("notebook lenovo i5" → `tipo=notebook&marcaEquipo=Lenovo`),
 * the ones that only say what is wanted ("alquiler", "usado", "precio de") are dropped, and what is
 * left goes in `?q=`, which every directory matches word by word against the advert. Sent whole,
 * "auto automatico" looked for those words in the titles and found nothing (28/12/2026).
 *
 * What each directory accepts is read from its normalizer, not assumed (the tests run them).
 * Two of them have no free text for this: `/celulares-uruguay?marca=` is the phone brand id, and
 * `/precios-de-supermercado-uruguay?rubro=` the category of the food typed: the official catalogue
 * lists cuts and brands ("aguja", "nalga"), so `?q=asado` would come back empty.
 * The brand slugs below are the ones the live catalogues published on 2026-11-20
 * (`/api/motos` facets, `/api/phones` brands); a brand with no listing is not linked.
 */
import { UY_DEPARTMENT_NAMES } from './alertDepartments'
import { preciosCategory, preciosCategoryLabel } from './preciosTable'
import { fold, tokenize } from './siteNav'

export type DirectoryId =
  | 'autos'
  | 'motos'
  | 'celulares'
  | 'consolas'
  | 'tablets'
  | 'monitores'
  | 'relojes'
  | 'lectores'
  | 'proyectores'
  | 'cuatriciclos'
  | 'computadoras'
  | 'alquileres'
  | 'ventas'
  | 'terrenos'
  | 'equipar'
  | 'movilidad'
  | 'bicicletas'
  | 'cortadoras'
  | 'solar'
  | 'repuestos'
  | 'super'

/** `query`: the words became filters or `?q=`; `brand`: filtered by `?marca=`; `browse`: the bare hub. */
export type DirectoryLinkKind = 'query' | 'brand' | 'browse'

export interface DirectoryLink {
  id: DirectoryId
  kind: DirectoryLinkKind
  /** Route without locale prefix; the caller wraps it in `localePath`. */
  path: string
  /** `''` or `?…`, already encoded. */
  search: string
  /** `path + search`, for tests and tracking. */
  to: string
  /** What was typed (trimmed, spaces collapsed, capped), for the label. */
  q: string
  /** Display name of the brand, for `kind: 'brand'`. */
  brandLabel?: string
}

/** What decided the links: the words of the query, the page it was typed on, or nothing. */
export type DirectoryBasis = 'query' | 'page' | 'none'

export interface DirectorySearch {
  basis: DirectoryBasis
  links: DirectoryLink[]
}

/** The car and rental normalizers cut at 80; longer text would be truncated there anyway. */
export const DIRECTORY_Q_MAX = 80

const words = (list: string) => new Set(list.split(/\s+/).filter(Boolean))

/** Makes that are cars (and only cars, in the Uruguayan market). */
const CAR_BRANDS = words(`
  hyundai chevrolet chevy volkswagen vw fiat renault peugeot toyota ford nissan kia citroen chery
  byd jeep mitsubishi subaru audi mercedes mercedes-benz geely jac haval mazda volvo porsche lexus
  dodge chrysler dfsk baic jetour omoda changan jaguar alfa skoda opel tesla
`)

/**
 * Models people type. Spanish or English words that are also model names ("uno", "up", "alto",
 * "rio", "ka", "fit", "spin", "toro", "polo", "march") are left out: a dead end on "alquiler alto"
 * must not send anyone to used cars.
 */
const CAR_MODELS = words(`
  creta hb20 tucson santa-fe i10 i30 accent elantra gol onix prisma cruze tracker s10 montana
  hilux corolla etios yaris sw4 rav4 duster sandero logan kwid clio kangoo oroch captur
  partner fiesta ecosport ranger focus territory versa sentra frontier palio mobi argo
  cronos strada fiorino pulse virtus voyage saveiro amarok golf vento tiggo compass renegade
  impreza wrx sti forester outback lancer l200 outlander picanto sportage cerato seltos swift
  vitara celerio civic corolla-cross hr-v crv cr-v berlingo c3 c4 cactus cooper ibiza
  groove corsa aveo captiva equinox silverado meriva vectra tiguan nivus t-cross
  suran crossfox taos tiida qashqai x-trail murano hb20s ioniq kona
  stepway megane scenic fluence koleos arkana twingo c-elysee xsara bipper baleno dzire
  s-presso fronx sx4 wr-v ridgeline cx-5 cx-30 sorento sprinter seagull qq3 wingle coolray
  emgrand mehari
`)
/** "Vestido de fiesta" is a party dress; "correa de fiesta" is for the Ford. */
const NOT_A_CAR =
  /\b(?:vestidos?|ropa|salon(?:es)?|zapatos|sandalias|articulos|decoracion) de fiesta\b/
/**
 * Models that are also a town, an instrument, a football club: "pasajes a parati", "clases de saxo".
 * They count alone, with a year, or next to a word that says car.
 */
const DOUBTFUL_CAR = words('parati saxo celta siena kicks spark kombi sonata')
/** The adverts write these with a hyphen: "tcross" found 5 of 60 (2027-01-01). */
const HYPHENATED_CAR = /\b(?:t ?cross|x ?trail|cx ?(?:5|30)|(?:hr|cr|wr) ?v)\b/gi
const withHyphen = (model: string) => model.replace(/^(cx|hr|cr|wr|t|x) ?/i, '$1-')

/**
 * Car words that are also something else: years ("crisis 2008"), sizes ("mini heladera"), English.
 * They count only next to a car word that stands on its own ("peugeot 2008", "mini cooper").
 */
const WEAK_CAR = words('mini seat 208 2008 308 3008 5008')

const CAR_WORDS = words(`
  auto autos coche coches carro carros camioneta camionetas pickup pick-up sedan suv 4x4
  automotora automotoras furgon furgoneta utilitario
`)

/** Makes that build both cars and motorbikes: the rest of the query decides the order. */
const SHARED_BRANDS: Readonly<Record<string, string>> = {
  honda: 'honda',
  suzuki: 'suzuki',
  bmw: 'bmw',
}

/** Motorbike makes → the `brandSlug` of `/motos-usadas-uruguay?marca=`. */
const MOTO_BRANDS: Readonly<Record<string, string>> = {
  yamaha: 'yamaha',
  ktm: 'ktm',
  kawasaki: 'kawasaki',
  yumbo: 'yumbo',
  zanella: 'zanella',
  bajaj: 'bajaj',
  baccio: 'baccio',
  husqvarna: 'husqvarna',
  benelli: 'benelli',
  harley: 'harley-davidson',
  'harley-davidson': 'harley-davidson',
  keeway: 'keeway',
  ducati: 'ducati',
  cfmoto: 'cfmoto',
  triumph: 'triumph',
  vespa: 'vespa',
  motomel: 'motomel',
  aprilia: 'aprilia',
  zontes: 'zontes',
  voge: 'voge',
}

/** A moto make that is also an English word: counts only next to another motorbike word. */
const WEAK_MOTO: Readonly<Record<string, string>> = { winner: 'winner' }

/** Two-word makes, matched on adjacent tokens. */
const MOTO_BRAND_PAIRS: Readonly<Record<string, string>> = {
  'royal enfield': 'royal-enfield',
  'harley davidson': 'harley-davidson',
}

/**
 * Motorbike models, so a make that also builds cars orders by the model: "honda wave" is a bike.
 * Spanish and Portuguese words are left out ("tornado", "pulsar", "dominar", "fazer").
 */
const MOTO_MODELS = words(`
  wave biz cg titan xr xre cbr cb190 nmax ybr crypton xtz fz gixxer duke sapucai rouser
`)

const MOTO_WORDS = words('moto motos motocicleta motocicletas scooter scooters ciclomotor')

/** Phone brand words → the brand id `/celulares-uruguay?marca=` filters by. */
const PHONE_BRANDS: Readonly<Record<string, string>> = {
  iphone: 'apple',
  apple: 'apple',
  samsung: 'samsung',
  galaxy: 'samsung',
  motorola: 'motorola',
  razr: 'motorola',
  xiaomi: 'xiaomi',
  redmi: 'xiaomi',
  oppo: 'oppo',
  tcl: 'tcl',
}

/** A phone make that is also a word ("honor y gloria"): only next to a phone word or model. */
const WEAK_PHONE: Readonly<Record<string, string>> = { honor: 'honor' }

/** A phone model token: "x8", "90", "x7b", "magic5". */
const PHONE_MODEL = /^(?:[a-z]{0,5}\d{1,3}[a-z]?|magic\d*)$/

/** Labels as `/api/phones` publishes them. */
const PHONE_BRAND_LABEL: Readonly<Record<string, string>> = {
  apple: 'Apple',
  samsung: 'Samsung',
  motorola: 'Motorola',
  xiaomi: 'Xiaomi',
  honor: 'Honor',
  oppo: 'Oppo',
  tcl: 'TCL',
}

const PHONE_WORDS = words('celular celulares telefono telefonos smartphone smartphones')

/** "moto g54", "moto e22", "moto edge": Motorola's own line names, not a motorbike. */
const MOTOROLA_LINE = /^(?:[ge]\d{1,3}[a-z]?|edge)$/

const RENTAL_WORDS = words(`
  alquiler alquileres alquilar alquilo arriendo arrendamiento apartamento apartamentos apto aptos
  monoambiente monoambientes dormitorio dormitorios garantia inquilino inquilinos cochera cocheras
  garage garages garaje garajes
`)

/** "venta" makes a home a home for sale; "casa" alone is also a "casa de cambio". */
const SALE_WORDS = words('venta ventas vender comprar compra vendo')
const HOME_WORDS = words('casa casas apartamento apartamentos apto aptos vivienda viviendas chalet')
const LAND_WORDS = words('terreno terrenos lote lotes chacra chacras campo campos padron')

const COMPUTER_WORDS = words(`
  notebook notebooks laptop laptops computadora computadoras pc pcs macbook imac minipc ultrabook
  thinkpad ideapad vivobook zenbook elitebook probook latitude inspiron optiplex thinkcentre
  ryzen threadripper xeon celeron pentium rtx gtx geforce radeon ddr3 ddr4 ddr5 sodimm nvme ssd hdd
  motherboard gpu cpu gabinete
`)
/** Parts by their model number: "i7", "i5-8400", "rx580", "rx 580". */
const COMPUTER_MODEL = /^(?:i[3579]|(?:rtx|gtx|rx)\d{3,4}|rx)$/
/** A GeForce without its name, told by its memory: "3060 12gb", "4070 ti 12 gb". */
// At the start: "plan 5060 30 gb" is a phone plan.
const BARE_GPU = /^[2-5]0[5-9]0 (?:ti |super )?\d{1,2} ?gb\b/

const MOBILITY_WORDS = words('monopatin monopatines escooter')
const BICYCLE_WORDS = words('bicicleta bicicletas bici bicis ebike')
const MOWER_WORDS = words('cortadora cortadoras cortacesped cortacespedes bordeadora bordeadoras')
const SOLAR_WORDS = words('solar solares fotovoltaico fotovoltaicos inversor inversores')
const PART_WORDS = words(`
  repuesto repuestos autoparte autopartes paragolpes paragolpe guardabarros capot parabrisas optica
  farol faroles amortiguador amortiguadores embrague alternador radiador burro carburador llantas
  semieje turbina culata carter retrovisor levantavidrios
`)

const EQUIPAR_WORDS = words(`
  heladera heladeras freezer lavarropas secarropas lavavajillas colchon colchones sommier
  sommiers televisor televisores tv microondas aspiradora aspiradoras cafetera cafeteras calefon
  calefones termotanque estufa estufas sofa sofas sillon ropero roperos placard impresora
  impresoras tostadora tostadoras plancha planchas olla ollas sarten sartenes vajilla cubiertos
  almohada almohadas acolchado acolchados sabanas toallas pava pavas mixer deshumidificador
  deshumidificadores acondicionado split horno frigobar termofon tele smart
`)

/** What the makers of phones also sell, and the phone directory has none of. */
const NOT_PHONES = words(`
  monitor monitores tablet tablets ipad ipads reloj relojes smartwatch smartwatches watch proyector
  proyectores auriculares parlante
`)

/**
 * The directories of technology (utils/tecnologia.ts), by how their machines are written. Whole
 * names: «play» is also a shop of apps, and «switch» a part of a network.
 */
const TECH_NAMES: ReadonlyArray<readonly [RegExp, DirectoryId]> = [
  [
    /(?<!mesa )(?<!mesa de )(?<!mueble )\bconsolas?\b(?! (?:de (?:sonido|audio|luces|iluminacion|mezclas?)|dj|mesa))|\b(?:play ?station|play ?[1-5]|ps ?[1-5]|psp|xbox|nintendo|switch (?:2|oled|lite)|steam ?deck|wii)\b|^play$/,
    'consolas',
  ],
  [/\b(?:tablets?|ipads?|galaxy tab|(?:redmi|xiaomi) pad)\b/, 'tablets'],
  [/\bmonitor(?:es)?\b(?! (?:cardiac|fetal|de (?:presion|bebe|audio|estudio)))/, 'monitores'],
  [
    /\b(?:smart ?watch(?:es)?|(?:apple|galaxy|redmi) watch|garmin|amazfit|reloj(?:es)? (?:inteligentes?|smart|gps|deportivos?|xiaomi|samsung|huawei|apple))\b|^reloj(?:es)?(?: (?:usad|nuev)os?)?$/,
    'relojes',
  ],
  [/\b(?:kindles?|kobo|e ?-?readers?|e ?-?books?|lector(?:es)? de libros?)\b/, 'lectores'],
  [
    /\bproyector(?:es)?\b(?! (?:de )?(?:galaxias?|estrellas?|navidad|navidenos?|luces))/,
    'proyectores',
  ],
  [/\b(?:cuatriciclos?|cuatris?|cuadriciclos?|utvs?|atvs?|side by side)\b/, 'cuatriciclos'],
]
/** What is sold for those machines and none of the directories has: «funda ipad», «joystick ps4». */
const TECH_EXTRAS =
  /\b(?:fundas?|soportes?|joysticks?|mandos?|control(?:es)?|cargador(?:es)?|cables?|templados?|mallas?|correas?|juegos?|repuestos?|brazos?)\b/
/** «pc gamer con monitor» is a computer first. */
const WITH_MONITOR = /\b(?:pcs?|computadoras?|notebooks?|laptops?) (?:\w+ )*monitor/

/** Shelf words that usually mean something else in a search ("vacuna covid", "tinta impresora"). */
const NOT_GROCERIES = words('vacuna vacunas tinta alcohol papa perfume colonia')

/** The supermarket category of what was typed ("asado" → carnes), or null. */
function groceryCategory(tokens: string[]): string | null {
  const category = preciosCategory({ name: tokens.filter(t => !NOT_GROCERIES.has(t)).join(' ') })
  return category === 'otros' ? null : category
}

/** Makes whose name is not the title-cased slug. */
const MOTO_BRAND_LABEL: Readonly<Record<string, string>> = {
  bmw: 'BMW',
  ktm: 'KTM',
  cfmoto: 'CFMoto',
  'harley-davidson': 'Harley-Davidson',
}

const TITLE_CASE = (slug: string) =>
  MOTO_BRAND_LABEL[slug] ??
  slug
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

/** The directory whose hub the current page belongs to, from its path (any locale prefix). */
const PATH_FAMILY: ReadonlyArray<[RegExp, DirectoryId]> = [
  [/(?:^|\/)autos-usados-uruguay(?:\/|$)/, 'autos'],
  [/(?:^|\/)motos-usadas-uruguay(?:\/|$)/, 'motos'],
  [/(?:^|\/)celulares-uruguay(?:\/|$)/, 'celulares'],
  [/(?:^|\/)consolas-uruguay(?:\/|$)/, 'consolas'],
  [/(?:^|\/)tablets-uruguay(?:\/|$)/, 'tablets'],
  [/(?:^|\/)monitores-uruguay(?:\/|$)/, 'monitores'],
  [/(?:^|\/)smartwatches-uruguay(?:\/|$)/, 'relojes'],
  [/(?:^|\/)lectores-de-libros-uruguay(?:\/|$)/, 'lectores'],
  [/(?:^|\/)proyectores-uruguay(?:\/|$)/, 'proyectores'],
  [/(?:^|\/)cuatriciclos-uruguay(?:\/|$)/, 'cuatriciclos'],
  [/(?:^|\/)alquileres-uruguay(?:\/|$)/, 'alquileres'],
  [/(?:^|\/)equipar-casa-uruguay(?:\/|$)/, 'equipar'],
  [/(?:^|\/)computadoras-usadas-uruguay(?:\/|$)/, 'computadoras'],
  [/(?:^|\/)venta-viviendas-uruguay(?:\/|$)/, 'ventas'],
  [/(?:^|\/)terrenos-en-venta-uruguay(?:\/|$)/, 'terrenos'],
  [/(?:^|\/)repuestos-de-autos-uruguay(?:\/|$)/, 'repuestos'],
]

/** Tie-break order. */
const ORDER: readonly DirectoryId[] = [
  'autos',
  'motos',
  'celulares',
  'consolas',
  'tablets',
  'monitores',
  'relojes',
  'lectores',
  'proyectores',
  'cuatriciclos',
  'computadoras',
  'alquileres',
  'ventas',
  'terrenos',
  'equipar',
  'movilidad',
  'bicicletas',
  'cortadoras',
  'solar',
  'repuestos',
  'super',
]

const PATHS: Readonly<Record<DirectoryId, string>> = {
  autos: '/autos-usados-uruguay',
  motos: '/motos-usadas-uruguay',
  celulares: '/celulares-uruguay',
  consolas: '/consolas-uruguay',
  tablets: '/tablets-uruguay',
  monitores: '/monitores-uruguay',
  relojes: '/smartwatches-uruguay',
  lectores: '/lectores-de-libros-uruguay',
  proyectores: '/proyectores-uruguay',
  cuatriciclos: '/cuatriciclos-uruguay',
  computadoras: '/computadoras-usadas-uruguay',
  alquileres: '/alquileres-uruguay',
  ventas: '/venta-viviendas-uruguay',
  terrenos: '/terrenos-en-venta-uruguay',
  equipar: '/equipar-casa-uruguay/productos',
  movilidad: '/monopatines-electricos-uruguay',
  bicicletas: '/bicicletas-electricas-uruguay',
  cortadoras: '/cortadoras-de-cesped-uruguay',
  solar: '/paneles-solares-uruguay/equipos',
  repuestos: '/repuestos-de-autos-uruguay',
  super: '/precios-de-supermercado-uruguay',
}

type Params = Record<string, string>

/** Phrases that are a filter. The first of each parameter wins; a match leaves the text. */
type Rule = readonly [pattern: RegExp, params: Params]

const DEPARTMENTS = UY_DEPARTMENT_NAMES.map(name => ({ name, words: fold(name).split(' ') }))

const HOME_TYPES: readonly Rule[] = [
  [/\bmonoambientes?\b/, { type: 'apartamento', bedrooms: '0' }],
  [/\b(?:apartamentos?|aptos?)\b/, { type: 'apartamento' }],
  [/\b(?:casas?|chalets?)\b/, { type: 'casa' }],
]

const BEDROOMS = ['1', '2', '3', '4', '5', '6'].map((count): Rule => [
  new RegExp(`\\b${count} dormitorios?\\b`),
  { bedrooms: count },
])
/** The rentals filter is a minimum, so «2 o 3 dormitorios» is two. */
const BEDROOMS_FROM = ['1', '2', '3', '4', '5'].map((count): Rule => [
  new RegExp(`\\b${count} [oya] \\d dormitorios?\\b`),
  { bedrooms: count },
])
/** What the bedrooms filter cannot say: the words go and every home stays. */
const BEDROOMS_UP_TO: Rule = [/\bhasta \d dormitorios?\b/, {}]
const BEDROOMS_RANGE: Rule = [/\b\d [oya] \d dormitorios?\b/, {}]

/** The directories that list new and used together. */
const STATE: readonly Rule[] = [
  [/\busad[oa]s?\b/, { estado: 'usado' }],
  [/\bnuev[oa]s?\b/, { estado: 'nuevo' }],
]
const brands = (...names: readonly string[]): Rule[] =>
  names.map(name => [new RegExp(`\\b${name}\\b`), { marca: name }])

/** What the words of a search set in each directory, in its own URL parameters. */
const RULES: Readonly<Partial<Record<DirectoryId, readonly Rule[]>>> = {
  autos: [
    [/\bautomatic[oa]s?\b/, { transmission: 'automatica' }],
    [/\belectric[oa]s?\b/, { fuel: 'electrico' }],
    [/\bhibrid[oa]s?\b/, { fuel: 'hibrido' }],
    [/\b(?:diesel|gasoil)\b/, { fuel: 'diesel' }],
    [/\bnafta\b/, { fuel: 'nafta' }],
    [/\b(?:pick ?-?up|pickups?)\b/, { body: 'pickup' }],
    [/\bsuvs?\b/, { body: 'suv' }],
    [/\bsedan(?:es)?\b/, { body: 'sedan' }],
    [/\b(?:furgon(?:eta)?s?|utilitarios?)\b/, { body: 'furgon' }],
  ],
  motos: [
    [/\bscooters?\b/, { tipo: 'scooter' }],
    [/\belectric[oa]s?\b/, { combustible: 'electrica' }],
  ],
  computadoras: [
    [/\bmini ?-?pcs?\b/, { tipo: 'mini-pc' }],
    [/\b(?:all in one|imac)\b/, { tipo: 'all-in-one' }],
    [/\bmacbooks?\b/, { tipo: 'notebook', marcaEquipo: 'Apple' }],
    [/\b(?:notebooks?|laptops?|ultrabooks?)\b/, { tipo: 'notebook' }],
    [/\b(?:placas? de video|tarjetas? graficas?|gpus?)\b/, { tipo: 'gpu' }],
    [/\b(?:motherboards?|placas? madre)\b/, { tipo: 'motherboard' }],
    [/\b(?:procesador(?:es)?|cpus?)\b/, { tipo: 'cpu' }],
    [/\b(?:memorias? ram|sodimm)\b/, { tipo: 'ram' }],
    [/\b(?:discos? (?:duros?|solidos?)|nvme|hdd)\b/, { tipo: 'storage' }],
    ...['HP', 'Lenovo', 'Dell', 'Asus', 'Acer', 'MSI', 'Samsung'].map((brand): Rule => [
      new RegExp(`\\b${brand.toLowerCase()}\\b`),
      { marcaEquipo: brand },
    ]),
  ],
  consolas: [
    ...STATE,
    // The model first: «xbox series s» is one console, not the two of its generation.
    [/\bxbox series x\b/, { modelo: 'xbox-series-x' }],
    [/\bxbox series s\b/, { modelo: 'xbox-series-s' }],
    [/\b(?:nintendo )?switch oled\b/, { modelo: 'nintendo-switch-oled' }],
    [/\b(?:nintendo )?switch lite\b/, { modelo: 'nintendo-switch-lite' }],
    [/\b(?:ps|play(?: ?station)?) ?5\b/, { tipo: 'ps5' }],
    [/\b(?:ps|play(?: ?station)?) ?4\b/, { tipo: 'ps4' }],
    [/\b(?:ps|play(?: ?station)?) ?3\b/, { tipo: 'ps3' }],
    [/\b(?:ps|play(?: ?station)?) ?[12]\b/, { tipo: 'ps2' }],
    [/\b(?:psp|ps ?vita)\b/, { tipo: 'psp' }],
    [/\bxbox series\b/, { tipo: 'xbox-series' }],
    [/\bxbox one\b/, { tipo: 'xbox-one' }],
    [/\bxbox 360\b/, { tipo: 'xbox-360' }],
    [/\b(?:nintendo )?switch 2\b/, { tipo: 'switch-2' }],
    [/\b(?:nintendo )?switch\b/, { tipo: 'switch' }],
    [/\b(?:nintendo )?wii\b/, { tipo: 'wii' }],
    [/\bsteam ?deck\b/, { modelo: 'steam-deck' }],
  ],
  tablets: [
    ...STATE,
    [/\bipad air\b/, { modelo: 'ipad-air' }],
    [/\bipad pro\b/, { modelo: 'ipad-pro' }],
    [/\bipad mini\b/, { modelo: 'ipad-mini' }],
    [/\bipads?\b/, { tipo: 'ipad' }],
    [/\bgalaxy tab\b/, { tipo: 'galaxy-tab' }],
    ...brands('samsung', 'lenovo', 'xiaomi', 'huawei', 'honor'),
  ],
  monitores: [
    ...STATE,
    [/\bgamers?\b/, { tipo: 'gamer' }],
    [/\bcurvos?\b/, { curvo: '1' }],
    [/\b4k\b/, { resolucion: '4k' }],
    [/\b2k\b/, { resolucion: 'qhd' }],
    ...['24', '27', '32', '34'].map((size): Rule => [
      new RegExp(`\\b${size}\\b(?! ?hz)`),
      { pantalla: size },
    ]),
    ...['100', '144', '165', '240'].map((hz): Rule => [
      new RegExp(`\\b${hz} ?hz\\b`),
      { hzMin: hz },
    ]),
    ...brands('samsung', 'lg', 'asus', 'aoc', 'msi', 'acer', 'dell', 'hp', 'lenovo', 'xiaomi'),
  ],
  relojes: [
    ...STATE,
    [/\bapple watch\b/, { tipo: 'apple-watch' }],
    [/\bgalaxy watch\b/, { tipo: 'galaxy-watch' }],
    [/\bgarmin\b/, { tipo: 'garmin' }],
    ...brands('samsung', 'xiaomi', 'amazfit', 'huawei'),
  ],
  lectores: [...STATE, [/\bkindles?\b/, { tipo: 'kindle' }], [/\bkobo\b/, { tipo: 'kobo' }]],
  proyectores: [
    ...STATE,
    [/\bmini\b/, { tipo: 'mini' }],
    ...brands('epson', 'samsung', 'xiaomi', 'viewsonic', 'benq'),
  ],
  cuatriciclos: [
    ...STATE,
    [/\b(?:utvs?|side by side)\b/, { tipo: 'utv' }],
    [/\b(?:infantil(?:es)?|ninos?|mini|(?:49|50) ?cc)\b/, { tipo: 'infantil' }],
    ...brands('honda', 'yamaha', 'kawasaki', 'cfmoto', 'polaris', 'suzuki', 'yumbo', 'kymco'),
  ],
  alquileres: [
    ...HOME_TYPES,
    [/\b(?:cocheras?|garages?|garajes?)\b/, { type: 'garaje' }],
    BEDROOMS_UP_TO,
    ...BEDROOMS_FROM,
    ...BEDROOMS,
    [/\bdueno directo\b/, { dueno: '1' }],
  ],
  // This filter is the exact count: a range would hide half of what was asked for.
  ventas: [
    ...HOME_TYPES,
    BEDROOMS_UP_TO,
    BEDROOMS_RANGE,
    ...BEDROOMS,
    [/\bdueno directo\b/, { owner: '1' }],
  ],
  terrenos: [
    [/\bchacras?\b/, { tipo: 'chacra' }],
    [/\bcampos?\b/, { tipo: 'campo' }],
  ],
  cortadoras: [
    [/\btractor(?:es)?\b/, { tipo: 'tractor' }],
    [/\brobots?\b/, { tipo: 'robot' }],
  ],
  solar: [
    [/\binversor(?:es)?\b/, { tipo: 'inversor' }],
    [/\bbaterias?\b/, { tipo: 'bateria' }],
    [/\bpanel(?:es)?\b/, { tipo: 'panel' }],
  ],
}

/** The six directories of technology filter by pesos. */
const TECH_LIMIT = { param: 'precioMax', dollars: false, min: 500, max: 500_000 }

/** The price limit of each directory: its parameter, its currency and the amounts that make sense. */
const PRICE_LIMIT: Readonly<
  Partial<Record<DirectoryId, { param: string; dollars: boolean; min: number; max: number }>>
> = {
  autos: { param: 'priceMax', dollars: true, min: 500, max: 200_000 },
  motos: { param: 'precioMaxUsd', dollars: true, min: 100, max: 100_000 },
  computadoras: { param: 'precioMaxUsd', dollars: true, min: 20, max: 10_000 },
  consolas: TECH_LIMIT,
  tablets: TECH_LIMIT,
  monitores: TECH_LIMIT,
  relojes: TECH_LIMIT,
  lectores: TECH_LIMIT,
  proyectores: TECH_LIMIT,
  cuatriciclos: { ...TECH_LIMIT, min: 5000, max: 6_000_000 },
  alquileres: { param: 'priceMax', dollars: false, min: 4000, max: 500_000 },
  ventas: { param: 'maxPrice', dollars: true, min: 10_000, max: 5_000_000 },
  terrenos: { param: 'preciomax', dollars: true, min: 1000, max: 10_000_000 },
  equipar: { param: 'precioMax', dollars: false, min: 200, max: 500_000 },
  cortadoras: { param: 'precioMaxUsd', dollars: true, min: 30, max: 50_000 },
  solar: { param: 'precioMaxUsd', dollars: true, min: 30, max: 50_000 },
}
/** What makes the number after "hasta" something else than money. */
const OTHER_UNIT = [
  '(?:gb|tb)(?: (?:de )?(?:ram|memoria|ssd|disco))?',
  'm2|metros|hectareas|has?|litros|kilos|kg|pulgadas|btu|cc|w|kwh?|anos|cuotas|personas',
].join('|')
/** Currency, amount, thousands, and then the currency, the kilometres or another unit. */
const UP_TO = new RegExp(
  `\\bhasta (?:(usd|u\\$s|us\\$|\\$) ?)?(\\d[\\d.]*) ?(mil\\b|k\\b)? ?(?:de )?` +
    `(?:(dolares|usd|pesos)\\b|(kms?|kilometros)\\b|(${OTHER_UNIT})\\b)?`
)
/** The mileage limit has the same name in the two directories that have one. */
const HAS_KM: ReadonlySet<DirectoryId> = new Set(['autos', 'motos'])
/** The first and the last year, where the directory filters by it. */
const YEAR_PARAMS: Readonly<Partial<Record<DirectoryId, readonly [string, string]>>> = {
  autos: ['yearMin', 'yearMax'],
  motos: ['anioDesde', 'anioHasta'],
}

/** The parameter of the department, where the directory has that filter. */
const DEPARTMENT_PARAM: Readonly<Partial<Record<DirectoryId, string>>> = {
  autos: 'department',
  motos: 'departamento',
  computadoras: 'departamento',
  consolas: 'departamento',
  tablets: 'departamento',
  monitores: 'departamento',
  relojes: 'departamento',
  lectores: 'departamento',
  proyectores: 'departamento',
  cuatriciclos: 'departamento',
  alquileres: 'department',
  ventas: 'department',
  terrenos: 'departamento',
  cortadoras: 'departamento',
}

/** Words that say what is wanted, not which one: the directory already is that. */
const SAID_BY_DIRECTORY: Readonly<Partial<Record<DirectoryId, ReadonlySet<string>>>> = {
  autos: new Set([...CAR_WORDS].filter(word => word !== '4x4')),
  computadoras: words('computadora computadoras pc pcs'),
  consolas: words('consola consolas nintendo play'),
  tablets: words('tablet tablets'),
  monitores: words('monitor monitores pc computadora pulgadas'),
  relojes: words('smartwatch smartwatches smart watch reloj relojes inteligente inteligentes'),
  lectores: words(
    'ereader ereaders ebook ebooks lector lectores libro libros electronico electronicos'
  ),
  proyectores: words('proyector proyectores'),
  cuatriciclos: words('cuatriciclo cuatriciclos cuatri cuatris cuadriciclo cuadriciclos atv atvs'),
  alquileres: words(
    'alquiler alquileres alquilar alquilo arriendo arrendamiento dormitorio dormitorios'
  ),
  ventas: words('vivienda viviendas dormitorio dormitorios'),
  terrenos: words('terreno terrenos lote lotes'),
  movilidad: words('monopatin monopatines electrico electricos'),
  bicicletas: words('bicicleta bicicletas bici bicis electrica electricas'),
  cortadoras: words('cortadora cortadoras cortacesped cortacespedes corta cesped pasto'),
  solar: words('solar solares fotovoltaico fotovoltaicos'),
  repuestos: words('repuesto repuestos autoparte autopartes'),
}
const SHOPPING_WORDS = words(`
  usado usada usados usadas nuevo nueva nuevos nuevas comprar compra venta ventas vender vendo precio
  precios barato barata baratos baratas cuanto sale salen vale valen cuesta cuestan costo mensual
  busco uruguay
`)
/** Before the name of a department, it is a street or a place: "bulevar Artigas", "Las Flores". */
const PLACE_PREFIX = words(`
  av avda avenida barrio bulevar bvar calle doctor el esquina general gral jose la las los parque playa
  plaza ruta villa y
`)
/** After it, too: "Colonia Nicolich", "San José de Carrasco", "Rivera y Soca", "Rivera 2500". */
const PLACE_SUFFIX =
  /^(?:nicolich|valdense|suiza|miguelete|wilson|orientales|grande|esquina|y|de carrasco|del|\d{3,4})\b/

/** Left at either end once the rest is gone: "casas en venta en pocitos" → "pocitos". */
const LINKING = words('a al con de del desde en hasta o para por un una y')

const YEAR_DIGITS = String.raw`19[89]\d|20[0-3]\d`
/** «2000 dólares» and «2000 km» are not a year. */
const NO_UNIT = String.raw`\b(?! (?:dolares|usd|pesos|kms?|kilometros)\b)`
const YEAR = new RegExp(String.raw`\b(?:${YEAR_DIGITS})${NO_UNIT}`)
const YEARS = new RegExp(
  String.raw`\b(?:desde |entre |del? )?(${YEAR_DIGITS})(?: ?- ?| (?:hasta|al?|y) )(${YEAR_DIGITS})${NO_UNIT}`
)
const YEAR_FROM = new RegExp(
  String.raw`\bdesde (${YEAR_DIGITS})${NO_UNIT}|\b(${YEAR_DIGITS}) en adelante\b`
)

/** The department a search names, unless it is part of the name of a street or of another place. */
function departmentIn(rest: readonly string[]) {
  for (const { name, words: parts } of DEPARTMENTS) {
    const at = rest.findIndex((_, i) => parts.every((part, j) => rest[i + j] === part))
    if (at < 0 || (at > 0 && PLACE_PREFIX.has(rest[at - 1]!))) continue
    if (PLACE_SUFFIX.test(rest.slice(at + parts.length).join(' '))) continue
    return { name, words: parts, at }
  }
  return null
}

/** The words of the query as parameters of one directory. */
function paramsFor(id: DirectoryId, q: string): Params {
  const params: Params = {}
  let left = ` ${q} `
  // Cut by position: one folded letter for each typed one, whatever it takes to write it.
  const plain = () =>
    Array.from(left, char => {
      const letter = fold(char)
      return letter.length === 1 ? letter : ' '
    }).join('')
  const take = (pattern: RegExp, found: Params) => {
    const match = pattern.exec(plain())
    if (!match || Object.keys(found).some(key => params[key])) return
    const chars = Array.from(left)
    chars.splice(match.index, match[0].length, ' ')
    left = chars.join('')
    Object.assign(params, found)
  }
  for (const [pattern, found] of RULES[id] ?? []) take(pattern, found)
  const text = plain()
  const [yearFrom, yearTo] = YEAR_PARAMS[id] ?? []
  // The Peugeot that is called 2008 has no year to read.
  const hasYear = yearFrom && yearTo && !/\bpeugeot\b/.test(text)
  if (hasYear) {
    const range = YEARS.exec(text)
    const from = YEAR_FROM.exec(text)
    if (range) take(YEARS, { [yearFrom]: range[1]!, [yearTo]: range[2]! })
    else if (from) take(YEAR_FROM, { [yearFrom]: (from[1] ?? from[2])! })
  }

  // "hasta 8 mil dólares". In the other currency the limit is left out: the list shows them all.
  const limit = PRICE_LIMIT[id]
  const upTo = UP_TO.exec(plain())
  if (upTo) {
    const [, sign, typed, thousands, currencyWord, km, otherUnit] = upTo
    const amount = Number(typed!.replaceAll('.', '')) * (thousands ? 1000 : 1)
    const currency = currencyWord ?? sign
    const dollars = currency ? currency !== 'pesos' && currency !== '$' : limit?.dollars
    // «auto hasta 2015» is a year; «auto hasta 2.000» and «moto hasta 2000» are a price.
    const year =
      yearTo &&
      !currency &&
      !thousands &&
      !km &&
      !otherUnit &&
      YEAR.test(typed!) &&
      (id === 'autos' || !typed!.endsWith('00'))
    const found: Params = {}
    if (year) found[yearTo] = typed!
    else if (km) {
      if (HAS_KM.has(id)) found.kmMax = String(amount)
    } else if (
      !otherUnit &&
      limit &&
      dollars === limit.dollars &&
      amount >= limit.min &&
      amount <= limit.max
    )
      found[limit.param] = String(amount)
    take(UP_TO, found)
  }

  const year = hasYear && !params[yearFrom] && !params[yearTo] && YEAR.exec(plain())?.[0]
  if (year) take(YEAR, { [yearFrom]: year, [yearTo]: year })

  const said = SAID_BY_DIRECTORY[id]
  const bare = (word: string) => fold(word).replace(/[^\p{L}\p{N}]+/gu, '')
  let rest = left
    .split(/\s+/)
    .filter(word => bare(word) && !said?.has(bare(word)) && !SHOPPING_WORDS.has(bare(word)))
  const department = DEPARTMENT_PARAM[id]
  const found = department && departmentIn(rest.map(bare))
  if (found) {
    params[department] = found.name
    rest = [...rest.slice(0, found.at), ...rest.slice(found.at + found.words.length)]
  }
  while (rest.length && LINKING.has(bare(rest[0]!))) rest = rest.slice(1)
  while (rest.length && LINKING.has(bare(rest.at(-1)!))) rest = rest.slice(0, -1)
  if (rest.length) params.q = rest.join(' ')
  return params
}

interface Signals {
  score: Record<DirectoryId, number>
  /** The directories whose kind of thing is named: with one, a brand alone names no other. */
  kinds: Set<DirectoryId>
  motoBrand?: string
  phoneBrand?: string
  groceries?: string
}

function readSignals(tokens: string[]): Signals {
  const score = Object.fromEntries(ORDER.map(id => [id, 0])) as Record<DirectoryId, number>
  const kinds = new Set<DirectoryId>()
  const out: Signals = { score, kinds }
  const otherDevice = tokens.some(t => NOT_PHONES.has(t))
  const motorolaLine = tokens.includes('moto') && tokens.some(t => MOTOROLA_LINE.test(t))

  // A word that names the kind of thing ("moto", "heladera", "alquiler") weighs more than a
  // brand, which several directories share: "samsung heladera" is a fridge, "honda moto" a bike.
  const KIND = 2
  const names = (id: DirectoryId, points = KIND) => {
    score[id] += points
    kinds.add(id)
  }
  const text = tokens.join(' ')
  const party = NOT_A_CAR.test(text)
  tokens.forEach((t, i) => {
    const pair = i + 1 < tokens.length ? `${t} ${tokens[i + 1]}` : ''
    if (pair && MOTO_BRAND_PAIRS[pair]) {
      score.motos += 2
      out.motoBrand ??= MOTO_BRAND_PAIRS[pair]
    }
    if (CAR_BRANDS.has(t) || (CAR_MODELS.has(t) && !party)) score.autos++
    if (CAR_WORDS.has(t)) names('autos')
    if (SHARED_BRANDS[t]) {
      score.autos++
      score.motos++
      out.motoBrand ??= SHARED_BRANDS[t]
    }
    if (MOTO_BRANDS[t]) {
      score.motos++
      out.motoBrand ??= MOTO_BRANDS[t]
    }
    if (MOTO_MODELS.has(t)) score.motos++
    if (t === 'moto' && motorolaLine) {
      score.celulares++
      out.phoneBrand ??= 'motorola'
    } else if (MOTO_WORDS.has(t)) names('motos')
    if (PHONE_BRANDS[t] && !otherDevice) {
      score.celulares++
      out.phoneBrand ??= PHONE_BRANDS[t]
    }
    if (PHONE_WORDS.has(t)) names('celulares')
    if (RENTAL_WORDS.has(t)) names('alquileres')
    if (EQUIPAR_WORDS.has(t)) names('equipar')
    if (COMPUTER_WORDS.has(t) || COMPUTER_MODEL.test(t)) names('computadoras')
    if (LAND_WORDS.has(t)) names('terrenos')
    if (MOBILITY_WORDS.has(t)) names('movilidad')
    if (MOWER_WORDS.has(t)) names('cortadoras')
    if (BICYCLE_WORDS.has(t)) names('bicicletas')
    if (SOLAR_WORDS.has(t)) names('solar')
    // Above a car brand and its model together: "paragolpes gol" is a part of a car.
    if (PART_WORDS.has(t)) names('repuestos', KIND + 1)
  })
  if (
    BARE_GPU.test(text) ||
    /\b(?:mini pc|all in one|placas? de video|placas? madre|memorias? ram|discos? (?:duro|solido)s?)\b/.test(
      text
    )
  )
    names('computadoras')
  if (tokens.includes('ram') && tokens.length === 1) names('computadoras')
  // «ps4 con juegos» is still a console.
  const extra = TECH_EXTRAS.test(text.replace(/ con .*$/, ''))
  for (const [name, id] of extra ? [] : TECH_NAMES)
    if (name.test(text)) names(id, id === 'monitores' && WITH_MONITOR.test(text) ? 1 : KIND)
  if (/\bcorta cesped\b/.test(text)) names('cortadoras')
  // A home "en venta" is not for rent; one that does not say which may be either.
  if (tokens.some(t => HOME_WORDS.has(t)) && !tokens.some(t => /^(?:alquil|arriend)/.test(t))) {
    if (tokens.some(t => SALE_WORDS.has(t))) {
      names('ventas')
      score.alquileres = 0
    } else if (score.alquileres > 0) names('ventas', 1)
  }

  // Words that only mean a car, a bike or a phone next to another word that already says so.
  if (
    tokens.some(t => DOUBTFUL_CAR.has(t)) &&
    (score.autos > 0 || tokens.length === 1 || YEAR.test(text))
  )
    score.autos++
  if (score.autos > 0 && tokens.some(t => WEAK_CAR.has(t))) score.autos++
  const weakMoto = tokens.find(t => WEAK_MOTO[t])
  if (weakMoto && score.motos > 0) {
    score.motos++
    out.motoBrand ??= WEAK_MOTO[weakMoto]
  }
  const weakPhone = tokens.find(t => WEAK_PHONE[t])
  if (
    weakPhone &&
    (score.celulares > 0 || tokens.some(t => t !== weakPhone && PHONE_MODEL.test(t)))
  ) {
    score.celulares++
    out.phoneBrand ??= WEAK_PHONE[weakPhone]
  }

  // Food only when nothing else claims the words: "cafetera" and "horno" are for the house.
  const groceries = Object.values(score).some(n => n > 0) ? null : groceryCategory(tokens)
  if (groceries) {
    score.super++
    out.groceries = groceries
  }
  return out
}

/**
 * `fromPath` without query and hash, as-is and without its first segment: `/en/motos-usadas-uruguay`
 * gives both `/en/motos-usadas-uruguay` and `/motos-usadas-uruguay`. A first segment that is not a
 * locale never leaves a directory path behind, so trying both needs no list of locales.
 */
function pathsOf(fromPath: string): string[] {
  const path = fromPath.split(/[?#]/)[0] ?? ''
  return [path, path.replace(/^\/[^/]+(?=\/)/, '')]
}

function familyOf(fromPath: string | undefined): DirectoryId | null {
  if (!fromPath) return null
  const [path = ''] = pathsOf(fromPath)
  for (const [re, id] of PATH_FAMILY) if (re.test(path)) return id
  return null
}

const paramsKey = (search: string) =>
  [...new URLSearchParams(search)]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join('&')

/** True when the link would only reload the page the search was opened on. */
function isHere(link: DirectoryLink, fromPath: string | undefined): boolean {
  if (!fromPath) return false
  const search = fromPath.split('#')[0]!.split('?')[1] ?? ''
  return pathsOf(fromPath).includes(link.path) && paramsKey(search) === paramsKey(link.search)
}

const searchOf = (params: Params): string => {
  const pairs = Object.entries(params).map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
  return pairs.length ? `?${pairs.join('&')}` : ''
}

function linkFor(id: DirectoryId, q: string, signals: Signals): DirectoryLink {
  const path = PATHS[id]
  const make = (kind: DirectoryLinkKind, search: string, brandLabel?: string): DirectoryLink => ({
    id,
    kind,
    path,
    search,
    to: path + search,
    q,
    ...(brandLabel ? { brandLabel } : {}),
  })
  if (id === 'motos') {
    const slug = signals.motoBrand
    // The model stays out: the reader sees every motorbike of the brand, with its filter set.
    const { q: _model, ...filters } = paramsFor(id, q)
    const search = searchOf(slug ? { marca: slug, ...filters } : filters)
    if (slug) return make('brand', search, TITLE_CASE(slug))
    return make(search ? 'query' : 'browse', search)
  }
  if (id === 'celulares') {
    const brand = signals.phoneBrand
    return brand
      ? make('brand', `?marca=${encodeURIComponent(brand)}`, PHONE_BRAND_LABEL[brand])
      : make('browse', '')
  }
  if (id === 'super') {
    const rubro = signals.groceries
    return rubro
      ? make('brand', `?rubro=${rubro}`, preciosCategoryLabel(rubro))
      : make('browse', '')
  }
  const search = searchOf(paramsFor(id, q))
  return make(search ? 'query' : 'browse', search)
}

/**
 * The query as it travels: trimmed, spaces collapsed, cut at 80 CODE POINTS. Cutting UTF-16 units
 * can split an emoji, and `encodeURIComponent` throws on the lone surrogate left behind (a crafted
 * `/buscar?q=` would then fail while the server renders it).
 */
export function directoryQuery(rawQuery: string): string {
  const q = rawQuery.trim().replace(/\s+/g, ' ')
  return Array.from(q).slice(0, DIRECTORY_Q_MAX).join('').trimEnd()
}

/**
 * The directories that can answer `rawQuery`, best first, and what chose them.
 * `fromPath` is the route the search was opened on, query string included (the palette passes
 * it; `/buscar` does not). A link that would only reload that same page is dropped.
 */
export function directorySearch(rawQuery: string, fromPath?: string): DirectorySearch {
  const q = directoryQuery(rawQuery).replace(HYPHENATED_CAR, withHyphen)
  if (!q) return { basis: 'none', links: [] }
  // Punctuation is not part of a model: "creta?" and "iphone,13" keep their signal.
  const signals = readSignals(tokenize(q.replace(/[^\p{L}\p{N}\s-]+/gu, ' ')))

  let basis: DirectoryBasis = 'query'
  const { score, kinds } = signals
  let ids = ORDER.filter(id => score[id] > 0 && (!kinds.size || kinds.has(id))).sort(
    (a, b) => score[b] - score[a] || ORDER.indexOf(a) - ORDER.indexOf(b)
  )
  if (!ids.length) {
    const family = familyOf(fromPath)
    if (!family) return { basis: 'none', links: [] }
    basis = 'page'
    ids = [family]
  }
  const links = ids.map(id => linkFor(id, q, signals)).filter(l => !isHere(l, fromPath))
  return links.length ? { basis, links } : { basis: 'none', links: [] }
}

/** Just the links of `directorySearch`. */
export function directorySearchLinks(rawQuery: string, fromPath?: string): DirectoryLink[] {
  return directorySearch(rawQuery, fromPath).links
}
