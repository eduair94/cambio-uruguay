// GET /api/bankos/foreign-cards → los beneficios para tarjetas emitidas fuera de Uruguay.
//
// Lee el bloque `foreignProducts` del snapshot diario de Tengui (el mismo documento y la misma
// memoria de 30 minutos que el buscador de descuentos; ningún pedido sale a una URL externa) y lo
// normaliza con `utils/foreignCards.ts`. Va en su propia ruta y en su propia página: un visitante
// con la tarjeta de su país no es el lector de /descuentos-con-tarjeta-uruguay.
import { montevideoToday } from '../../utils/bankos'
import { getKinguiSource } from '../../utils/kinguiCatalog'
import { normalizeForeignCards } from '../../../utils/foreignCards'
import type { ForeignCardsResponse } from '../../../utils/foreignCards'

export default defineEventHandler(async (event): Promise<ForeignCardsResponse> => {
  const source = await getKinguiSource()
  const today = montevideoToday()
  // Una oferta vence a medianoche: media hora en el borde, como /api/bankos/terms.
  setResponseHeader(event, 'Cache-Control', 'public, max-age=600, s-maxage=1800')
  return {
    state: source.state,
    generatedAt: source.generatedAt,
    today,
    ...normalizeForeignCards(source.foreign, { today }),
  }
})
