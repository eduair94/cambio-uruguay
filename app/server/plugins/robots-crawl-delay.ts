import { withCrawlDelay } from '../utils/robotsCrawlDelay'

// La demora entre pedidos que se le pide a cada rastreador. El porqué y los números están en
// `server/utils/robotsCrawlDelay.ts`.
export default defineNitroPlugin(nitroApp => {
  nitroApp.hooks.hook('robots:robots-txt', ctx => {
    ctx.robotsTxt = withCrawlDelay(ctx.robotsTxt)
  })
})
