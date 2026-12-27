// Incidentes abiertos de un emisor (un ciberataque, una app caída durante días) y lo que cambian en
// TODOS los rankings del sitio: tarjetas de débito, préstamos, seguridad, prepagas sin recibo y los
// directorios de apps.
//
// Un ranking de costos no ve que la billetera dejó de andar: MiDinero seguía quinta, con 65 puntos,
// una semana después del ciberataque del 20/12/2026. La regla vive acá una sola vez:
//
//   1. con un incidente activo el puntaje no pasa de INCIDENT_SCORE_CAP, y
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
  /** Reemplazan el veredicto y el «ideal para» de la ficha mientras dure. */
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
    status: 'open',
    startedAt: '2026-12-20',
    updatedAt: '2026-12-27',
    title: 'Sin app ni web por un ciberataque',
    summary:
      'MiDinero sufrió un ciberataque y falla desde el 20 de diciembre de 2026. La empresa y el Banco Central dicen que los saldos no fueron afectados. La plataforma vuelve de a poco y no hay fecha para la app.',
    short: 'Sin app ni web desde el 20 de diciembre de 2026 por un ciberataque.',
    works: [
      'Pagar con la tarjeta en comercios y por internet, también con Apple Pay y Google Pay',
      'Retirar efectivo en Redpagos y cajeros Banred',
      'Consultar el saldo y recargar tu cuenta en un TuCajero',
      'Pagar servicios en Redpagos con la tarjeta',
      'Recibir transferencias comunes, en hasta 24 horas hábiles',
      'Cobrar pagos del BPS',
    ],
    down: [
      'La app y la web',
      'Enviar transferencias',
      'Las transferencias instantáneas',
      'Recargar la cuenta de otra persona',
      'Reponer la tarjeta: no figura entre lo disponible',
    ],
    unknown:
      'Un grupo dice tener datos de clientes y publicó una supuesta base. Ni la empresa ni el Banco Central confirmaron que sea auténtica.',
    advice:
      'Sus SMS salen sólo del 1555, no traen enlaces y nunca piden contraseña, PIN, códigos ni una transferencia. Si te llega algo distinto, no contestes.',
    verdict:
      'Hoy va última: un ciberataque la dejó sin app ni web desde el 20 de diciembre de 2026 y no hay fecha de vuelta. La tarjeta sigue pagando y retirando efectivo. Sus costos no cambiaron: son casi los de Prex.',
    bestFor:
      'Hoy, para nadie que esté eligiendo tarjeta. Si ya la tenés, podés pagar en comercios y retirar efectivo mientras vuelve la app.',
    notePath: '/actualidad/midinero-caido-que-funciona',
    sources: [
      { label: 'MiDinero: servicios disponibles', url: 'https://www.midinero.com.uy/' },
      {
        label: 'Comunicado del Banco Central',
        url: 'https://www.bcu.gub.uy/Comunicaciones/Paginas/Detalle-Noticia.aspx?noticia=581&title=Comunicado-del-Banco-Central-del-Uruguay',
      },
      {
        label: 'BPS: sus pagos no se ven afectados',
        url: 'https://www.bps.gub.uy/24954/el-pago-de-las-prestaciones-del-bps-no-se-vera-afectado-ante-el-incidente-reportado.html',
      },
      {
        label: 'CheckLeaked: seguimiento del caso',
        url: 'https://checkleaked.cc/es/radar/uruguay/midinero',
      },
    ],
  },
])

/** El incidente que hoy pesa sobre un emisor, o `undefined`. */
export function activeIncident(
  issuerId: string | null | undefined,
  incidents: readonly IssuerIncident[] = ISSUER_INCIDENTS
): IssuerIncident | undefined {
  return incidents.find(i => i.issuerId === issuerId && i.status !== 'closed')
}

/** El puntaje que se publica: el calculado, con techo si hay un incidente activo. */
export function scoreWithIncident(
  issuerId: string,
  score: number,
  incidents: readonly IssuerIncident[] = ISSUER_INCIDENTS
): number {
  return activeIncident(issuerId, incidents) ? Math.min(score, INCIDENT_SCORE_CAP) : score
}

/** Manda al final a los emisores con un incidente activo, sin tocar el orden de los demás. */
export function sinkIncidents<T>(
  items: readonly T[],
  issuerIdOf: (item: T) => string,
  incidents: readonly IssuerIncident[] = ISSUER_INCIDENTS
): T[] {
  const affected = (item: T) => activeIncident(issuerIdOf(item), incidents) !== undefined
  return [...items.filter(item => !affected(item)), ...items.filter(affected)]
}

/** Lo que toda ficha rankeada opina de su emisor. */
interface OpinionatedEntry {
  id: string
  verdict: string
  bestFor: string
  cons: readonly string[]
}

/**
 * La ficha como se publica hoy: con un incidente activo, el veredicto y el «ideal para» son los del
 * incidente (los de siempre recomendarían una app que no abre) y encabeza la lista de contras.
 */
export function withIncident<T extends OpinionatedEntry>(
  entry: T,
  incidents: readonly IssuerIncident[] = ISSUER_INCIDENTS
): T {
  const incident = activeIncident(entry.id, incidents)
  if (!incident) return entry
  return {
    ...entry,
    verdict: incident.verdict,
    bestFor: incident.bestFor,
    cons: [incident.short, ...entry.cons],
  }
}
