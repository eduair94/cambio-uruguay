// One page per money app (/apps-economia-uruguay/<slug>): the maps agree with the catalogues, every page
// is complete, and an issuer with an open incident never reads as one that works.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { MONEY_APP_FACTS, moneyAppPagePayload } from '../../server/utils/moneyAppPages'
import { BANKOS_BANK_PAGES } from '../../utils/bankosPages'
import { contentPageIssues } from '../../utils/contentPage'
import { getDebitCard } from '../../utils/debitCards'
import { DEBIT_CARD_PAGE_SLUGS } from '../../utils/entityPageSlugs'
import { activeIncident, ISSUER_INCIDENTS } from '../../utils/issuerIncidents'
import { moneyAppPageMeta, siblingApps, supportHref, supportRows } from '../../utils/moneyAppPage'
import {
  MONEY_APP_PAGES,
  moneyAppPageForDirectory,
  moneyAppPagePath,
} from '../../utils/moneyAppPageSlugs'
import { MONEY_APPS } from '../../utils/moneyApps'
import { REDDIT_ENTITIES } from '../../utils/redditSentiment'
import { USEFUL_APPS } from '../../utils/usefulAppsCatalog'

const PAGES = join(__dirname, '..', '..', 'pages')
/** The pages whose last part is an entry of a map, and the entries it has. */
const SLUGS_OF: Record<string, readonly string[]> = {
  'apps-economia-uruguay': MONEY_APP_PAGES.map(page => page.slug),
  'como-sacar-tarjeta': Object.values(DEBIT_CARD_PAGE_SLUGS),
  'descuentos-con-tarjeta-uruguay': BANKOS_BANK_PAGES.map(page => page.slug),
  actualidad: ISSUER_INCIDENTS.map(incident => incident.notePath.replace('/actualidad/', '')),
}
const channel = (type: 'phone' | 'whatsapp' | 'email' | 'web', value: string) => ({
  type,
  value,
  label: 'x',
  url: 'https://oficial.example',
})

describe('money app pages: the map', () => {
  it('has one address per app and points at catalogues that exist', () => {
    expect(new Set(MONEY_APP_PAGES.map(page => page.slug)).size).toBe(MONEY_APP_PAGES.length)
    for (const page of MONEY_APP_PAGES) {
      expect(page.slug, page.id).toMatch(/^[a-z0-9-]+$/)
      expect(
        USEFUL_APPS.some(app => app.id === page.id),
        page.id
      ).toBe(true)
      if (page.directoryId)
        expect(
          MONEY_APPS.some(app => app.id === page.directoryId),
          page.id
        ).toBe(true)
      if (page.cardId) expect(getDebitCard(page.cardId), page.id).toBeDefined()
      if (page.redditId)
        expect(
          REDDIT_ENTITIES.some(entity => entity.id === page.redditId),
          page.id
        ).toBe(true)
    }
  })

  it('has facts for every app and no facts without a page', () => {
    expect(MONEY_APP_FACTS.map(facts => facts.id).sort()).toEqual(
      MONEY_APP_PAGES.map(page => page.id).sort()
    )
  })

  it('links the directory card of an app, and nothing for one without a page', () => {
    expect(moneyAppPageForDirectory('oca-app')).toBe('/apps-economia-uruguay/oca')
    expect(moneyAppPageForDirectory('no-existe')).toBeUndefined()
    expect(moneyAppPagePayload('no-existe', null)).toBeUndefined()
  })
})

describe.each(MONEY_APP_PAGES.map(page => [page.slug, page] as const))('%s', (slug, page) => {
  const payload = moneyAppPagePayload(slug, null)!
  const meta = moneyAppPageMeta(payload)

  it('is a complete page', () => {
    expect(contentPageIssues(meta)).toEqual([])
    expect(meta.path).toBe(moneyAppPagePath(slug))
    expect(payload.facts.support.length).toBeGreaterThan(0)
  })

  it('sends no research notes to the browser', () => {
    expect(JSON.stringify(payload)).not.toMatch(/"(quote|rendered|notFound)":/)
  })

  it('links pages that exist', () => {
    for (const { to } of meta.related) {
      const rel = to.slice(1)
      const [family, slug] = [
        rel.slice(0, rel.lastIndexOf('/')),
        rel.slice(rel.lastIndexOf('/') + 1),
      ]
      const known = SLUGS_OF[family]
      expect(
        known
          ? known.includes(slug)
          : existsSync(join(PAGES, `${rel}.vue`)) || existsSync(join(PAGES, rel, 'index.vue')),
        to
      ).toBe(true)
    }
  })

  it('says what works today while there is an incident', () => {
    const incident = activeIncident(page.id)
    if (incident) {
      expect(meta.title).toContain('qué funciona hoy')
      expect(meta.description.toLowerCase()).toContain(incident.short.toLowerCase())
    } else expect(meta.title).not.toContain('qué funciona hoy')
  })
})

it('an app with an incident is the last of the ones it is compared with', () => {
  const down = MONEY_APP_PAGES.filter(page => activeIncident(page.id))
  for (const page of down) {
    const other = MONEY_APP_PAGES.find(entry => entry.group === page.group && entry.id !== page.id)
    if (other) expect(siblingApps(other, 99).at(-1)?.to).toBe(moneyAppPagePath(page.slug))
  }
})

describe('an app whose account is another issuer’s', () => {
  const payload = moneyAppPagePayload('miredpagos', null)!
  const meta = moneyAppPageMeta(payload)

  it('takes on its incident, by name and without claiming the app is down', () => {
    const incident = activeIncident('miredpagos')
    if (!incident) return expect(meta.lead).toBe(payload.app.summary)
    expect(incident.issuerId).toBe('midinero')
    expect(meta.lead).toContain('cuenta de MiDinero')
    expect(meta.lead).toContain('puede no dejarte entrar')
  })
})

it.each(MONEY_APP_PAGES.filter(page => activeIncident(page.id)).map(page => page.slug))(
  '%s: with an incident nothing invites to start using it',
  slug => {
    const payload = moneyAppPagePayload(slug, null)!
    const meta = moneyAppPageMeta(payload)
    expect(meta.lead).not.toBe(payload.app.summary)
    expect(JSON.stringify(meta.faqs)).not.toContain('Bajala')
    expect(meta.related.some(link => link.to.startsWith('/como-sacar-tarjeta'))).toBe(false)
  }
)

it.each(MONEY_APP_PAGES.map(page => page.slug))('%s: promises only what it has', slug => {
  const payload = moneyAppPagePayload(slug, null)!
  const { description } = moneyAppPageMeta(payload)
  if (!payload.facts.cost) expect(description).not.toMatch(/cuesta|costo/)
  if (!payload.facts.support.some(entry => entry.type === 'phone')) {
    expect(description).not.toContain('a quién llamar')
  }
})

describe('support channels', () => {
  it('a tap calls, writes or opens the page that explains it', () => {
    expect(supportHref(channel('phone', '2623 7680'))).toBe('tel:26237680')
    expect(supportHref(channel('phone', '+598 2623 8183'))).toBe('tel:+59826238183')
    expect(supportHref(channel('phone', '(+598) 29170555'))).toBe('tel:+59829170555')
    expect(supportHref(channel('phone', '132'))).toBe('tel:132')
    expect(supportHref(channel('whatsapp', '097 770 770'))).toBe('https://wa.me/59897770770')
    expect(supportHref(channel('email', 'info@prexcard.com'))).toBe('mailto:info@prexcard.com')
    expect(supportHref(channel('web', 'En la app'))).toBe('https://oficial.example')
  })

  it('shows a page by its site, not by its whole address', () => {
    const facts = { support: [channel('web', 'https://www.mercadopago.com.uy/ayuda')] }
    expect(supportRows(facts as never)[0]).toMatchObject({
      value: 'www.mercadopago.com.uy',
      external: true,
    })
  })
})
