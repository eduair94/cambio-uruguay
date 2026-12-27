// 2026-12-12: bonos-globales-de-uruguay. Datos fechados en `utils/bonosGlobales.ts`.
import type { Guide } from './guides'
import {
  BONO_HEADERS,
  BONOS_GLOBALES,
  BONOS_GLOBALES_AS_OF,
  BONOS_GLOBALES_SOURCES,
  BONOS_GLOBALES_VERIFIED_AT,
  REAPERTURA_JULIO_2026 as R,
  bonoRow,
  bonos2031,
  bonosDe,
  fechaBono,
  pctBono,
} from './bonosGlobales'

const AL = fechaBono(BONOS_GLOBALES_AS_OF)
const [usd31, uyu31] = [
  bonos2031().find(b => b.currency === 'USD')!,
  bonos2031().find(b => b.currency === 'UYU')!,
]

export const bonosGlobalesGuide: Guide = {
  slug: 'bonos-globales-de-uruguay',
  title: 'Bonos globales uruguayos: cupón y plazo',
  description: `Los ${BONOS_GLOBALES.length} bonos globales en dólares, pesos y UI con su cupón y vencimiento, según el MEF al ${AL}. Los dos de 2031 y dónde ver el precio de hoy.`,
  tag: 'RENTA FIJA',
  updatedAt: BONOS_GLOBALES_VERIFIED_AT,
  sections: [
    {
      heading: 'Qué son los bonos globales',
      body: 'Son la deuda que el Estado uruguayo coloca en el mercado internacional, en dólares, en pesos y en unidades indexadas (UI).',
      blocks: [
        {
          type: 'list',
          items: [
            '**Cupón:** el interés anual que paga el bono sobre su valor nominal.',
            '**Vencimiento:** cada bono tiene su fecha.',
            `**Cuántos hay:** al ${AL}, la Unidad de Gestión de Deuda del Ministerio de Economía (MEF) listaba ${BONOS_GLOBALES.length} en esas tres monedas.`,
            '**Otras monedas:** a esa fecha, el MEF listaba además algunos en yenes y en francos suizos, que se colocan en esos mercados.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'No son un depósito',
          text: 'Se compran y se venden todos los días a precio de mercado. Si vendés antes del vencimiento, cobrás lo que valga ese día.',
        },
      ],
      links: [
        {
          label: 'Bonos y renta fija: no son un depósito',
          to: '/guias/bonos-y-renta-fija-uruguay',
        },
      ],
    },
    {
      heading: 'Los dos bonos de 2031',
      body: `En 2031 vencen dos: el ${usd31.name}, en dólares, y el ${uyu31.name}, en pesos uruguayos.`,
      blocks: [
        {
          type: 'list',
          items: [
            `**${usd31.name}:** paga ${pctBono(usd31.coupon)} anual y vence el ${fechaBono(usd31.maturity)}. El MEF lo marca como amortizable: devuelve el capital en cuotas antes de esa fecha.`,
            `**${uyu31.name}:** paga ${pctBono(uyu31.coupon)} anual, vence el ${fechaBono(uyu31.maturity)} y devuelve todo el capital al final.`,
          ],
        },
        {
          type: 'text',
          text: 'El cupón no cambia nunca. Lo que se mueve todos los días es el precio, y con él el rendimiento que obtiene quien compra hoy.',
        },
      ],
      table: {
        headers: BONO_HEADERS,
        rows: bonos2031().map(bonoRow),
      },
    },
    {
      heading: 'Dónde ver la cotización de hoy',
      body: 'En el sitio de la Bolsa de Valores de Montevideo, sección Operativa: publica las operaciones del día y el cierre de cada bono.',
      blocks: [
        {
          type: 'text',
          text: 'El precio se publica cada 100 de valor nominal: 101 quiere decir que por 100 dólares (o pesos, o UI) de bono se paga 101.',
        },
        {
          type: 'table',
          caption: 'Qué rinde según el precio',
          headers: [{ title: 'Precio' }, { title: 'Rendimiento de quien compra' }],
          rows: [
            ['Por encima de 100', 'Menor que el cupón'],
            ['Por debajo de 100', 'Mayor que el cupón'],
          ],
        },
        {
          type: 'note',
          tone: 'info',
          title: 'Acá no publicamos precios',
          text: 'Este sitio no publica el precio de los bonos. Lo que sigue son las condiciones de cada uno, que no cambian.',
        },
      ],
    },
    {
      heading: 'Los bonos en dólares',
      body: `La tabla es la del MEF al ${AL}. «En circulación» es lo que queda en manos de los inversores, en millones de dólares, después de las recompras y de las cuotas de capital ya pagadas: por eso algunos bonos viejos tienen mucho menos que lo que se emitió.`,
      table: { headers: BONO_HEADERS, rows: bonosDe('USD').map(bonoRow) },
    },
    {
      heading: 'Los bonos en pesos y en UI',
      body: `Los bonos en pesos pagan una tasa fija en pesos, y los en UI pagan una tasa real sobre un capital que sube con la inflación. El MEF expresa también estos montos en dólares equivalentes al ${AL}.`,
      table: {
        headers: BONO_HEADERS,
        rows: [...bonosDe('UYU'), ...bonosDe('UI')].map(bonoRow),
      },
    },
    {
      heading: 'La última emisión: julio de 2026',
      body: `El ${fechaBono(R.date)} el Gobierno colocó el equivalente a US$ ${R.totalUsdM.toLocaleString('es-UY')} millones en dos bonos que ya existían.`,
      blocks: [
        {
          type: 'table',
          caption: 'Lo colocado en cada bono',
          headers: [{ title: 'Bono' }, { title: 'Monto' }, { title: 'Rendimiento' }],
          rows: [
            [
              `${R.uyu.name}`,
              `Equivalente a US$ ${R.uyu.usdM.toLocaleString('es-UY')} millones`,
              `${pctBono(R.uyu.yieldPct)} anual en pesos`,
            ],
            [`${R.usd.name}`, `US$ ${R.usd.usdM} millones`, `${pctBono(R.usd.yieldPct)}`],
          ],
        },
        {
          type: 'list',
          items: [
            `**${R.uyu.name}, rendimiento:** quedó por debajo del ${pctBono(R.uyu.firstCouponPct)} de su primera emisión.`,
            `**${R.uyu.name}, pago:** el ${R.uyu.domesticSharePct} % se pagó entregando Letras de Regulación Monetaria o Notas del Tesoro.`,
            `**${R.usd.name}, rendimiento:** ${R.usd.spreadBp} puntos básicos por encima del bono del Tesoro de Estados Unidos del mismo plazo.`,
          ],
        },
      ],
      links: [
        { label: 'Letras de Regulación Monetaria', to: '/letras-de-regulacion-monetaria-uruguay' },
      ],
    },
    {
      heading: 'Cómo se compran y qué impuestos pagan',
      body: 'Una persona los compra a través de un banco o de un corredor de bolsa autorizado por el Banco Central, que cobra comisiones de compra, venta y custodia; el BROU publica las suyas en su página de instrumentos financieros. La deuda pública uruguaya no paga IRPF, ni por los intereses ni por la ganancia al venderla. Esto es información general y no una recomendación de inversión.',
      links: [
        { label: 'Impuestos a las inversiones', to: '/impuestos-inversiones-uruguay' },
        { label: 'Dónde invertir en Uruguay', to: '/inversiones-uruguay' },
      ],
    },
  ],
  faqs: [
    {
      q: '¿Cuáles son los bonos uruguayos 2031?',
      a: `Dos: el ${usd31.name}, en dólares, con cupón de ${pctBono(usd31.coupon)} y vencimiento el ${fechaBono(usd31.maturity)}, y el ${uyu31.name}, en pesos, con cupón de ${pctBono(uyu31.coupon)} y vencimiento el ${fechaBono(uyu31.maturity)}.`,
    },
    {
      q: '¿Dónde veo la cotización de un bono global uruguayo?',
      a: 'En el sitio de la Bolsa de Valores de Montevideo, sección Operativa, con las operaciones del día y el cierre de cada bono. El precio se expresa cada 100 de valor nominal.',
    },
    {
      q: '¿Los bonos globales pagan IRPF?',
      a: 'No. La deuda pública uruguaya está exenta de IRPF, tanto por los intereses como por la ganancia al venderla.',
    },
    {
      q: '¿Qué quiere decir que un bono es amortizable?',
      a: 'Que devuelve el capital en cuotas antes del vencimiento final, en lugar de todo junto ese día. El MEF lo indica bono por bono.',
    },
  ],
  related: [
    { label: 'Bonos y renta fija', to: '/guias/bonos-y-renta-fija-uruguay' },
    {
      label: 'Invertir en la bolsa de USA',
      to: '/guias/invertir-en-la-bolsa-de-usa-desde-uruguay',
    },
  ],
  sources: BONOS_GLOBALES_SOURCES.map(s => ({ ...s })),
}
