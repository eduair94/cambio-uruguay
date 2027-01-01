// Qué fichas de Google Maps son services oficiales y dónde los nombra cada marca, en JSON.
//
// No es información nueva: está impresa en las páginas. La lee `currency-negocios`, que trae esas fichas al directorio
// de talleres y cada semana mira si la marca los sigue nombrando: el backend no importa nada del app.
import { officialSources } from '../../../utils/officialServices'
import { OFFICIAL_REGISTRY } from '../../utils/officialServices'

export default defineEventHandler(event => {
  setResponseHeader(event, 'cache-control', 'public, max-age=3600, s-maxage=3600')
  return officialSources(OFFICIAL_REGISTRY)
})
