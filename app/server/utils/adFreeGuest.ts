// The two guest-order requests share the same first step: an order id and the claim token the
// checkout answered once (POST /api/me/ad-free/checkout without a session). A wrong token answers
// like a missing order: neither tells whether the id exists.
import { AdFreeOrderModel, type AdFreeOrderDoc } from '../models/AdFreeOrder'
import { claimTokenMatches } from './adFreeStore'
import { connectDb } from './db'

export interface GuestOrderRequest {
  orderId: string
  token: string
}

export function parseGuestOrderRequest(body: unknown): GuestOrderRequest | null {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const orderId = typeof b.orderId === 'string' ? b.orderId : ''
  const token = typeof b.token === 'string' ? b.token : ''
  if (!/^[a-f0-9]{24}$/.test(orderId) || !/^[a-f0-9]{48}$/.test(token)) return null
  return { orderId, token }
}

/** The guest order the token opens, or a 404. Claimed orders still open with their token. */
export async function guestOrderOr404(body: unknown): Promise<AdFreeOrderDoc> {
  const req = parseGuestOrderRequest(body)
  if (!req) throw createError({ statusCode: 400, statusMessage: 'Orden inválida.' })
  await connectDb()
  const order = await AdFreeOrderModel.findById(req.orderId).lean()
  if (!order || !claimTokenMatches(order.claimHash, req.token)) {
    throw createError({ statusCode: 404, statusMessage: 'No encontramos ese aporte.' })
  }
  return order
}
