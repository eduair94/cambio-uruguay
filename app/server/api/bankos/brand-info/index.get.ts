// GET /api/bankos/brand-info → { [brandId]: { summary, tags } }
//
// Qué es cada comercio, para la lista principal de /descuentos-con-tarjeta-uruguay. Va APARTE de
// /api/bankos/discounts a propósito: aquélla devuelve una fila por LOCAL (~4.900, ~2,5 MB) y repetir
// la línea en cada local la inflaría sin decir nada nuevo. Acá viaja una vez por marca y sólo las que
// tienen ficha (job `currency-bankos-brands`, APP DB `bankosbrandinfos`).
import { getBrandSummaryMap } from '../../../utils/bankosBrandInfo'
import { brandSummaryRecord, type BrandSummary } from '../../../../utils/bankosBrandSummary'

export default defineEventHandler(async (event): Promise<Record<string, BrandSummary>> => {
  const map = await getBrandSummaryMap()
  // El job escribe una vez por día; una hora en el borde alcanza.
  setResponseHeader(event, 'Cache-Control', 'public, max-age=600, s-maxage=3600')
  return brandSummaryRecord(map)
})
