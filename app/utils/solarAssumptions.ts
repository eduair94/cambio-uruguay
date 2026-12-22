// app/utils/solarAssumptions.ts
// Los datos de /herramientas/calculadora-paneles-solares: cuánto genera un panel en cada
// departamento, qué precios se publican en Uruguay, qué dicen las reglas de UTE y qué parte de la
// cuenta es un supuesto. La cuenta vive en `solarCalculator.ts`.
//
// QUÉ ES DATO Y QUÉ ES SUPUESTO. Cada número de acá pertenece a uno de los dos grupos y la página lo
// dice al lado. Un dato lleva su fuente en `SOLAR_SOURCES`; un supuesto está en
// `SOLAR_DEFAULTS` y el lector lo puede cambiar. Las tarifas de UTE NO se repiten acá: salen de
// `householdBills.ts`, que es donde se corrigen cuando cambia el pliego.
//
// MÓDULO PURO (sin Vue/Nuxt).

/** Día en que se leyeron las fuentes de este módulo. */
export const SOLAR_VERIFIED_AT = '2026-12-21'

export interface SolarSource {
  id: string
  label: string
  url: string
}

export const SOLAR_SOURCES: readonly SolarSource[] = Object.freeze([
  {
    id: 'decreto-173',
    label:
      'Decreto 173/010: corriente máxima, potencia contratada, 10 años de compra y precio de la energía entregada',
    url: 'https://www.impo.com.uy/bases/decretos/173-2010',
  },
  {
    id: 'ute-microgeneracion',
    label: 'UTE, Microgeneración: la generación estimada no puede superar el consumo anual',
    url: 'https://www.ute.com.uy/clientes/soluciones-para-empresas/microgeneracion',
  },
  {
    id: 'contrato-ute',
    label:
      'UTE, contrato de compra a microgeneradores: tope anual, penalización y retención de impuestos',
    url: 'https://www.ute.com.uy/sites/default/files/files-cuerpo-paginas/Contrato%20de%20Compra%20de%20Energ%C3%ADa%20El%C3%A9ctrica%20a%20Microgeneradores.pdf',
  },
  {
    id: 'reglamento-bt',
    label:
      'UTE, Reglamento de Baja Tensión, capítulo XXVIII: potencia nominal y estudio por encima de 16 A',
    url: 'https://portal.ute.com.uy/sites/default/files/files-cuerpo-paginas/C-28_2.pdf',
  },
  {
    id: 'pliego',
    label: 'UTE, pliego tarifario vigente desde el 1/1/2026',
    url: 'https://www.ute.com.uy/sites/default/files/docs/Pliego%20Tarifario%20Enero%202026.pdf',
  },
  {
    id: 'potencia-contratada',
    label: 'UTE, cambio de potencia contratada',
    url: 'https://www.ute.com.uy/clientes/tramites-y-servicios/potencia-contratada',
  },
  {
    id: 'iva-paneles',
    label: 'Texto Ordenado DGI 2023, Título 10, art. 38: los paneles solares están exentos de IVA',
    url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/38_T10',
  },
  {
    id: 'irpf-tasa',
    label: 'Texto Ordenado DGI 2023, Título 7, art. 37: tasas de IRPF (restantes rentas, 12 %)',
    url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/37_T7',
  },
  {
    id: 'guia-miem',
    label: 'MIEM, guía de microgeneración de enero de 2013: retención de 12 % de IRPF a hogares',
    url: 'https://www.gub.uy/ministerio-industria-energia-mineria/sites/ministerio-industria-energia-mineria/files/documentos/publicaciones/Guia%20para%20microgeneracion%20en%20Uruguay%20-%20enero%202013.pdf',
  },
  {
    id: 'pvgis',
    label: 'PVGIS 5.3, Comisión Europea: generación mensual por ubicación (datos 2005-2023)',
    url: 'https://re.jrc.ec.europa.eu/pvg_tools/es/',
  },
  {
    id: 'ecd-uy',
    label: 'ECD-UY: consumo eléctrico de hogares uruguayos, con datos de UTE (Scientific Data)',
    url: 'https://www.nature.com/articles/s41597-022-01122-x',
  },
  {
    id: 'degradacion',
    label: 'Jordan y Kurtz (NREL): los paneles pierden 0,5 % de rendimiento por año (mediana)',
    url: 'https://www.osti.gov/biblio/1045052',
  },
  {
    id: 'reforma-2027',
    label: 'Energía Estratégica, 7/8/2026: la reforma en estudio (prensa, sin decreto)',
    url: 'https://www.energiaestrategica.com/es/notes/subsidiar-la-generacion-distribuida-es-un-principio-cuestionable-uruguay-cambiara-las-reglas-de-microgeneracion',
  },
  {
    id: 'spot',
    label: 'SEG Ingeniería, setiembre de 2026: precio spot promedio de 12 meses, con datos de ADME',
    url: 'https://www.segingenieria.com/api/archivos/uploads/Indicadores_Energ_ticos_2609.pdf',
  },
  {
    id: 'bcu-tasas',
    label: 'BCU, tasas medias de interés de agosto a octubre de 2026 (consumo, más de un año)',
    url: 'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Tasas-Medias/tasas-medias-interes.pdf',
  },
  {
    id: 'itau-solar',
    label: 'Itaú, financiación sustentable: 24 a 36 meses a tasa cero en dólares para personas',
    url: 'https://www.itau.com.uy/inst/financiacionSustentable.html',
  },
])

/** La URL de una fuente por id. Falla ruidosamente: un enlace vacío en la página no se nota. */
export function solarSourceUrl(id: string): string {
  const source = SOLAR_SOURCES.find(s => s.id === id)
  if (!source) throw new Error(`Fuente solar desconocida: ${id}`)
  return source.url
}

// ---------------------------------------------------------------------------
// Cuánto genera 1 kWp
// ---------------------------------------------------------------------------

export interface SolarDepartment {
  id: string
  name: string
  /** kWh por kWp instalado, de enero a diciembre. */
  monthlyYield: readonly number[]
}

/**
 * PVGIS 5.3 (base SARAH3, 2005-2023) en la capital de cada departamento, consultado el 21/12/2026:
 * 1 kWp de silicio cristalino, 14 % de pérdidas, mirando al norte con la inclinación óptima y
 * montado sobre el techo (`mountingplace=building`, la opción más prudente de las dos que ofrece:
 * el panel se calienta más y rinde ~4 % menos que en una estructura ventilada).
 * El año a año se mueve unos 40 a 56 kWh por kWp alrededor de estos promedios.
 */
export const SOLAR_DEPARTMENTS: readonly SolarDepartment[] = Object.freeze([
  {
    id: 'artigas',
    name: 'Artigas',
    monthlyYield: [140.6, 127.8, 135.2, 117.3, 93.9, 81.1, 92.7, 107.2, 109.8, 130.4, 138.9, 142.3],
  },
  {
    id: 'canelones',
    name: 'Canelones',
    monthlyYield: [146.7, 126.1, 131.9, 111.4, 89.0, 77.8, 82.5, 97.5, 108.8, 132.6, 143.3, 149.3],
  },
  {
    id: 'cerro-largo',
    name: 'Cerro Largo',
    monthlyYield: [141.8, 126.9, 130.7, 111.5, 90.7, 77.4, 85.9, 96.0, 100.0, 125.6, 138.4, 144.6],
  },
  {
    id: 'colonia',
    name: 'Colonia',
    monthlyYield: [143.7, 127.4, 135.2, 115.3, 94.0, 79.8, 82.5, 100.8, 111.6, 133.1, 140.2, 148.3],
  },
  {
    id: 'durazno',
    name: 'Durazno',
    monthlyYield: [144.9, 126.0, 133.7, 114.6, 92.4, 80.6, 85.6, 101.3, 109.8, 132.8, 141.7, 147.9],
  },
  {
    id: 'flores',
    name: 'Flores',
    monthlyYield: [146.4, 127.7, 134.0, 114.7, 93.2, 81.0, 86.1, 102.6, 111.7, 134.0, 143.2, 148.7],
  },
  {
    id: 'florida',
    name: 'Florida',
    monthlyYield: [145.6, 126.4, 132.8, 112.6, 90.8, 79.0, 84.8, 99.8, 109.4, 132.9, 142.6, 148.6],
  },
  {
    id: 'lavalleja',
    name: 'Lavalleja',
    monthlyYield: [145.9, 124.4, 130.1, 109.1, 88.2, 76.2, 81.3, 95.9, 106.4, 130.1, 142.2, 149.0],
  },
  {
    id: 'maldonado',
    name: 'Maldonado',
    monthlyYield: [150.6, 130.4, 133.3, 108.8, 87.2, 75.0, 80.0, 95.7, 109.5, 133.2, 144.7, 153.9],
  },
  {
    id: 'montevideo',
    name: 'Montevideo',
    monthlyYield: [147.5, 128.6, 134.0, 112.4, 90.4, 78.0, 82.8, 97.5, 111.4, 133.8, 143.7, 151.2],
  },
  {
    id: 'paysandu',
    name: 'Paysandú',
    monthlyYield: [142.6, 126.1, 133.5, 116.5, 93.9, 81.8, 91.0, 106.2, 113.8, 133.2, 141.2, 144.7],
  },
  {
    id: 'rio-negro',
    name: 'Río Negro',
    monthlyYield: [144.0, 126.2, 134.8, 115.5, 94.5, 82.3, 87.9, 106.7, 114.3, 133.2, 141.3, 145.6],
  },
  {
    id: 'rivera',
    name: 'Rivera',
    monthlyYield: [140.9, 126.1, 132.3, 113.7, 89.2, 77.6, 88.2, 100.4, 102.0, 127.2, 137.9, 142.8],
  },
  {
    id: 'rocha',
    name: 'Rocha',
    monthlyYield: [146.8, 126.4, 129.9, 107.7, 91.1, 78.0, 84.2, 96.9, 107.7, 130.4, 142.9, 150.4],
  },
  {
    id: 'salto',
    name: 'Salto',
    monthlyYield: [140.5, 125.3, 132.7, 115.8, 93.1, 81.0, 91.1, 107.0, 112.2, 132.0, 140.7, 142.2],
  },
  {
    id: 'san-jose',
    name: 'San José',
    monthlyYield: [145.2, 125.6, 132.2, 112.4, 91.0, 79.0, 83.8, 99.4, 109.3, 132.6, 142.7, 148.8],
  },
  {
    id: 'soriano',
    name: 'Soriano',
    monthlyYield: [144.6, 126.9, 134.6, 115.5, 95.4, 81.8, 87.2, 105.5, 113.9, 133.3, 141.6, 146.8],
  },
  {
    id: 'tacuarembo',
    name: 'Tacuarembó',
    monthlyYield: [141.2, 124.3, 130.1, 112.9, 88.6, 77.1, 87.9, 98.2, 101.8, 126.9, 138.1, 143.1],
  },
  {
    id: 'treinta-y-tres',
    name: 'Treinta y Tres',
    monthlyYield: [143.0, 123.8, 129.6, 110.7, 90.7, 77.8, 84.3, 93.8, 101.3, 126.5, 139.1, 145.0],
  },
])

export type RoofOrientation = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SO' | 'O' | 'NO'

export const ROOF_ORIENTATIONS: readonly { id: RoofOrientation; label: string }[] = Object.freeze([
  { id: 'N', label: 'Norte' },
  { id: 'NE', label: 'Noreste' },
  { id: 'NO', label: 'Noroeste' },
  { id: 'E', label: 'Este' },
  { id: 'O', label: 'Oeste' },
  { id: 'SE', label: 'Sureste' },
  { id: 'SO', label: 'Suroeste' },
  { id: 'S', label: 'Sur' },
])

/** Inclinaciones consultadas, en grados. Entre dos de ellas la cuenta interpola. */
export const ROOF_TILTS = [0, 10, 20, 30, 45] as const

/**
 * Generación anual por kWp en Montevideo según hacia dónde mira el techo y cuánto se inclina, de la
 * misma consulta a PVGIS. Se usa como proporción contra el mejor caso (norte, 30°) y se aplica igual
 * a los doce meses y a todos los departamentos.
 */
export const ROOF_YIELD: Readonly<Record<RoofOrientation, readonly number[]>> = Object.freeze({
  N: [1261.9, 1342.2, 1392.0, 1411.1, 1380.2],
  NE: [1261.9, 1323.1, 1355.7, 1359.5, 1315.9],
  E: [1261.9, 1260.3, 1236.3, 1195.1, 1106.6],
  SE: [1261.9, 1188.1, 1093.3, 987.2, 824.5],
  S: [1261.9, 1150.4, 1013.0, 866.6, 669.7],
  SO: [1261.9, 1172.3, 1064.0, 948.7, 779.0],
  O: [1261.9, 1238.2, 1198.1, 1145.5, 1046.5],
  NO: [1261.9, 1307.4, 1326.7, 1321.6, 1266.7],
})

// ---------------------------------------------------------------------------
// Cuánto de lo generado se usa en el momento
// ---------------------------------------------------------------------------

/**
 * Parte de la generación que la casa usa en el momento, según cuánto genera el sistema frente a lo
 * que consume. Sale de una simulación hora por hora con sólo CUATRO hogares del conjunto ECD-UY
 * (consumo real medido por UTE) contra la generación horaria de PVGIS: orienta, no predice tu casa.
 * `shifted` es lo mismo con 20 % del consumo pasado a la franja de 10 a 15 h.
 */
export const SELF_USE_CURVE: readonly { ratio: number; usual: number; shifted: number }[] =
  Object.freeze([
    { ratio: 0, usual: 1, shifted: 1 },
    { ratio: 0.25, usual: 0.68, shifted: 0.88 },
    { ratio: 0.5, usual: 0.47, shifted: 0.68 },
    { ratio: 0.75, usual: 0.36, shifted: 0.52 },
    { ratio: 1, usual: 0.29, shifted: 0.42 },
  ])

// ---------------------------------------------------------------------------
// Precios publicados
// ---------------------------------------------------------------------------

export interface SolarPricePoint {
  seller: string
  /** kWp de paneles; cuando el vendedor sólo publica la potencia del inversor, es ésa. */
  kwp: number
  usd: number
  /** `false` cuando el aviso no aclara el IVA: se tomó el precio tal cual. */
  ivaClear: boolean
  url: string
}

/**
 * Los sistemas conectados a la red que se ofrecen en Uruguay con precio publicado, leídos el
 * 21/12/2026. Son avisos de venta, no presupuestos: el techo, la estructura y la distancia mueven el
 * precio final. Al precio publicado «más IVA» se le sumó. Voltia publica un rango: va su punto medio.
 */
export const SOLAR_PRICE_POINTS: readonly SolarPricePoint[] = Object.freeze([
  {
    seller: 'Renergy',
    kwp: 3,
    usd: 4850,
    ivaClear: false,
    url: 'https://www.mercadolibre.com.uy/kit-solar-on-grid-autoinstalable-370kw-mensuales/p/MLU2132559408',
  },
  {
    seller: 'TGC',
    kwp: 3,
    usd: 7686,
    ivaClear: true,
    url: 'https://tgc.uy/producto/sistema-3kwh-on-grid-completo/',
  },
  {
    seller: 'Tiempo al Tiempo',
    kwp: 3.15,
    usd: 5900,
    ivaClear: false,
    url: 'https://www.tiempoaltiempo.com.uy/producto/sistema-fotovoltaico-on-grid-de-3-kw-llave-en-mano/',
  },
  {
    seller: 'Tiempo al Tiempo',
    kwp: 4.2,
    usd: 8200,
    ivaClear: false,
    url: 'https://www.tiempoaltiempo.com.uy/producto/sistema-fotovoltaico-on-grid-de-4-5-kw-llave-en-mano/',
  },
  {
    seller: 'TGC',
    kwp: 4.2,
    usd: 10248,
    ivaClear: true,
    url: 'https://tgc.uy/producto/sistema-4-2kwh-on-grid-completo/',
  },
  {
    seller: 'Alternativas Sustentables',
    kwp: 5.1,
    usd: 7900,
    ivaClear: false,
    url: 'https://www.mercadolibre.com.uy/sistema-solar-fotovoltaico-on-grid-casa-51-kwp/up/MLUU3435917394',
  },
  {
    seller: 'Aviso en MercadoLibre',
    kwp: 5.5,
    usd: 6950,
    ivaClear: false,
    url: 'https://www.mercadolibre.com.uy/kit-solar-fotovoltaico-on-grid-55kw-745kwh-mens-instalado/up/MLUU3760611435',
  },
  {
    seller: 'Voltia',
    kwp: 5.9,
    usd: 9000,
    ivaClear: true,
    url: 'https://voltia.com.uy/cuanto-cuestan-paneles-solares-uruguay/',
  },
  {
    seller: 'TGC',
    kwp: 6,
    usd: 14640,
    ivaClear: true,
    url: 'https://tgc.uy/producto/sistema-6kwh-on-grid-completo/',
  },
  {
    seller: 'Alternativas Sustentables',
    kwp: 7.2,
    usd: 8784,
    ivaClear: true,
    url: 'https://www.sustentables.com.uy/soluciones/paneles-fvhogar/',
  },
  {
    seller: 'Alternativas Sustentables',
    kwp: 10.2,
    usd: 10500,
    ivaClear: false,
    url: 'https://www.mercadolibre.com.uy/sistema-solar-fotovoltaico-on-grid-casa-102-kwp/up/MLUU3429158005',
  },
  {
    seller: 'Voltia',
    kwp: 11.8,
    usd: 16000,
    ivaClear: true,
    url: 'https://voltia.com.uy/cuanto-cuestan-paneles-solares-uruguay/',
  },
])

/** Rango alrededor del precio estimado. Entre estos dos márgenes cae la mayoría de los avisos. */
export const SOLAR_PRICE_SPREAD = Object.freeze({ low: 0.8, high: 1.25 })

/** Precio de un panel suelto, USD por watt: el medio del rango de once avisos (0,32 a 0,44). */
export const PANEL_USD_PER_WATT = 0.38

// ---------------------------------------------------------------------------
// Reglas de la microgeneración
// ---------------------------------------------------------------------------

export const SOLAR_RULES = Object.freeze({
  /** Años que UTE está obligada a comprar la energía (Decreto 173/010, art. 2). */
  contractYears: 10,
  /** Corriente máxima por fase en baja tensión, en amperes (Decreto 173/010, art. 1). */
  maxAmps: 16,
  /** Tensión nominal de la red domiciliaria. */
  volts: 230,
  /** Entre servicios monofásicos de 1,4 a 9 kW, cambiar de potencia no tiene costo (UTE). */
  freePowerChangeUpToKw: 9,
})

/** Precio spot promedio de 12 meses, USD/MWh: la referencia que la prensa cita para 2027. */
export const SPOT_USD_PER_MWH = 57.7

// ---------------------------------------------------------------------------
// Supuestos (todos editables o a la vista)
// ---------------------------------------------------------------------------

export interface SolarAssumptions {
  /** Pérdida anual de rendimiento de los paneles, en %. */
  degradationPct: number
  /** Suba de la tarifa por encima de la inflación, en % anual. */
  tariffGrowthPct: number
  /** Lo que rendiría esa plata en otro lado, por encima de la inflación, en % anual. */
  discountPct: number
  /** Limpieza, revisión y seguro, en % de la inversión por año. */
  maintenancePct: number
  /** Año en que se cambia el inversor. */
  inverterYear: number
  /** Costo de cambiarlo, en % de la inversión. */
  inverterPct: number
  /** Retención de IRPF sobre lo que paga UTE, en %. Sin confirmar para 2026. */
  irpfPct: number
  /** Parte del precio de hoy que se seguiría cobrando cuando vence el contrato, en %. */
  afterContractPct: number
  /** Años que se miran. */
  horizonYears: number
  /** Inflación anual esperada, en %: sólo para una cuota fija en pesos. */
  inflationPct: number
}

export const SOLAR_DEFAULTS: Readonly<SolarAssumptions> = Object.freeze({
  degradationPct: 0.5,
  tariffGrowthPct: 0,
  discountPct: 5,
  maintenancePct: 1,
  inverterYear: 13,
  inverterPct: 13,
  irpfPct: 12,
  afterContractPct: 50,
  horizonYears: 25,
  inflationPct: 4.5,
})

// ---------------------------------------------------------------------------
// Préstamos de referencia
// ---------------------------------------------------------------------------

/**
 * Tasa efectiva anual, sin IVA, que cobró en promedio el mercado a las familias por un préstamo de
 * consumo de más de un año y 10.000 UI o más, sin descuento del sueldo (BCU). Es el punto de partida
 * de la cuota: la que vale es la que te ofrezcan.
 */
export const MARKET_LOAN_TEA = Object.freeze({ UI: 8.83, USD: 9.84, UYU: 56.01 })

/** Metros cuadrados de techo por panel: 10 paneles en 25 m² (Voltia). */
export const ROOF_M2_PER_PANEL = 2.5
