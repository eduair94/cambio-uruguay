// 2026-12-07: aumento-salarial-uruguay. Cada enero se busca «aumento salarial enero», «ajuste
// salarial enero», «aumento públicos» y «aumento sueldo mínimo», y el sitio sólo contestaba el de
// las jubilaciones. La guía NO lleva ninguna cifra escrita a mano: todo sale de
// `utils/aumentoSalarial.ts`, y la prosa tiene tres versiones (pendiente, parcial, definitivo) que
// se eligen solas cuando se cargan las constantes de 2027 de ese módulo.
//
// ENLACES QUE FALTAN A PROPÓSITO. Dos vecinas naturales no se enlazan todavía: la guía del aumento
// de jubilaciones (la última sección explica por qué suben otro número) y la de cómo pedir un
// aumento de sueldo. Las dos están en la deuda de `tests/unit/enlacesDeContextoGuias.test.ts`
// (ningún enlace de contexto entrante) y las dos tienen una ventana de medición abierta en
// `docs/seo/experiments.json` (hasta el 21/12 y el 24/12/2026): darles su primer enlace ahora
// ensuciaría esas dos mediciones. Cuando `npm run seo_debt` las dé por libres, van en
// `inflacionYJubilaciones()` y en `sectorPrivado()`.
import type { Guide, GuideSection } from './guides'
import {
  AUMSAL_2027,
  AUMSAL_ANIO,
  AUMSAL_PASIVIDADES_2026_PCT,
  AUMSAL_SMN_2026,
  AUMSAL_VERIFIED_AT,
  GRUPO19_RESIDUAL,
  GRUPO21,
  GRUPO21_MINIMOS_JULIO_2026,
  GRUPO9_SUB01,
  IPC_REFERENCIA,
  LINEAMIENTOS_FECHA,
  LINEAMIENTOS_MARGEN_NIVEL_1,
  LINEAMIENTOS_MARGEN_NIVEL_2,
  LINEAMIENTOS_MESAS,
  LINEAMIENTOS_NIVELES,
  MTSS_CONSEJOS_URL,
  MTSS_CONSULTAS_URL,
  PUBLICO_2026_NORMA,
  PUBLICO_2026_PCT,
  PUBLICO_2026_PROMULGADO,
  PUBLICO_2026_URL,
  PUBLICO_MARGEN_CORRECTIVO_2027,
  SMN_2026_ANUNCIO_FECHA,
  SMN_2026_ENERO_PCT,
  SMN_2026_JULIO_PCT,
  SMN_2026_URL,
  type AumSal2027,
  aumSalEstado,
  aumSalFecha,
  aumSalFechaCorta,
  aumSalFranjaTexto,
  aumSalFranjasActa,
  aumSalSmnDecretado,
  aumSalSources,
  formatAumSalPct,
  formatAumSalUyu,
} from './aumentoSalarial'

export const AUMENTO_SALARIAL_SLUG = 'aumento-salarial-uruguay'

const pct = formatAumSalPct
const uyu = formatAumSalUyu
const anio = AUMSAL_ANIO
const smn = AUMSAL_SMN_2026
const pautaEnero = LINEAMIENTOS_NIVELES.map(n => pct(n.enero2027Pct))
/** «3,5 %, 3,2 % o 2,7 %»: la pauta del 1.º de enero, de la franja baja a la alta. */
const pautaEneroTexto = `${pautaEnero.slice(0, -1).join(', ')} o ${pautaEnero.at(-1)}`
const PAGO = 'Se cobra en los primeros días de febrero.'

/** El `<title>` sin la marca. Es el mismo en los tres estados: el número no va en el título. */
export function aumentoSalarialTitle(): string {
  return `Aumento salarial de enero ${anio} en Uruguay`
}

/** La descripción del snippet: quién cobra y cuándo, con lo que se sepa en cada momento. */
export function aumentoSalarialDescription(state: AumSal2027 = AUMSAL_2027): string {
  const publico = state.publicoPct
  const minimo = state.smnEnero
  if (publico !== null && minimo !== null)
    return `Públicos ${pct(publico)}, salario mínimo ${uyu(minimo)} y privados según el acta de su grupo, desde enero de ${anio}. ${PAGO}`
  if (publico !== null)
    return `Públicos: ${pct(publico)} desde enero de ${anio}. Privados: según el acta de su grupo. El salario mínimo espera su decreto. ${PAGO}`
  if (minimo !== null)
    return `Salario mínimo: ${uyu(minimo)} desde enero de ${anio}. Privados, según el acta de su grupo; públicos, esperan decreto. ${PAGO}`
  return `En enero de ${anio} suben los privados según el acta de su grupo; públicos y salario mínimo esperan decreto. ${PAGO}`
}

/** Una frase sobre los funcionarios, según esté o no el decreto de 2027. */
function frasePublico(state: AumSal2027): string {
  return state.publicoPct !== null
    ? `Los funcionarios de la Administración Central suben ${pct(state.publicoPct)} desde el 1.º de enero de ${anio}${state.publicoNorma ? `, por el ${state.publicoNorma}` : ''}.`
    : `Los funcionarios de la Administración Central también tienen ajuste el 1.º de enero por ley, pero el porcentaje de ${anio} todavía no se publicó: sale por decreto del Poder Ejecutivo, y el de 2026 se firmó el ${aumSalFecha(PUBLICO_2026_PROMULGADO)}.`
}

/** El tramo de julio del salario mínimo de 2027, si se conoce: `', y a $ 27.150 desde el 1.º de julio, 3,2 % más'`. */
function tramoJulio(state: AumSal2027): string {
  const julio = state.smnJulio ?? null
  if (julio === null) return ''
  const julioPct = state.smnJulioPct ?? null
  return `, y a ${uyu(julio)} desde el 1.º de julio${julioPct !== null ? `, ${pct(julioPct)} más` : ''}`
}

/** Una frase sobre el salario mínimo nacional: decretado, sólo anunciado o todavía sin publicar. */
function fraseMinimo(state: AumSal2027): string {
  if (state.smnEnero === null)
    return `El salario mínimo nacional de ${anio} todavía no se publicó: el de 2026 lo presentó el Gobierno el ${aumSalFecha(SMN_2026_ANUNCIO_FECHA)} y el decreto se firmó el ${aumSalFecha(smn.promulgado)}.`
  const sube = `El salario mínimo nacional ${aumSalSmnDecretado(state) ? 'es de' : 'pasa a'} ${uyu(state.smnEnero)} por mes desde el 1.º de enero de ${anio}${state.smnEneroPct !== null ? `, ${pct(state.smnEneroPct)} más` : ''}${tramoJulio(state)}`
  if (!aumSalSmnDecretado(state) && state.smnFecha)
    return `${sube}: lo anunció el Gobierno el ${aumSalFecha(state.smnFecha)} y falta que se firme el decreto.`
  return `${sube}${state.smnNorma ? ` (${state.smnNorma})` : ''}.`
}

function quienCobra(state: AumSal2027): GuideSection {
  const estado = aumSalEstado(state)
  const falta =
    estado === 'definitivo'
      ? ''
      : ` Lo que falta y dónde aparece: ${[
          state.publicoPct === null
            ? 'el ajuste de los funcionarios, en el decreto del Poder Ejecutivo de enero'
            : '',
          state.smnEnero === null
            ? 'el salario mínimo, en su decreto, que en 2025 salió a fin de diciembre'
            : aumSalSmnDecretado(state)
              ? ''
              : 'el decreto del salario mínimo, que el Gobierno ya anunció',
          state.ipc2026Pct === null
            ? `la inflación de 2026, en el IPC de diciembre del INE, que publicó el de noviembre el ${aumSalFechaCorta(IPC_REFERENCIA.publicadoEl)}`
            : '',
        ]
          .filter(Boolean)
          .join('; ')}.`
  // «Dónde se publica» nombra páginas del MTSS: cada celda enlaza a la suya (Clarity, 12/2026:
  // la gente tocaba «El acta de tu grupo…» y no pasaba nada).
  const dondeGrupos = 'El acta de tu grupo y subgrupo, en la página del MTSS'
  const dondeG21 = `Acta del ${aumSalFechaCorta(GRUPO21.actaFecha)}, en el MTSS`
  const dondeG19 = `Acta del ${aumSalFechaCorta(GRUPO19_RESIDUAL.actaFecha)}, en el MTSS`
  const dondeG9 = `Acta del ${aumSalFechaCorta(GRUPO9_SUB01.actaFecha)}, en el MTSS`
  const dondeConsulta = 'La página de tu grupo en el MTSS, o su consulta gratuita'
  // Las celdas del decreto también enlazan: «Decreto del Poder Ejecuti…» era la tercera celda más
  // tocada de la página sin respuesta (Clarity, 14–17/12/2026).
  const dondePublico =
    state.publicoNorma ?? `Decreto del Poder Ejecutivo, en IMPO (en 2026, el ${PUBLICO_2026_NORMA})`
  const dondeMinimo =
    state.smnNorma ?? `Decreto del Poder Ejecutivo, en IMPO (en 2026, el ${smn.decreto})`
  const links: Record<string, string> = {
    [dondeGrupos]: MTSS_CONSEJOS_URL,
    [dondeG21]: GRUPO21.pdfUrl,
    [dondeG19]: GRUPO19_RESIDUAL.pdfUrl,
    [dondeG9]: GRUPO9_SUB01.pdfUrl,
    [dondeConsulta]: MTSS_CONSULTAS_URL,
    [dondePublico]: state.publicoUrl ?? PUBLICO_2026_URL,
    [dondeMinimo]: state.smnUrl ?? SMN_2026_URL,
  }
  const rows: string[][] = [
    [
      'Privados en Consejos de Salarios',
      `Pauta del 1/1/${anio}: ${pautaEneroTexto} según tu nivel de sueldo. Cada grupo firma su acta.`,
      dondeGrupos,
    ],
    [
      'Servicio doméstico (Grupo 21)',
      `${pautaEneroTexto} según la franja; mínimo general de ${uyu(GRUPO21.minimosEnero2027[0].mensual)} por 44 horas.`,
      dondeG21,
    ],
    [
      'Servicios no incluidos en otros grupos (Grupo 19 residual)',
      `${aumSalFranjasActa(GRUPO19_RESIDUAL.franjas)}.`,
      dondeG19,
    ],
    [
      'Construcción (Grupo 9, subgrupo 01)',
      `Sin ajuste en enero: ajusta cada 1.º de abril; el próximo, el ${aumSalFechaCorta(GRUPO9_SUB01.proximoAjuste)}.`,
      dondeG9,
    ],
    [
      'Comercio (Grupo 10) y rurales',
      'Cada subgrupo tiene su acta; esta guía no las leyó una por una.',
      dondeConsulta,
    ],
    [
      'Funcionarios de la Administración Central',
      state.publicoPct !== null
        ? `${pct(state.publicoPct)} desde el 1/1/${anio}.`
        : `Todavía no se publicó. En 2026 fue ${pct(PUBLICO_2026_PCT)}.`,
      dondePublico,
    ],
    [
      'Salario mínimo nacional',
      state.smnEnero !== null
        ? `${uyu(state.smnEnero)} desde el 1/1/${anio}${state.smnJulio != null ? ` y ${uyu(state.smnJulio)} desde el 1/7/${anio}` : ''}.${aumSalSmnDecretado(state) ? '' : ' Anunciado; falta el decreto.'}`
        : `Todavía no se publicó. Hoy es ${uyu(smn.julio)}.`,
      dondeMinimo,
    ],
  ]
  // La primera celda (quién) lleva al mismo lugar que la última: «Funcionarios de la Admini…»,
  // «Comercio (Grupo…» y «Construcción (Grupo…» se tocaban sin respuesta (Clarity, 14–17/12/2026).
  for (const [quien, , donde] of rows) {
    if (quien && donde && links[donde]) links[quien] = links[donde]
  }
  return {
    heading: `¿Quién cobra aumento en enero de ${anio}?`,
    body: `Casi todos los trabajadores privados que negocian en los Consejos de Salarios: su sueldo sube el 1.º de enero de ${anio}. Cuánto, depende del acta de tu grupo y de tu nivel de sueldo. Los públicos y el salario mínimo van por otra vía.`,
    blocks: [
      {
        type: 'list',
        items: [
          '**Por qué en enero:** la ronda que empezó en 2025 tiene un ajuste en esa fecha.',
          `**Pauta del Poder Ejecutivo:** ${pautaEneroTexto}. La siguieron las dos actas que leímos: la del servicio doméstico y la del Grupo 19 residual.`,
          '**Excepciones:** hay, como la construcción, que ajusta en abril.',
          `**Funcionarios públicos:** ${frasePublico(state)}`,
          `**Salario mínimo:** ${fraseMinimo(state)}`,
        ],
      },
      {
        type: 'text',
        text: `El aumento de enero llega con el sueldo de enero, que se cobra en los primeros días de febrero.${falta}`,
      },
    ],
    table: {
      headers: ['Quién', 'Qué se sabe hoy', 'Dónde se publica'],
      rows,
      links,
    },
  }
}

function sectorPrivado(): GuideSection {
  const [n1, n2] = LINEAMIENTOS_NIVELES
  return {
    heading: `¿Cuánto aumenta el sector privado en enero de ${anio}?`,
    body: 'Depende del acta que firmó tu grupo y de tu sueldo nominal. La tabla es la de la presentación del MTSS, pero es sólo una pauta: lo que vale para vos es el acta, con sus franjas actualizadas por inflación.',
    blocks: [
      {
        type: 'list',
        items: [
          `**Origen de la pauta:** el Poder Ejecutivo presentó el ${aumSalFecha(LINEAMIENTOS_FECHA)} los lineamientos de la 11.ª ronda de Consejos de Salarios, para ${LINEAMIENTOS_MESAS} mesas.`,
          `**Lo que prevén los lineamientos:** convenios de dos años, del 1.º de julio de 2025 al 30 de junio de 2027, con un ajuste cada seis meses. El del 1.º de enero de ${anio} es el último de los cuatro.`,
          `**Grupo 19 residual:** el acta del ${aumSalFecha(GRUPO19_RESIDUAL.actaFecha)} aplica en enero ${aumSalFranjasActa(GRUPO19_RESIDUAL.franjas)}.`,
          '**Industria y comercio:** están partidos en muchos subgrupos, cada uno con su acta. No hay un porcentaje único de «comercio».',
          `**Construcción:** en enero no sube. El acta del Grupo 9, subgrupo 01, del ${aumSalFecha(GRUPO9_SUB01.actaFecha)}, ajusta cada 1.º de abril, el primero de ${pct(GRUPO9_SUB01.abril2026Pct)}.`,
          `**Vigencia del acta de la construcción:** del ${aumSalFechaCorta(GRUPO9_SUB01.vigenciaDesde)} al ${aumSalFechaCorta(GRUPO9_SUB01.vigenciaHasta)}.`,
        ],
      },
      {
        type: 'text',
        text: 'Si la inflación corre más rápido que los aumentos, hay dos correctivos, sólo para los niveles 1 y 2:',
      },
      {
        type: 'table',
        caption: 'Correctivos por inflación',
        headers: [{ title: 'Correctivo' }, { title: 'Cómo se mide' }],
        rows: [
          [
            'Intermedio, uno al año',
            `IPC con exclusiones y un margen: ${pct(LINEAMIENTOS_MARGEN_NIVEL_1)} para el nivel ${n1!.nivel} y ${pct(LINEAMIENTOS_MARGEN_NIVEL_2)} para el nivel ${n2!.nivel}`,
          ],
          ['Al final del convenio', 'IPC general'],
        ],
      },
    ],
    table: {
      headers: [
        'Nivel (sueldo nominal)',
        'Julio 2025',
        'Enero 2026',
        'Julio 2026',
        `Enero ${anio}`,
      ],
      rows: LINEAMIENTOS_NIVELES.map(n => [
        `Nivel ${n.nivel}: ${aumSalFranjaTexto(n.desde, n.hasta)}`,
        pct(n.julio2025Pct),
        pct(n.enero2026Pct),
        pct(n.julio2026Pct),
        pct(n.enero2027Pct),
      ]),
    },
  }
}

function servicioDomestico(): GuideSection {
  const julio = new Map(GRUPO21_MINIMOS_JULIO_2026.map(c => [c.slug, c]))
  return {
    heading: `¿Cuánto es el ajuste del servicio doméstico en enero de ${anio}?`,
    body: `Desde el 1.º de enero de ${anio}, los sueldos vigentes al 31 de diciembre de 2026 suben según su franja, por 44 horas semanales: ${aumSalFranjasActa(GRUPO21.franjas)}.`,
    blocks: [
      {
        type: 'list',
        items: [
          `**Quién lo fijó:** el Consejo de Salarios del Grupo 21, en el acta firmada el ${aumSalFecha(GRUPO21.actaFecha)}.`,
          `**Franjas:** el acta las actualizó al 1.º de julio de 2026 con el IPC general del último año, que fue de ${pct(GRUPO21.ipcFranjasPct)}.`,
          `**Mínimos:** los de las tres categorías quedan, con el ajuste, como en la tabla y rigen hasta el ${aumSalFecha(GRUPO21.minimosHasta)}.`,
          '**Si trabajás por hora:** el acta fija el valor hora de cada categoría.',
        ],
      },
      {
        type: 'text',
        text: `El mismo acuerdo, firmado el ${aumSalFecha(GRUPO21.acuerdoBaseFecha)}, prevé dos controles por inflación:`,
      },
      {
        type: 'list',
        items: [
          '**Julio de 2026:** el correctivo intermedio no se aplicó, porque los ajustes le ganaron a la inflación subyacente.',
          '**30 de junio de 2027:** al final, se compara lo otorgado con el IPC general de los dos años.',
        ],
      },
    ],
    table: {
      headers: [
        'Categoría',
        'Mensual julio-diciembre 2026',
        `Mensual desde enero ${anio}`,
        `Por hora desde enero ${anio}`,
      ],
      rows: GRUPO21.minimosEnero2027.map(c => [
        c.name,
        uyu(julio.get(c.slug)?.monthlyUyu ?? 0),
        uyu(c.mensual),
        uyu(c.hora),
      ]),
    },
    links: [
      { label: 'Trabajo doméstico: mínimos y aportes', to: '/guias/trabajo-domestico-uruguay' },
    ],
  }
}

function funcionariosPublicos(state: AumSal2027): GuideSection {
  const conocido =
    state.publicoPct !== null
      ? `Para ${anio} el ajuste es de ${pct(state.publicoPct)}${state.publicoNorma ? `, fijado por el ${state.publicoNorma}` : ''}${state.publicoFecha ? ` del ${aumSalFecha(state.publicoFecha)}` : ''}.`
      : `Para ${anio} el porcentaje todavía no se publicó. Va a salir por decreto del Poder Ejecutivo, como el ${PUBLICO_2026_NORMA}, que fijó el ${pct(PUBLICO_2026_PCT)} de 2026 y se firmó el ${aumSalFecha(PUBLICO_2026_PROMULGADO)}.`
  return {
    heading: `¿Cuánto aumentan los funcionarios públicos en ${anio}?`,
    body: `En la Administración Central, el ajuste del 1.º de enero de ${anio} toma la meta de inflación y puede sumar un correctivo. ${conocido}`,
    blocks: [
      {
        type: 'list',
        items: [
          '**Norma:** el artículo 4 de la Ley 20.446, la de Presupuesto, ordena el ajuste cada 1.º de enero.',
          '**Meta de inflación:** es la que fija el Comité de Coordinación Macroeconómica para el final del período.',
          `**Correctivo:** se suma si el IPC con exclusiones de 2026 supera el ${pct(PUBLICO_2026_PCT)} que se dio en 2026 más un margen de ${pct(PUBLICO_MARGEN_CORRECTIVO_2027)}.`,
          '**Organismos de los artículos 220 y 221 de la Constitución:** la misma ley les manda ajustar en la misma oportunidad y con los mismos criterios.',
        ],
      },
      {
        type: 'note',
        tone: 'info',
        title: 'Intendencias',
        text: 'Esta guía no las cubre. Si trabajás en una, mirá lo que publica la tuya.',
      },
    ],
  }
}

function salarioMinimo(state: AumSal2027): GuideSection {
  return {
    heading: `¿Cuánto aumenta el salario mínimo en enero de ${anio}?`,
    body: `${fraseMinimo(state)}${state.smnEnero === null ? ` Hasta que salga el nuevo, el piso sigue en ${uyu(smn.julio)} por mes de jornada completa.` : ` Hasta el 31 de diciembre de 2026 fue de ${uyu(smn.julio)} por mes de jornada completa.`}`,
    blocks: [
      {
        type: 'text',
        text: `En 2026 el ${smn.decreto} lo subió en dos tramos, un ${pct(smn.aumentoAnualPct)} en el año. Ese decreto no dice nada de ${anio}.`,
      },
      {
        type: 'table',
        caption: 'Los dos tramos del aumento de 2026',
        headers: [{ title: 'Desde' }, { title: 'Aumento' }, { title: 'Salario mínimo' }],
        rows: [
          ['1.º de enero de 2026', `${pct(SMN_2026_ENERO_PCT)}`, `${uyu(smn.enero)}`],
          ['1.º de julio de 2026', `${pct(SMN_2026_JULIO_PCT)} más`, `${uyu(smn.julio)}`],
        ],
      },
      {
        type: 'text',
        text: 'El salario mínimo nacional es el piso para todos. Los Consejos de Salarios fijan además un mínimo por categoría en cada grupo: te toca el más alto de los dos.',
      },
    ],
    links: [{ label: 'Salario mínimo: cuánto es', to: '/guias/salario-minimo-uruguay-cuanto-es' }],
  }
}

function comoEncontrarlo(): GuideSection {
  const ejemplo = 30000
  const nivel1 = LINEAMIENTOS_NIVELES[0]!
  return {
    heading: '¿Cómo sé cuánto me toca a mí?',
    body: 'Con tres datos: tu grupo y subgrupo, el acta que lo rige y tu sueldo nominal, el de antes de descuentos. Sobre el nominal de diciembre aplicás el porcentaje de enero que da el acta para tu nivel.',
    blocks: [
      {
        type: 'steps',
        headings: false,
        steps: [
          {
            title: 'Averiguá tu grupo',
            text: 'Lo define la actividad de la empresa, no tu tarea. Preguntale a tu empleador o usá la consulta gratuita del Ministerio de Trabajo, que responde por web cuál es el acuerdo de tu sector.',
          },
          {
            title: 'Buscá el acta',
            text: `En la página de Consejos de Salarios del MTSS, cada subgrupo tiene la suya, con las actas fechadas. Buscá la de la «Undécima ronda» o la que diga «ajuste julio 2026 y enero ${anio}».`,
          },
          { title: 'Ubicá tu nivel', text: 'Usá las franjas del acta.' },
          {
            title: 'Hacé la cuenta',
            text: `Por ejemplo, con la pauta del nivel 1, un nominal de ${uyu(ejemplo)} sube ${pct(nivel1.enero2027Pct)} y pasa a ${uyu(Math.round(ejemplo * (1 + nivel1.enero2027Pct / 100)))}.`,
          },
        ],
      },
      {
        type: 'text',
        text: 'Lo que cobrás en la mano sube algo menos en pesos, porque los aportes y el IRPF se calculan sobre el nominal.',
      },
    ],
    links: [
      { label: 'Cuánto me tienen que pagar', to: '/cuanto-me-tienen-que-pagar-uruguay' },
      { label: 'Calculadora de sueldo líquido', to: '/herramientas/calculadora-sueldo-liquido' },
    ],
  }
}

function cuandoSeCobra(): GuideSection {
  return {
    heading: '¿Cuándo lo cobro y qué hago si no aparece?',
    body: 'Rige desde el 1.º de enero y llega con el sueldo de enero. Si el acta ya está publicada y tu recibo de febrero no muestra el aumento, pedíselo a la empresa por escrito, con el acta y tu nivel a la vista.',
    blocks: [
      {
        type: 'list',
        items: [
          '**Si cobrás por mes:** la Ley 10.449 dice que se paga dentro de los cinco primeros días hábiles de febrero y nunca después del día 10.',
          '**Si no lo corrigen:** es un sueldo mal pagado y se reclama como cualquier deuda salarial.',
        ],
      },
      {
        type: 'note',
        tone: 'warning',
        title: 'Si el acta se firma tarde',
        text: 'El aumento no se pierde: corre desde la fecha que fije el acta. La diferencia se paga como retroactivo, que la empresa declara al BPS con rectificativas de los meses ya presentados.',
      },
    ],
    links: [
      { label: 'Me deben el sueldo: cómo reclamar', to: '/guias/me-deben-el-sueldo-uruguay' },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
    ],
  }
}

function inflacionYJubilaciones(state: AumSal2027): GuideSection {
  const inflacion =
    state.ipc2026Pct !== null
      ? `La inflación de 2026 fue de ${pct(state.ipc2026Pct)}, según el IPC de diciembre del INE.`
      : `La inflación de 2026 todavía no se publicó: sale con el IPC de diciembre, que el INE publica en los primeros días del mes siguiente. Como referencia y no como promesa, a noviembre el IPC acumulaba ${pct(IPC_REFERENCIA.acumuladoPct)} en el año y ${pct(IPC_REFERENCIA.doceMesesPct)} en doce meses (INE, ${aumSalFechaCorta(IPC_REFERENCIA.publicadoEl)}).`
  return {
    heading: '¿Le gana a la inflación? ¿Y por qué las jubilaciones suben otro número?',
    body: `${inflacion} Las jubilaciones del BPS suben otro número porque no siguen la pauta de los Consejos de Salarios, sino un índice de salarios.`,
    blocks: [
      {
        type: 'list',
        items: [
          '**Ajuste de enero de los privados:** es nominal y no se recalcula con el dato de inflación. Contra la inflación protegen los correctivos.',
          '**Correctivo final de esta ronda, sólo para los niveles 1 y 2:** se calcula al cierre del convenio, en junio de 2027. Compara los aumentos de los dos años con el IPC general.',
          `**Jubilaciones:** siguen el Índice Medio de Salarios Nominales del año anterior, que el INE publica a fin de enero. Por eso en 2026 subieron ${pct(AUMSAL_PASIVIDADES_2026_PCT)}, distinto de todo ajuste de enero de los sueldos.`,
        ],
      },
    ],
    links: [{ label: 'Salario real en Uruguay', to: '/salario-real-uruguay' }],
  }
}

/**
 * La guía entera para un estado de 2027. Es una función para que el test arme las tres versiones
 * y mida cada una contra los presupuestos del SERP.
 */
export function buildAumentoSalarialGuide(state: AumSal2027 = AUMSAL_2027): Guide {
  const publico =
    state.publicoPct !== null
      ? `${pct(state.publicoPct)} desde el 1.º de enero de ${anio}${state.publicoNorma ? ` (${state.publicoNorma})` : ''}.`
      : `Todavía no se publicó. Lo fija un decreto del Poder Ejecutivo con la meta de inflación y un correctivo por el IPC con exclusiones de 2026, por la Ley 20.446. En 2026 fue ${pct(PUBLICO_2026_PCT)} (${PUBLICO_2026_NORMA}).`
  const minimo =
    state.smnEnero !== null
      ? `${uyu(state.smnEnero)} por mes desde el 1.º de enero de ${anio}${state.smnEneroPct !== null ? `, ${pct(state.smnEneroPct)} más` : ''}${tramoJulio(state)}.${aumSalSmnDecretado(state) ? '' : ' Lo anunció el Gobierno; falta que se firme el decreto.'}`
      : `Todavía no se publicó. El de 2026 se anunció el ${aumSalFecha(SMN_2026_ANUNCIO_FECHA)} y el decreto se firmó el ${aumSalFecha(smn.promulgado)}. Hasta que salga, el piso es ${uyu(smn.julio)}.`
  return {
    slug: AUMENTO_SALARIAL_SLUG,
    title: aumentoSalarialTitle(),
    description: aumentoSalarialDescription(state),
    tag: 'TRABAJO',
    updatedAt: AUMSAL_VERIFIED_AT,
    sections: [
      quienCobra(state),
      sectorPrivado(),
      servicioDomestico(),
      funcionariosPublicos(state),
      salarioMinimo(state),
      comoEncontrarlo(),
      cuandoSeCobra(),
      inflacionYJubilaciones(state),
    ],
    steps: [
      {
        name: 'Ubicá tu grupo y subgrupo',
        text: 'Preguntale a tu empleador o usá la consulta gratuita del Ministerio de Trabajo.',
      },
      {
        name: 'Abrí el acta de tu grupo',
        text: `En la página de Consejos de Salarios del MTSS, la de la undécima ronda o la del ajuste de enero de ${anio}.`,
      },
      {
        name: 'Encontrá tu nivel',
        text: 'Compará tu sueldo nominal con las franjas del acta, no con las de la pauta.',
      },
      {
        name: 'Aplicá el porcentaje',
        text: 'Multiplicá tu nominal de diciembre por el ajuste de enero de tu nivel.',
      },
      {
        name: 'Revisá el recibo de febrero',
        text: 'Es el del sueldo de enero, el primero con el aumento; si no aparece, reclamalo por escrito.',
      },
    ],
    faqs: [
      {
        q: `¿Cuánto aumenta el sueldo en enero de ${anio}?`,
        a: `Depende de dónde trabajes. Los privados suben lo que diga el acta de su grupo: la pauta del Poder Ejecutivo es ${pautaEneroTexto} según el nivel de sueldo, y la construcción no ajusta en enero sino en abril. ${frasePublico(state)} ${fraseMinimo(state)}`,
      },
      {
        q: `¿Cuál es el aumento salarial de ${anio} para los funcionarios públicos?`,
        a: `${publico} Rige para la Administración Central y, con los mismos criterios, para los organismos de los artículos 220 y 221 de la Constitución.`,
      },
      {
        q: `¿Cuánto aumenta el sector privado en enero por el Consejo de Salarios?`,
        a: `La pauta de la 11.ª ronda para el 1.º de enero de ${anio} es ${LINEAMIENTOS_NIVELES.map(n => `${pct(n.enero2027Pct)} para el nivel ${n.nivel} (${aumSalFranjaTexto(n.desde, n.hasta)})`).join(', ')}, sobre el sueldo nominal. Cada grupo y subgrupo de industria, comercio y servicios firma su acta con sus franjas actualizadas: en el Grupo 19 residual son ${aumSalFranjasActa(GRUPO19_RESIDUAL.franjas)}.`,
      },
      {
        q: '¿Cuál es el ajuste salarial del servicio doméstico en enero?',
        a: `Depende del sueldo, según el acta del Grupo 21 del ${aumSalFecha(GRUPO21.actaFecha)}: ${aumSalFranjasActa(GRUPO21.franjas)}. Los mínimos por 44 horas quedan en ${GRUPO21.minimosEnero2027.map(c => `${uyu(c.mensual)} (${c.name.toLowerCase()})`).join(', ')}, hasta el ${aumSalFecha(GRUPO21.minimosHasta)}.`,
      },
      {
        q: '¿La construcción tiene ajuste salarial en enero?',
        a: `No. El acta del Grupo 9, subgrupo 01, firmada el ${aumSalFecha(GRUPO9_SUB01.actaFecha)}, fija los ajustes cada 1.º de abril hasta 2030. El de 2026 fue de ${pct(GRUPO9_SUB01.abril2026Pct)} y el próximo es el ${aumSalFecha(GRUPO9_SUB01.proximoAjuste)}.`,
      },
      {
        q: `¿Cuánto aumenta el salario mínimo en enero de ${anio}?`,
        a: `${minimo} En 2026 subió ${pct(smn.aumentoAnualPct)} en el año, en dos tramos.`,
      },
      {
        q: '¿Cuándo cobro el aumento de enero?',
        a: 'Con el sueldo de enero, que si cobrás por mes se paga dentro de los cinco primeros días hábiles de febrero y nunca después del día 10 (Ley 10.449, art. 31). Si tu grupo firma tarde, la diferencia llega después como retroactivo.',
      },
      {
        q: '¿Por qué las jubilaciones aumentan un porcentaje distinto?',
        a: `Porque siguen al Índice Medio de Salarios Nominales del año anterior, no a la pauta de los Consejos de Salarios. En 2026 las jubilaciones subieron ${pct(AUMSAL_PASIVIDADES_2026_PCT)}.`,
      },
    ],
    related: [
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      { label: 'Me deben el sueldo', to: '/guias/me-deben-el-sueldo-uruguay' },
      { label: 'Trabajo doméstico', to: '/guias/trabajo-domestico-uruguay' },
      { label: 'Calculadora de sueldo líquido', to: '/herramientas/calculadora-sueldo-liquido' },
      { label: 'Salario real en Uruguay', to: '/salario-real-uruguay' },
    ],
    sources: aumSalSources(state).map(source => ({
      label: source.label,
      url: source.url,
      publisher: source.publisher,
    })),
  }
}

export const aumentoSalarialGuide: Guide = buildAumentoSalarialGuide()
