// app/utils/propertyTaxDepartments.ts
// Una página por departamento de la contribución inmobiliaria: `/contribucion-inmobiliaria-uruguay/<departamento>`.
//
// POR QUÉ. La contribución urbana y suburbana la fija cada intendencia (Constitución, art. 297,
// num. 1.º), así que la pregunta llega con el departamento adentro: «contribución inmobiliaria
// canelones», «pagar contribución montevideo». La página nacional explica por qué no hay una sola
// tasa y publica la escala de Montevideo; no puede contestar, para cada departamento, cuándo vence,
// qué descuento hay y dónde se paga. Eso es lo que hace cada ficha de este catálogo.
//
// QUÉ DEPARTAMENTOS, Y POR QUÉ NO LOS DIECINUEVE. Entra un departamento sólo si su intendencia
// publica en su propio sitio lo que la ficha promete (calendario, bonificaciones con su porcentaje,
// dónde se paga) y eso se pudo leer ahí. El 2026-12-20 se miraron cuatro:
//
//   - Montevideo y Canelones: entran.
//   - Maldonado: afuera. Su portal tributario publica las cinco cuotas y el 6 % de enero, pero con
//     las fechas de 2026 (ya vencidas) y sin el calendario ni la bonificación de 2027, y no publica
//     cómo se calcula. Una ficha con fechas pasadas y sin escala no se sostiene sola.
//   - Colonia: afuera. El calendario 2026 sólo apareció en prensa local citando a la intendencia;
//     en colonia.gub.uy no estaba. Un diario es una pista, no la fuente.
//
// LA REGLA DE CADA DATO. Todo lo de acá se leyó el 2026-12-20 en el sitio de la intendencia (o en
// su normativa) y lleva el `source` de donde salió. Lo que la intendencia no publica no se completa:
// va a `notPublished`, con la fecha en que se miró. En particular:
//
//   - Montevideo publica los MESES de las tres cuotas (marzo, julio y noviembre) y no el día; el
//     día lo trae la factura. Tampoco publicó todavía el cálculo del ejercicio 2027.
//   - Canelones publica el calendario 2026 día por día, pero el de 2027 todavía no está en su
//     sitio, y no publica la tabla de franjas y alícuotas vigente. La prensa ya informó fechas y un
//     sorteo para 2027: no entran hasta que estén en imcanelones.gub.uy.
//
// PURE module (sin runtime de Vue/Nuxt, imports relativos): lo leen la página, la guarda de la ruta
// y el sitemap.

import {
  CI_ADICIONALES,
  CI_CANALES_DE_PAGO,
  CI_ESCALA_2026,
  CI_MEDIOS,
  CI_TASA_ESPECIAL_TOPE,
  CI_TASA_GENERAL,
  type TramoCi,
} from './propertyTax'

/** La página nacional de la que cuelga la familia. */
export const CI_HUB_PATH = '/contribucion-inmobiliaria-uruguay'
export const CI_HUB_LABEL = 'Contribución inmobiliaria'

/** Día en que se contrastó todo este archivo contra los sitios de las intendencias. */
export const CI_DEPT_VERIFIED_AT = '2026-12-20'

export interface CiDeptSource {
  readonly id: string
  readonly label: string
  readonly url: string
  /** Día en que se leyó en esa página lo que el catálogo le atribuye. */
  readonly verifiedAt: string
}

/** Las fuentes de un departamento, todas leídas el día de `CI_DEPT_VERIFIED_AT`. */
function sourcesReadOn(list: readonly Omit<CiDeptSource, 'verifiedAt'>[]): readonly CiDeptSource[] {
  return Object.freeze(list.map(source => ({ ...source, verifiedAt: CI_DEPT_VERIFIED_AT })))
}

/** Un dato con la fuente de donde salió. */
export interface CiDeptFact {
  readonly text: string
  /** `id` de una entrada de `sources` del mismo departamento. */
  readonly source: string
}

/** Una fila del calendario: qué vence y cuándo. */
export interface CiDeptDue {
  readonly label: string
  readonly when: string
  readonly source: string
}

export interface CiDeptCalendar {
  /** El ejercicio del calendario, o la modalidad cuando la intendencia no publica días. */
  readonly title: string
  readonly rows: readonly CiDeptDue[]
  readonly notes: readonly CiDeptFact[]
}

export interface CiDeptBonus {
  readonly name: string
  /** Proporción (0.15 = 15 %). `null` cuando el beneficio no es un porcentaje del impuesto. */
  readonly rate: number | null
  /** Cómo lo dice la intendencia, sin adornos. */
  readonly condition: string
  readonly source: string
}

/** Un enlace oficial: pagar, consultar la deuda, bajar la factura. */
export interface CiDeptLink {
  readonly label: string
  readonly url: string
  readonly detail: string
  readonly source: string
}

export interface CiDeptFaq {
  readonly id: string
  readonly question: string
  readonly answer: string
}

export interface CiDepartamento {
  readonly slug: string
  readonly name: string
  /** Nombre de la intendencia, como se presenta. */
  readonly authority: string
  readonly title: string
  readonly description: string
  readonly heading: string
  /** El párrafo que abre la página: la respuesta antes que el detalle. */
  readonly lead: string
  /** Cuatro líneas que contestan sin bajar: cálculo, vencimientos, descuento, dónde. */
  readonly summary: readonly { readonly label: string; readonly text: string }[]
  readonly calculation: {
    readonly facts: readonly CiDeptFact[]
    /** La escala oficial, si la intendencia la publica. */
    readonly scale: readonly TramoCi[] | null
    readonly scaleYear: number | null
    readonly scaleSource: string | null
    /** Tope de la tasa especial del primer tramo, si la escala la tiene. */
    readonly specialRateCap: number | null
    /**
     * Un valor imponible para mostrar la liquidación por tramos con `contribucionBase`, la misma
     * cuenta de la página nacional. Sólo sirve con la escala de `CI_ESCALA_2026` (Montevideo).
     */
    readonly workedExample: number | null
  }
  readonly calendars: readonly CiDeptCalendar[]
  readonly bonuses: readonly CiDeptBonus[]
  readonly bonusNotes: readonly CiDeptFact[]
  readonly payment: readonly CiDeptFact[]
  readonly links: readonly CiDeptLink[]
  /** Multas y recargos por atraso. `null` cuando la intendencia no los publica en una norma vigente. */
  readonly late: readonly CiDeptFact[] | null
  readonly extras: readonly CiDeptFact[]
  /** Lo que se buscó y la intendencia no publica, a la fecha de `CI_DEPT_VERIFIED_AT`. */
  readonly notPublished: readonly string[]
  readonly faq: readonly CiDeptFaq[]
  readonly sources: readonly CiDeptSource[]
}

/**
 * Descuento total cuando dos bonificaciones se aplican una sobre el saldo de la otra.
 *
 * Canelones lo dice así: primero se calcula la de buen pagador y después la de pago contado sobre
 * lo que queda, por eso 15 % y 10 % no dan 25 % sino 23,5 %.
 */
export function stackedDiscount(rates: readonly number[]): number {
  const remaining = rates.reduce((left, rate) => left * (1 - rate), 1)
  return Math.round((1 - remaining) * 10000) / 10000
}

const pct = (rate: number): string =>
  `${(rate * 100).toLocaleString('es-UY', { maximumFractionDigits: 2 })} %`

// ---------------------------------------------------------------------------
// Montevideo
// ---------------------------------------------------------------------------

const MVD_SOURCES = sourcesReadOn([
  {
    id: 'tramite',
    label:
      'Intendencia de Montevideo — Contribución inmobiliaria (trámite, medios y lugares de pago)',
    url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/contribucion-inmobiliaria',
  },
  {
    id: 'calculo',
    label:
      'Intendencia de Montevideo — Cálculo de Contribución Inmobiliaria urbana y suburbana 2026 (PDF)',
    url: 'https://tramites.montevideo.gub.uy/sites/tramites.montevideo.gub.uy/files/tributos/documentos/2026_Calculo_Contribucio%CC%81n_Inmobiliaria.pdf',
  },
  {
    id: 'cuotas',
    label: 'Intendencia de Montevideo — Elegí cómo pagar la contribución inmobiliaria',
    url: 'https://montevideo.gub.uy/nuevas-opciones-para-pagar-tu-contribucion-inmobiliaria/cambio-en-las-cuotas-de-pago-de-la-contribucion-inmobiliaria',
  },
  {
    id: 'doce-cuotas',
    label:
      'Intendencia de Montevideo — Del 1 de octubre al 15 de diciembre se podrá adherir al pago en 12 cuotas (1/10/2026)',
    url: 'https://montevideo.gub.uy/noticias/del-1-de-octubre-al-15-de-diciembre-se-podra-adherir-al-pago-de-la-contribucion',
  },
  {
    id: 'sorteo',
    label: 'Intendencia de Montevideo — Sorteo de buenos pagadores 2026 (11/12/2026)',
    url: 'https://montevideo.gub.uy/noticias/sorteo-de-buenos-pagadores-2026',
  },
  {
    id: 'mora',
    label: 'TOTID, artículo A.53 — multas y recargos por mora (Decreto 38.513)',
    url: 'https://normativa.montevideo.gub.uy/content/a53',
  },
  {
    id: 'adicionales',
    label: 'TOTID, Sección II — Adicional Contribución Inmobiliaria (saneamiento y pluviales)',
    url: 'https://normativa.montevideo.gub.uy/articulos/89840',
  },
  {
    id: 'tasa-general',
    label: 'TOTID, artículo A.526 — base de cálculo de la Tasa General',
    url: 'https://normativa.montevideo.gub.uy/content/a526',
  },
])

const adicionalesMvd = CI_ADICIONALES.map(a => `${pct(a.proporcion)} de ${a.nombre}`).join(' y ')

const MONTEVIDEO: CiDepartamento = {
  slug: 'montevideo',
  name: 'Montevideo',
  authority: 'Intendencia de Montevideo',
  title: 'Contribución inmobiliaria Montevideo 2027: cuotas y pago',
  description:
    'En Montevideo se paga al contado, en 3 cuotas (marzo, julio y noviembre) o, desde enero de 2027, en 12. Escala de 0,25 % a 1,80 % y dónde pagar.',
  heading: 'Contribución inmobiliaria en Montevideo: cuotas, escala y dónde se paga',
  lead: 'La contribución de Montevideo se paga en una cuota, en tres (marzo, julio y noviembre) o, desde enero de 2027, en doce cuotas mensuales para quien lo eligió antes del 15 de diciembre. Ninguna de las opciones en cuotas tiene recargo. Se calcula por tramos sobre el valor imponible del padrón, y la factura ya no llega en papel: se recibe por WhatsApp o por correo.',
  summary: [
    {
      label: 'Cómo se calcula',
      text: 'Por tramos sobre el valor imponible de Catastro: de 0,25\u00A0% a 1,80\u00A0% en 2026.',
    },
    {
      label: 'Cuándo vence',
      text: 'En tres cuotas: marzo, julio y noviembre. O al contado, o en 12 cuotas desde enero de 2027.',
    },
    {
      label: 'Descuento',
      text: 'No hay porcentaje por pagar al contado; el premio al buen pagador es un sorteo.',
    },
    {
      label: 'Dónde se paga',
      text: 'En línea en «Mi gestión de facturas», desde los bancos, en cobranza descentralizada o por débito.',
    },
  ],
  calculation: {
    facts: [
      {
        text: 'Se cobra en relación al valor real del padrón (tierra y mejoras) que fija la Dirección Nacional de Catastro. En la factura figura como «valor imponible».',
        source: 'tramite',
      },
      {
        text: 'La escala es progresiva: cuando el valor supera un tramo, la alícuota del tramo siguiente se aplica sólo a la diferencia, no al total.',
        source: 'calculo',
      },
      {
        text: `Si el valor imponible es menor a $\u00A0${CI_TASA_ESPECIAL_TOPE.toLocaleString('es-UY')}, el primer tramo paga 0,18\u00A0% en vez de 0,25\u00A0% (Decreto 38.156).`,
        source: 'calculo',
      },
      {
        text: 'La intendencia toma como referencia una contribución promedio de unos $\u00A026.000 al año: en 12 cuotas serían poco más de $\u00A02.000 por mes.',
        source: 'doce-cuotas',
      },
    ],
    scale: CI_ESCALA_2026,
    scaleYear: 2026,
    scaleSource: 'calculo',
    specialRateCap: CI_TASA_ESPECIAL_TOPE,
    workedExample: 4_000_000,
  },
  calendars: [
    {
      title: 'Las tres modalidades, desde 2027',
      rows: [
        { label: 'Al contado', when: 'El total del año en un solo pago.', source: 'cuotas' },
        {
          label: 'Tres cuotas',
          when: 'Marzo, julio y noviembre.',
          source: 'cuotas',
        },
        {
          label: 'Doce cuotas',
          when: 'Una por mes, desde enero de 2027, para quien se adhirió entre el 1/10 y el 15/12/2026.',
          source: 'doce-cuotas',
        },
      ],
      notes: [
        {
          text: 'La adhesión a las 12 cuotas cerró el 15 de diciembre de 2026, y durante 2027 no se puede cambiar la modalidad elegida. Quien no eligió sigue pagando como antes.',
          source: 'doce-cuotas',
        },
        {
          text: 'Las opciones en cuotas no tienen recargo.',
          source: 'tramite',
        },
      ],
    },
  ],
  bonuses: [
    {
      name: 'Sorteo de buenos pagadores',
      rate: 1,
      condition:
        'Entre quienes pagaron en fecha todo lo vencido en los 12 meses anteriores, sin convenios ni deudas. El de 2026 se sorteó el 11 de diciembre: 500 cuentas, y 200 más entre quienes reciben la factura por correo, no pagan en todo 2027 la contribución, la Tasa General ni la tarifa de saneamiento.',
      source: 'sorteo',
    },
  ],
  bonusNotes: [
    {
      text: 'La Intendencia no publica un descuento por pagar el año al contado: en su página del tributo, pagar en una cuota, en tres o en doce cuesta lo mismo.',
      source: 'tramite',
    },
    {
      text: 'Los ganadores del sorteo no hacen ningún trámite: la exoneración se aplica sola y la factura siguiente llega en $\u00A00.',
      source: 'sorteo',
    },
  ],
  payment: [
    ...CI_CANALES_DE_PAGO.map(text => ({ text, source: 'tramite' })),
    {
      text: `Medios: ${CI_MEDIOS.admitidos.join(', ').toLowerCase()}. ${CI_MEDIOS.excluido}`,
      source: 'tramite',
    },
    {
      text: 'Desde 2027 la factura no se manda en papel: llega por WhatsApp (escribiendo «mi contribución» al 099 019 500) o por correo electrónico.',
      source: 'doce-cuotas',
    },
  ],
  links: [
    {
      label: 'Mi gestión de facturas',
      url: 'https://mi.montevideo.gub.uy/app/migf/',
      detail:
        'Pagar en línea, ver la deuda y pedir la factura digital. Pide usuario gub.uy, el número de padrón y el de cuenta corriente.',
      source: 'tramite',
    },
    {
      label: 'WhatsApp de la Intendencia, 099 019 500',
      url: 'https://api.whatsapp.com/send?phone=59899019500',
      detail: 'Escribiendo «mi contribución» se asocia la cuenta y se recibe la factura.',
      source: 'cuotas',
    },
    {
      label: 'La página del tributo en el portal de trámites',
      url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/contribucion-inmobiliaria',
      detail: 'Medios y lugares de pago, y el PDF del cálculo del ejercicio.',
      source: 'tramite',
    },
  ],
  late: [
    {
      text: 'Hasta el día 30 después del vencimiento: multa de 0,5\u00A0% por día, lineal, sobre lo que quedó sin pagar.',
      source: 'mora',
    },
    {
      text: 'Desde el día 30: la multa pasa a ser de 15\u00A0%, y el monto se ajusta por IPC.',
      source: 'mora',
    },
    {
      text: 'Además, desde el día siguiente al vencimiento corre un recargo: una tasa anual igual a la variación del IPC de 12 meses más la tasa media de los préstamos de vivienda en UI, a noviembre del año anterior.',
      source: 'mora',
    },
  ],
  extras: [
    {
      text: `Sobre el importe del impuesto van dos adicionales: ${adicionalesMvd}.`,
      source: 'adicionales',
    },
    {
      text: `En el mismo papel viaja la Tasa General: ${(CI_TASA_GENERAL.alicuota * 1000).toLocaleString('es-UY')}\u00A0‰ del aforo con un mínimo de $\u00A0${CI_TASA_GENERAL.minimoMensual} por mes, y no la debe el propietario sino quien ocupa la vivienda.`,
      source: 'tasa-general',
    },
  ],
  notPublished: [
    'El día exacto de vencimiento de cada cuota: la Intendencia publica los meses (marzo, julio y noviembre) y el día lo trae la factura.',
    'La escala del ejercicio 2027: el portal de trámites todavía ofrece sólo el cálculo de 2026.',
  ],
  faq: [
    {
      id: 'cuotas-mvd',
      question: '¿En cuántas cuotas se paga la contribución en Montevideo?',
      answer:
        'Al contado, en tres cuotas (marzo, julio y noviembre) o, desde enero de 2027, en doce cuotas mensuales para quien se adhirió entre el 1 de octubre y el 15 de diciembre de 2026. Las opciones en cuotas no tienen recargo, y durante 2027 la modalidad elegida no se puede cambiar.',
    },
    {
      id: 'descuento-mvd',
      question: '¿Hay descuento por pagar el año entero?',
      answer:
        'La Intendencia no publica un porcentaje de descuento por pagar al contado. El premio al buen pagador es un sorteo: en el de diciembre de 2026, 700 cuentas quedaron exoneradas de la contribución, la Tasa General y la tarifa de saneamiento durante todo 2027.',
    },
    {
      id: 'factura-mvd',
      question: 'No me llegó la factura. ¿Dónde la consigo?',
      answer:
        'Desde 2027 la factura no se manda en papel. Se recibe por WhatsApp escribiendo «mi contribución» al 099 019 500, o por correo, y se puede ver y pagar en «Mi gestión de facturas» con usuario gub.uy, el número de padrón y el de cuenta corriente.',
    },
    {
      id: 'transferencia-mvd',
      question: '¿Puedo pagarla por transferencia bancaria?',
      answer:
        'No. La Intendencia aclara que la transferencia electrónica no es válida para este impuesto. Sí se puede pagar en línea desde su sitio o desde las plataformas de los bancos, con débito automático, en efectivo, cheque, letra de cambio o tarjeta de débito.',
    },
    {
      id: 'atraso-mvd',
      question: '¿Qué pasa si pago tarde?',
      answer:
        'Hasta el día 30 después del vencimiento la multa es de 0,5\u00A0% por día sobre lo impago; desde el día 30 pasa a 15\u00A0% y el monto se ajusta por IPC. Encima corre un recargo desde el día siguiente al vencimiento. Lo dice el artículo A.53 del Texto Ordenado de Montevideo.',
    },
  ],
  sources: MVD_SOURCES,
}

// ---------------------------------------------------------------------------
// Canelones
// ---------------------------------------------------------------------------

const CAN_SOURCES = sourcesReadOn([
  {
    id: 'deuda',
    label:
      'Gobierno de Canelones — Consulta de deuda (bonificaciones de buen pagador y pago contado)',
    url: 'https://www.imcanelones.gub.uy/servicios/consultas/consulta-deuda',
  },
  {
    id: 'calendario',
    label: 'Gobierno de Canelones — Calendario de pagos 2026',
    url: 'https://www.imcanelones.gub.uy/servicios/consultas/calendario-pagos-2026',
  },
  {
    id: 'beneficios-2026',
    label:
      'Gobierno de Canelones — Beneficios vigentes del 10\u00A0% y 15\u00A0% para pagos de la contribución urbana y suburbana (19/1/2026)',
    url: 'https://www.imcanelones.gub.uy/noticias/beneficios-vigentes-del-10-15-pagos-contribucion-urbana-suburbana',
  },
  {
    id: 'pago-en-linea',
    label: 'Gobierno de Canelones — Pago en línea',
    url: 'https://www.imcanelones.gub.uy/servicios/tramites-y-servicios/pago-en-linea',
  },
  {
    id: 'medios',
    label: 'Gobierno de Canelones — Medios de pago de Contribución Inmobiliaria',
    url: 'https://www.imcanelones.gub.uy/servicios/tr%C3%A1mites-y-servicios/medios-pago-contribucion-inmobiliaria-canelones',
  },
  {
    id: 'duplicado',
    label: 'Gobierno de Canelones — Duplicado de recibo de pago',
    url: 'https://www.imcanelones.gub.uy/servicios/tramites-y-servicios/duplicado-de-recibo-pago',
  },
  {
    id: 'aforo',
    label:
      'Gobierno de Canelones — Resolución 11/00190, reglamentación del Decreto 8/2010 de la Junta Departamental (PDF)',
    url: 'https://www.imcanelones.gub.uy/sites/default/files/2025-06/resolucion_11_00190_decreto_8_10.pdf',
  },
])

const CAN_BUEN_PAGADOR = 0.15
const CAN_CONTADO = 0.1

const CANELONES: CiDepartamento = {
  slug: 'canelones',
  name: 'Canelones',
  authority: 'Gobierno de Canelones',
  // Sin año: el calendario publicado es el de 2026 y la intendencia todavía no publicó el de 2027.
  title: 'Contribución inmobiliaria Canelones: descuentos y pago',
  description: `Canelones descuenta ${pct(CAN_BUEN_PAGADOR)} al buen pagador y ${pct(CAN_CONTADO)} por pagar el año entero antes del primer vencimiento: hasta ${pct(stackedDiscount([CAN_BUEN_PAGADOR, CAN_CONTADO]))}. Cuotas, dónde pagar y la deuda.`,
  heading: 'Contribución inmobiliaria en Canelones: descuentos, cuotas y dónde se paga',
  lead: `En Canelones la contribución urbana y suburbana se paga en seis cuotas, una cada dos meses, y tiene dos descuentos que se suman: ${pct(CAN_BUEN_PAGADOR)} si el padrón terminó el año anterior al día y ${pct(CAN_CONTADO)} si pagás el año entero antes del primer vencimiento. Juntos dan ${pct(stackedDiscount([CAN_BUEN_PAGADOR, CAN_CONTADO]))}, no 25\u00A0%, porque el segundo se calcula sobre lo que deja el primero.`,
  summary: [
    {
      label: 'Cómo se calcula',
      text: 'Sobre el valor de aforo de Catastro, por franjas. La tabla vigente no está publicada: el monto de tu padrón sale en la consulta de deuda.',
    },
    {
      label: 'Cuándo vence',
      text: 'Seis cuotas: en 2026, el 18/2, 15/4, 15/6, 17/8, 15/10 y 15/12. El calendario 2027 todavía no está publicado.',
    },
    {
      label: 'Descuento',
      text: `${pct(CAN_BUEN_PAGADOR)} buen pagador + ${pct(CAN_CONTADO)} pago contado = hasta ${pct(stackedDiscount([CAN_BUEN_PAGADOR, CAN_CONTADO]))}.`,
    },
    {
      label: 'Dónde se paga',
      text: 'En línea en la pasarela de la intendencia, en las redes de cobranza, en la oficina central o en los municipios.',
    },
  ],
  calculation: {
    facts: [
      {
        text: 'La base es el valor de aforo que tiene el padrón en la Dirección Nacional de Catastro: así lo fija la reglamentación del Decreto 8/2010, que la intendencia publica.',
        source: 'aforo',
      },
      {
        text: 'Sobre ese valor se arma el Valor Imponible Municipal y el impuesto sale por franjas. Las franjas se actualizan con los coeficientes que fija el Poder Ejecutivo para los valores inmobiliarios, y los mínimos y las tasas, cada año con el IPC de noviembre a noviembre.',
        source: 'aforo',
      },
      {
        text: 'Si la diferencia entre el aforo de Catastro y el valor real de un padrón supera el 100\u00A0%, la intendencia puede tomar el valor real como aforo.',
        source: 'aforo',
      },
    ],
    scale: null,
    scaleYear: null,
    scaleSource: null,
    specialRateCap: null,
    workedExample: null,
  },
  calendars: [
    {
      title: 'Calendario 2026',
      rows: [
        {
          label: 'Urbana y suburbana',
          when: '18/2, 15/4, 15/6, 17/8, 15/10 y 15/12 (todos los padrones).',
          source: 'calendario',
        },
        {
          label: 'Rural',
          when: '15/5, 15/7, 15/9 y 15/11 (todos los padrones).',
          source: 'calendario',
        },
      ],
      notes: [
        {
          text: 'El calendario es uno solo para todos los padrones: no depende del último dígito.',
          source: 'calendario',
        },
        {
          text: 'El descuento por pago contado de 2026 se podía tomar hasta el 18 de febrero inclusive, el día del primer vencimiento.',
          source: 'beneficios-2026',
        },
      ],
    },
  ],
  bonuses: [
    {
      name: 'Buen pagador',
      rate: CAN_BUEN_PAGADOR,
      condition:
        'Si al terminar el año anterior el padrón estaba al día y sin deuda convenida de ese año. Se calcula sobre el total a pagar del año, sin la TSA.',
      source: 'deuda',
    },
    {
      name: 'Pago contado',
      rate: CAN_CONTADO,
      condition:
        'Si se pagan todas las cuotas del año antes del primer vencimiento. También sobre el total, sin la TSA.',
      source: 'deuda',
    },
  ],
  bonusNotes: [
    {
      text: `Si corresponden las dos, primero se calcula la de buen pagador y después la de pago contado sobre el saldo: el máximo es ${pct(stackedDiscount([CAN_BUEN_PAGADOR, CAN_CONTADO]))}.`,
      source: 'deuda',
    },
    {
      text: 'Las dos bonificaciones son sólo para la contribución urbana y suburbana: la rural no las tiene.',
      source: 'deuda',
    },
  ],
  payment: [
    {
      text: 'En línea, en la pasarela de pagos de la intendencia, ingresando con usuario ID Uruguay. Paga con BROU, Bandes, BBVA, Santander, Banque Heritage, BTG Pactual, Scotiabank, Itaú, Banred y Prex.',
      source: 'pago-en-linea',
    },
    {
      text: 'En efectivo, en las redes externas de cobranza.',
      source: 'medios',
    },
    {
      text: 'Con tarjeta de débito o de crédito, en la oficina central (Tomás Berreta 370, Canelones) o en un Municipio de cercanía, de lunes a viernes de 9:00 a 15:30.',
      source: 'medios',
    },
  ],
  links: [
    {
      label: 'Consulta de deuda',
      url: 'https://www.imcanelones.gub.uy/servicios/consultas/consulta-deuda',
      detail:
        'Lo que debe el padrón, con montos y vencimientos. También se puede suscribir al informe de deuda.',
      source: 'deuda',
    },
    {
      label: 'Pagar en línea',
      url: 'https://pasarelapagos.imcanelones.gub.uy/pasarela-frontend/',
      detail: 'La pasarela de pagos de la intendencia, con usuario ID Uruguay.',
      source: 'pago-en-linea',
    },
    {
      label: 'Duplicado del recibo',
      url: 'https://www.imcanelones.gub.uy/servicios/tramites-y-servicios/duplicado-de-recibo-pago',
      detail: 'El comprobante de una factura ya pagada.',
      source: 'duplicado',
    },
  ],
  late: null,
  extras: [
    {
      text: 'La factura de la contribución urbana y suburbana suma los tributos conexos y la Tasa de Servicio Administrativo (TSA). Los descuentos no se aplican a la TSA.',
      source: 'aforo',
    },
  ],
  notPublished: [
    'El calendario de cuotas de 2027: el sitio de la intendencia publica el de 2026 y la página del de 2027 todavía no existe.',
    'La tabla de franjas, alícuotas y mínimos vigente.',
    'Las multas y recargos por pagar tarde, en una página o una norma vigente del sitio.',
  ],
  faq: [
    {
      id: 'descuento-can',
      question: '¿Cuánto descuento tiene la contribución en Canelones?',
      answer: `Dos que se suman: ${pct(CAN_BUEN_PAGADOR)} si el padrón terminó el año anterior al día y sin deuda convenida, y ${pct(CAN_CONTADO)} si pagás todas las cuotas antes del primer vencimiento. Primero se aplica el de buen pagador y después el de contado sobre el saldo, así que el máximo es ${pct(stackedDiscount([CAN_BUEN_PAGADOR, CAN_CONTADO]))}. Ninguno se aplica a la Tasa de Servicio Administrativo.`,
    },
    {
      id: 'cuotas-can',
      question: '¿Cuándo vence la contribución en Canelones?',
      answer:
        'Son seis cuotas, una cada dos meses. En 2026 la urbana y suburbana venció el 18 de febrero, el 15 de abril, el 15 de junio, el 17 de agosto, el 15 de octubre y el 15 de diciembre, igual para todos los padrones. La rural vence en mayo, julio, setiembre y noviembre. El calendario 2027 todavía no está en el sitio de la intendencia.',
    },
    {
      id: 'pagar-can',
      question: '¿Cómo pago la contribución de Canelones por internet?',
      answer:
        'En la pasarela de pagos de la intendencia, ingresando con usuario ID Uruguay. Acepta BROU, Bandes, BBVA, Santander, Banque Heritage, BTG Pactual, Scotiabank, Itaú, Banred y Prex. En efectivo se paga en las redes de cobranza, y con tarjeta en la oficina central o en los municipios.',
    },
    {
      id: 'rural-can',
      question: '¿La contribución rural tiene los mismos descuentos?',
      answer:
        'No. La intendencia aclara que las bonificaciones de buen pagador y de pago contado son sólo para la contribución urbana y suburbana. La rural tiene su propio calendario: cuatro cuotas, en mayo, julio, setiembre y noviembre.',
    },
  ],
  sources: CAN_SOURCES,
}

// ---------------------------------------------------------------------------
// El catálogo
// ---------------------------------------------------------------------------

const DEPARTAMENTOS: readonly CiDepartamento[] = Object.freeze([MONTEVIDEO, CANELONES])

export function ciDepartamentoSlugs(): string[] {
  return DEPARTAMENTOS.map(d => d.slug)
}

export function isCiDepartamentoSlug(slug: string): boolean {
  return DEPARTAMENTOS.some(d => d.slug === slug)
}

export function ciDepartamentoPath(slug: string): string {
  return `${CI_HUB_PATH}/${slug}`
}

export function getCiDepartamento(slug: string): CiDepartamento | undefined {
  return DEPARTAMENTOS.find(d => d.slug === slug)
}

export function listCiDepartamentos(): readonly CiDepartamento[] {
  return DEPARTAMENTOS
}

/** La fuente de un dato, por su `id`. Tira si el catálogo nombra una fuente que no declaró. */
export function ciDeptSource(dept: CiDepartamento, id: string): CiDeptSource {
  const source = dept.sources.find(s => s.id === id)
  if (!source) throw new Error(`Fuente desconocida «${id}» en ${dept.slug}`)
  return source
}
