// Lo que /precios-dentista-uruguay sabe de cada clínica, sumado a su ficha del directorio: los precios que
// se cargaron a mano y el tratamiento de cada precio, que es lo que permite comparar una prótesis completa
// con otra completa y no con una parcial.
//
// Módulo puro, sólo del servidor.
import { dentalLivePrices, dentalTreatmentOf } from './dentalLive'
import {
  type DentalCheck,
  type DentalClinicRow,
  DENTAL_TREATMENTS,
  dentalClinicRows,
  dentalTreatment,
} from './dentalPrices'
import type { NegocioEntry, NegocioPrice, NegociosSnapshot } from './negocios'
import { siteId } from './siteId'

/** El sitio de las que no lo enlazan en Google Maps, por el id de su ficha. */
const PLACES: Readonly<Record<string, string>> = {
  ChIJT_rjeGH3n5URZy4Zum9eQOU: 'centroodontologicolastoscas.com',
}
const MONTHLY = 'por mes'
const isWhole = (kind: string) => kind === 'precio' || kind === 'desde'
const SERVICES = [...new Set(DENTAL_TREATMENTS.map(({ service }) => service))]

const priceOf = (row: DentalClinicRow): NegocioPrice => ({
  service: row.service,
  treatment: row.key,
  label: row.treatment,
  amount: row.amount,
  currency: row.currency,
  kind:
    row.kind === 'por-maxilar' || row.kind === 'por-sesion'
      ? 'parte'
      : row.unit === MONTHLY && isWhole(row.kind)
        ? 'mensual'
        : row.kind,
  quote: row.note ?? '',
  url: row.url,
  seenAt: row.seenAt,
})

/** Cada precio leído, con el tratamiento que nombra. Una cuota sólo es el precio de lo que se paga por mes. */
function known(price: NegocioPrice): NegocioPrice {
  const treatment = dentalTreatmentOf(price)
  const monthly = dentalTreatment(treatment)?.unit === MONTHLY
  return { ...price, treatment: (price.kind === 'mensual') === monthly ? treatment : null }
}

export function withDentalPrices(
  snapshot: NegociosSnapshot,
  checks: readonly DentalCheck[],
  today: string
): NegociosSnapshot {
  const live = dentalLivePrices(snapshot.entries)
  const { regular, promos } = dentalClinicRows(today, { live, checks: [...checks] })
  const byHand = new Map<string, DentalClinicRow[]>()
  // Con ficha, el directorio leyó ese mismo precio.
  for (const row of [...regular, ...promos].filter(({ ficha }) => !ficha))
    byHand.set(row.host, [...(byHand.get(row.host) ?? []), row])
  const branches = new Map<string, number>()
  for (const { website } of snapshot.entries)
    if (website) branches.set(siteId(website), (branches.get(siteId(website)) ?? 0) + 1)
  const rowsOf = ({ placeId, website, instagram, address }: NegocioEntry) => {
    const rows =
      [PLACES[placeId], ...[website, instagram].map(url => url && siteId(url))]
        .map(site => byHand.get(site ?? ''))
        .find(Boolean) ?? []
    // La promoción de una cadena vale en las sucursales que nombra la fila: se reconocen por el número de puerta.
    const isBranch = !!website && branches.get(siteId(website))! > 1
    const doors: string[] = address?.match(/\b\d{3,}\b/g) ?? []
    return rows.filter(
      row =>
        !isBranch ||
        row.kind !== 'promo' ||
        doors.some(door => row.address.split(/\D+/).includes(door))
    )
  }
  return {
    ...snapshot,
    entries: snapshot.entries.map(entry => {
      const rows = rowsOf(entry)
      if (!rows.length && !entry.prices.length) return entry
      const own = entry.prices
        .map(known)
        .filter(price => !rows.some(row => row.key === price.treatment && isWhole(row.kind)))
      const prices = [...own, ...rows.map(priceOf)].sort(
        (a, b) => SERVICES.indexOf(a.service) - SERVICES.indexOf(b.service)
      )
      return { ...entry, prices }
    }),
  }
}
