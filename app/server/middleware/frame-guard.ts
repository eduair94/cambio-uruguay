import { frameGuarded } from '../../utils/frameGuard'

// The account pages (the payment and the cancellation among them) never open inside another site's
// frame: a page on top could borrow the reader's clicks. The rest stays embeddable, the rates widget
// above all (`/widget` in nuxt.config.ts).
export default defineEventHandler(event => {
  if (!frameGuarded(event.path || '/')) return
  setResponseHeader(event, 'x-frame-options', 'DENY')
  setResponseHeader(event, 'content-security-policy', "frame-ancestors 'none'")
  setResponseHeader(event, 'referrer-policy', 'strict-origin-when-cross-origin')
})
