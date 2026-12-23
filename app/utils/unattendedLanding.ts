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
// PURE: the caller passes what it read from the browser.

export interface LandingSignals {
  /** `document.referrer`: empty on a typed address, a bookmark and every programmatic visit. */
  referrer: string
  /** `navigator.language`. */
  language: string
  /** `navigator.maxTouchPoints`: above zero on phones, tablets and touch laptops. */
  touchPoints: number
}

/** Whether the ads of this landing wait for the visitor's first gesture. */
export function adsWaitForGesture(signals: LandingSignals): boolean {
  return signals.referrer === '' && /^en\b/i.test(signals.language) && signals.touchPoints === 0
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
