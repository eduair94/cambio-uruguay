import type { Page } from '@playwright/test'

/**
 * Wait until the site bar and the sticky bar under it have stopped moving after a scroll.
 *
 * On a phone both slide for 200 ms when the scroll turns (composables/useSiteHeader.ts). Playwright
 * retries a click on a moving button, and each retry scrolls the page to a different alignment
 * (end, center, start), so a test that compares the scroll before and after the click would measure
 * Playwright's own scroll: 344 px with "center" and 4 px with "start" on a 740 px screen.
 */
export async function siteBarsSettled(page: Page) {
  await page.evaluate(async () => {
    // The scroll event, the frame that reads it, Vue's update and the frame that starts the slide.
    for (let i = 0; i < 4; i++) await new Promise(done => requestAnimationFrame(done))
    const sliding = document
      .getAnimations()
      .filter(
        (animation): animation is CSSTransition =>
          animation instanceof CSSTransition &&
          ['top', 'transform'].includes(animation.transitionProperty)
      )
    await Promise.allSettled(sliding.map(animation => animation.finished))
  })
}
