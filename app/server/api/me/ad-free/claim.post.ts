// Moves a guest order (paid without an account) to the signed-in account: the order id and the
// claim token the checkout answered once. Asks the provider first, so a payment whose webhook has
// not arrived yet is brought over too. Repeating it changes nothing.
import { adFreeOrderInfo } from '../../../utils/adFreeCheckout'
import { limitOrderQuestions } from '../../../utils/adFreeQuestions'
import { requireUser } from '../../../utils/auth'
import {
  adFreeSummary,
  claimOrderForUser,
  sessionIsComplimentary,
} from '../../../utils/adFreeStore'
import { guestOrderOr404 } from '../../../utils/adFreeGuest'
import { orderStatus } from '../../../utils/adFreeReconcile'

export default defineEventHandler(async event => {
  limitOrderQuestions(event)
  const user = await requireUser(event)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  // A guest Firebase session is a browser: the twelve months would be lost with its storage.
  if (user.anonymous) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Entrá con Google, Discord o correo para activar tu aporte.',
    })
  }
  const order = await guestOrderOr404(await readBody(event).catch(() => null))
  if (order.uid && order.uid !== user.uid) {
    throw createError({ statusCode: 404, statusMessage: 'No encontramos ese aporte.' })
  }
  let status: Awaited<ReturnType<typeof orderStatus>> = 'unknown'
  try {
    status = await orderStatus(order)
  } catch (error) {
    // The provider being slow does not stop the claim: the webhook settles the payment later and
    // it lands on the account the order now belongs to.
    console.warn(
      `[ad-free] claim ${order.provider} reconcile failed`,
      error instanceof Error ? error.message : error
    )
  }
  if ((await claimOrderForUser(order._id, user.uid)) === 'not_found') {
    throw createError({ statusCode: 404, statusMessage: 'No encontramos ese aporte.' })
  }
  return {
    status,
    order: adFreeOrderInfo(order),
    summary: await adFreeSummary(user.uid, { complimentary: sessionIsComplimentary(user) }),
  }
})
