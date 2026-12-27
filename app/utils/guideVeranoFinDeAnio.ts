// 2026-11-23: trabajar-el-24-y-31-de-diciembre-uruguay. La pregunta vuelve cada diciembre y el
// sitio no tenía dónde contestarla: `/feriados-que-se-corren-uruguay` publica la lista de feriados y
// la regla del corrimiento, y `/guias/feriados-en-uruguay-como-se-pagan` la regla de pago, pero
// ninguna de las dos dice que el 24 y el 31 NO son feriados, que es lo que se busca.
//
// La respuesta es una negación verificable —ninguna de las dos fechas figura en el artículo 2 de la
// Ley 16.805 ni entre los cinco feriados pagos del artículo 18 de la Ley 12.590— más el mecanismo
// real del medio día, que es el convenio del grupo de Consejo de Salarios (art. 5 de la Ley 10.449)
// y no una norma general. Verificado el 2026-11-23 contra IMPO (las tres leyes) y el MTSS (la página
// «Feriados» del derecho laboral uruguayo, la sección de Consejos de Salarios y la ficha del trámite
// «Consulta laboral y salarial»).
//
// NO PUBLICA NINGÚN MONTO, y de los convenios sólo cita los que se leyeron en el acta. Los horarios
// son de un año concreto (`FIN_DE_ANIO_HORARIOS_ANIO`) y se releen cada diciembre. Los datos y la derivación desde la lista de la ley viven en
// `utils/finDeAnioLaboral.ts`, con su test; esta guía los compone.
import {
  FIN_DE_ANIO_CONVENIOS,
  FIN_DE_ANIO_ENLACES,
  FIN_DE_ANIO_FAQ,
  FIN_DE_ANIO_FECHAS,
  FIN_DE_ANIO_HORARIOS,
  FIN_DE_ANIO_HORARIOS_ANIO,
  FIN_DE_ANIO_PASOS,
  FIN_DE_ANIO_SOURCES,
} from './finDeAnioLaboral'
import type { Guide } from './guides'

const estado = (fecha: (typeof FIN_DE_ANIO_FECHAS)[number]) =>
  fecha.feriado ? (fecha.feriado.pago ? 'Feriado pago' : 'Feriado laborable') : 'No es feriado'

/** Sólo los enlaces cuyo texto aparece en esa tabla: `guides.test.ts` rechaza una clave suelta. */
const enlacesDe = (celdas: readonly string[]): Record<string, string> =>
  Object.fromEntries(
    Object.entries(FIN_DE_ANIO_ENLACES).filter(([texto]) => celdas.includes(texto))
  )

export const finDeAnioLaboralGuide: Guide = {
  slug: 'trabajar-el-24-y-31-de-diciembre-uruguay',
  title: '¿Se trabaja el 24 y el 31 de diciembre?',
  description:
    'Sí: no son feriados. No están en la Ley 16.805, así que por ley no hay medio día ni paga doble. El medio día lo pone el convenio de tu grupo.',
  tag: 'Feriados',
  updatedAt: '2026-12-22',
  sections: [
    {
      heading: 'La respuesta corta: los dos son días laborables',
      body: 'No son feriados: por ley, el 24 y el 31 de diciembre son días de trabajo comunes, sin medio día, cierre obligatorio ni recargo por trabajarlos. El convenio de tu grupo puede darte algo más.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Qué dice la ley:** la Ley 16.805 lista los feriados que se observan el día que caen, y ninguno de los dos está. Tampoco son de los tres que se corren al lunes.',
            '**Feriados de esa semana:** el 25 de diciembre (Día de la Familia) y el 1.º de enero. Los dos son además feriados pagos.',
            '**Si igual te dan medio día:** sale del convenio de tu grupo de Consejo de Salarios, que se puede consultar.',
          ],
        },
      ],
      links: [
        { label: 'Qué feriados se corren al lunes', to: '/feriados-que-se-corren-uruguay' },
        { label: 'Los feriados de 2027', to: '/feriados-2027-uruguay' },
      ],
    },
    {
      heading: `Qué abre el 24 y el 31 de diciembre de ${FIN_DE_ANIO_HORARIOS_ANIO}`,
      body: 'Los dos caen jueves. Si tenés un trámite en el banco, hacelo a más tardar el miércoles 23.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Bancos:** el 24 pueden atender apenas dos horas y no hay canje de cheques.',
            '**Supermercados:** manda la hora de cierre del convenio, que es un tope: un local puede cerrar antes.',
            '**Casas de cambio:** no tienen un horario común, cada una fija el suyo.',
          ],
        },
        {
          type: 'text',
          text: '**Ómnibus de Montevideo:** el año pasado las frecuencias bajaron desde las 18:00 y no hubo salidas de las terminales después de las 19:30. Las de este año se consultan en la web del STM, en «Horario especial».',
        },
      ],
      table: {
        headers: ['Qué', 'Jueves 24', 'Jueves 31', 'Quién lo dice'],
        rows: FIN_DE_ANIO_HORARIOS.map(h => [h.que, h.dia24, h.dia31, h.fuente]),
        links: enlacesDe(FIN_DE_ANIO_HORARIOS.map(h => h.fuente)),
      },
      links: [
        {
          label: 'Casas de cambio abiertas el fin de semana',
          to: '/casas-de-cambio-abiertas-fin-de-semana',
        },
      ],
    },
    {
      heading: 'Las cuatro fechas del fin de año, una por una',
      body: 'De las cuatro fechas, sólo el 25 de diciembre y el 1.º de enero son feriados pagos.',
      blocks: [
        {
          type: 'text',
          text: 'El artículo 18 de la Ley 12.590 nombra cinco feriados pagos y sólo cinco: esos dos, 1.º de mayo, 18 de julio y 25 de agosto. En esos cinco días, dice la norma, todo trabajador:',
        },
        {
          type: 'list',
          items: [
            '**Si no trabaja:** «percibirá remuneración como si trabajara».',
            '**Si trabaja:** «en caso de trabajar recibirá doble paga».',
          ],
        },
        {
          type: 'text',
          text: 'De ese artículo sale la columna de pago de la tabla. La del medio sale de la lista del artículo 2 de la Ley 16.805, la misma que publica la página de los feriados.',
        },
      ],
      table: {
        headers: ['Fecha', '¿Es feriado?', 'Qué se cobra', 'Norma'],
        rows: FIN_DE_ANIO_FECHAS.map(fecha => [
          fecha.etiqueta,
          estado(fecha),
          fecha.queSeCobra,
          fecha.norma,
        ]),
      },
    },
    {
      heading: 'Cómo se paga el feriado del 25 y el del 1.º',
      body: 'Si trabajás el 25 o el 1.º, como jornalero cobrás doble jornal. Como mensual, el mes completo más un día: el sueldo dividido 30.',
      blocks: [
        {
          type: 'text',
          text: 'El MTSS lo resume así: «Si el trabajador es jornalero y trabaja un feriado pago recibe doble jornal».',
        },
        {
          type: 'list',
          items: [
            '**En un feriado laborable es distinto:** son los otros cinco del año, como el 6 de enero o el 2 de noviembre.',
            '**Cómo se paga el laborable:** «Si se trabaja, el jornalero cobrará por ese día, pero al mensual no se le paga más de la cantidad fija».',
          ],
        },
        {
          type: 'text',
          text: 'El 25 de diciembre no se corre si cae sábado o domingo. Es una de las diez entradas del artículo 2, que «se continuarán observando en el día de la semana en que ocurrieren, cualquiera fuere el mismo».',
        },
      ],
      links: [
        { label: 'Cómo se pagan los feriados', to: '/guias/feriados-en-uruguay-como-se-pagan' },
        { label: 'Horas extras', to: '/horas-extras-uruguay' },
      ],
    },
    {
      heading: 'El medio día no es una ley: es tu convenio',
      body: 'La respuesta general es «no es feriado»; la tuya está en tu convenio. Un grupo puede tener escrito el medio día y el de al lado no, y ninguno de los dos está equivocado.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Qué puede traer el convenio:** media jornada el 24 y el 31, la hora de cierre o, en algunas ramas, esos días como feriado pago para la actividad.',
            '**Quién lo fija:** los Consejos de Salarios, si lo acuerdan las delegaciones de empleadores y de trabajadores del grupo (artículo 5 de la Ley 10.449).',
            '**Desde cuándo rige:** una vez que el Poder Ejecutivo registra y publica la decisión.',
          ],
        },
        {
          type: 'note',
          tone: 'info',
          title: 'La tabla no es completa',
          text: 'Trae cinco convenios que leímos en el acta publicada. Que tu rubro no esté no quiere decir que no tenga nada.',
        },
      ],
      table: {
        headers: ['Rubro', 'Grupo', 'Qué dice del 24 y el 31', 'Vigencia'],
        rows: FIN_DE_ANIO_CONVENIOS.map(c => [c.rubro, c.grupo, c.dice, c.vigencia]),
        links: enlacesDe(FIN_DE_ANIO_CONVENIOS.map(c => c.rubro)),
      },
      links: [
        { label: 'Licencias especiales por ley', to: '/licencias-especiales-uruguay' },
        { label: 'Cuánto me tienen que pagar', to: '/cuanto-me-tienen-que-pagar-uruguay' },
      ],
    },
    {
      heading: 'Lo que esta guía no te puede decir',
      body: 'No podemos decirte qué dos horas abre tu banco el 24, ni el horario de tu oficina pública o de tu shopping. Lo publica cada uno, año por año.',
      blocks: [
        {
          type: 'text',
          text: 'El horario es una decisión de atención al público. Que el día sea laborable no obliga a nadie a abrir el horario completo, igual que un feriado no obliga a nadie a cerrar.',
        },
        {
          type: 'list',
          items: [
            '**Convenios:** sólo citamos los que leímos. El Observatorio del Instituto Cuesta Duarte, enlazado en las fuentes, resume los de más rubros.',
            '**Montos:** no vas a encontrar ninguno. Se publica la regla de pago que la norma escribe, no una cifra de jornal.',
          ],
        },
      ],
      links: [
        { label: 'Cuándo se cobra el aguinaldo', to: '/cuando-se-cobra-el-aguinaldo-uruguay' },
        { label: 'Salario vacacional', to: '/salario-vacacional-uruguay' },
      ],
    },
  ],
  steps: FIN_DE_ANIO_PASOS.map(paso => ({ name: paso.titulo, text: paso.texto })),
  faqs: FIN_DE_ANIO_FAQ.map(item => ({ q: item.question, a: item.answer })),
  related: [
    { label: 'Qué feriados se corren al lunes', to: '/feriados-que-se-corren-uruguay' },
    { label: 'Los feriados de 2027', to: '/feriados-2027-uruguay' },
    { label: 'Cómo se pagan los feriados', to: '/guias/feriados-en-uruguay-como-se-pagan' },
    { label: 'Licencias especiales', to: '/licencias-especiales-uruguay' },
    { label: 'Cuándo se cobra el aguinaldo', to: '/cuando-se-cobra-el-aguinaldo-uruguay' },
    { label: 'Horas extras', to: '/horas-extras-uruguay' },
  ],
  sources: [
    ...FIN_DE_ANIO_SOURCES.map(source => ({ ...source })),
    {
      label:
        'Observatorio de convenios por rubro: el régimen del 24 y el 31 de diciembre en la ficha de cada sector',
      url: 'https://observatorio.cuestaduarte.org.uy/sector/supermercados/regimen-de-feriados/regimen-de-trabajo-24-y-31-de-diciembre',
      publisher: 'Instituto Cuesta Duarte (PIT-CNT)',
    },
  ],
}
