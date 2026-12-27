import {
  COMPUTER_CONDITION_LABEL,
  COMPUTER_KIND_ICON,
  COMPUTER_KIND_LABEL,
  COMPUTER_SOURCE_LABEL,
  computerFaultsLine,
  computerGpuLabel,
  computerIdentityLine,
  computerIncludesText,
  computerOpportunityLine,
  computerPerformanceText,
  computerPlace,
  computerPriceLine,
  computerRamLabel,
  computerScreenLabel,
  computerStorageLabel,
  computerValuationLines,
  computerVerdictLabel,
} from '~/utils/computadoras'
import { computerComparablesSource } from '~/utils/computerComparables'
import { computerPowerText, computerServerText } from '~/utils/computerServer'
import type { ComputerPublicListing } from '~/utils/computadorasPublic'
import {
  cardPriceOf,
  quickFacts,
  type QuickViewModel,
  type QuickViewNotice,
} from '~/utils/directoryQuickView'
import type { ListingMark } from '~/utils/listingMarks'

/**
 * Una computadora o una pieza en la vista rápida de /computadoras-usadas-uruguay y de sus
 * oportunidades (docs/app/MODO_REPASO.md): lo de la tarjeta con nombre en cada dato. Lo que pide
 * frente a su referencia va en la línea de comparación (la oportunidad, o el veredicto) y lo que
 * suman sus piezas, al pie del precio. La página es sólo en español, como la tarjeta.
 */
export function computerQuickView(
  computer: ComputerPublicListing,
  detailTo: string
): QuickViewModel {
  const price = computerPriceLine(computer)
  const deal = computerOpportunityLine(computer.opportunity ?? null)
  return {
    title: computer.title,
    subtitle: computerIdentityLine(computer) ?? '',
    pictures: computer.image ? [computer.image] : [],
    price: price.main,
    cardPrice: cardPriceOf(computer),
    priceNote:
      [price.usd, ...computerValuationLines(computer).map(line => line.text)]
        .filter(Boolean)
        .join(' · ') || null,
    compare: deal ? `${deal.text} (${deal.tier}).` : computerVerdictLabel(computer),
    comparables: computerComparablesSource(computer),
    notices: computerNotices(computer),
    facts: quickFacts([
      ['Tipo', COMPUTER_KIND_LABEL[computer.kind] ?? computer.kind],
      ['Marca', computer.brand],
      ['Estado', computer.condition && COMPUTER_CONDITION_LABEL[computer.condition]],
      ['Procesador', computer.cpu?.label],
      ['Placa de video', computerGpuLabel(computer)],
      ['Memoria', computerRamLabel(computer)],
      ['Disco', computerStorageLabel(computer.storage)],
      ['Pantalla', computerScreenLabel(computer.screenInches)],
      ['Rendimiento estimado', computerPerformanceText(computer)],
      ['Como servidor', computerServerText(computer)],
      ['Prendida 24 horas', computerPowerText(computer)],
      ['Fuente', computer.psuWatts && `${computer.psuWatts} W`],
      ['Además', computerIncludesText(computer.includes)],
      ['Dónde', computerPlace(computer)],
    ]),
    detailTo,
    externalHref: computer.url || null,
    externalLabel: `Ver en ${COMPUTER_SOURCE_LABEL[computer.source]}`,
    noPhotoIcon: COMPUTER_KIND_ICON[computer.kind] ?? 'mdi-laptop',
  }
}

/** Lo que el propio aviso declara (una falla) y lo que dedujimos (la moneda) van arriba. */
function computerNotices(computer: ComputerPublicListing): QuickViewNotice[] {
  const out: QuickViewNotice[] = []
  const faults = computerFaultsLine(computer.faults ?? [])
  if (faults) out.push({ type: 'warning', text: faults })
  if (computer.currencyInferred)
    out.push({
      type: 'info',
      text: 'El aviso dice pesos, pero el precio sólo cierra en dólares: lo leímos en dólares.',
    })
  return out
}

/** Lo que se guarda de un aviso al ocultarlo o guardarlo (utils/listingMarks.ts). */
export function computerListingMark(computer: ComputerPublicListing): Omit<ListingMark, 'at'> {
  return {
    key: computer.slug,
    title: computer.title,
    price: computerPriceLine(computer).main,
    picture: computer.image,
    meta: [COMPUTER_KIND_LABEL[computer.kind], computer.cpu?.label].filter(Boolean).join(' · '),
  }
}
