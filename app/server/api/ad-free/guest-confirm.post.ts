// The return page of a guest order (paid without an account) asks this with the order id and the
// claim token its tab kept. Like the signed-in confirm, it asks the provider and never believes the
// return URL. It answers the status only: the benefit needs an account, so the page then asks to
// sign in and claims the order (POST /api/me/ad-free/claim).
import { adFreeOrderInfo } from '../../utils/adFreeCheckout'
import { bestDonationStatus } from '../../utils/adFreeMapping'
import { guestOrderOr404 } from '../../utils/adFreeGuest'
import { reconcileOrder } from '../../utils/adFreeReconcile'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  const order = await guestOrderOr404(await readBody(event).catch(() => null))
  const orderInfo = adFreeOrderInfo(order)
  try {
    const statuses = await reconcileOrder(order)
    return { status: bestDonationStatus(statuses), order: orderInfo, claimed: Boolean(order.uid) }
  } catch (error) {
    console.warn(
      `[ad-free] guest confirm ${order.provider} failed`,
      error instanceof Error ? error.message : error
    )
    return { status: 'unknown' as const, order: orderInfo, claimed: Boolean(order.uid) }
  }
})
