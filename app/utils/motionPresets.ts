// The site's motion vocabulary (DESIGN.md → Motion). Animations run on Motion (motion.dev):
// `animate` from `motion/mini` drives the browser's own Web Animations API, so every tween
// below runs on the compositor and is interruptible; `inView` and `stagger` come from `motion`.
//
// Two curves and a handful of durations, nothing else:
// - ARRIVE: a confident deceleration for things entering (a section, the rate board).
// - FEEDBACK: a short, nearly linear settle for acknowledging an action.

/** cubic-bezier(0.16, 1, 0.3, 1): fast start, long soft landing. */
export const EASE_ARRIVE = [0.16, 1, 0.3, 1] as const

/** cubic-bezier(0.2, 0, 0, 1): Material's standard curve, for feedback. */
export const EASE_FEEDBACK = [0.2, 0, 0, 1] as const

/** Seconds. Exits are always faster than entrances. */
export const MOTION_DURATION = {
  feedback: 0.14,
  state: 0.24,
  arrive: 0.56,
  board: 0.9,
} as const

/**
 * True when the visitor asked the OS for less motion. Movement is then skipped entirely:
 * nothing on this site needs to move to be understood.
 */
export function motionReduced(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * The `behavior` of a scroll the site starts on its own (a jump to a card, to the results): smooth,
 * or instant when the visitor asked for less motion. A literal `'smooth'` in `scrollIntoView`
 * ignores that wish (the CSS `scroll-behavior` rule does not reach an explicit JS behavior);
 * tests/unit/scrollMotion.test.ts keeps the literal out of the app.
 */
export function scrollMotion(): ScrollBehavior {
  return motionReduced() ? 'auto' : 'smooth'
}
