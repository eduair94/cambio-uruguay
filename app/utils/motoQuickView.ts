import {
  cardPriceOf,
  quickFacts,
  type QuickViewModel,
  type QuickViewNotice,
} from '~/utils/directoryQuickView'
import type { ListingMark } from '~/utils/listingMarks'
import {
  MOTO_COLOR_LABEL,
  MOTO_FUEL_LABEL,
  MOTO_RISK_GUIDE,
  MOTO_TYPE_LABEL,
  motoDisplacementText,
  motoKmLabel,
  motoLongDate,
  motoMoney,
  motoName,
  motoPlace,
  motoSafePermalink,
  motoSellerTitle,
  motoUsd,
} from '~/utils/motos'
import type { MotoPublicListing } from '~/utils/motosPublic'

/**
 * Una moto en la vista rápida de /motos-usadas-uruguay (docs/app/MODO_REPASO.md): lo de la tarjeta
 * con nombre en cada dato, la galería que ya trae la lista (hasta 8 fotos) y lo que el vendedor
 * declara arriba del precio, con sus palabras. La página es sólo en español, como la tarjeta.
 */
export function motoQuickView(moto: MotoPublicListing, detailTo: string): QuickViewModel {
  const gallery = moto.pictures?.length ? moto.pictures : moto.picture ? [moto.picture] : []
  const sellerTitle = motoSellerTitle(moto)
  const specs = moto.specs
  return {
    title: motoName(moto),
    subtitle: sellerTitle ? `«${sellerTitle}»` : '',
    pictures: gallery,
    price: motoMoney(moto.price, moto.currency),
    cardPrice: cardPriceOf(moto),
    priceNote: motoPriceNote(moto),
    notices: motoNotices(moto),
    facts: quickFacts([
      ['Año', moto.year],
      ['Kilómetros', motoKmLabel(moto.km)],
      ['Cilindrada', motoDisplacementText(moto)],
      ['Tipo', moto.type && MOTO_TYPE_LABEL[moto.type]],
      ['Motor', moto.fuel && MOTO_FUEL_LABEL[moto.fuel]],
      ['Caja', specs?.transmission],
      ['Frenos', specs?.brakes],
      ['Color', moto.color && (MOTO_COLOR_LABEL[moto.color] ?? moto.color)],
      ['Único dueño', specs?.uniqueOwner && 'Sí'],
      ['Dónde', motoPlace(moto)],
    ]),
    detailTo,
    externalHref: motoSafePermalink(moto.permalink) || null,
    externalLabel: `Ver en ${moto.sourceName}`,
    noPhotoIcon: 'mdi-motorbike',
  }
}

function motoPriceNote(moto: MotoPublicListing): string {
  if (moto.priceDrop)
    return `Bajó de ${motoMoney(moto.priceDrop.from, moto.priceDrop.currency)} el ${motoLongDate(moto.priceDrop.since)}`
  if (moto.priceConverted) return `≈ ${motoUsd(moto.priceUsd)} a la cotización del día`
  return `Precio pedido en el aviso · visto por primera vez el ${motoLongDate(moto.firstSeen)}`
}

/** Lo que el propio aviso declara va arriba del precio: es lo primero que hay que saber. */
function motoNotices(moto: MotoPublicListing): QuickViewNotice[] {
  const out: QuickViewNotice[] = []
  const declared = [
    ...new Set((moto.risks ?? []).map(risk => MOTO_RISK_GUIDE[risk.category].label)),
  ]
  if (declared.length)
    out.push({
      type: 'warning',
      text: `El vendedor declara: ${declared.join(', ').toLowerCase()}.`,
    })
  if (moto.currencyInferred)
    out.push({ type: 'info', text: 'El aviso no dice la moneda: la dedujimos.' })
  return out
}

/** Lo que se guarda de un aviso al ocultarlo o guardarlo (utils/listingMarks.ts). */
export function motoListingMark(moto: MotoPublicListing): Omit<ListingMark, 'at'> {
  return {
    key: moto.key,
    title: motoName(moto),
    price: motoMoney(moto.price, moto.currency),
    picture: moto.picture,
    meta: [String(moto.year), motoKmLabel(moto.km)].join(' · '),
  }
}
