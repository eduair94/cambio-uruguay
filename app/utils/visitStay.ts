// Fifteen seconds of a visit with the page on screen, told to GA4 once.
//
// GA4 calls a visit "engaged" after ten seconds, but it learns that from a hit sent while the page
// closes, and Safari on iPhone drops most of them: 205 of 617 iPhone visits from Uruguay reported any
// engagement, against 954 of 1,669 on Android Chrome (14 days to 2026-12-30), while 47 of 60 one-page
// iPhone visits recorded by Clarity lasted longer than that. So the iPhone "bounce" of 41 % measured
// the lost hit. An event sent while the page is still open carries the mark.
//
// Fifteen and not ten: gtag counts its ten seconds from the moment gtag.js runs, later than this
// timer starts. An event sent at ten seconds arrived still marked as not engaged.
export const STAY_MS = 15_000

export interface StayWatch {
  setVisible: (visible: boolean) => void
  stop: () => void
}

/** Calls `onStay` once, after `STAY_MS` of visible time; time in the background does not count. */
export function watchStay(visible: boolean, onStay: () => void): StayWatch {
  let left = STAY_MS
  let since = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  const pause = () => {
    if (timer === null) return
    clearTimeout(timer)
    timer = null
    left -= performance.now() - since
  }
  const setVisible = (now: boolean) => {
    pause()
    if (!now || left <= 0) return
    since = performance.now()
    timer = setTimeout(() => {
      timer = null
      left = 0
      onStay()
    }, left)
  }
  setVisible(visible)
  return {
    setVisible,
    stop: () => {
      pause()
      left = 0
    },
  }
}
