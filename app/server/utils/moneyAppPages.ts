// One page per money app: joins the verified listing (`utils/usefulAppsCatalog.ts`), the facts read
// on each issuer's official pages (`server/data/moneyAppFacts.json`) and what the site already has
// about the issuer. It lives on the server so the page asks for its own app and the browser does not
// download the other eighteen. PURE module: relative imports only, so vitest loads it as is.
// How the facts were read and how to refresh them: docs/app/PAGINAS_DE_APPS.md.

import raw from '../data/moneyAppFacts.json'
import { bankPageForBankId } from '../../utils/bankosPages'
import { BANKOS_BANK_BY_DEBIT_CARD } from '../../utils/bankos'
import { DEBIT_EXAMPLE_USD } from '../../utils/debitCardPages'
import { overcostOf, rankedCards } from '../../utils/debitCards'
import { formatUsd, type EntityLink } from '../../utils/entityPages'
import {
  cardGuidePath,
  debitCardPagePath,
  DEBIT_CARD_PAGE_SLUGS,
} from '../../utils/entityPageSlugs'
import { activeIncident } from '../../utils/issuerIncidents'
import type { MoneyAppCard, MoneyAppFacts, MoneyAppPagePayload } from '../../utils/moneyAppPage'
import { moneyAppPageBySlug, type MoneyAppPageRef } from '../../utils/moneyAppPageSlugs'
import { USEFUL_APPS } from '../../utils/usefulAppsCatalog'
import type { UsefulAppsStoresPayload } from '../../utils/usefulAppsStores'

/** Kept with the facts to check them against their page again; no reader needs them. */
const RESEARCH_ONLY = new Set(['quote', 'rendered', 'notFound'])

export const MONEY_APP_FACTS: readonly MoneyAppFacts[] = JSON.parse(
  JSON.stringify(raw, (key, value) => (RESEARCH_ONLY.has(key) ? undefined : value))
)

function cardOf(page: MoneyAppPageRef): MoneyAppCard | null {
  const cards = rankedCards()
  const card = cards.find(entry => entry.id === page.cardId)
  const path = page.cardId && debitCardPagePath(page.cardId)
  if (!card || !path) return null
  const extra = overcostOf(card, DEBIT_EXAMPLE_USD)
  return {
    name: card.name,
    path,
    rank: card.rank,
    of: cards.length,
    score: card.overall,
    abroad: `${extra.approximate ? '≈ ' : ''}${formatUsd(extra.usd)}`,
  }
}

function linksOf(page: MoneyAppPageRef): EntityLink[] {
  const incident = activeIncident(page.id)
  const links: EntityLink[] = []
  if (incident)
    links.push({ to: incident.notePath, label: `${incident.issuerName} hoy: qué funciona` })
  const slug = page.cardId && DEBIT_CARD_PAGE_SLUGS[page.cardId]
  // Nobody should ask today for a card whose issuer is in trouble.
  if (slug && !incident)
    links.push({ to: cardGuidePath(slug), label: `Cómo sacar la tarjeta de ${page.name}` })
  const discounts = bankPageForBankId(BANKOS_BANK_BY_DEBIT_CARD[page.cardId ?? ''] ?? '')
  if (discounts) {
    links.push({
      to: `/descuentos-con-tarjeta-uruguay/${discounts.slug}`,
      label: `Descuentos con ${page.name}`,
    })
  }
  if (page.group === 'banco') links.push({ to: '/mejores-bancos-uruguay', label: 'Mejores bancos' })
  if (page.group === 'credito')
    links.push({ to: '/prestamos-uruguay', label: 'Comparar préstamos' })
  if (page.group === 'pagos') {
    links.push({ to: '/pagar-cuentas-con-tarjeta', label: 'Pagar cuentas con tarjeta' })
  }
  return links
}

/** Everything the page shows, or `undefined` for a slug without a page. */
export function moneyAppPagePayload(
  slug: string,
  stores: UsefulAppsStoresPayload | null
): MoneyAppPagePayload | undefined {
  const page = moneyAppPageBySlug(slug)
  const app = page && USEFUL_APPS.find(entry => entry.id === page.id)
  const facts = page && MONEY_APP_FACTS.find(entry => entry.id === page.id)
  if (!page || !app || !facts) return undefined
  return {
    page,
    app,
    facts,
    stores: stores?.apps[page.id] ?? null,
    storesReadAt: stores?.capturedAt ?? null,
    card: cardOf(page),
    links: linksOf(page),
  }
}
