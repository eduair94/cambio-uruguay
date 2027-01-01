import { SITE_URL } from '~/utils/authorEntity'
import { type QuickViewModel, quickFacts } from '~/utils/directoryQuickView'
import type { ListingMark } from '~/utils/listingMarks'
import {
  NEGOCIO_OPENINGS,
  NEGOCIO_PRICE_KINDS,
  type NegocioCard,
  negocioAmount,
  negocioMapsUrl,
  negocioPath,
  negocioPhotoPath,
} from '~/utils/negocios'
import { OPINION_TOPICS } from '~/utils/negocioQuality'
import { type NegocioRubro, negocioServiceLabel } from '~/utils/negociosRubros'

const score = (entry: NegocioCard): string =>
  entry.rating
    ? `★ ${entry.rating.toLocaleString('es-UY', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`
    : 'Sin opiniones'
const opinions = ({ reviews = 0 }: NegocioCard): string =>
  `${reviews.toLocaleString('es-UY')} ${reviews === 1 ? 'opinión' : 'opiniones'} en Google Maps`

/** El que no cierra nunca también abre los sábados: con decir lo primero alcanza. */
export const negocioOpens = ({ opens = [] }: Pick<NegocioCard, 'opens'>): string[] =>
  opens.includes('24-horas') ? ['24-horas'] : opens

/** Un negocio en la vista rápida (docs/app/MODO_REPASO.md): donde un aviso pone el precio va su puntaje. */
export function negocioQuickView(rubro: NegocioRubro, entry: NegocioCard): QuickViewModel {
  const prices = (entry.prices ?? []).map(price =>
    [
      `${negocioServiceLabel(rubro, price.service)}:`,
      price.kind === 'desde' ? 'desde' : '',
      negocioAmount(price),
      NEGOCIO_PRICE_KINDS[price.kind],
    ]
      .filter(Boolean)
      .join(' ')
  )
  return {
    noun: 'business',
    title: entry.name,
    subtitle: entry.place,
    pictures: entry.photo ? [negocioPhotoPath(rubro, entry.id)] : [],
    credits: entry.photo ? [`Foto: ${entry.name} en Google Maps`] : [],
    price: score(entry),
    priceLabel: entry.rating ? opinions(entry) : undefined,
    notices: entry.closed
      ? [{ type: 'warning', text: 'Google Maps lo marca como cerrado por ahora.' }]
      : [],
    facts: quickFacts([
      ['Service oficial de', (entry.official ?? []).map(({ name }) => name).join(', ')],
      ['Precios que publica', prices.join(' · ')],
      ['Destacan', (entry.praise ?? []).map(key => OPINION_TOPICS[key]?.good).join(', ')],
      ['Se quejan', (entry.complaints ?? []).map(key => OPINION_TOPICS[key]?.bad).join(', ')],
      ['WhatsApp', entry.whatsapp && 'Tiene'],
      [
        'Abre',
        negocioOpens(entry)
          .map(key => NEGOCIO_OPENINGS[key])
          .join(', '),
      ],
      ['Dirección', entry.address],
      [
        'Servicios que dice tener',
        (entry.services ?? []).map(key => negocioServiceLabel(rubro, key)).join(', '),
      ],
    ]),
    detailTo: negocioPath(rubro, entry.id),
    externalHref: negocioMapsUrl(entry),
    externalLabel: 'Ver en Google Maps',
    noPhotoIcon: rubro.icon,
    noPhotoLabel: 'Sin fotos',
    downloadable: false,
  }
}

/** Lo que se guarda de un negocio al ocultarlo o guardarlo (utils/listingMarks.ts). */
export const negocioListingMark = (
  rubro: NegocioRubro,
  entry: NegocioCard
): Omit<ListingMark, 'at'> => ({
  key: entry.id,
  title: entry.name,
  price: score(entry),
  picture: entry.photo ? `${SITE_URL}${negocioPhotoPath(rubro, entry.id)}` : null,
  meta: entry.place,
})
