// Lo que cuesta tener abierto cualquier local chico, sea del rubro que sea: impuestos, aportes, luz, tarjetas, contador, y lo
// que se paga para entrar a un local. Lo que cambia con el rubro está en negocioEconomia.ts; la cuenta, en
// negocioRentabilidad.ts. Pesos de diciembre de 2026; los impuestos, los que rigen en 2027.
//
// Los topes y cuotas de 2026 están en companyTypes.ts, que pesa 238 KB y no se puede traer a esta página: el test
// negocioRentabilidad compara lo que se repite.

export const NEGOCIO_COSTOS = Object.freeze({
  /** Sueldo nominal → lo que sale por mes: aportes, aguinaldo, salario vacacional, licencia y seguro de accidentes. */
  employeeFactor: 1.29,
  /**
   * Sueldo nominal → lo que cobra en la mano por mes, con aguinaldo y salario vacacional: 15 % de jubilación, 4,5 % de FONASA,
   * 0,1 % del fondo de reconversión y, en los más altos, algo de IRPF.
   */
  employeeTakeHome: 0.9,
  /** Garantía de alquiler y tributos que paga el inquilino, en % del alquiler. */
  rentExtraPct: 9,
  /** Tarifa general simple de UTE, con IVA: un cargo fijo y lo que sale cada kWh. */
  energy: { fixedUyu: 800, kwhUyu: 7.8 },
  /** Lo que se llevan las tarjetas y el alquiler del lector, en % de todas las ventas, con IVA. */
  cardsPct: 1.8,
  /** Contador y factura electrónica. */
  accountantUyu: 7_400,
  /** Lo que aporta al BPS quien trabaja en su propia empresa, con y sin empleados. */
  ownerBps: {
    aloneUyu: 8_833,
    withStaffUyu: 10_504,
    minimumBaseUyu: 27_719,
    aloneBaseUyu: 20_328,
    rate: 0.226,
  },
  literalE: { capUyu: 2_057_530, quotaUyu: 6_200, maxPct: 3.3 },
  irae: {
    rate: 0.25,
    /** Lo que la DGI presume que gana una empresa chica: se paga sobre eso o sobre lo real, lo que dé menos. */
    presumed: [
      { upToUi: 1_000_000, share: 0.12 },
      { upToUi: 2_000_000, share: 0.14 },
      { upToUi: 3_000_000, share: 0.48 },
      { upToUi: Infinity, share: 0.6 },
    ],
    /** Lo mínimo por mes, según cuántas veces el tope de Literal E se vende en un año. */
    minimum: [
      { times: 1.5, uyu: 7_170 },
      { times: 3, uyu: 8_110 },
      { times: 6, uyu: 8_870 },
      { times: 12, uyu: 11_910 },
      { times: 24, uyu: 16_130 },
      { times: Infinity, uyu: 20_160 },
    ],
  },
  uiUyu: 6.746,
  vatRate: 22,
  /** Al firmar: comisión con IVA y primera prima de la garantía. En alquileres; el primer mes está en los del arranque. */
  entryRents: 2,
  /** Comprar: impuesto a la transmisión, escribano y comisión, en % del precio. */
  purchasePct: 9,
  /** Tener el local: contribución, primaria, seguro y arreglos, en % del precio por año. */
  ownershipPct: 1.2,
  /** Lo que deja la deuda del Estado en Unidades Indexadas, por año y por encima de la inflación. */
  safeReturnPct: 2.5,
  /** De 100 comercios que abren, cuántos cerraron antes de cumplir tres años. */
  closedByYear3: 56,
})

export const NEGOCIO_COSTOS_SOURCES: readonly { label: string; url: string; publisher: string }[] =
  [
    {
      label: 'IVA mínimo y anticipos de IRAE de 2027 (Decreto 345/026)',
      url: 'https://www.impo.com.uy/bases/decretos/345-2026',
      publisher: 'IMPO',
    },
    {
      label: 'Renta que se presume a una empresa chica (Decreto 150/007, art. 64)',
      url: 'https://www.impo.com.uy/bases/decretos/150-2007/64',
      publisher: 'IMPO',
    },
    {
      label: 'Aportes de quien tiene una empresa',
      url: 'https://www.bps.gub.uy/6665/industria-y-comercio.html',
      publisher: 'BPS',
    },
    {
      label: 'Tarifas de luz de 2027',
      url: 'https://medios.presidencia.gub.uy/legal/2026/decretos/12/miem_268.pdf',
      publisher: 'UTE',
    },
  ]
