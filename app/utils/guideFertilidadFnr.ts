// 2026-12-19: fertilizacion-in-vitro-fnr-uruguay. Datos fechados en `utils/fertilidadFnr.ts`.
import type { Guide } from './guides'
import {
  ANIOS_CRIOPRESERVACION,
  EDAD_TOPE_FIV,
  FERTILIDAD_ANIO,
  FERTILIDAD_SOURCES,
  FERTILIDAD_VERIFIED_AT,
  INTENTOS_FNR,
  PRECIO_BIOPSIA_TESTICULAR_UYU,
  PRECIO_CICLO_UYU,
  PRECIO_SEMEN_DONADO_UYU,
  PRECIO_TRANSFERENCIA_UYU,
  TRAMOS_COPAGO,
  TRANSFERENCIAS_POR_INTENTO,
  formatUyu,
  tramoTexto,
} from './fertilidadFnr'

const anio = FERTILIDAD_ANIO
const ciclo = formatUyu(PRECIO_CICLO_UYU)
const tramo2 = TRAMOS_COPAGO[1]!

export const fertilidadFnrGuide: Guide = {
  slug: 'fertilizacion-in-vitro-fnr-uruguay',
  title: 'Fertilización in vitro: lo que paga el FNR',
  description: `El FNR financia ${INTENTOS_FNR} intentos de FIV a mujeres de menos de ${EDAD_TOPE_FIV} años. El copago va de $ 0 a ${formatUyu(TRAMOS_COPAGO[4]!.copagoCicloUyu)} por intento según el ingreso. Tramos ${anio} y cómo se pide.`,
  tag: 'SALUD',
  updatedAt: FERTILIDAD_VERIFIED_AT,
  sections: [
    {
      heading: `La respuesta corta: ${INTENTOS_FNR} intentos, con un copago que depende del ingreso`,
      body: `El Fondo Nacional de Recursos (FNR) financia, total o parcialmente, hasta ${INTENTOS_FNR} intentos de alta complejidad. El copago por intento se fija por el ingreso de la pareja: con hasta ${formatUyu(TRAMOS_COPAGO[0]!.hastaUyu!)} nominales por mes en total, no pagás nada.`,
      blocks: [
        { type: 'text', text: 'La Ley 19.167 parte la reproducción asistida en dos:' },
        {
          type: 'list',
          items: [
            `**Baja complejidad**, como la inseminación: la hace y la paga tu mutualista o ASSE cuando la mujer no tiene más de ${EDAD_TOPE_FIV} años.`,
            '**Alta complejidad:** fertilización in vitro, ICSI y ovodonación. Es la que financia el FNR.',
          ],
        },
        { type: 'text', text: 'Cuánto es el copago de la alta complejidad:' },
        {
          type: 'list',
          items: [
            `**Tramo más alto:** pagás el ${TRAMOS_COPAGO[4]!.copagoPct} % del precio base.`,
            `**Precio base en ${anio}:** ${ciclo} por ciclo completo, con la medicación y una transferencia de embriones incluidas.`,
            '**Mismo porcentaje en los tres intentos:** el Decreto 232/020 eliminó el aumento del copago según el número de intento.',
          ],
        },
      ],
      table: {
        headers: [
          'Ingreso mensual nominal de la pareja',
          'Copago',
          `Por intento (${anio})`,
          `Los ${INTENTOS_FNR} intentos`,
        ],
        rows: TRAMOS_COPAGO.map(t => [
          tramoTexto(t),
          `${t.copagoPct} %`,
          formatUyu(t.copagoCicloUyu),
          formatUyu(t.copagoCicloUyu * INTENTOS_FNR),
        ]),
      },
    },
    {
      heading: 'Cómo se calcula el tramo',
      body: 'El tramo sale de sumar los ingresos nominales de los dos, tomados del ejercicio anterior. El FNR publica los topes en pesos para la pareja.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Tramos por persona:** hasta 5 BPC, de 5 a 10, de 10 a 17, de 17 a 30 y más de 30 (Decreto 84/015, art. 33).',
            `**En pesos:** con la BPC de ${anio}, 5 BPC por persona son ${formatUyu(TRAMOS_COPAGO[0]!.hastaUyu!)} entre los dos.`,
            '**Qué se presenta:** una declaración jurada y copia de las declaraciones a la DGI.',
          ],
        },
        {
          type: 'table',
          caption: 'Dos ejemplos de pareja',
          headers: [{ title: 'Ingreso nominal sumado' }, { title: 'Tramo' }, { title: 'Copago' }],
          rows: [
            [
              '$ 25.000 ($ 15.000 + $ 10.000), ejemplo del FNR',
              'Primero',
              'Nada en ninguno de los tres intentos',
            ],
            ['$ 100.000', 'Segundo', `${formatUyu(tramo2.copagoCicloUyu)} por intento`],
          ],
        },
        {
          type: 'note',
          tone: 'info',
          title: 'Vigencia de los importes',
          text: `El FNR los reajusta al 1.º de enero de cada año. Los de esta guía rigen hasta el 31 de diciembre de ${anio}.`,
        },
      ],
      links: [{ label: 'Valor de la BPC', to: '/indicadores/bpc' }],
    },
    {
      heading: `Qué entra en un intento y qué se copaga aparte`,
      body: `Para el decreto, un intento es la estimulación de los ovarios, la extracción de los óvulos y hasta ${TRANSFERENCIAS_POR_INTENTO} transferencias de embriones. La primera, en fresco, va dentro del ciclo completo.`,
      blocks: [
        {
          type: 'list',
          items: [
            `**Transferencias posteriores:** con embriones congelados, se copagan una por una, con el mismo porcentaje sobre ${formatUyu(PRECIO_TRANSFERENCIA_UYU)}.`,
            `**Semen donado:** si se suma al ciclo, se copaga aparte con el mismo porcentaje, sobre ${formatUyu(PRECIO_SEMEN_DONADO_UYU)}.`,
            `**Biopsia testicular:** si se suma al ciclo, también va aparte con ese porcentaje, sobre ${formatUyu(PRECIO_BIOPSIA_TESTICULAR_UYU)}.`,
            '**Diagnóstico genético preimplantatorio:** el FNR lo cubre desde junio de 2024, en las indicaciones de su normativa y con su propio copago.',
          ],
        },
        { type: 'text', text: 'Lo que no entra en ese copago:' },
        {
          type: 'list',
          items: [
            `**Embriones congelados:** se guardan ${ANIOS_CRIOPRESERVACION} años a cargo del FNR. Después, la pareja paga por seguir guardándolos o los puede donar.`,
            '**Sigue pagando tu prestador de salud:** estudios de infertilidad, medicación obligatoria del catálogo, complicaciones y control del embarazo.',
          ],
        },
      ],
      table: {
        headers: [
          'Procedimiento',
          `Precio base ${anio}`,
          `Copago en el tramo 2 (${tramo2.copagoPct} %)`,
        ],
        rows: [
          ['Ciclo completo FIV/ICSI/ovodonación', ciclo, formatUyu(tramo2.copagoCicloUyu)],
          [
            'Transferencia de embriones congelados',
            formatUyu(PRECIO_TRANSFERENCIA_UYU),
            formatUyu(Math.round((PRECIO_TRANSFERENCIA_UYU * tramo2.copagoPct) / 100)),
          ],
          [
            'Tratamiento con semen donado',
            formatUyu(PRECIO_SEMEN_DONADO_UYU),
            formatUyu(Math.round((PRECIO_SEMEN_DONADO_UYU * tramo2.copagoPct) / 100)),
          ],
          [
            'Biopsia testicular',
            formatUyu(PRECIO_BIOPSIA_TESTICULAR_UYU),
            formatUyu(Math.round((PRECIO_BIOPSIA_TESTICULAR_UYU * tramo2.copagoPct) / 100)),
          ],
        ],
      },
    },
    {
      heading: `Quién entra: menos de ${EDAD_TOPE_FIV} años y una indicación médica`,
      body: `El FNR financia ciclos nuevos a mujeres mayores de edad hasta que cumplen ${EDAD_TOPE_FIV} años, con una indicación médica de su normativa; hay que estar radicado en el país. La ley alcanza a parejas y a mujeres, sin importar su estado civil.`,
      blocks: [
        {
          type: 'text',
          text: `Si cumple ${EDAD_TOPE_FIV} años durante un ciclo, ese ciclo se termina. Con los embriones ya congelados puede completar las transferencias que le quedan.`,
        },
        {
          type: 'text',
          text: 'Tiene que haber una indicación de cualquiera de estos tres grupos; la ovodonación tiene las suyas propias. Por tratamientos previos o falta de causa:',
        },
        {
          type: 'list',
          items: [
            'Tres inseminaciones sin éxito.',
            '**Sin pareja o con pareja del mismo sexo:** si falló la baja complejidad o hay indicación de alta.',
            'Esterilidad sin causa aparente de más de cinco años, en mayores de 35.',
          ],
        },
        { type: 'text', text: 'Por trompas, ovarios o endometriosis:' },
        {
          type: 'list',
          items: [
            'Obstrucción de las dos trompas.',
            'Baja reserva ovárica o insuficiencia ovárica prematura.',
            'Endometriosis moderada o severa.',
          ],
        },
        { type: 'text', text: 'Por esterilización o factor masculino:' },
        {
          type: 'list',
          items: [
            'Esterilización voluntaria previa, sin hijos vivos.',
            'Factor masculino definido por el espermograma.',
          ],
        },
      ],
    },
    {
      heading: 'Lo que posterga la solicitud',
      body: 'La normativa del FNR no rechaza, pero deja para después, la solicitud de quien tiene un índice de masa corporal menor de 18 o mayor de 32, una enfermedad infecciosa con carga viral positiva en cualquiera de los dos, o consume tabaco, alcohol u otras drogas.',
      blocks: [
        {
          type: 'text',
          text: 'En caso de consumo, antes de empezar la estimulación se pide una confirmación de laboratorio de que dejó, para los dos integrantes de la pareja.',
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Si se corta el tratamiento',
          text: 'Si la mujer lo suspende por su cuenta, paga lo gastado hasta ese momento (Decreto 84/015, art. 9). Si una etapa no se hizo por otra razón, el FNR devuelve la parte del copago que le corresponde.',
        },
      ],
    },
    {
      heading: 'Cómo se pide, paso a paso',
      body: 'Empezás en el ginecólogo de tu mutualista o de ASSE, que verifica los criterios e inicia la solicitud. Lo único que tramitás vos es el formulario 3913 de la DGI.',
      blocks: [
        {
          type: 'steps',
          headings: false,
          steps: [
            {
              title: 'Formularios del FNR',
              text: 'Los llenan los ginecólogos del prestador o de la clínica, no el paciente.',
            },
            {
              title: 'Clínica',
              text: 'La elegís entre las que trabajan con el FNR (hoy CEM, CERHIN y Clínica Suizo Americana).',
            },
            {
              title: 'Formulario 3913',
              text: 'Lo entregás en la clínica, firmado y sellado por la DGI, para que lo suba.',
            },
            {
              title: 'Copago',
              text: 'Se paga de una sola vez, por depósito o transferencia a una cuenta del BROU. No hay cuotas. El tratamiento empieza cuando el pago está acreditado.',
            },
          ],
        },
        {
          type: 'list',
          items: [
            '**Primera autorización:** lleva entre un mes y medio y dos meses, según el FNR.',
            '**Cada ciclo o transferencia siguiente:** entre 7 y 10 días hábiles, según el FNR.',
          ],
        },
      ],
      links: [
        { label: 'Cambiar de mutualista', to: '/cambiar-de-mutualista-uruguay' },
        { label: 'Tickets y órdenes de mutualistas', to: '/tickets-mutualistas-uruguay' },
      ],
    },
  ],
  steps: [
    {
      name: 'Consultá al ginecólogo de tu prestador',
      text: 'Él verifica que cumplas los criterios del FNR y empieza la solicitud.',
    },
    {
      name: 'Elegí la clínica y entregá el formulario 3913 de la DGI',
      text: 'Firmado y sellado por la DGI; con él se fija el tramo de copago.',
    },
    {
      name: 'Esperá la autorización del FNR',
      text: 'Entre un mes y medio y dos meses para la primera; 7 a 10 días hábiles para cada ciclo siguiente.',
    },
    {
      name: 'Pagá el copago de una vez',
      text: 'Por depósito o transferencia al BROU, antes de empezar cada ciclo o transferencia.',
    },
  ],
  faqs: [
    {
      q: '¿La fertilización in vitro es gratis en Uruguay?',
      a: `Para una pareja con un ingreso mensual nominal total de hasta ${formatUyu(TRAMOS_COPAGO[0]!.hastaUyu!)} (${anio}), sí: el FNR paga el 100 % de los ${INTENTOS_FNR} intentos. Por encima, se copaga entre el 25 % y el 85 % del precio base de ${ciclo} por ciclo.`,
    },
    {
      q: '¿Cuántos intentos cubre el FNR?',
      a: `Hasta ${INTENTOS_FNR} intentos de alta complejidad (Ley 19.167, art. 5), cada uno con hasta ${TRANSFERENCIAS_POR_INTENTO} transferencias de embriones.`,
    },
    {
      q: `¿Y si tengo más de ${EDAD_TOPE_FIV} años?`,
      a: `El FNR no inicia ciclos nuevos después de los ${EDAD_TOPE_FIV}. Si los cumplís durante un ciclo, se termina, y podés usar los embriones congelados para completar las transferencias que te queden.`,
    },
    {
      q: '¿La inseminación la paga el FNR?',
      a: `No. La baja complejidad la hace y la paga tu mutualista o ASSE cuando la mujer no tiene más de ${EDAD_TOPE_FIV} años (Ley 19.167, art. 5).`,
    },
    {
      q: '¿Se puede pagar el copago en cuotas?',
      a: 'No. El FNR pide el pago de una sola vez, por depósito o transferencia al BROU, y el tratamiento empieza cuando está acreditado.',
    },
  ],
  related: [
    {
      label: 'Licencia por maternidad y paternidad',
      to: '/licencia-por-maternidad-y-paternidad-uruguay',
    },
    { label: 'Asignación familiar', to: '/asignacion-familiar-uruguay' },
    { label: 'Devolución de FONASA', to: '/devolucion-fonasa-uruguay' },
  ],
  sources: FERTILIDAD_SOURCES.map(s => ({ ...s })),
}
