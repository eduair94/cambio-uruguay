// Incidentes abiertos de un emisor (un ciberataque, una app caída durante días) y lo que cambian en
// TODOS los rankings del sitio: tarjetas de débito, préstamos, seguridad, prepagas sin recibo y los
// directorios de apps.
//
// Un ranking de costos no ve que la billetera dejó de andar: MiDinero seguía quinta, con 65 puntos,
// una semana después del ciberataque del 20/12/2026. La regla vive acá una sola vez:
//
//   1. con un incidente activo el puntaje no pasa de INCIDENT_SCORE_CAP ni del peor de su lista, y
//   2. ese emisor va siempre último, también en las listas que no llevan puntaje.
//
// El dato es fechado y con fuentes, y no depende del reloj: lo cierra una persona (o la tarea diaria,
// por PR) cambiando `status`. Al cerrarlo vuelven solos el puntaje, el puesto y los textos de cada
// ficha, porque nada de esto se escribe dentro de las fichas.
//
// Reglas de redacción: qué anda y qué no según el emisor o el regulador; lo que sólo afirma el
// atacante va en `unknown`, dicho como afirmación suya. Nunca un dato personal filtrado.
//
// Módulo PURO: sin Vue ni Nuxt, sólo imports relativos.

/**
 * - `open`: el servicio sigue caído o a medias.
 * - `watch`: volvió, y se lo sigue mirando un tiempo antes de devolverle el puesto.
 * - `closed`: historia; no cambia ningún ranking.
 */
export type IncidentStatus = 'open' | 'watch' | 'closed'

export interface IncidentSource {
  label: string
  url: string
}

export interface IssuerIncident {
  /** El id que el emisor lleva en todos los catálogos del sitio. */
  issuerId: string
  issuerName: string
  status: IncidentStatus
  /** Controles de la tabla de seguridad que el emisor aún no confirmó. */
  unconfirmedControls?: readonly string[]
  /** Primer día con fallas, AAAA-MM-DD. */
  startedAt: string
  /** Última vez que se releyeron las fuentes, AAAA-MM-DD. */
  updatedAt: string
  /** Título del aviso, sin el nombre del emisor. */
  title: string
  /** Una o dos frases: qué pasó y cómo está hoy. */
  summary: string
  /** La versión de un renglón, para una fila de una lista. */
  short: string
  works: readonly string[]
  down: readonly string[]
  /** Lo que nadie confirmó todavía. */
  unknown: string
  /** Qué hacer si ya sos cliente. */
  advice: string
  /**
   * Mientras dure: `verdict` va adelante del veredicto de la ficha y `bestFor` lo reemplaza. Los leen
   * la ficha de la tarjeta y la del préstamo, así que no hablan de ningún producto en particular.
   */
  verdict: string
  bestFor: string
  /** La nota del sitio que lo sigue día a día. */
  notePath: string
  sources: readonly IncidentSource[]
}

/**
 * El techo de puntaje con un incidente activo. Es el tier más bajo de todas las escalas del sitio: una
 * billetera cuya app no funciona no puede quedar arriba de una que funciona, por barata que sea.
 */
export const INCIDENT_SCORE_CAP = 20

export const ISSUER_INCIDENTS: readonly IssuerIncident[] = Object.freeze([
  {
    issuerId: 'midinero',
    issuerName: 'MiDinero',
    unconfirmedControls: ['aviso', 'bloqueoApp', 'limites'],
    status: 'open',
    startedAt: '2026-12-20',
    updatedAt: '2027-01-01',
    title: 'La app volvió sólo para ver el saldo y los movimientos',
    summary:
      'MiDinero sufrió un ciberataque y falla desde el 20 de diciembre de 2026. El 30 de diciembre la empresa informó que la app volvió para ver el saldo y los movimientos. Para entrar hay que cambiar la contraseña. El resto no tiene fecha. La empresa y el Banco Central dicen que los saldos no fueron afectados.',
    short: 'Tras el ciberataque, su app volvió sólo para ver el saldo y los movimientos.',
    works: [
      'Ver el saldo y los movimientos en la app, después de cambiar la contraseña',
      'Pagar con la tarjeta en comercios y por internet, también con Apple Pay y Google Pay',
      'Retirar efectivo en Redpagos y cajeros Banred',
      'Consultar el saldo y los movimientos en un TuCajero de Redpagos',
      'Recargar tu cuenta o la de otra persona en cualquier Redpagos, sin costo',
      'Pagar servicios en Redpagos con la tarjeta',
      'Recibir transferencias comunes, en hasta 24 horas hábiles',
      'Cobrar pagos del BPS',
      'Cobrar el sueldo: la empresa dice que está acreditando los pagos y se disculpa por las demoras',
      'Pedir el desbloqueo al 2705 55 55 si desactivaste la tarjeta desde la app',
    ],
    down: [
      'Enviar transferencias: no figura entre lo disponible',
      'Las transferencias instantáneas: la empresa sólo nombra las comunes',
      'Pagar servicios desde la app: se pagan en Redpagos',
      'Bloquear la tarjeta o mover sus topes desde la app: no figura entre lo disponible',
      'La web: muestra sólo el aviso de la empresa',
      'Reponer la tarjeta: no figura entre lo disponible',
    ],
    unknown:
      'Un grupo dice tener datos de clientes y publicó una supuesta base. Ni la empresa ni el Banco Central confirmaron que sea auténtica.',
    advice:
      'Cambiá la contraseña vos, desde la app, con «¿Olvidaste tu contraseña?». Sus SMS salen sólo del 1555, no traen enlaces y nunca piden contraseña, PIN, códigos ni una transferencia. Si te llega algo distinto, no contestes.',
    verdict:
      'Hoy va al final de la lista: tras el ciberataque del 20 de diciembre de 2026, la app de MiDinero volvió sólo para ver el saldo y los movimientos. El resto no tiene fecha. La tarjeta sirve para pagar y retirar efectivo.',
    bestFor:
      'Hoy, para nadie que esté por abrir la cuenta. Si ya sos cliente, podés pagar en comercios, retirar efectivo y ver el saldo en la app mientras vuelve el resto.',
    notePath: '/actualidad/midinero-caido-que-funciona',
    sources: [
      { label: 'MiDinero: servicios disponibles', url: 'https://www.midinero.com.uy/' },
      {
        label: 'Comunicado del Banco Central',
        url: 'https://www.bcu.gub.uy/Comunicaciones/Paginas/Detalle-Noticia.aspx?noticia=581&title=Comunicado-del-Banco-Central-del-Uruguay',
      },
      {
        label: 'Subrayado: el presidente del BCU, sobre los saldos',
        url: 'https://www.subrayado.com.uy/no-hay-afectacion-los-saldos-las-cuentas-midinero-afirmo-presidente-del-bcu-y-explico-el-protocolo-el-caso-n1026768',
      },
      {
        label: 'BPS: sus pagos no se ven afectados',
        url: 'https://www.bps.gub.uy/24954/el-pago-de-las-prestaciones-del-bps-no-se-vera-afectado-ante-el-incidente-reportado.html',
      },
      {
        label: 'Telenoche: la app volvió, con contraseña nueva',
        url: 'https://www.telenoche.com.uy/nacionales/midinero-restablecio-el-acceso-su-aplicacion-el-ciberataque-como-volver-ingresar-n5409288',
      },
      {
        label: 'CheckLeaked: seguimiento del caso',
        url: 'https://checkleaked.cc/es/radar/uruguay/midinero',
      },
    ],
  },
])

/**
 * Apps que entran con la cuenta de otro emisor: su incidente también las alcanza, así que rige la misma
 * regla. El aviso nombra al dueño de la cuenta y no afirma que la app esté caída.
 */
export const ACCOUNT_OF: Readonly<Record<string, string>> = Object.freeze({
  miredpagos: 'midinero',
})

/** El incidente que hoy pesa sobre un emisor, propio o de la cuenta que usa, o `undefined`. */
export function activeIncident(
  issuerId: string | null | undefined,
  incidents: readonly IssuerIncident[] = ISSUER_INCIDENTS
): IssuerIncident | undefined {
  const active = (id: string) =>
    incidents.find(incident => incident.issuerId === id && incident.status !== 'closed')
  if (!issuerId) return undefined
  return active(issuerId) ?? active(ACCOUNT_OF[issuerId] ?? '')
}

/**
 * El techo que rige en UNA lista: INCIDENT_SCORE_CAP, o el peor puntaje de los que no tienen un
 * incidente si es más bajo. Sin esto el último de la lista podía mostrar más puntos que el anteúltimo.
 */
export function incidentCap<T>(
  items: readonly T[],
  issuerIdOf: (item: T) => string,
  scoreOf: (item: T) => number,
  incidents: readonly IssuerIncident[] = ISSUER_INCIDENTS
): number {
  const healthy = items.filter(item => !activeIncident(issuerIdOf(item), incidents))
  return Math.min(INCIDENT_SCORE_CAP, ...healthy.map(scoreOf))
}

/** El puntaje que se publica: el calculado, con techo si hay un incidente activo. */
export function scoreWithIncident(
  issuerId: string,
  score: number,
  cap: number = INCIDENT_SCORE_CAP,
  incidents: readonly IssuerIncident[] = ISSUER_INCIDENTS
): number {
  return activeIncident(issuerId, incidents) ? Math.min(score, cap) : score
}

/**
 * Un texto que recomienda a un emisor: `text` mientras opera, `otherwise` con un incidente activo. Así
 * la recomendación se retira y vuelve sola, sin que nadie tenga que acordarse de reescribirla.
 */
export function whileOperating(
  issuerId: string,
  text: string,
  otherwise = '',
  incidents: readonly IssuerIncident[] = ISSUER_INCIDENTS
): string {
  return activeIncident(issuerId, incidents) ? otherwise : text
}

/**
 * Manda al final a los emisores con un incidente activo, sin tocar el orden de los demás. El que tiene el
 * incidente cierra la lista, detrás de las apps que sólo usan su cuenta.
 */
export function sinkIncidents<T>(
  items: readonly T[],
  issuerIdOf: (item: T) => string,
  incidents: readonly IssuerIncident[] = ISSUER_INCIDENTS
): T[] {
  const weight = (item: T) => {
    const id = issuerIdOf(item)
    const incident = activeIncident(id, incidents)
    if (!incident) return 0
    return incident.issuerId === id ? 2 : 1
  }
  return [...items].sort((a, b) => weight(a) - weight(b))
}

/** Lo que toda ficha rankeada opina de su emisor. */
interface OpinionatedEntry {
  id: string
  verdict: string
  bestFor: string
  cons: readonly string[]
}

/**
 * La ficha como se publica hoy: con un incidente activo, el veredicto empieza por él y después dice lo
 * propio del producto, el «ideal para» es el suyo (el de siempre recomendaría una app que no abre) y
 * encabeza la lista de contras.
 */
export function withIncident<T extends OpinionatedEntry>(
  entry: T,
  incidents: readonly IssuerIncident[] = ISSUER_INCIDENTS
): T {
  const incident = activeIncident(entry.id, incidents)
  if (!incident) return entry
  return {
    ...entry,
    verdict: `${incident.verdict} Sobre el producto, sin contar el incidente: ${entry.verdict}`,
    bestFor: incident.bestFor,
    cons: [incident.short, ...entry.cons],
  }
}
