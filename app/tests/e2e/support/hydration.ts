import { expect, type Page } from '@playwright/test'

/** Wait until Vue has taken over the server-rendered page: before that, clicks and scroll handlers
 *  are not attached yet. */
export async function waitForHydration(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const root = document.getElementById('__nuxt') as HTMLElement & {
          __vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
        }
        return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
      })
    )
    .toBe(true)
}
