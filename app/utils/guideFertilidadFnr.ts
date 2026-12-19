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
      body: `La Ley 19.167 parte la reproducción asistida en dos. La de baja complejidad, como la inseminación, la hace y la paga tu mutualista o ASSE cuando la mujer no tiene más de ${EDAD_TOPE_FIV} años. La de alta complejidad (fertilización in vitro, ICSI, ovodonación) la financia el Fondo Nacional de Recursos (FNR) hasta un máximo de ${INTENTOS_FNR} intentos, total o parcialmente. Lo que pagás vos es un copago por intento que se fija por el ingreso de la pareja: con un ingreso mensual nominal total de hasta ${formatUyu(TRAMOS_COPAGO[0]!.hastaUyu!)} no pagás nada, y en el tramo más alto pagás el ${TRAMOS_COPAGO[4]!.copagoPct} % del precio base. En ${anio} ese precio base es de ${ciclo} por ciclo completo, con la medicación y una transferencia de embriones incluidas. El porcentaje es el mismo en los tres intentos: el Decreto 232/020 eliminó el aumento del copago según el número de intento.`,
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
      body: `El Decreto 84/015 (art. 33) fija los tramos en BPC por persona: hasta 5, de 5 a 10, de 10 a 17, de 17 a 30 y más de 30. El FNR los publica ya pasados a pesos para la pareja, que es la suma de los dos ingresos nominales: con la BPC de ${anio}, 5 BPC por persona son ${formatUyu(TRAMOS_COPAGO[0]!.hastaUyu!)} entre los dos. Se toma el ingreso del ejercicio anterior, con una declaración jurada y copia de las declaraciones a la DGI. El ejemplo del propio FNR: si uno gana $ 15.000 y el otro $ 10.000 nominales, suman $ 25.000 y están en el primer tramo, así que no copagan ninguno de los tres intentos. Una pareja que suma, por ejemplo, $ 100.000 nominales cae en el segundo tramo y paga ${formatUyu(tramo2.copagoCicloUyu)} por intento. Los importes los reajusta el FNR al 1.º de enero de cada año: los de esta guía rigen hasta el 31 de diciembre de ${anio}.`,
      links: [{ label: 'Valor de la BPC', to: '/indicadores/bpc' }],
    },
    {
      heading: `Qué entra en un intento y qué se copaga aparte`,
      body: `Para el decreto, un intento es la estimulación de los ovarios, la extracción de los óvulos y hasta ${TRANSFERENCIAS_POR_INTENTO} transferencias de embriones. La primera, en fresco, va dentro del ciclo completo. Las que se hacen después, con embriones congelados, se copagan una por una con el mismo porcentaje sobre ${formatUyu(PRECIO_TRANSFERENCIA_UYU)}. Lo mismo pasa con los procedimientos que se suman al ciclo: el tratamiento con semen donado (${formatUyu(PRECIO_SEMEN_DONADO_UYU)}) y la biopsia testicular (${formatUyu(PRECIO_BIOPSIA_TESTICULAR_UYU)}). Los embriones se guardan congelados ${ANIOS_CRIOPRESERVACION} años a cargo del FNR; después, seguir guardándolos lo paga la pareja, o los puede donar. Desde junio de 2024 el FNR cubre también el diagnóstico genético preimplantatorio en las indicaciones de su normativa, con su propio copago. Los estudios de infertilidad, la medicación obligatoria del catálogo, las complicaciones y el control del embarazo los sigue pagando tu prestador de salud.`,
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
      body: `El FNR financia ciclos nuevos a mujeres mayores de edad hasta que cumplen ${EDAD_TOPE_FIV} años. Si los cumple durante un ciclo, ese ciclo se termina, y con los embriones ya congelados puede completar las transferencias que le quedan. La ley alcanza a parejas y a mujeres sin importar su estado civil, y hay que estar radicado en el país. Además tiene que haber una indicación de las que lista la normativa del FNR: tres inseminaciones sin éxito; mujeres sin pareja o con pareja del mismo sexo en las que falló la baja complejidad o tienen indicación de alta; obstrucción de las dos trompas; baja reserva ovárica o insuficiencia ovárica prematura; endometriosis moderada o severa; esterilidad sin causa aparente de más de cinco años en mayores de 35; esterilización voluntaria previa sin hijos vivos, o un factor masculino definido por el espermograma. La ovodonación tiene sus propias indicaciones.`,
    },
    {
      heading: 'Lo que posterga la solicitud',
      body: 'La normativa del FNR no rechaza, pero sí deja para después, la solicitud de quien tiene un índice de masa corporal menor de 18 o mayor de 32, una enfermedad infecciosa con carga viral positiva en cualquiera de los dos, o consume tabaco, alcohol u otras drogas: en ese caso se pide una confirmación de laboratorio de que dejó, para los dos integrantes de la pareja, antes de empezar la estimulación. Si la mujer suspende el tratamiento por su cuenta, lo gastado hasta ese momento corre por cuenta de ella (Decreto 84/015, art. 9); si una etapa no se hizo por otra razón, el FNR devuelve la parte del copago que le corresponde.',
    },
    {
      heading: 'Cómo se pide, paso a paso',
      body: 'Todo empieza en el ginecólogo de tu mutualista o de ASSE: es el que verifica los criterios e inicia la solicitud. Los formularios del FNR los llenan los ginecólogos del prestador o de la clínica, no el paciente. Lo único que tramitás vos es el formulario 3913 de la DGI, firmado y sellado por la DGI, que entregás en la clínica para que lo suba. La clínica la elegís entre las que trabajan con el FNR (hoy CEM, CERHIN y Clínica Suizo Americana). Según el FNR, la primera autorización lleva entre un mes y medio y dos meses, y cada ciclo o transferencia siguiente entre 7 y 10 días hábiles. El copago se paga de una sola vez, por depósito o transferencia a una cuenta del BROU, y no hay cuotas: el tratamiento empieza cuando el pago está acreditado.',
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
