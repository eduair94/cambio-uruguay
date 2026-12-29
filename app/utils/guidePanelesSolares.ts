// 2026-12-22: conviene-poner-paneles-solares-uruguay. La guía de decisión: cuánto rinde la plata,
// qué se puede comprar y qué hacer antes de firmar. Los números salen de la misma cuenta que
// /herramientas/calculadora-paneles-solares.
//
// Van escritos, no calculados al cargar: el catálogo de guías viaja al navegador y probar todos los
// tamaños de sistema para cada fila se nota en un teléfono. `tests/unit/guidePanelesSolares.test.ts`
// los rehace con la calculadora y falla si cambia una tarifa, un precio o una regla.
import type { Guide } from './guides'
import { formatNumber } from './format'
import { SOLAR_VERIFIED_AT, solarSourceUrl } from './solarAssumptions'

/** Una casa con la tarifa Simple, 4,6 kW, techo al norte en Montevideo, al contado. */
export interface SolarGuideRow {
  kwhMonthly: number
  panels: number
  priceUsd: number
  /** Años hasta recuperar la plata y rendimiento anual por encima de la inflación. */
  years: number
  returnPct: number
  /** Lo mismo, contra la factura que ya se consigue gratis pasándose a la tarifa más barata. */
  yearsAfterSwitch: number | null
  returnAfterSwitchPct: number
}

export const SOLAR_GUIDE_ROWS: readonly SolarGuideRow[] = Object.freeze([
  {
    kwhMonthly: 230,
    panels: 3,
    priceUsd: 6800,
    years: 21.8,
    returnPct: 1.1,
    yearsAfterSwitch: null,
    returnAfterSwitchPct: -1.7,
  },
  {
    kwhMonthly: 350,
    panels: 5,
    priceUsd: 6800,
    years: 8.7,
    returnPct: 8.1,
    yearsAfterSwitch: 15.5,
    returnAfterSwitchPct: 3.6,
  },
  {
    kwhMonthly: 500,
    panels: 7,
    priceUsd: 8100,
    years: 7.3,
    returnPct: 10.9,
    yearsAfterSwitch: 10.3,
    returnAfterSwitchPct: 5,
  },
  {
    kwhMonthly: 700,
    panels: 10,
    priceUsd: 10100,
    years: 6.1,
    returnPct: 13.9,
    yearsAfterSwitch: 9.4,
    returnAfterSwitchPct: 5.9,
  },
  {
    kwhMonthly: 900,
    panels: 12,
    priceUsd: 11400,
    years: 5.5,
    returnPct: 16.1,
    yearsAfterSwitch: 9.7,
    returnAfterSwitchPct: 5,
  },
])

/** Quien ya tiene la Triple, con 500 y con 900 kWh por mes. */
export const SOLAR_GUIDE_TRIPLE_YEARS = Object.freeze({ 500: 16.8, 900: 13.6 })

/** 500 kWh por mes con la Simple, todo financiado a 36 cuotas sin interés ni comisión. */
export const SOLAR_GUIDE_LOAN = Object.freeze({
  kwhMonthly: 500,
  months: 36,
  installmentUyu: 9338,
  savingUyu: 4191,
  /** El mismo sistema con un préstamo en pesos a la tasa media del BCU. */
  yearsAtPesoRate: 18,
})

const decimal = (value: number) => String(value).replace('.', ',')
const years = (value: number | null) =>
  value === null ? 'más de 25 años' : `${decimal(value)} años`
const rate = (value: number) => (value < 0 ? 'pierde plata' : `${decimal(value)} % anual`)
const pesos = (value: number) => `$ ${formatNumber(value, 0)}`
const middle = SOLAR_GUIDE_ROWS.find(r => r.kwhMonthly === 500)!
const loan = SOLAR_GUIDE_LOAN

export const panelesSolaresGuide: Guide = {
  slug: 'conviene-poner-paneles-solares-uruguay',
  title: 'Paneles solares: cuándo convienen',
  description:
    'Cuánto rinden los paneles solares en una casa según tu consumo y tu tarifa de UTE, qué sistemas se venden, cuánto cuestan y qué pedir antes de firmar.',
  tag: 'ENERGÍA',
  updatedAt: SOLAR_VERIFIED_AT,
  sections: [
    {
      heading: 'La respuesta corta: depende de cuánto consumís y de tu tarifa',
      body: `Con la tarifa Simple y ${middle.kwhMonthly} kWh por mes, un sistema de ${middle.panels} paneles cuesta unos US$ ${formatNumber(middle.priceUsd, 0)} y se recupera en ${years(middle.years)}. Con 230 kWh por mes no se recupera en un plazo razonable.`,
      blocks: [
        {
          type: 'note',
          tone: 'warning',
          title: 'Antes, mirá tu tarifa',
          text: 'Fijate si te conviene otra: mirarlo no cuesta nada. Pasarte a la Triple horario ya baja la factura, y contra esa factura más baja los paneles rinden mucho menos.',
        },
        {
          type: 'list',
          items: [
            '**Qué muestra la tabla:** las dos cuentas para una casa en Montevideo con el techo al norte, pagando al contado.',
            '**Rendimiento:** es por encima de la inflación y supone que la luz sube igual que los demás precios.',
            '**Salto entre 350 y 500 kWh (última columna):** en el año 13 suponemos un cambio de inversor. Si para entonces la plata no se recuperó, ese gasto alarga el plazo.',
            '**Precios de la luz:** los de UTE que rigen desde el 1.º de enero de 2027.',
          ],
        },
      ],
      table: {
        headers: [
          'Consumo por mes',
          'Paneles',
          'Cuesta unos',
          'Se recupera en',
          'Rinde',
          'Si antes te pasás a la Triple',
        ],
        rows: SOLAR_GUIDE_ROWS.map(r => [
          `${r.kwhMonthly} kWh`,
          String(r.panels),
          `US$ ${formatNumber(r.priceUsd, 0)}`,
          years(r.years),
          rate(r.returnPct),
          `${years(r.yearsAfterSwitch)}, ${rate(r.returnAfterSwitchPct)}`,
        ]),
      },
      links: [
        {
          label: 'Hacé la cuenta con tu factura',
          to: '/herramientas/calculadora-paneles-solares',
        },
      ],
    },
    {
      heading: 'Por qué la tarifa cambia todo',
      body: 'Los paneles generan de día. En la Simple, ese kWh vale tanto como el que gastás a la noche. En la Doble y la Triple, el de las horas de sol cuesta mucho menos.',
      blocks: [
        {
          type: 'text',
          text: 'En la Doble y la Triple, el kWh caro es el de la punta, entre las 17 y las 23, cuando los paneles generan poco o nada. Por eso, si ya tenés la Triple, el plazo se estira:',
        },
        {
          type: 'stats',
          stats: [
            {
              label: 'Plazo con la Triple y 500 kWh por mes',
              value: `${years(SOLAR_GUIDE_TRIPLE_YEARS[500])}`,
            },
            {
              label: 'Plazo con la Triple y 900 kWh por mes',
              value: `${years(SOLAR_GUIDE_TRIPLE_YEARS[900])}`,
            },
          ],
        },
        {
          type: 'list',
          items: [
            '**Qué supone la comparación:** un 20 % de tu consumo cae en la punta y un 15 % en la madrugada.',
            '**Si usás mucha luz entre las 17 y las 23:** la Triple te sirve menos y los paneles, más.',
            '**Cambiar de tarifa:** el trámite no tiene costo, y el reglamento de UTE pide quedarse 12 meses en la tarifa elegida.',
          ],
        },
      ],
      links: [{ label: 'Compará las tres tarifas de UTE', to: '/factura-de-ute-uruguay' }],
    },
    {
      heading: 'UTE no te descuenta los kWh que entregás: te los compra',
      body: 'UTE te paga lo que entregás al precio de la energía de tu tarifa, pero sin IVA y con retención de impuestos. Lo descuenta de la factura siguiente.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Uso en el momento:** cerca del 30 % de lo que generan los paneles, en una casa que no cambia sus horarios. El resto va a la red.',
            '**Qué kWh vale más:** el que usás en el momento, porque te evita comprar uno con IVA.',
            '**Plazo de compra:** el Decreto 173/010 obliga a UTE a comprar durante 10 años. Después no hay precio garantizado.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Hay un tope anual',
          text: 'En el año no podés entregar más de lo que le comprás a UTE. Poner paneles de más no da más ganancia.',
        },
      ],
    },
    {
      heading: 'Qué se vende y qué resuelve cada cosa',
      body: 'Para bajar la factura, el que cierra es el sistema conectado a la red sin baterías. Los demás resuelven otro problema: tener luz en un corte o donde no llega UTE. Las baterías suben mucho el precio y, además, el régimen que permite tenerlas conectadas en paralelo con la red no se puede combinar con la venta a precio de tarifa del Decreto 173/010.',
      table: {
        headers: ['Sistema', 'Precio publicado', 'Para qué sirve'],
        rows: [
          [
            'Conectado a la red, sin baterías',
            'De US$ 4.850 a US$ 14.640 instalado, de 3 a 6 kWp (la potencia de los paneles)',
            'Bajar la factura. Se apaga si se corta la luz',
          ],
          [
            'Híbrido, con baterías',
            'De US$ 12.000 a US$ 15.000, según un instalador',
            'Tener luz en un corte',
          ],
          [
            'Aislado de la red',
            'Más de US$ 20.000 para una casa, según el mismo instalador',
            'Donde no llega UTE',
          ],
          [
            'Kit sin instalar',
            'De US$ 943 a US$ 1.097 por kWp en una tienda',
            'No incluye la obra ni el trámite, que necesita un técnico registrado en UTE',
          ],
        ],
      },
      links: [{ label: 'Empresas y precios publicados', to: '/paneles-solares-uruguay' }],
    },
    {
      heading: 'En cuotas: la cuota le gana al ahorro',
      body: `Con ${loan.kwhMonthly} kWh por mes y todo financiado en ${loan.months} cuotas sin interés ni comisión, durante tres años ponés ${pesos(loan.installmentUyu - loan.savingUyu)} de tu bolsillo todos los meses: los paneles no «se pagan solos» mientras dura el préstamo.`,
      blocks: [
        {
          type: 'stats',
          stats: [
            { label: 'Cuota por mes en ese ejemplo', value: `${pesos(loan.installmentUyu)}` },
            { label: 'Ahorro por mes en ese ejemplo', value: `${pesos(loan.savingUyu)}` },
          ],
        },
        {
          type: 'list',
          items: [
            '**Cuotas sin interés:** Itaú las publica en dólares, a 24 y 36 meses, con instaladores asociados.',
            `**Préstamo común en pesos:** a la tasa media de mercado, el plazo de este mismo ejemplo pasa de ${years(middle.years)} a ${years(loan.yearsAtPesoRate)}.`,
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Si te ofrecen cuotas sin interés',
          text: 'Preguntá la comisión y pedí por escrito el precio al contado: si al contado sale menos, esa diferencia es el interés.',
        },
      ],
      links: [{ label: 'Compará préstamos', to: '/prestamos-uruguay' }],
    },
    {
      heading: 'Las reglas pueden cambiar en 2027',
      body: 'Según la prensa, el gobierno prepara un decreto para quienes se conecten desde 2027: pagaría menos por la energía que entregás y cobraría un cargo sobre la que generás para vos. Al 21 de diciembre de 2026 no encontramos un decreto publicado.',
      blocks: [
        {
          type: 'text',
          text: 'Siempre según la prensa, la energía que entregás se pagaría al precio del mercado mayorista, bastante más bajo. La calculadora muestra cuánto se alarga el plazo con ese precio.',
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Si estás por firmar',
          text: 'Preguntale al instalador qué pasa si la habilitación de UTE llega después del cambio, y pedí la respuesta por escrito.',
        },
      ],
    },
    {
      heading: 'Si vivís en un apartamento',
      body: 'El contrato es por suministro y prohíbe ceder la energía a terceros. No encontramos ninguna norma que permita repartir lo que genera la azotea entre las facturas de varios apartamentos. La azotea, además, es un bien común (Ley 10.751), así que lo normal es que tengas que pedir el acuerdo del edificio. Consultá a UTE y al administrador antes de pedir presupuestos.',
    },
  ],
  steps: [
    {
      name: 'Compará tu tarifa',
      text: 'Con una factura en la mano, mirá si la Doble o la Triple te bajan la cuenta sin comprar nada.',
    },
    {
      name: 'Hacé la cuenta con tu consumo',
      text: 'Usá el promedio de doce meses, no el de un mes de invierno o de verano.',
    },
    {
      name: 'Pedí al menos dos presupuestos',
      text: 'Con los mismos datos en los dos: kWp de paneles, kW de inversor, kWh estimados por año, IVA incluido o no, trámite ante UTE y garantías.',
    },
    {
      name: 'Revisá los topes de UTE',
      text: 'El sistema no puede superar la potencia que tenés contratada ni generar en el año más de lo que consumís.',
    },
    {
      name: 'Atá el pago a la habilitación',
      text: 'Dejá una parte del precio para cuando UTE habilite la conexión: antes de eso no te compra la energía que sobra.',
    },
  ],
  faqs: [
    {
      q: '¿Cuántos kWh por mes tengo que consumir para que convengan?',
      a: 'Con la tarifa Simple, a los precios publicados en diciembre de 2026, desde unos 350 kWh por mes se recuperan en menos de 10 años. Si antes te pasás a la Triple, que es gratis, el plazo es de unos 10 años con 500 kWh o más, y de unos 15 con 350.',
    },
    {
      q: '¿Tengo luz si hay un corte?',
      a: 'No con un sistema conectado a la red sin baterías: se apaga por seguridad de quienes trabajan en la línea.',
    },
    {
      q: '¿Puedo instalarlos yo?',
      a: 'Para conectarlos a la red, no: la solicitud a UTE va respaldada por una firma instaladora y un técnico categoría A o B.',
    },
    {
      q: '¿Pagan IVA?',
      a: 'Los paneles están exentos. El inversor, la estructura y la mano de obra pagan 22 %.',
    },
  ],
  related: [
    { label: 'Calculadora de paneles solares', to: '/herramientas/calculadora-paneles-solares' },
    { label: 'Empresas de paneles solares', to: '/paneles-solares-uruguay' },
    { label: 'Factura de UTE', to: '/factura-de-ute-uruguay' },
  ],
  sources: [
    {
      label: 'Decreto 173/010: 10 años de compra, precio y límites',
      url: solarSourceUrl('decreto-173'),
      publisher: 'IMPO',
    },
    {
      label: 'Microgeneración: requisitos y trámite',
      url: solarSourceUrl('ute-microgeneracion'),
      publisher: 'UTE',
    },
    {
      label: 'Contrato de compra a microgeneradores',
      url: solarSourceUrl('contrato-ute'),
      publisher: 'UTE',
    },
    {
      label: 'Cambio a la tarifa Doble o Triple: no tiene costo',
      url: 'https://www.gub.uy/tramites/cambio-tarifa-plan-inteligente-ute',
      publisher: 'gub.uy',
    },
    {
      label: 'Reglamento tarifario: permanencia de 12 meses',
      url: 'https://www.ute.com.uy/sites/default/files/docs/2023%20-%20Reglamento%20Tarifario%20de%20UTE.pdf',
      publisher: 'UTE',
    },
    { label: 'Pliego de UTE 2027', url: solarSourceUrl('pliego'), publisher: 'Presidencia' },
    {
      label: 'Decreto 27/020: baterías y generación en paralelo',
      url: 'https://www.impo.com.uy/bases/decretos/27-2020',
      publisher: 'IMPO',
    },
    {
      label: 'Título 10, artículo 38: IVA de los paneles',
      url: solarSourceUrl('iva-paneles'),
      publisher: 'IMPO',
    },
    {
      label: 'Precios de sistemas híbridos y aislados',
      url: 'https://voltia.com.uy/on-grid-off-grid-hibrido-uruguay/',
      publisher: 'Voltia, instalador',
    },
    {
      label: 'Qué incluyen los kits sin instalar',
      url: 'https://nexolar.uy/tienda/terminos-y-condiciones/',
      publisher: 'Nexolar, tienda',
    },
    {
      label: 'Cuotas sin interés en dólares para energía solar',
      url: solarSourceUrl('itau-solar'),
      publisher: 'Itaú',
    },
    {
      label: 'La reforma en estudio para 2027',
      url: solarSourceUrl('reforma-2027'),
      publisher: 'Energía Estratégica, prensa',
    },
    {
      label: 'Ley 10.751: bienes comunes en propiedad horizontal',
      url: 'https://www.impo.com.uy/bases/leyes/10751-1946',
      publisher: 'IMPO',
    },
  ],
}
