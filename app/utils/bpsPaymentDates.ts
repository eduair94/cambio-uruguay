// Fecha y lugar de cobro de las prestaciones del BPS.
//
// Verificado el 2026-12-31 contra las páginas y los PDF oficiales del BPS (BPS_COBRO_SOURCES).
//
// Las fechas de un mes vencen el 1.º del siguiente: viven sólo en BPS_MONTH_CALENDARS y la página
// las muestra durante su mes y el anterior. Un mes sin cargar manda al calendario oficial.
//
// Módulo PURO (sin Vue/Nuxt, imports relativos) para que vitest lo cargue en Node.

import type { FaqItem } from './faqAnswers'
import type { SourceDiscrepancy } from './sourceDiscrepancy'

/** Fecha de la última verificación contra las páginas del BPS. */
export const BPS_COBRO_VERIFIED_AT = '2026-12-31'

export interface BpsSourceLink {
  label: string
  url: string
}

/** La resolución del Directorio con las fechas de pago de todo 2027 (24/11/2026). */
const BPS_RD_2027_URL =
  'https://www.bps.gub.uy/24848/rd-40-56-2026----fechas-de-pagos-de-pasividades-periodo-enero---diciembre-2027.html'

const BPS_ENERO_2027_PASIVOS_URL =
  'https://www.bps.gub.uy/bps/file/22443/26/01-enero-2027-pasivos-calendario-publicacion-web.pdf'
const BPS_ENERO_2027_ACTIVOS_URL =
  'https://www.bps.gub.uy/bps/file/22438/27/01-enero-2027-activos-calendario-publicacion-web.pdf'

export const BPS_COBRO_SOURCES: readonly BpsSourceLink[] = Object.freeze([
  {
    label: 'BPS — Calendario de cobros',
    url: 'https://www.bps.gub.uy/22437/calendario-de-cobros.html',
  },
  {
    label: 'BPS — ¿Cómo sé cuándo cobro?',
    url: 'https://www.bps.gub.uy/23774/como-se-cuando-cobro.html',
  },
  {
    label: 'BPS — Pago de prestaciones en diciembre (30/11/2026)',
    url: 'https://www.bps.gub.uy/24791/pago-de-prestaciones-en-diciembre.html',
  },
  {
    label: 'BPS — Pago de prestaciones en enero (28/12/2026)',
    url: 'https://www.bps.gub.uy/24958/pago-de-prestaciones-en-enero.html',
  },
  {
    label: 'BPS — R.D. 37-3/2025, fechas de pago de pasividades y activos de 2026 (PDF)',
    url: 'https://www.bps.gub.uy/bps/file/23695/1/37-3-2025---fechas-de-pago-de-pasividades-y-activos-periodo-enero---diciembre-2026.pdf',
  },
  {
    label: 'BPS — R.D. 40-56/2026, fechas de pago de pasividades y activos de 2027 (PDF)',
    url: BPS_RD_2027_URL,
  },
])

export interface BpsPaymentRow {
  id: string
  /** Cómo se cobra, o qué prestación con fecha propia. */
  how: string
  /** A quién le corresponde la fila. */
  who: string
  /** Primer día de pago, YYYY-MM-DD. */
  from: string
  /** Último día habilitado, o null cuando el BPS publica una sola fecha. */
  to: string | null
}

export interface BpsMonthCalendar {
  /** Mes en que se cobra, YYYY-MM. */
  month: string
  label: string
  /** Mes al que corresponde el pago. */
  paysFor: string
  rows: readonly BpsPaymentRow[]
  sources: readonly BpsSourceLink[]
  /** Dos documentos del BPS que dan otra fecha para este mes. */
  discrepancy?: SourceDiscrepancy
}

/** Una fila de la R.D. 40-56/2026: día de banco y los tres períodos presenciales, DD de su mes. */
type BpsRdRow = readonly [banco: number, red: Span, sede: Span, giras: Span]
type Span = readonly [number, number]

/** La tabla de la R.D. 40-56/2026, mes por mes (enero = índice 0). */
const BPS_RD_2027: readonly BpsRdRow[] = [
  [5, [5, 20], [5, 20], [5, 13]],
  [2, [3, 17], [2, 17], [3, 5]],
  [2, [3, 18], [2, 18], [3, 5]],
  [2, [5, 21], [2, 21], [6, 8]],
  [4, [5, 19], [4, 19], [5, 7]],
  [2, [3, 21], [2, 21], [3, 8]],
  [2, [5, 21], [2, 21], [6, 8]],
  [3, [4, 19], [3, 19], [4, 6]],
  [2, [3, 21], [2, 21], [3, 8]],
  [4, [5, 20], [4, 20], [5, 7]],
  [3, [4, 18], [3, 18], [4, 9]],
  [2, [3, 22], [2, 22], [3, 8]],
]

const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const

/** Los doce meses de 2027 de la R.D.; construcción y trabajo a domicilio no están en ella. */
function bps2027Calendars(): BpsMonthCalendar[] {
  return BPS_RD_2027.map(([banco, red, sede, giras], index) => {
    const month = `2027-${String(index + 1).padStart(2, '0')}`
    const day = (n: number) => `${month}-${String(n).padStart(2, '0')}`
    return {
      month,
      label: `${MONTH_NAMES[index]} de 2027`,
      paysFor: index === 0 ? 'diciembre de 2026' : `${MONTH_NAMES[index - 1]} de 2027`,
      rows: [
        {
          id: 'banco',
          how: 'Banco o dinero electrónico',
          who: 'Pasivos y activos, en todo el país; incluye la tarjeta de asignaciones con beneficio de IVA',
          from: day(banco),
          to: null,
        },
        {
          id: 'red',
          how: 'Locales de la red de cobranza',
          // Nota (**) de la R.D.: en enero El Dorado arranca un día después que las demás redes.
          who:
            index === 0
              ? 'Pasivos y activos, en Montevideo y el interior; los supermercados El Dorado empiezan el 6'
              : 'Pasivos y activos, en Montevideo y el interior',
          from: day(red[0]),
          to: day(red[1]),
        },
        {
          id: 'sede',
          how: 'Oficinas centrales del BPS',
          who: 'Pasivos y activos, en Montevideo',
          from: day(sede[0]),
          to: day(sede[1]),
        },
        {
          id: 'giras',
          how: 'Giras de pago del BPS',
          who: 'Pasivos, en el interior',
          from: day(giras[0]),
          to: day(giras[1]),
        },
      ],
      sources: [{ label: 'R.D. 40-56/2026 del Directorio del BPS', url: BPS_RD_2027_URL }],
    }
  })
}

/**
 * El calendario mensual sale días antes del pago y puede cambiar lo que fijó la resolución. En enero
 * de 2027 las giras terminan un día antes: manda el del mes, y la página da las dos fechas.
 */
function withMonthlyCalendar(calendar: BpsMonthCalendar): BpsMonthCalendar {
  if (calendar.month !== '2027-01') return calendar
  return {
    ...calendar,
    rows: calendar.rows.map(row => (row.id === 'giras' ? { ...row, to: '2027-01-12' } : row)),
    sources: [
      { label: 'Pasivos', url: BPS_ENERO_2027_PASIVOS_URL },
      { label: 'Activos', url: BPS_ENERO_2027_ACTIVOS_URL },
      ...calendar.sources,
    ],
    discrepancy: {
      summary: 'El último día de las giras de enero no es el mismo en dos documentos del BPS.',
      versions: [
        {
          source: 'El calendario de enero',
          says: 'que terminan el 12 de enero',
          url: BPS_ENERO_2027_PASIVOS_URL,
        },
        {
          source: 'La resolución del año',
          says: 'que terminan el 13 de enero',
          url: BPS_RD_2027_URL,
        },
      ],
      advice:
        'Mostramos la del calendario del mes, que es más nuevo. No lo dejes para el último día.',
      checkedOn: BPS_COBRO_VERIFIED_AT,
    },
  }
}

export const BPS_MONTH_CALENDARS: readonly BpsMonthCalendar[] = Object.freeze([
  {
    month: '2026-12',
    label: 'diciembre de 2026',
    paysFor: 'noviembre de 2026',
    rows: [
      {
        id: 'banco',
        how: 'Banco o dinero electrónico',
        who: 'Pasivos y activos, en todo el país; incluye la tarjeta de asignaciones con beneficio de IVA',
        from: '2026-12-02',
        to: null,
      },
      {
        id: 'red',
        how: 'Locales de la red de cobranza',
        who: 'Pasivos y activos, en Montevideo y el interior',
        from: '2026-12-03',
        to: '2026-12-21',
      },
      {
        id: 'sede',
        how: 'Oficinas centrales del BPS',
        who: 'Pasivos y activos, en Montevideo',
        from: '2026-12-02',
        to: '2026-12-21',
      },
      {
        id: 'giras',
        how: 'Giras de pago del BPS',
        who: 'Pasivos, en el interior',
        from: '2026-12-03',
        to: '2026-12-08',
      },
      {
        id: 'construccion',
        how: 'Construcción',
        who: 'Calendario propio, en todo el país',
        from: '2026-12-15',
        to: null,
      },
      {
        id: 'domicilio',
        how: 'Trabajo a domicilio',
        who: 'Calendario propio, en todo el país',
        from: '2026-12-22',
        to: null,
      },
    ],
    sources: [
      {
        label: 'Pasivos',
        url: 'https://www.bps.gub.uy/bps/file/22443/25/12-diciembre-2026-pasivos-calendario-publicacion-web.pdf',
      },
      {
        label: 'Activos',
        url: 'https://www.bps.gub.uy/bps/file/22438/26/12-diciembre-2026-activos-calendario-publicacion-web.pdf',
      },
      {
        label: 'Construcción',
        url: 'https://www.bps.gub.uy/bps/file/16596/70/12-diciembre-2026-construccion.pdf',
      },
      {
        label: 'Trabajo a domicilio',
        url: 'https://www.bps.gub.uy/bps/file/24211/2/12-diciembre-2026-trabajo-a-domicilio.pdf',
      },
    ],
  },
  ...bps2027Calendars().map(withMonthlyCalendar),
])

/** El mes de `now` en Uruguay, YYYY-MM. */
function uruguayMonth(now: Date): string {
  return now.toLocaleDateString('en-CA', { timeZone: 'America/Montevideo' }).slice(0, 7)
}

/** El calendario del mes de `now` en Uruguay, o null si ese mes no está cargado. */
export function bpsCalendarFor(now: Date): BpsMonthCalendar | null {
  const month = uruguayMonth(now)
  return BPS_MONTH_CALENDARS.find(calendar => calendar.month === month) ?? null
}

/** El calendario del mes siguiente al de `now` en Uruguay, o null si no está cargado. */
export function bpsNextCalendarFor(now: Date): BpsMonthCalendar | null {
  const [year, month] = uruguayMonth(now).split('-').map(Number) as [number, number]
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`
  return BPS_MONTH_CALENDARS.find(calendar => calendar.month === next) ?? null
}

/** Las formas de cobro del calendario de activos, que es el de las asignaciones familiares. */
const ACTIVOS_ROWS: ReadonlySet<string> = new Set(['banco', 'red', 'sede'])

/** Las filas de un mes que le sirven a quien cobra una asignación. */
export function bpsAsignacionRows(calendar: BpsMonthCalendar): BpsPaymentRow[] {
  return calendar.rows.filter(row => ACTIVOS_ROWS.has(row.id))
}

/** Este mes y el que viene, sólo con las fechas que le sirven a quien cobra una asignación. */
export function bpsAsignacionCalendars(now: Date): BpsMonthCalendar[] {
  return [bpsCalendarFor(now), bpsNextCalendarFor(now)].flatMap(calendar =>
    calendar ? [{ ...calendar, rows: bpsAsignacionRows(calendar) }] : []
  )
}

/** Los meses cargados de `year` que todavía no terminaron en Uruguay, para la tabla del año. */
export function bpsYearCalendars(now: Date, year: number): BpsMonthCalendar[] {
  const current = uruguayMonth(now)
  return BPS_MONTH_CALENDARS.filter(
    calendar => calendar.month.startsWith(`${year}-`) && calendar.month >= current
  )
}

/** «2 de diciembre» o «Del 3 al 21 de diciembre»; las dos puntas caen en el mismo mes. */
export function bpsPaymentRange(row: Pick<BpsPaymentRow, 'from' | 'to'>): string {
  const last = new Date(`${row.to ?? row.from}T00:00:00Z`).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
  return row.to ? `Del ${Number(row.from.slice(8))} al ${last}` : last
}

export interface BpsConsultChannel {
  id: string
  name: string
  how: string
  availability: string
  /**
   * Where tapping the channel's name takes you, when there is a place to go. Clarity
   * (24/11/2026) measured taps on «SMS al 1997» that did nothing: on a phone, that name is the
   * message itself. The telephone stays text: iOS does not open a `tel:` link with a `*`.
   */
  href?: string
}

/** Las cuatro vías que el propio BPS lista para consultar fecha y lugar de cobro. */
export const BPS_CONSULT_CHANNELS: readonly BpsConsultChannel[] = Object.freeze([
  {
    id: 'sms',
    name: 'SMS al 1997',
    how: 'Mandás un mensaje al 1997 con la palabra COBRO y tu número de cédula.',
    availability: 'Sin computadora ni datos: alcanza con la línea del celular.',
    // cobroSmsHref('') — written out because this list is built before that function runs.
    href: 'sms:1997?&body=COBRO%20',
  },
  {
    id: 'web',
    name: 'Servicio en línea',
    how: '«Consultar fecha y lugar de cobro de mis prestaciones», en el sitio del BPS.',
    availability: 'En línea, a cualquier hora.',
    href: 'https://www.bps.gub.uy/23774/como-se-cuando-cobro.html',
  },
  {
    id: 'telefono',
    name: 'Teléfono',
    how: '*1997 desde un celular, 0800 1997 desde un fijo o +598 1997 0000 desde el exterior.',
    availability: 'Lunes a viernes de 08:00 a 18:00 h.',
  },
  {
    id: 'presencial',
    name: 'Sucursal',
    how: 'Atención presencial en las sucursales del BPS.',
    availability: 'Lunes a viernes de 09:15 a 16:00 h.',
  },
])

/** Instrumentos de dinero electrónico que el BPS nombra junto con el pago bancario. */
export const BPS_ELECTRONIC_INSTRUMENTS: readonly string[] = Object.freeze([
  'Midinero',
  'DeAnda',
  'Prex',
  'OCA Blue',
])

/** Red descentralizada de cobro en Montevideo. */
export const BPS_NETWORKS_MONTEVIDEO: readonly string[] = Object.freeze([
  'Abitab',
  'Anda',
  'Redpagos',
])

/** Red descentralizada de cobro en el interior: suma los supermercados El Dorado. */
export const BPS_NETWORKS_INTERIOR: readonly string[] = Object.freeze([
  'Abitab',
  'Anda',
  'Redpagos',
  'supermercados El Dorado',
])

/** Lo que hay que llevar para cobrar en una boca de pago. */
export const BPS_REQUIRED_DOCUMENTS: readonly string[] = Object.freeze([
  'Cédula de identidad vigente.',
  'Apoderados, tutores y curadores: además, el último recibo o una fotocopia de la cédula de identidad del titular.',
])

/**
 * El texto exacto del SMS que hay que mandar al 1997, o `null` si la cédula no es plausible.
 *
 * Acepta la cédula como la escribe la gente —con puntos, guion o espacios— porque el número que
 * uno tiene a mano viene de la propia cédula, donde está puntuado. Se queda sólo con los dígitos,
 * DÍGITO VERIFICADOR INCLUIDO: el BPS pide el número de cédula, no el número sin verificador, y
 * recortarlo silenciosamente devolvería un mensaje que el 1997 no reconoce.
 *
 * El rango de 6 a 8 dígitos es a propósito ancho: las cédulas viejas se escriben con menos
 * dígitos que las nuevas y esta función no valida identidades, sólo evita armar un mensaje con
 * un campo vacío o con un teléfono pegado por error.
 */
export function cobroSmsText(cedula: string): string | null {
  const digits = (cedula ?? '').replace(/\D/g, '')
  if (digits.length < 6 || digits.length > 8) return null
  return `COBRO ${digits}`
}

/**
 * The SMS to the 1997 ready to send: with the cédula when it is complete, with «COBRO » and the
 * cursor after it when not. `?&body=` is the form both iOS and Android read. The page opens it
 * from a click handler and never writes it into an `href`: Clarity records the page's attributes,
 * and a cédula has no business there.
 */
export function cobroSmsHref(cedula: string): string {
  return `sms:1997?&body=${encodeURIComponent(cobroSmsText(cedula) ?? 'COBRO ')}`
}

export const BPS_COBRO_FAQ: readonly FaqItem[] = Object.freeze([
  {
    id: 'cuando-cobro',
    question: '¿Cómo sé cuándo cobro del BPS?',
    answer:
      'Mandá un SMS al 1997 con la palabra COBRO y tu número de cédula, o entrá al servicio en línea «Consultar fecha y lugar de cobro de mis prestaciones» del BPS. También podés llamar al *1997 desde un celular o al 0800 1997 desde un fijo, de lunes a viernes de 08:00 a 18:00 h.',
  },
  {
    id: 'mes-que-se-paga',
    question: '¿El pago de este mes es por este mes?',
    answer:
      'No: el BPS paga vencido. En su propio calendario, el pago que se cobra en diciembre de 2026 es el que corresponde a noviembre de 2026.',
  },
  {
    id: 'banco-o-boca',
    question: 'Cobro por banco. ¿Tengo que esperar mi fecha?',
    answer:
      'No. Quienes cobran por banco o por un instrumento de dinero electrónico (Midinero, DeAnda, Prex y OCA Blue) reciben el pago directamente en la cuenta el primer día del calendario de pagos del mes. El calendario por fecha rige para el cobro presencial.',
  },
  {
    id: 'donde-cobro',
    question: '¿Dónde se cobra?',
    answer:
      'En Montevideo, en el Edificio Sede del BPS y en la red descentralizada: Abitab, Anda o Redpagos. En el interior, en la red descentralizada de tu localidad: Abitab, Anda, Redpagos o supermercados El Dorado. Los pagos a domicilio en Montevideo y las giras de pago en el interior siguen como siempre.',
  },
  {
    id: 'que-llevar',
    question: '¿Qué documento hay que llevar?',
    answer:
      'La cédula de identidad vigente. Si cobrás como apoderado, tutor o curador, además el último recibo o una fotocopia de la cédula de identidad del titular.',
  },
  {
    id: 'activos-pasivos',
    question: '¿Es el mismo calendario para todas las prestaciones?',
    answer:
      'No. El BPS publica dos calendarios por mes, uno para las prestaciones de activos y otro para las de pasivos, y aparte los de construcción y trabajo a domicilio. Si cobrás en persona, el día que te toca dentro del período sale de la consulta con tu cédula.',
  },
])
