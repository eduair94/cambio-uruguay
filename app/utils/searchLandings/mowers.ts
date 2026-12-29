// `/cortadoras-de-cesped-uruguay/<búsqueda>`: the lawn-mower directory with a kind, an engine or a
// brand set. PURE module.
import type { SearchLanding } from './core'

const mower = (
  slug: string,
  name: string,
  filters: Record<string, string>,
  lead: string,
  keywords?: readonly string[],
  title = `${name} en Uruguay`
): SearchLanding => ({
  path: `/cortadoras-de-cesped-uruguay/${slug}`,
  filters,
  name,
  title,
  lead,
  pitch:
    ' de tiendas, Mercado Libre y Facebook: precio, motor, potencia y ancho de corte de cada una.',
  noun: `${name.charAt(0).toLowerCase()}${name.slice(1)}`,
  ...(keywords && { keywords }),
})

export const MOWER_LANDINGS: readonly SearchLanding[] = Object.freeze([
  mower(
    'tractores',
    'Tractores cortacésped',
    { tipo: 'tractor' },
    'Tractores cortacésped nuevos y usados, a nafta y a batería. Desde unos 2.000 m² ahorran horas: cortan de 76 a 107 cm por pasada. Antes de elegir medí el portón por donde tiene que entrar.',
    ['tractor cortacesped', 'tractorcito', 'tractor de jardin', 'tractor para cortar pasto']
  ),
  mower(
    'tractores-usados',
    'Tractores cortacésped usados',
    { tipo: 'tractor', estado: 'usado' },
    'Tractores cortacésped usados. Pedí verlo arrancar en frío y cortar: el plato de corte, las correas y la transmisión son lo caro de arreglar, más que el motor.',
    ['tractor cortacesped usado', 'tractorcito usado']
  ),
  mower(
    'tractores-husqvarna',
    'Tractores Husqvarna',
    { tipo: 'tractor', marca: 'husqvarna' },
    'Tractores cortacésped Husqvarna nuevos y usados, con la potencia y el corte que dice cada aviso. El mismo modelo se publica en varias tiendas: buscalo por su nombre y compará el precio.',
    ['tractor husqvarna']
  ),
  mower(
    'robots',
    'Robots cortacésped',
    { tipo: 'robot' },
    'Robots cortacésped, con cable perimetral o con GPS. Cada modelo dice hasta cuántos m² y qué pendiente cubre: comprá con margen, porque uno justo trabaja todo el día.',
    ['robot cortacesped', 'robot para cortar pasto', 'cortacesped automatica']
  ),
  mower(
    'a-nafta',
    'Cortadoras de césped a nafta',
    { tipo: 'cortadora', motor: 'nafta' },
    'Cortadoras de empuje a nafta: las que más rinden en pasto alto o en terrenos de más de 300 m², a cambio de ruido y de cambiarle aceite, bujía y filtro.',
    ['cortadora a nafta', 'cortacesped nafta', 'cortadora de pasto a nafta']
  ),
  mower(
    'electricas',
    'Cortadoras de césped eléctricas',
    { tipo: 'cortadora', motor: 'electrica' },
    'Cortadoras eléctricas con cable: las más baratas y livianas, para fondos de hasta unos 300 m². Contá el alargue en el presupuesto y elegí uno para exterior.',
    ['cortadora electrica', 'cortacesped electrica', 'cortadora de pasto electrica']
  ),
  mower(
    'a-bateria',
    'Cortadoras de césped a batería',
    { tipo: 'cortadora', motor: 'bateria' },
    'Cortadoras a batería, sin cable ni ruido. Fijate si el precio incluye la batería y el cargador: muchos avisos venden «sólo cuerpo», y la batería puede costar tanto como la máquina.',
    ['cortadora a bateria', 'cortacesped inalambrica', 'cortadora inalambrica']
  ),
  mower(
    'manuales',
    'Cortadoras de césped manuales',
    { motor: 'manual' },
    'Cortadoras helicoidales, sin motor: cortan como una tijera y no gastan nada. Sirven para césped corto y parejo; con el pasto alto se traban.',
    ['cortadora manual', 'cortadora helicoidal', 'cortacesped manual']
  ),
  mower(
    'autopropulsadas',
    'Cortadoras de césped autopropulsadas',
    { autopropulsada: '1' },
    'Cortadoras con tracción propia: avanzan solas y vos las guiás. Valen la diferencia en pendientes o desde unos 800 m². Sólo aparecen las que lo dicen en el aviso.',
    ['autopropulsada', 'cortadora con traccion'],
    'Cortadoras de césped autopropulsadas'
  ),
  mower(
    'usadas',
    'Cortadoras de césped usadas',
    { estado: 'usado' },
    'Cortadoras, tractores y robots usados de Facebook Marketplace y Mercado Libre. Mirá que la cuchilla no vibre, que no tire humo azul y, si es a batería, cuántos años tiene la batería.',
    ['cortadora de cesped usada', 'cortadora de pasto usada', 'cortacesped usada']
  ),
  mower(
    'husqvarna',
    'Cortadoras y tractores Husqvarna',
    { marca: 'husqvarna' },
    'Todo lo de Husqvarna para cortar el pasto: cortadoras LC a nafta, tractores y robots Automower. Buscá el modelo exacto para comparar la misma máquina entre tiendas.',
    ['cortadora husqvarna', 'cortacesped husqvarna']
  ),
  mower(
    'stihl',
    'Cortadoras de césped Stihl',
    { marca: 'stihl' },
    'Cortadoras Stihl: la línea RM a nafta (RM 248 y RM 253) y la RMA a batería. En las que terminan en T la T es de tracción: son autopropulsadas y cuestan más.',
    ['cortadora stihl', 'cortacesped stihl']
  ),
  mower(
    'ingco',
    'Cortadoras de césped Ingco',
    { marca: 'ingco' },
    'Cortadoras Ingco, sobre todo eléctricas chicas y a batería de 20 V. La misma máquina está en muchas tiendas con precios muy distintos: ordená por menor precio y compará el modelo.',
    ['ingco']
  ),
  mower(
    'equus',
    'Cortadoras de césped Equus',
    { marca: 'equus' },
    'Cortadoras Equus eléctricas, a batería y a nafta. En las de batería fijate si es el combo o «sólo cuerpo», que viene sin batería ni cargador.',
    ['equus']
  ),
])
