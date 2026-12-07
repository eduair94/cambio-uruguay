// El índice de /como-sacar-tarjeta: una fila por guía, sin el texto de cada una.
//
// Los datos son fijos (relevamiento fechado en server/data/cardGuides.json), así que la respuesta
// se guarda en el borde igual que una página: lo que cambia una guía es un deploy.
import { cardGuideSummaries, type CardGuideSummary } from '../../utils/cardGuides'

export interface CardGuidesIndexResponse {
  guides: CardGuideSummary[]
}

export default defineEventHandler((event): CardGuidesIndexResponse => {
  setResponseHeader(event, 'Cache-Control', 'public, max-age=300, s-maxage=3600')
  return { guides: cardGuideSummaries() }
})
