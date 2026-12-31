import { SITE_URL } from '~/utils/authorEntity'
import { type QuickViewModel, type QuickViewNotice, quickFacts } from '~/utils/directoryQuickView'
import type { ListingMark } from '~/utils/listingMarks'
import { isSeasonal, type PremiseCard, premisePrice, roughCount } from '~/utils/negocioLocales'
import { roughDollars, roughPesos, rubroOfKey } from '~/utils/negocioNichos'
import type { PropertyPhotoRef } from '~/utils/photoViewer'

/** Los que están en alquiler tienen ficha propia; los que están en venta, sólo su aviso. */
export const premisePath = ({ key }: Pick<PremiseCard, 'key'>): string | null =>
  key ? `/alquileres/${key}` : null

const PORTALS: Record<string, string> = {
  'infocasas.com.uy': 'InfoCasas',
  'casasweb.com': 'Casasweb',
  'mercadolibre.com.uy': 'Mercado Libre',
}
const portalOf = (url = ''): string | undefined =>
  Object.entries(PORTALS).find(([host]) => url.includes(host))?.[1]

export const premisePlace = ({ zoneName, department }: PremiseCard): string =>
  zoneName === department ? zoneName : `${zoneName}, ${department}`

/** Menos que esto no se nota: la cuenta se equivoca más. */
const NOTABLE = 10
const KITCHENS = { hecha: 'Ya fue de comida o tiene la cocina', apta: 'El aviso dice que sirve' }

/**
 * Un local en la vista rápida (docs/app/MODO_REPASO.md): qué cerraría mejor ahí y qué hay alrededor. Las cuentas de cada tipo
 * de comida van abajo (components/negocioLocales/Accounts.vue).
 */
export function premiseQuickView(
  premise: PremiseCard,
  { photos, detailTo }: { photos: readonly PropertyPhotoRef[]; detailTo: string | null }
): QuickViewModel {
  const { op, m2, against, around, food, kitchen, keyMoney, image, url } = premise
  const best = premise.options[0]!
  const buying = op === 'venta'
  const portal = portalOf(url)
  const notices: (QuickViewNotice | false | undefined)[] = [
    keyMoney && { type: 'warning', text: 'Piden una llave además del alquiler.' },
    isSeasonal(premise) && {
      type: 'warning',
      text: 'Vive del verano: preguntá cuánto vende en invierno.',
    },
    against >= NOTABLE && {
      type: 'info',
      text: `Pide ${against} % más que lo habitual en la zona.`,
    },
  ]
  return {
    title: premise.name,
    subtitle: `${m2} m² · ${premisePlace(premise)}`,
    pictures: photos.length ? photos.map(photo => photo.url) : image ? [image] : [],
    credits: photos.length
      ? photos.map(({ sourceName }) => `Foto: ${sourceName}`)
      : portal && [`Foto: ${portal}`],
    price: premisePrice(premise),
    priceLabel: buying ? undefined : 'por mes',
    compare: against <= -NOTABLE ? `Pide ${-against} % menos que lo habitual en la zona.` : null,
    notices: notices.filter(notice => !!notice),
    // Las tres primeras son las de la carta.
    facts: quickFacts([
      // El primero de los que pidió el lector: con filtros o con otro orden no es siempre el que mejor cierra.
      ['Qué abrir', rubroOfKey(best.rubro).title],
      ['Te quedaría', `${roughPesos(best.takesUyu)} por mes`],
      [
        buying ? 'Cubrirían los costos, alquilando' : 'Cubrirían los costos',
        `${best.chance} de cada 100`,
      ],
      [buying ? 'Hay que poner, con el local' : 'Hay que poner', roughDollars(best.totalUsd)],
      ['Cocina', kitchen && KITCHENS[kitchen]],
      ['Vecinos a 1 km', roughCount(around.people)],
      [
        'Toman un ómnibus a 400 m',
        around.boardings !== null && `${roughCount(around.boardings)} por día`,
      ],
      ['Locales de comida a 300 m', food],
      ['Comercios y servicios a 400 m', around.shops],
      ['Oficinas, bancos y salud a 500 m', around.offices],
    ]),
    detailTo,
    externalHref: detailTo ? null : (url ?? null),
    externalLabel: portal ? `Ver en ${portal}` : 'Ver el aviso',
    noPhotoIcon: 'mdi-storefront-outline',
    noPhotoLabel: 'Sin fotos',
    // Las fotos son del portal que publicó el aviso.
    downloadable: false,
  }
}

/** Lo que se guarda de un local al ocultarlo o guardarlo (utils/listingMarks.ts). */
export function premiseListingMark(premise: PremiseCard): Omit<ListingMark, 'at'> {
  const path = premisePath(premise)
  return {
    key: premise.id,
    title: premise.name,
    price: premisePrice(premise),
    picture: premise.image,
    meta: `${rubroOfKey(premise.options[0]!.rubro).title} · ${premise.m2} m² · ${premisePlace(premise)}`,
    href: path ? `${SITE_URL}${path}` : premise.url,
  }
}
