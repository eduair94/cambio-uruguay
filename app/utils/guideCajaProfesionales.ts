// 2026-12-19: caja-de-profesionales-aportes-2027. Datos fechados en `utils/cajaProfesionales.ts`.
import type { Guide } from './guides'
import {
  CAJA_PROF_ESCALA_2026,
  CAJA_PROF_ESCALA15_PRIMERA_CUOTA,
  CAJA_PROF_OPCIONES as OP,
  CAJA_PROF_SOURCES,
  CAJA_PROF_TASAS,
  CAJA_PROF_VERIFIED_AT,
  pct,
  pesosCaja,
  subaPorPuntos,
} from './cajaProfesionales'
import { fechaCorta } from './uteObligaciones'

const [t2026, t2027, t2028] = CAJA_PROF_TASAS.map(t => pct(t.pct))
// Con el mismo ficto, la parte del aporte crece en la proporción entre las dos tasas.
const subaRelativa = pct(
  Math.round((CAJA_PROF_TASAS[1].pct / CAJA_PROF_TASAS[0].pct - 1) * 1000) / 10
)
const cuarta = CAJA_PROF_ESCALA_2026.find(r => r.categoria === '4ª')!
const especial = CAJA_PROF_ESCALA_2026.find(r => r.categoria === '1ª especial')!
const primera = CAJA_PROF_ESCALA_2026.find(r => r.categoria === '1ª')!
const subaCuarta = pesosCaja(subaPorPuntos(cuarta.ficto, 1))
const reducidaHasta = fechaCorta(OP.escalaReducidaHasta)

export const cajaProfesionalesGuide: Guide = {
  slug: 'caja-de-profesionales-aportes-2027',
  title: `Caja de Profesionales 2027: suba al ${t2027}`,
  description: `El aporte a la Caja de Profesionales sube de ${t2026} a ${t2027} del ficto en enero de 2027. La escala vigente, cuánto sube tu cuota y cómo bajar de categoría.`,
  tag: 'APORTES',
  updatedAt: CAJA_PROF_VERIFIED_AT,
  sections: [
    {
      heading: `La respuesta corta: desde enero aportás el ${t2027} de tu sueldo ficto`,
      body: `La Caja de Profesionales no cobra sobre lo que facturás: cobra un porcentaje de un sueldo ficto, que depende de la categoría en la que estás. La Ley 20.410, de 2025, fijó la tasa en 18,5 % y dejó al Poder Ejecutivo subirla, y el Decreto 244/025 la fijó así: ${t2026} en 2026, ${t2027} desde el 1° de enero de 2027 y ${t2028} desde el 1° de enero de 2028. Con el mismo ficto, pasar de ${t2026} a ${t2027} es pagar un ${subaRelativa} más. Pero en enero los fictos además se ajustan por el Índice Medio de Salarios Nominales, así que la cuota de 2027 en pesos la publica la Caja cuando se conoce ese índice: hasta entonces, cualquier monto «de 2027» que leas es una estimación.`,
      links: [
        { label: 'El Fondo de Solidaridad, que es aparte', to: '/fondo-de-solidaridad-uruguay' },
      ],
    },
    {
      heading: 'La escala que rige hoy',
      body: `Esta es la escala de 10 categorías de la Ley 17.738, la de la mayoría de los afiliados, tal como la publica la Caja para 2026. La cuota unificada es lo que se paga por mes: el aporte más los gravámenes que suma la ley. Se empieza en la 1ª y se sube sola de categoría cada tres años de aportes. La «1ª especial» cuesta ${pesosCaja(especial.cuota)} en vez de ${pesosCaja(primera.cuota)} y dura doce meses, sólo para quien se afilia en plazo y declara ejercicio desde el egreso. Quien egresó desde el 1° de enero de 2026 está en la carrera de 15 categorías, que sube cada dos años y arranca en ${pesosCaja(CAJA_PROF_ESCALA15_PRIMERA_CUOTA)} por mes; la tabla de cada escala está en la página de la Caja. Un ejemplo con estas cifras: en 4ª categoría el ficto es ${pesosCaja(cuarta.ficto)}, así que un punto más de tasa son ${subaCuarta} más por mes, antes del ajuste de enero.`,
      table: {
        headers: ['Categoría', 'Sueldo ficto', 'Cuota mensual 2026'],
        rows: CAJA_PROF_ESCALA_2026.map(r => [r.categoria, pesosCaja(r.ficto), pesosCaja(r.cuota)]),
      },
    },
    {
      heading: 'Si la suba te pesa: tres salidas, y ninguna es gratis',
      body: `La primera es bajar de categoría. Cada suba de tasa abre ${OP.diasParaBajarTrasAumento} días, desde el 1° de enero de 2027, para volver a aportar sobre un ficto menor, con las reglas de la opción de siempre (art. 56 de la Ley 17.738): según la Caja, en la escala de 10 se puede bajar hasta la ${OP.pisoBajadaEscala10}ª y en la de 15 hasta la ${OP.pisoBajadaEscala15}ª. Fuera de esa ventana, la opción se hace en cada cambio de categoría, desde 90 días antes hasta 60 días después. La segunda es la escala de fictos reducidos de la Ley 20.410, para quien se habilitó antes de 2026: cada vez que sube la tasa, el ficto de cada categoría baja en la misma proporción, así que el monto que pagás queda igual. Se pide una sola vez, es irrevocable y se puede hasta el ${reducidaHasta}. La tercera es pasarse a la carrera de 15 categorías, entrando en la 4ª o la 5ª, para quien se habilitó antes de 2026 y nació después del 31/12/1984; también una sola vez e irrevocable. Las tres tienen el mismo costo: la jubilación, los subsidios y la pensión se calculan sobre el ficto, y un ficto menor da una jubilación menor. El decreto obliga a la Caja a darte asesoramiento con una proyección de tu jubilación antes de elegir: pedilo.`,
      links: [
        {
          label: 'Cómo funciona la jubilación',
          to: '/guias/jubilacion-y-afap-como-funciona-uruguay',
        },
      ],
    },
    {
      heading: 'Lo que no es cierto',
      body: `«Si bajo de categoría me devuelven lo que aporté de más»: no, la Caja lo dice expresamente, la permanencia o el descenso son «sin derecho a reclamar devolución de aportes». «Bajo ahora y el año que viene vuelvo»: la opción se toma por tres años en la escala de 10 (dos en la de 15), una vez hecha y vencido el plazo para optar no se puede revertir y, si bajaste, la carrera de categorías se hace otra vez desde la elegida. «Pasarme a la escala reducida no cambia nada porque pago lo mismo»: pagás lo mismo sobre un ficto más bajo, y la jubilación se calcula sobre ese ficto. Y la suba no la decidió la Caja este mes: está escrita desde noviembre de 2025 en el Decreto 244/025, con la de 2028 incluida.`,
    },
    {
      heading: 'Ejercicio y no ejercicio: quién paga',
      body: `Aporta quien ejerce su profesión en forma libre: por su cuenta y no como empleado, tenga o no empresa. Para la ley alcanza con estar disponible para hacerlo, aunque ese mes no hayas facturado nada (art. 43 de la Ley 17.738). Si trabajás sólo en relación de dependencia, ese sueldo aporta al BPS (o a la caja de tu actividad) y ante la Caja podés declarar no ejercicio: mientras dure no pagás, pero tampoco generás años para la jubilación de la Caja. Cualquiera de las dos declaraciones se mantiene por lo menos ${OP.diasMinimosDeclaracion} días, y si la hacés con más de ${OP.diasRetroactividadEnPlazo} días de atraso queda fuera del plazo legal: se presenta con un formulario aparte y hay que probar lo declarado. Si dudás de si tu tarea cuenta como ejercicio, preguntalo por escrito a la Caja antes de declarar: corregirlo después es el trámite fuera de plazo, con prueba.`,
      links: [
        { label: 'Qué empresa abrir si facturás', to: '/que-empresa-abrir-uruguay' },
        { label: 'Facturar como freelancer', to: '/guias/facturar-como-freelancer-uruguay' },
      ],
    },
    {
      heading: 'Lo que aportás se descuenta del IRPF',
      body: 'Los aportes jubilatorios a la Caja de Profesionales están entre las deducciones del IRPF por rentas del trabajo (art. 49 del Título 7), igual que el Fondo de Solidaridad. Ojo: no se restan enteros del impuesto, entran en el cálculo de las deducciones. La Caja muestra lo aportado desde su usuario web, para la declaración jurada.',
      links: [{ label: 'Declaración de IRPF', to: '/declaracion-de-irpf-uruguay' }],
    },
  ],
  steps: [
    {
      name: 'Mirá tu categoría',
      text: 'En los Servicios en línea de la Caja, con tu usuario web, figuran tu categoría y la fecha de tu próximo cambio.',
    },
    {
      name: 'Pedí la proyección',
      text: 'La Caja tiene que asesorarte con una proyección de tu jubilación antes de que elijas una opción.',
    },
    {
      name: 'Decidí en plazo',
      text: `Bajar de categoría por la suba de 2027 se pide dentro de los ${OP.diasParaBajarTrasAumento} días desde el 1° de enero; la escala reducida, hasta el ${reducidaHasta}.`,
    },
    {
      name: 'Hacé el trámite',
      text: 'La opción de categoría se hace en los Servicios en línea; sin usuario web, primero se pide con el formulario de contrato de información vía web.',
    },
    {
      name: 'Revisá la primera cuota de 2027',
      text: 'Comprobá que la cuota de enero refleje la categoría y la escala que elegiste.',
    },
  ],
  faqs: [
    {
      q: '¿Cuánto aumenta la Caja de Profesionales en 2027?',
      a: `La tasa pasa de ${t2026} a ${t2027} del sueldo ficto desde el 1° de enero de 2027 (Decreto 244/025), y a ${t2028} en 2028. Con el mismo ficto es un ${subaRelativa} más, y además los fictos se ajustan en enero por el Índice Medio de Salarios Nominales.`,
    },
    {
      q: '¿Puedo bajar de categoría para pagar menos?',
      a: `Sí. Cada aumento de tasa abre ${OP.diasParaBajarTrasAumento} días para volver a un ficto menor, con las reglas de siempre: según la Caja, hasta la ${OP.pisoBajadaEscala10}ª en la escala de 10 y hasta la ${OP.pisoBajadaEscala15}ª en la de 15. No te devuelven lo aportado y la jubilación se calcula sobre el ficto más bajo.`,
    },
    {
      q: '¿Qué es la escala de fictos reducidos?',
      a: `Una opción de la Ley 20.410 para quien se habilitó antes de 2026: el ficto baja en la misma proporción que sube la tasa, así que pagás lo mismo. Es irrevocable y se puede pedir hasta el ${reducidaHasta}.`,
    },
    {
      q: 'Si trabajo en relación de dependencia, ¿tengo que pagar la Caja?',
      a: 'Por ese sueldo aportás al BPS (o a la caja de tu actividad). Si no ejercés en forma libre, podés declarar no ejercicio ante la Caja; declararlo con más de 90 días de atraso es un trámite fuera de plazo con prueba de lo declarado.',
    },
  ],
  related: [
    { label: 'Fondo de Solidaridad', to: '/fondo-de-solidaridad-uruguay' },
    { label: 'Abrir una empresa unipersonal', to: '/guias/abrir-empresa-unipersonal-uruguay' },
    { label: 'Planificar tu retiro', to: '/guias/planificar-tu-retiro-uruguay' },
  ],
  sources: CAJA_PROF_SOURCES.map(s => ({ ...s })),
}
