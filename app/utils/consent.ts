// Framework-agnostic consent logic. No Nuxt auto-imports here so it stays
// unit-testable under Vitest's node environment.

export const CONSENT_COOKIE_NAME = 'cu_consent'
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 365 // 1 year, in seconds

export type ConsentDecision = 'granted' | 'denied'

/**
 * Where the strict, deny-by-default consent regime applies: the EEA, the United Kingdom and
 * Switzerland. Google's EU user consent policy makes prior consent mandatory for these visitors, and
 * `gtag('consent','default',{ region: [...] })` is the mechanism it provides to scope it.
 *
 * WHY THIS LIST EXISTS AT ALL. Denying by default everywhere sounds like the safe choice and is not
 * a free one. Measured 2026-09-01 over the same 28 days: Search Console counted 2.475 organic
 * clicks, GA4's Organic Search channel counted 621 sessions. GA4 was seeing a quarter of the site,
 * because a visitor who never touches the banner is never recorded, and Google's behavioural
 * modelling — which is what fills that hole for big properties — needs thousands of daily events in
 * each consent state for seven consecutive days, a bar this site does not come close to. The same
 * default also served non-personalised ads to ~90 % of visitors, at non-personalised rates.
 *
 * So the regime is scoped to where it is legally required. 96 % of this site's traffic is Uruguayan
 * (490.537 of 542.854 impressions), and Uruguay's Ley 18.331 does not impose the European
 * prior-opt-in model; the banner still offers a real, immediate opt-out, and a stored rejection is
 * re-applied on every boot, ahead of the first hit (plugins/consent.client.ts, insertStoredConsent).
 */
export const CONSENT_STRICT_REGIONS: readonly string[] = Object.freeze([
  // EU 27
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
  // Rest of the EEA
  'IS',
  'LI',
  'NO',
  // United Kingdom and Switzerland
  'GB',
  'CH',
])

type ConsentSignalKey = 'ad_storage' | 'analytics_storage' | 'ad_user_data' | 'ad_personalization'
export type ConsentSignals = Record<ConsentSignalKey, 'granted' | 'denied'>

/**
 * Whether `CookieConsent.vue` renders the banner.
 *
 * The edge stores ONE copy of each page's HTML and hands it to every visitor, so what the server
 * renders must not depend on who asked. It did: the server read `cu_consent`, and the copy the edge
 * kept was the answer to whoever asked first. Measured in production on 2026-11-20 — a request
 * carrying `cu_consent=granted` got HTML without the banner, the edge stored it (`cf-cache-status:
 * HIT` two seconds later), and a visitor with no cookie received that copy: no consent notice until
 * hydration, which then inserted it on top of the page (123 px on a phone). The other way round a
 * decided visitor got the banner HTML and hydration threw it away with a mismatch
 * ("Hydration completed but contains mismatches", on every page view of every returning visitor).
 *
 * So until the component has mounted (`settled`), the answer is the same for everyone: rendered.
 * The server sends the first-visit HTML always, the browser hydrates exactly that, and only then
 * does the visitor's own decision apply. A decided visitor does not see it in between: the inline
 * script of `nuxt.config.ts` (PREPAINT_CONSENT_SCRIPT) marks `<html data-cu-consent>` before the
 * first paint and `critical.css` does not paint the banner.
 */
export function consentBannerRendered(state: {
  /** The component has mounted in this browser. Always false on the server. */
  settled: boolean
  hasDecided: boolean
  /** "Configurar cookies" in the footer reopened it as a dialog. */
  dialogOpen: boolean
}): boolean {
  return state.dialogOpen || !state.settled || !state.hasDecided
}

export function parseConsent(raw: string | null | undefined): ConsentDecision | null {
  return raw === 'granted' || raw === 'denied' ? raw : null
}

export function serializeConsent(decision: ConsentDecision): string {
  return decision
}

export function consentSignals(decision: ConsentDecision): ConsentSignals {
  return {
    ad_storage: decision,
    analytics_storage: decision,
    ad_user_data: decision,
    ad_personalization: decision,
  }
}

/**
 * A gtag command exactly as `gtag()` queues it: the call's own `arguments` object. gtag.js only
 * executes queue entries that ARE an Arguments object (it checks `[object Arguments]`); a plain
 * array in the data layer is a different, Tag Manager command and would be ignored as consent.
 */
function gtagCommand(..._command: unknown[]): IArguments {
  // eslint-disable-next-line prefer-rest-params -- the Arguments object itself is the contract
  return arguments
}

/** A queued gtag call named `name`; Tag Manager objects and arrays in the same queue are not. */
const isCommand = (entry: unknown, name: string): boolean =>
  Object.prototype.toString.call(entry) === '[object Arguments]' &&
  (entry as ArrayLike<unknown>)[0] === name

/**
 * Puts a STORED decision into gtag's queue ahead of the first hit, or says it can't.
 *
 * nuxt-gtag queues `consent default` ×2, `js` and the two `config` commands at boot, and gtag.js
 * runs that queue in order when it arrives. `gtag('consent','update')` called at boot lands AFTER
 * the `config` commands, so the first page_view went out with the region default: measured
 * 2026-11-08 with `cu_consent=denied`, the first analytics.google.com/g/collect carried
 * gcs=G111 (both granted) on every page load and `_ga` was written again each time. The update
 * belongs right before `js` — after the defaults it overrides, before anything that measures.
 *
 * Only while gtag.js has not taken the queue over: once loaded it replaces `dataLayer.push` with
 * its own processor, and splicing into an array it has already read would do nothing. Then this
 * returns false and the caller must fall back to `gtag('consent','update', …)`. Without a `js`
 * entry (nuxt-gtag has not queued its commands yet) the update is appended: it still wins, since
 * gtag.js lets an update outrank a default whatever order they arrive in.
 */
export function insertStoredConsent(dataLayer: unknown, signals: ConsentSignals): boolean {
  if (!Array.isArray(dataLayer) || dataLayer.push !== Array.prototype.push) return false
  const command = gtagCommand('consent', 'update', { ...signals })
  const js = dataLayer.findIndex(entry => isCommand(entry, 'js'))
  if (js === -1) dataLayer.push(command)
  else dataLayer.splice(js, 0, command)
  return true
}

/**
 * Cookies de medición y publicidad que un «Rechazar» tiene que borrar.
 *
 * Fuera de la región estricta el consentimiento arranca concedido, así que antes de que el visitante
 * toque el banner Google Analytics ya escribió `_ga` (dura dos años) y AdSense `__gads`/`__gpi`.
 * Rechazar frena las escrituras nuevas, pero esas quedaban (medido el 21/12/2026 en producción):
 * el identificador seguía en el navegador del que acababa de decir que no.
 */
const TRACKING_COOKIE = /^(?:_ga(?:_.+)?|_gid|_gat(?:_.+)?|_gcl_.+|__gads|__gpi|__eoi|_clck|_clsk)$/

export function trackingCookieNames(cookieString: string): string[] {
  const names = new Set<string>()
  for (const part of cookieString.split(';')) {
    const name = part.split('=')[0]?.trim()
    if (name && TRACKING_COOKIE.test(name)) names.add(name)
  }
  return [...names]
}

/**
 * Las asignaciones a `document.cookie` que vencen esas cookies. Una cookie sólo se borra con el
 * mismo dominio con que se escribió, y no se puede leer cuál fue: Google Analytics usa el dominio
 * más alto posible (`.cambio-uruguay.com`) y otras las deja sin dominio, así que se vence cada una
 * sin dominio y con cada sufijo del host de dos o más etiquetas.
 */
export function trackingCookieExpiries(cookieString: string, hostname: string): string[] {
  const labels = hostname.split('.').filter(Boolean)
  const domains: string[] = []
  for (let i = 0; i <= labels.length - 2; i++) domains.push(labels.slice(i).join('.'))
  const out: string[] = []
  for (const name of trackingCookieNames(cookieString)) {
    const base = `${name}=; Max-Age=0; path=/`
    out.push(base)
    for (const domain of domains) out.push(`${base}; domain=.${domain}`)
  }
  return out
}
