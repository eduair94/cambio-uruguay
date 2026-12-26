// Los puntos de venta de timbres, aparte de los valores: sólo los carga la página del timbre.

import agents from './professionalStampAgents.json'

/** Los agentes que la Caja nombra por la persona van sin nombre: alcanza con la dirección. */
export const STAMP_SHOPS = (agents as string[][]).map(([name, address, place, department], id) => ({
  id,
  name: name || 'Agente autorizado',
  address: address!,
  place: place!,
  department: department!,
}))
