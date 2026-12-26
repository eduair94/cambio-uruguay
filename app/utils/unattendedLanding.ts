// A tab nobody has touched yet, with the signature of the crawler that drowned the site's ads.
//
// GA4, 20–22/12/2026: 50.000 of 52.000 sessions were one program. Desktop Chrome in English, no
// referrer, one listing, no gesture, 1 % engagement. Every one of them ran the AdSense loader, so
// AdSense counted nine times the usual page views (17/12 → 21/12) while Uruguayan readers went from
// more than four impressions per session to less than one: a unit nobody can look at is invalid
// traffic, and it is charged to the whole account.
//
// The loader therefore waits for the first gesture on a landing with that signature. This hides
// nothing from people: a reader at a desk moves the mouse or touches a key within a second or two,
// and the slots below the fold are only requested when they scroll to them. Everybody else (a
// phone, a browser in Spanish, a visit from a search or a link) loads exactly as before.
//
// Two ways around the first version, both measured on 25/12/2026 while Uruguayan phones still got
// fewer ads than before. 14.033 of the 14.060 views of that day's swarm had OUR OWN address as the
// referrer: Cloudflare's challenge reloads the page it held, and a translated listing redirects to
// the Spanish one. And a second program runs in Chinese. So a referrer of this site does not count
// as an arrival (this is only read on a full page load; the links of the site do not reload), and
// the language is any but the two its readers use.
//
// PURE: the caller passes what it read from the browser.

export interface LandingSignals {
  /** `document.referrer`: empty on a typed address or a bookmark, this site's on a reload. */
  referrer: string
  /** `location.host`, to tell this site's own referrer from an arrival. */
  host: string
  /** `navigator.language`. */
  language: string
  /** `navigator.maxTouchPoints`: above zero on phones, tablets and touch laptops. */
  touchPoints: number
}

const withoutWww = (host: string) => host.toLowerCase().replace(/^www\./, '')

/** Whether another site, a search engine or an app sent this visit. */
function cameFromElsewhere({ referrer, host }: LandingSignals): boolean {
  if (referrer === '') return false
  try {
    return withoutWww(new URL(referrer).host) !== withoutWww(host)
  } catch {
    // Not an address, so not one of ours either.
    return true
  }
}

/** The languages of the site's readers. A browser that does not say its language is left alone. */
const READER_LANGUAGE = /^(?:es|pt)\b|^$/i

/** Whether the ads of this landing wait for the visitor's first gesture. */
export function adsWaitForGesture(signals: LandingSignals): boolean {
  return (
    signals.touchPoints === 0 &&
    !READER_LANGUAGE.test(signals.language) &&
    !cameFromElsewhere(signals)
  )
}

/**
 * What counts as a gesture. Not `scroll`: the browser fires it on its own when it restores the
 * position or follows an anchor; a wheel, a key or the pointer on the scroll bar is a person.
 */
export const GESTURE_EVENTS = Object.freeze([
  'pointermove',
  'pointerdown',
  'touchstart',
  'wheel',
  'keydown',
] as const)

/** Calls `done` once, on the first gesture the browser itself reports, and stops listening. */
export function onFirstGesture(target: EventTarget, done: () => void): void {
  const listen = (event: Event) => {
    // A page script can dispatch an event; only the browser can mark it as trusted.
    if (!event.isTrusted) return
    for (const name of GESTURE_EVENTS) target.removeEventListener(name, listen, true)
    done()
  }
  for (const name of GESTURE_EVENTS)
    target.addEventListener(name, listen, { capture: true, passive: true })
}
