// 2026-12-18: invertir-en-ute-obligaciones-negociables. Datos fechados en `utils/uteObligaciones.ts`.
import type { Guide } from './guides'
import {
  AGENTES,
  IRPF_INTERES_PCT,
  RECOMPRA_TOPES,
  UTE_ON,
  UTE_ON_SOURCES,
  UTE_ON_VERIFIED_AT,
  fechaCorta,
  interesSemestral,
  interesSemestralNeto,
  usd,
} from './uteObligaciones'

const tasa = `${String(UTE_ON.tasaAnualPct).replace('.', ',')} %`
const minimo = `US$ ${UTE_ON.minimoUsd}`
const millones = UTE_ON.montoMaximoUsd / 1_000_000
const bruto = usd(interesSemestral(1000))
const neto = usd(interesSemestralNeto(1000))
// Redondeado al dólar: cada pago se retiene y redondea por separado, así que los centavos no son exactos.
const netoTotal = `US$ ${Math.round(interesSemestralNeto(1000) * UTE_ON.plazoAnios * UTE_ON.pagosPorAnio)}`
const plazoPedidos = `del ${fechaCorta(UTE_ON.solicitudesDesde)} al ${fechaCorta(UTE_ON.solicitudesHasta)} de 2026, hasta las ${UTE_ON.solicitudesHastaHora}`

export const invertirEnUteGuide: Guide = {
  slug: 'invertir-en-ute-obligaciones-negociables',
  title: `UTE: obligaciones desde ${minimo} al ${tasa}`,
  description: `Obligaciones negociables de UTE en dólares al ${tasa} anual a ${UTE_ON.plazoAnios} años, desde ${minimo}, para un parque solar. Cómo pedirlas, el corte, la recompra y el IRPF.`,
  tag: 'RENTA FIJA',
  updatedAt: UTE_ON_VERIFIED_AT,
  sections: [
    {
      heading: `La respuesta corta: le prestás dólares a UTE por ${UTE_ON.plazoAnios} años al ${tasa}`,
      body: `«Invertir en UTE» no es comprar una parte de la empresa: es prestarle plata. Cobrás una tasa fija del ${tasa} anual y el ${fechaCorta(UTE_ON.vencimiento)} te devuelve todo el capital de una vez.`,
      blocks: [
        {
          type: 'list',
          items: [
            `**Qué emite UTE:** obligaciones negociables, que son títulos de deuda, por hasta US$ ${millones} millones.`,
            `**Para qué:** construir un parque solar de ${UTE_ON.potenciaMw} MW en Fray Bentos (Río Negro).`,
            '**Cómo paga:** la tasa se calcula sobre lo que pusiste y se cobra en dos cuotas por año.',
            '**Moneda:** entran dólares y salen dólares.',
          ],
        },
        {
          type: 'note',
          tone: 'info',
          title: 'Qué documento manda',
          text: 'Las condiciones salen del prospecto que UTE inscribió en el Banco Central (BCU). Si algo de lo que leas por ahí no coincide, vale el prospecto.',
        },
      ],
      table: {
        headers: ['Condición', 'Qué dice el prospecto'],
        rows: [
          ['Moneda', 'Dólares estadounidenses, para poner y para cobrar'],
          ['Monto mínimo', `${minimo}, y de ahí en múltiplos de US$ ${UTE_ON.incrementoUsd}`],
          ['Tasa', `${tasa} anual fija, pagadera cada seis meses`],
          [
            'Plazo',
            `${UTE_ON.plazoAnios} años: de ${fechaCorta(UTE_ON.emision)} a ${fechaCorta(UTE_ON.vencimiento)}`,
          ],
          ['Capital', 'Se devuelve entero al vencimiento, en un solo pago'],
          ['Pedidos', plazoPedidos],
          ['Calificación', `${UTE_ON.calificacion}, de ${UTE_ON.calificadora}`],
        ],
      },
      links: [
        { label: 'Bonos y renta fija: cómo funcionan', to: '/guias/bonos-y-renta-fija-uruguay' },
      ],
    },
    {
      heading: 'Cómo se piden',
      body: `No se compran en UTE: se piden a un agente de distribución, ${plazoPedidos}. El mínimo es ${minimo}, en múltiplos de US$ ${UTE_ON.incrementoUsd}.`,
      blocks: [
        {
          type: 'steps',
          headings: false,
          steps: [
            {
              title: 'Elegí el agente',
              text: `El prospecto nombra a ${AGENTES.join(', ')}, y UTE agrega a los corredores de bolsa.`,
            },
            {
              title: 'Preguntá cómo se hace',
              text: 'En el BROU se puede desde la web, la app o una sucursal. Cada agente fija su propio camino.',
            },
            {
              title: 'Hacé el pedido',
              text: 'Tenés que tener los dólares en una cuenta de ese agente y decir cuánto querés.',
            },
            {
              title: 'Esperá la adjudicación',
              text: 'Los agentes cargan todos los pedidos en la Bolsa Electrónica de Valores (BEVSA), que los consolida.',
            },
            {
              title: 'Débito y emisión',
              text: `El ${fechaCorta(UTE_ON.emision)} se debita lo que te adjudicaron y se emiten los títulos a tu nombre.`,
            },
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'El pedido es irrevocable',
          text: 'Una vez hecho, no se puede retirar.',
        },
      ],
    },
    {
      heading: `Si piden más de US$ ${millones} millones, gana el que pidió poco`,
      body: 'Un pedido chico es el que tiene más chances de entrar entero. Uno grande puede recibir menos de lo pedido, y sólo se debita lo que te adjudicaron.',
      blocks: [
        {
          type: 'table',
          caption: 'Cuánto recibís según el total pedido',
          headers: [
            { title: 'Suma de todos los pedidos' },
            { title: 'Tu pedido' },
            { title: 'Recibís' },
          ],
          rows: [
            [`Hasta US$ ${millones} millones`, 'Cualquiera', 'El 100 %'],
            [`Más de US$ ${millones} millones`, 'Igual o menor al corte', 'El pedido entero'],
            [
              `Más de US$ ${millones} millones`,
              'Mayor al corte',
              'El corte más una parte proporcional de lo que pediste por encima',
            ],
          ],
        },
        {
          type: 'text',
          text: 'Para fijar el monto de corte, UTE ordena los pedidos de menor a mayor y busca que entren la mayor cantidad de pequeños ahorristas. El corte y el porcentaje que se da por encima son los mismos para todos.',
        },
      ],
    },
    {
      heading: 'Cuánto cobrás: el ejemplo con US$ 1.000',
      body: `Con US$ 1.000 te quedan ${neto} por semestre, ya descontado el IRPF. Al final te devuelven los US$ 1.000.`,
      blocks: [
        {
          type: 'stats',
          stats: [
            {
              label: 'Interés de cada semestre antes del IRPF',
              value: `${bruto}`,
              note: `La mitad del ${tasa}`,
            },
            { label: 'IRPF sobre el interés', value: `${IRPF_INTERES_PCT} %` },
            {
              label: 'Total neto aproximado',
              value: `${netoTotal}`,
              note: `Diez pagos en ${UTE_ON.plazoAnios} años`,
            },
          ],
        },
        {
          type: 'list',
          items: [
            '**Por qué ese IRPF:** la DGI lo fija para intereses de obligaciones en moneda extranjera a más de tres años, emitidas por suscripción pública y con cotización en bolsa.',
            '**Trámite:** no tenés que hacer nada, lo retiene quien paga.',
            '**Si vivís afuera** y no sos residente fiscal, el impuesto es otro (IRNR).',
            '**Tasa:** no cambia aunque cambien las del mercado.',
            '**En pesos:** como es en dólares, lo que valga depende del dólar de ese día.',
          ],
        },
      ],
      links: [{ label: 'Impuestos sobre inversiones', to: '/impuestos-inversiones-uruguay' }],
    },
    {
      heading: 'Si necesitás la plata antes',
      body: 'Tenés dos salidas: pedirle a UTE que te recompre el título en cada aniversario de la emisión, o venderlo en la bolsa a otro inversor.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Recompra de UTE:** te paga el valor nominal, o sea el 100 % de lo que pusiste.',
            '**Tope de la recompra:** en los dos primeros aniversarios hay uno para todos los tenedores juntos. Si se pide más, se reparte a prorrata.',
            '**Venta en bolsa:** los títulos se inscriben ahí. Cobrás el precio de ese día, que puede ser más o menos de lo que pusiste.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Avisá con tiempo',
          text: `Para la recompra tenés que avisar con por lo menos ${UTE_ON.preavisoRecompraDiasHabiles} días hábiles.`,
        },
      ],
      table: {
        headers: ['Cuándo', 'Cuánto puede recomprar UTE'],
        rows: RECOMPRA_TOPES.map(r => [r.aniversario, r.tope]),
      },
    },
    {
      heading: 'Lo que no es',
      body: 'No es un depósito en el banco ni una acción. El banco sólo distribuye: quien te debe es UTE, y cobrás la tasa pactada.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Diferencia con una acción:** no cobrás más si UTE gana más ni menos si gana menos.',
            `**Calificación ${UTE_ON.calificacion}:** es la más alta de la escala uruguaya. La «uy» quiere decir que compara contra otros emisores de Uruguay, no contra el mundo.`,
            '**No es la primera emisión:** en diciembre de 2024 UTE hizo una parecida, de hasta US$ 27 millones a cinco años, para el parque solar de Punta del Tigre, con la misma recompra por aniversario.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Ofertas por WhatsApp o redes',
          text: 'Si alguien te ofrece «invertir en UTE» por ahí con una tasa mayor, es una estafa. Los únicos canales son los agentes que nombra el prospecto.',
        },
      ],
      links: [
        {
          label: 'Errores y estafas al invertir',
          to: '/guias/errores-y-estafas-al-invertir-uruguay',
        },
      ],
    },
    {
      heading: 'Si llegás después del plazo',
      body: `Pasado el ${fechaCorta(UTE_ON.solicitudesHasta)} de 2026 ya no se pueden pedir al valor de emisión. Se pueden comprar en la bolsa a quien quiera vender.`,
      blocks: [
        {
          type: 'list',
          items: [
            '**Cómo comprar en bolsa:** por medio de un corredor o de tu banco.',
            '**Cuánto pagás:** el precio del día más la comisión que cobre cada uno.',
            '**Para comparar** con otras opciones en dólares o en pesos, mirá cómo rinden un plazo fijo y los proyectos uruguayos que se financian igual.',
          ],
        },
        {
          type: 'note',
          tone: 'info',
          title: 'Próxima planta, sin fecha publicada',
          text: 'UTE informó que el Gobierno prevé financiar su próxima planta solar, en Baygorria (Durazno), también con el ahorro de pequeños inversores.',
        },
      ],
      links: [
        { label: 'Invertir en proyectos uruguayos', to: '/invertir-en-proyectos-uruguayos' },
        { label: '¿Conviene un plazo fijo?', to: '/guias/plazo-fijo-en-uruguay-conviene' },
      ],
    },
  ],
  steps: [
    {
      name: 'Elegí un agente',
      text: 'BROU (web, app o sucursal), otro banco de los que nombra el prospecto o un corredor de bolsa.',
    },
    {
      name: 'Tené los dólares en tu cuenta',
      text: `Una cuenta en dólares en ese agente, con al menos ${minimo} disponibles.`,
    },
    {
      name: 'Hacé el pedido en plazo',
      text: `${minimo} o más, en múltiplos de US$ ${UTE_ON.incrementoUsd}, ${plazoPedidos}. Es irrevocable.`,
    },
    {
      name: 'Esperá la adjudicación',
      text: `El ${fechaCorta(UTE_ON.emision)} se debita lo adjudicado; si hubo corte, puede ser menos de lo pedido.`,
    },
    {
      name: 'Cobrá cada seis meses',
      text: `El interés llega con el IRPF ya retenido, y el capital vuelve el ${fechaCorta(UTE_ON.vencimiento)}.`,
    },
  ],
  faqs: [
    {
      q: '¿Cuánto es lo mínimo para invertir en UTE?',
      a: `${minimo}, y de ahí en múltiplos de US$ ${UTE_ON.incrementoUsd}. Se pide en dólares.`,
    },
    {
      q: '¿Cuánto paga?',
      a: `Un ${tasa} anual fijo, en dos pagos por año. Con US$ 1.000 son ${bruto} por semestre antes del IRPF y ${neto} después.`,
    },
    {
      q: '¿Paga IRPF?',
      a: `Sí, un ${IRPF_INTERES_PCT} % del interés, según la tabla de la DGI para obligaciones en moneda extranjera a más de tres años con oferta pública y cotización en bolsa. Lo retiene quien paga.`,
    },
    {
      q: '¿Puedo sacar la plata antes de los cinco años?',
      a: `Sí: pidiéndole a UTE la recompra a valor nominal en cada aniversario, con ${UTE_ON.preavisoRecompraDiasHabiles} días hábiles de aviso y con topes los dos primeros años, o vendiendo el título en la bolsa al precio del día.`,
    },
    {
      q: '¿Qué pasa si se piden más de 30 millones de dólares?',
      a: 'Se fija un corte: los pedidos chicos se adjudican enteros y los grandes reciben el corte más una parte proporcional del resto.',
    },
  ],
  related: [
    { label: 'Bonos globales de Uruguay', to: '/guias/bonos-globales-de-uruguay' },
    { label: 'Cómo empezar a invertir', to: '/guias/como-empezar-a-invertir-uruguay' },
    { label: 'Inversiones en Uruguay', to: '/inversiones-uruguay' },
  ],
  sources: UTE_ON_SOURCES.map(s => ({ ...s })),
}
