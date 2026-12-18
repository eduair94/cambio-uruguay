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
      body: `«Invertir en UTE» no es comprar una parte de la empresa: es prestarle plata. UTE emite obligaciones negociables, que son títulos de deuda, por hasta US$ ${millones} millones para construir un parque solar de ${UTE_ON.potenciaMw} MW en Fray Bentos (Río Negro). Cada título paga una tasa fija del ${tasa} anual sobre lo que pusiste, en dos cuotas por año, y te devuelve todo el capital de una vez al final, el ${fechaCorta(UTE_ON.vencimiento)}. Todo es en dólares: entran dólares y salen dólares. Las condiciones salen del prospecto que UTE inscribió en el Banco Central (BCU), que es el documento que manda si algo de lo que leas por ahí no coincide.`,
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
      body: `No se compran en UTE: se piden a un agente de distribución. El prospecto nombra a ${AGENTES.join(', ')}, y UTE agrega a los corredores de bolsa. En el BROU se puede hacer desde la web, la app o una sucursal; cada agente fija su propio camino, así que preguntá en el tuyo. Tenés que tener los dólares en una cuenta de ese agente y decir cuánto querés: ${minimo} o más, en múltiplos de US$ ${UTE_ON.incrementoUsd}. Los pedidos se reciben ${plazoPedidos}, y una vez hecho el pedido no se puede retirar: es irrevocable. Después los agentes cargan todos los pedidos en la Bolsa Electrónica de Valores (BEVSA), que los consolida, y el ${fechaCorta(UTE_ON.emision)} se debita lo que te adjudicaron y se emiten los títulos a tu nombre.`,
    },
    {
      heading: `Si piden más de US$ ${millones} millones, gana el que pidió poco`,
      body: `Si la suma de todos los pedidos no pasa de US$ ${millones} millones, cada uno recibe el 100 % de lo que pidió. Si pasa, UTE ordena los pedidos de menor a mayor y fija un monto de corte pensado para que entren la mayor cantidad de pequeños ahorristas: todo pedido igual o menor al corte se adjudica entero, y a los pedidos más grandes se les da el corte más una parte proporcional de lo que pidieron por encima. El corte y ese porcentaje son los mismos para todos. En la práctica, un pedido chico es el que tiene más chances de entrar entero, uno grande puede recibir menos de lo pedido, y sólo se debita lo que te adjudicaron.`,
    },
    {
      heading: 'Cuánto cobrás: el ejemplo con US$ 1.000',
      body: `Con US$ 1.000 el interés de cada semestre es ${bruto} (la mitad del ${tasa}). Ese interés paga IRPF: la DGI fija un ${IRPF_INTERES_PCT} % para los intereses de obligaciones en moneda extranjera a más de tres años emitidas por suscripción pública y con cotización en bolsa, y lo retiene quien paga, así que no tenés que hacer nada. Te quedan ${neto} por semestre. En los diez pagos de los ${UTE_ON.plazoAnios} años suman unos ${netoTotal} netos, y al final te devuelven los US$ 1.000. La tasa no cambia aunque cambien las del mercado, y como es en dólares, lo que valga en pesos depende del dólar de ese día. Si vivís afuera y no sos residente fiscal, el impuesto es otro (IRNR).`,
      links: [{ label: 'Impuestos sobre inversiones', to: '/impuestos-inversiones-uruguay' }],
    },
    {
      heading: 'Si necesitás la plata antes',
      body: `Tenés dos salidas. La primera la da el propio título: en cada aniversario de la emisión podés pedirle a UTE que te lo recompre a su valor nominal, o sea al 100 % de lo que pusiste, avisando con por lo menos ${UTE_ON.preavisoRecompraDiasHabiles} días hábiles. En los dos primeros aniversarios hay un tope para todos los tenedores juntos; si se pide más, se reparte a prorrata. La segunda es venderlo en la bolsa, donde los títulos se inscriben, a otro inversor: ahí cobrás el precio de ese día, que puede ser más o menos de lo que pusiste.`,
      table: {
        headers: ['Cuándo', 'Cuánto puede recomprar UTE'],
        rows: RECOMPRA_TOPES.map(r => [r.aniversario, r.tope]),
      },
    },
    {
      heading: 'Lo que no es',
      body: `No es un depósito en el banco: el banco sólo distribuye, y quien te debe es UTE. La calificación ${UTE_ON.calificacion} es la más alta de la escala uruguaya (la «uy» quiere decir que compara contra otros emisores de Uruguay, no contra el mundo). Tampoco es una acción: no cobrás más si UTE gana más ni menos si gana menos, cobrás la tasa pactada. Y no es la primera: en diciembre de 2024 UTE hizo una emisión parecida, de hasta US$ 27 millones a cinco años, para el parque solar de Punta del Tigre, con la misma recompra por aniversario. Si alguien te ofrece «invertir en UTE» por WhatsApp o redes con una tasa mayor, es una estafa: los únicos canales son los agentes que nombra el prospecto.`,
      links: [
        {
          label: 'Errores y estafas al invertir',
          to: '/guias/errores-y-estafas-al-invertir-uruguay',
        },
      ],
    },
    {
      heading: 'Si llegás después del plazo',
      body: `Pasado el ${fechaCorta(UTE_ON.solicitudesHasta)} de 2026 ya no se pueden pedir al valor de emisión. Se pueden comprar en la bolsa a quien quiera vender, por medio de un corredor o de tu banco, al precio del día y con la comisión que cobre cada uno. UTE informó que el Gobierno prevé financiar su próxima planta solar, en Baygorria (Durazno), también con el ahorro de pequeños inversores, sin fecha publicada. Para comparar con otras opciones en dólares o en pesos, mirá cómo rinden un plazo fijo y los proyectos uruguayos que se financian igual.`,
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
