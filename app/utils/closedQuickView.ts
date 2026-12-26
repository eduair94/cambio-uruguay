import { closedDay, closedSinceLabel, closedStateLabel, type ClosedRubro } from './closedListings'
import { closedLinkWorks, closedNumberOfDays, type ClosedInfo } from './closedScope'
import { quickFacts, type QuickViewFact, type QuickViewModel } from './directoryQuickView'

/** Qué pasó, cuándo y cuánto estuvo publicado, como datos de una vista rápida. */
export const closedFacts = (
  closed: ClosedInfo,
  rubro: ClosedRubro,
  locale: string
): QuickViewFact[] =>
  quickFacts([
    ['Qué pasó', closedStateLabel({ state: closed.state, rubro })],
    [closedSinceLabel(closed).replace(/:$/, ''), closedDay(closed.since, locale)],
    ['Tiempo publicado', closedNumberOfDays(closed)],
  ])

/**
 * La vista rápida de un aviso que ya no se ofrece: la misma del directorio, con qué pasó adelante de
 * los datos. Sin comparables en vivo (serían los de hoy) ni enlace a un aviso que su portal borró.
 */
export function closedQuickView(
  view: QuickViewModel,
  closed: ClosedInfo,
  rubro: ClosedRubro,
  locale: string
): QuickViewModel {
  return {
    ...view,
    priceLabel: 'Pedía',
    comparables: null,
    externalHref: closedLinkWorks(closed) ? view.externalHref : null,
    facts: [...closedFacts(closed, rubro, locale), ...view.facts],
  }
}
