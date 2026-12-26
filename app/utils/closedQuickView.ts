import { closedDay, closedSinceLabel, closedStateLabel, type ClosedRubro } from './closedListings'
import { closedLinkWorks, closedNumberOfDays, type ClosedInfo } from './closedScope'
import { quickFacts, type QuickViewModel } from './directoryQuickView'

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
    facts: [
      ...quickFacts([
        ['Qué pasó', closedStateLabel({ state: closed.state, rubro })],
        [closedSinceLabel(closed).replace(/:$/, ''), closedDay(closed.since, locale)],
        ['Tiempo publicado', closedNumberOfDays(closed)],
      ]),
      ...view.facts,
    ],
  }
}
