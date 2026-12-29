// The directories inside the site search: every search page (a directory with a filter set, at an
// address of its own) and every category of things for the house.
//
// WHY. The search indexed the directories and none of what they hold: "mini pc" found nothing and
// "minipc" proposed the minimum wage, with 154 mini PCs published (28/12/2026). The pages that come
// from the database (a car model, a brand, a shop) are not here: the server adds them from the
// sitemap (`utils/searchPlaces.ts`).
//
// PURE module. Spanish only, like the pages it lists.
import { EQUIPAR_CATEGORY_PAGES } from './equiparCategoryPages'
import { SEARCH_LANDINGS } from './searchLandings/all'
import { searchLandingDirectory } from './searchLandings/core'
import { makeDoc, type SearchDoc } from './siteNav'

/** What people add to any search of things for sale. One entry, so no word of it is a keyword. */
const FOR_SALE = 'comprar venta precio usado usada segunda mano barato'

/** Section and icon of each directory with search pages. */
const DIRECTORIES: Readonly<Record<string, { section: string; icon: string }>> = {
  '/computadoras-usadas-uruguay': { section: 'consumer', icon: 'mdi-laptop' },
  '/venta-viviendas-uruguay': { section: 'housing', icon: 'mdi-home-outline' },
  '/alquileres-uruguay': { section: 'housing', icon: 'mdi-home-city-outline' },
  '/terrenos-en-venta-uruguay': { section: 'housing', icon: 'mdi-terrain' },
  '/autos-usados-uruguay': { section: 'cars', icon: 'mdi-car-outline' },
  '/motos-usadas-uruguay': { section: 'cars', icon: 'mdi-motorbike' },
  '/celulares-uruguay': { section: 'consumer', icon: 'mdi-cellphone' },
  '/cortadoras-de-cesped-uruguay': { section: 'consumer', icon: 'mdi-mower' },
  '/cuatriciclos-uruguay': { section: 'cars', icon: 'mdi-atv' },
  '/consolas-uruguay': { section: 'consumer', icon: 'mdi-controller' },
  '/tablets-uruguay': { section: 'consumer', icon: 'mdi-tablet' },
  '/monitores-uruguay': { section: 'consumer', icon: 'mdi-monitor' },
  '/smartwatches-uruguay': { section: 'consumer', icon: 'mdi-watch' },
  '/lectores-de-libros-uruguay': {
    section: 'consumer',
    icon: 'mdi-book-open-page-variant-outline',
  },
}

/** Other names of a category: how people ask for it when it is not how the directory calls it. */
const EQUIPAR_ALIASES: Readonly<Record<string, readonly string[]>> = {
  heladera: ['refrigerador', 'frigobar', 'nevera'],
  colchon: ['colchones'],
  lavarropas: ['lavadora', 'lavasecarropas'],
  cocina: ['anafe', 'horno a gas', 'cocina a gas'],
  calefon: ['termotanque', 'calentador de agua', 'termofon'],
  tv: ['tele', 'smart tv', 'television', 'televisor'],
  'aire-acondicionado': ['split', 'aire', 'aire frio calor'],
  ropero: ['placard', 'armario', 'guardarropa'],
  'mesa-sillas': ['comedor', 'juego de comedor', 'mesa', 'sillas'],
  sofa: ['sillon', 'sillones', 'futon', 'sofa cama', 'living'],
  vajilla: ['platos'],
  pava: ['caldera', 'pava electrica', 'hervidor', 'jarra electrica'],
  mixer: ['licuadora', 'minipimer', 'batidora'],
  'horno-electrico': ['hornito', 'horno'],
  sabanas: ['sabana', 'ropa de cama'],
  almohada: ['almohadon', 'viscoelastica', 'viscoelastico', 'cojin'],
  acolchado: ['frazada', 'edredon', 'cobija'],
  plancha: ['plancha de ropa'],
  estufa: ['calefactor', 'calefaccion', 'estufa a lena', 'estufa electrica'],
  secarropas: ['secadora'],
  tacho: ['papelera', 'basurero'],
}

/** The path of the adverts of a category of things for the house. */
const equiparListingPath = (key: string) => `/equipar-casa-uruguay/productos/${key}`

export function listingDocs(): SearchDoc[] {
  const landings = SEARCH_LANDINGS.map(landing => {
    const { section, icon } = DIRECTORIES[searchLandingDirectory(landing.path)]!
    return makeDoc({
      id: `listing:${landing.path}`,
      type: 'listing',
      section,
      title: landing.name,
      description: landing.lead,
      icon,
      to: landing.path,
      keywords: [...(landing.keywords ?? []), FOR_SALE],
    })
  })
  const things = EQUIPAR_CATEGORY_PAGES.map(category =>
    makeDoc({
      id: `listing:equipar:${category.key}`,
      type: 'listing',
      section: 'consumer',
      title: `${category.label}: avisos y precios`,
      description: category.description,
      icon: 'mdi-sofa-outline',
      to: equiparListingPath(category.key),
      keywords: [category.plural, ...(EQUIPAR_ALIASES[category.key] ?? []), FOR_SALE],
    })
  )
  return [...landings, ...things]
}
