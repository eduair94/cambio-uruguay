// The «Botón de arrepentimiento»: the link and the form that Ley 17.250 art. 16 (as replaced by Ley
// 20.531 art. 108, in force on 1 January 2027) asks of whoever sells online. A buyer asks here to
// undo a purchase made on this site. The refund itself is done by hand.
//
// PURE module: the form, the server and the tests share the same check.

import { formatSiteDateTime } from './format'
import { isPlainEmail } from './siteFeedback'
import { oneLine, paragraph } from './surveyAnswers'

/** The law fixes this name word for word: it is the same in every language. */
export const WITHDRAWAL_LABEL = 'Botón de arrepentimiento'
export const WITHDRAWAL_PATH = '/boton-de-arrepentimiento'
export const WITHDRAWAL_API = '/api/arrepentimiento'
export const WITHDRAWAL_LAW_URL = 'https://www.impo.com.uy/bases/leyes/17250-2000/16'

export const WITHDRAWAL_MAX = Object.freeze({ email: 160, payment: 120, comment: 1000 })

export interface WithdrawalRequest {
  /** The address used to pay: how the purchase is found, and where the receipt goes. */
  email: string
  payment: string
  comment: string
}

/** What the buyer sees after sending it. `receivedAt` is an ISO instant. */
export interface WithdrawalReceipt {
  reference: string
  receivedAt: string
  /** Whether the copy already left by email. */
  copySent: boolean
}

/** One check for the form and the server. Only the email can be wrong: nobody has to give a reason. */
export function withdrawalRequestOf(
  body: Record<string, unknown>
): { request: WithdrawalRequest } | { error: 'email' } {
  // Not cut to the limit: half an address is another address.
  const email = oneLine(body.email, WITHDRAWAL_MAX.email + 1).toLowerCase()
  if (email.length > WITHDRAWAL_MAX.email || !isPlainEmail(email)) return { error: 'email' }
  return {
    request: {
      email,
      payment: oneLine(body.payment, WITHDRAWAL_MAX.payment),
      comment: paragraph(body.comment, WITHDRAWAL_MAX.comment),
    },
  }
}

/** `31 de diciembre de 2026, 22:15`: the moment of a request, in the time of Uruguay. */
export function withdrawalMoment(at: Date | string, dateLocale = 'es-UY'): string {
  return formatSiteDateTime(at, dateLocale, { dateStyle: 'long' })
}
