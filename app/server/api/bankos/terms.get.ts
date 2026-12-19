// GET /api/bankos/terms → { generatedAt, terms: { [bankId]: { [brandId]: condiciones } } }
//
// Tope y vigencia de los descuentos, como los publica cada banco en su página de beneficios (job
// `currency-bank-benefits`). Va APARTE de /api/bankos/discounts por lo mismo que brand-info: aquélla
// devuelve una fila por LOCAL y esto es un dato por marca y banco. Sólo viaja lo vigente hoy.
import { getBankTerms } from '../../utils/bankosTerms'
import type { BankTermsResponse } from '../../../utils/bankosTerms'

export default defineEventHandler(async (event): Promise<BankTermsResponse> => {
  const response = await getBankTerms()
  // El job escribe una vez por día, pero un beneficio vence a medianoche: media hora en el borde.
  setResponseHeader(event, 'Cache-Control', 'public, max-age=600, s-maxage=1800')
  return response
})
