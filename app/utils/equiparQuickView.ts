import { equiparFichaStrip } from '~/utils/equiparFicha'
import {
  EQUIPAR_CURRENCY_INFERRED_NOTE,
  EQUIPAR_PRICE_FLAGS,
  EQUIPAR_SOURCE_LABELS,
  equiparMoneyNbsp,
  equiparProductoPrecio,
  type EquiparProductoPublic,
} from '~/utils/equiparProductos'
import { cardPriceOf, quickFacts, type QuickViewModel } from '~/utils/directoryQuickView'
import type { ListingMark } from '~/utils/listingMarks'
import { monopatinSpecExtras, movilidadSpecChips } from '~/utils/monopatinFicha'

/**
 * Un aviso del directorio de equipar la casa, monopatines o bicicletas en la vista rápida
 * (components/equipar/Directorio.vue, docs/app/MODO_REPASO.md). No hay ficha propia: el aviso se
 * compra donde se publicó, así que el botón principal lleva al aviso original, como el título de
 * la tarjeta. Las tres páginas son sólo en español.
 */
export function equiparQuickView(producto: EquiparProductoPublic): QuickViewModel {
  const source = equiparSourceLine(producto)
  return {
    title: producto.title,
    subtitle: [producto.variantLabel, producto.brand].filter(Boolean).join(' · '),
    pictures: producto.image ? [producto.image] : [],
    price: equiparProductoPrecio(producto),
    cardPrice: cardPriceOf(producto),
    priceNote: equiparPriceNote(producto),
    facts: quickFacts([
      ['Estado', producto.condition === 'used' ? 'Usado' : 'Nuevo'],
      ['Categoría', producto.categoryLabel],
      ...equiparSpecFacts(producto),
      ['Envío', producto.freeShipping === true && 'Gratis'],
      ['Dónde', producto.location],
      ['Vende', source],
      ['Visto el', equiparSeenDate(producto.lastSeen)],
    ]),
    detailTo: null,
    externalHref: producto.url,
    externalLabel: `Ver en ${EQUIPAR_SOURCE_LABELS[producto.source]}`,
    externalIcon: 'always',
    noPhotoIcon: equiparCategoryIcon(producto.category),
    // Fotos de tiendas, de Mercado Libre y de Facebook: se miran, no se descargan desde acá.
    downloadable: false,
  }
}

/** «Juan Pérez · Mercado Libre»; Facebook no da el vendedor y su nombre ya es la fuente. */
export function equiparSourceLine(producto: EquiparProductoPublic): string {
  const label = EQUIPAR_SOURCE_LABELS[producto.source]
  return producto.source === 'store' || producto.sellerName === label
    ? producto.sellerName
    : `${producto.sellerName} · ${label}`
}

function equiparPriceNote(producto: EquiparProductoPublic): string | null {
  const parts: string[] = []
  if (producto.priceFlag) parts.push(EQUIPAR_PRICE_FLAGS[producto.priceFlag].note)
  if (producto.currency === 'USD') parts.push(`≈ ${equiparMoneyNbsp(producto.priceUyu)}`)
  if (producto.currencyInferred) parts.push(EQUIPAR_CURRENCY_INFERRED_NOTE)
  if (producto.listPrice && producto.listPrice > producto.price)
    parts.push(
      `Antes ${equiparProductoPrecio({ price: producto.listPrice, currency: producto.currency })}`
    )
  if (producto.uyuPerKm) parts.push(`${equiparMoneyNbsp(producto.uyuPerKm)} por km de autonomía`)
  return parts.join(' · ') || null
}

/** La ficha técnica declarada: la de monopatines y bicis, o la de heladeras, lavarropas, TV y aires. */
function equiparSpecFacts(producto: EquiparProductoPublic): [string, string][] {
  if (producto.specs) {
    const rows: [string, string][] = movilidadSpecChips(producto.specs, producto.category).map(
      chip => [chip.title, chip.label]
    )
    const extras = monopatinSpecExtras(producto.specs, producto.category)
    if (extras.length) rows.push(['Además', extras.join(' · ')])
    return rows
  }
  if (producto.ficha) {
    const strip = equiparFichaStrip(producto.ficha, producto.category)
    const all = [...strip.main, ...strip.extra]
    return all.length ? [['Ficha técnica', all.join(' · ')]] : []
  }
  return []
}

/** `YYYY-MM-DD` leído a mediodía UTC, para que la medianoche no lo atrase un día en Montevideo. */
export function equiparSeenDate(lastSeen: string): string {
  const time = Date.parse(`${lastSeen}T12:00:00Z`)
  if (Number.isNaN(time)) return lastSeen
  return new Date(time).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'numeric',
    timeZone: 'America/Montevideo',
  })
}

/** El ícono de un aviso sin foto, por el ambiente de la casa donde va (o el vehículo). */
export function equiparCategoryIcon(category: string): string {
  if (
    /heladera|cocina|microondas|olla|sarten|cuchillo|cubiertos|vajilla|vasos|tabla|escurridor|pava|mixer|tostadora|cafetera|horno/.test(
      category
    )
  )
    return 'mdi-silverware-fork-knife'
  if (/colchon|sommier|sabanas|almohada|acolchado|ropero/.test(category)) return 'mdi-bed-outline'
  if (/calefon|toallas|cortina/.test(category)) return 'mdi-shower'
  if (/lavarropas|secarropas|limpieza|tacho|plancha|aspiradora/.test(category))
    return 'mdi-washing-machine'
  // Las dos categorías de /monopatines-electricos-uruguay y /bicicletas-electricas-uruguay, que
  // comparten esta tarjeta: sin esto un aviso sin foto caía en el sillón de equipar la casa.
  if (/monopatin/.test(category)) return 'mdi-scooter-electric'
  if (/bicicleta/.test(category)) return 'mdi-bicycle-electric'
  return 'mdi-sofa-outline'
}

/**
 * Lo que se guarda de un aviso al ocultarlo o guardarlo (utils/listingMarks.ts). Sin ficha propia,
 * la fila guardada lleva al aviso original.
 */
export function equiparListingMark(producto: EquiparProductoPublic): Omit<ListingMark, 'at'> {
  return {
    key: producto.listingId,
    title: producto.title,
    price: equiparProductoPrecio(producto),
    picture: producto.image,
    meta: [producto.variantLabel, producto.brand].filter(Boolean).join(' · '),
    href: producto.url,
  }
}
