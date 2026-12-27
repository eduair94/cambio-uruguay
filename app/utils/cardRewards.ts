// app/utils/cardRewards.ts
// Data + helpers for the credit-card rewards pages:
//   - /tarjetas-de-credito-uruguay  (objective ranking + comparison of points/benefits programs)
//   - /pagar-cuentas-con-tarjeta     (paying bills by credit card via totalnet; worth-it calculator)
//
// PURE module (no Vue/Nuxt) so the pages and tests share one source of truth.
// The ranking is deliberately transparent: a fixed weighted RUBRIC lives here, each
// program is scored 0–100 per dimension, and the overall is COMPUTED in code from
// those scores (not hand-set), so the ranking is reproducible and auditable.
//
// Scores are our best objective judgement from web research + an adversarial
// fact-check pass; where a program's terms are unpublished or unconfirmed we score
// conservatively and say so in the rationale. Informational, not financial advice.

/**
 * Fecha (YYYY-MM-DD) en que se reverificaron los programas contra fuente oficial.
 *
 * Reverificación del 22/9/2026: cada ficha lleva además su propio `verifiedOn` y
 * `verifiedNote` (qué documento del emisor se leyó y con qué fecha de vigencia),
 * porque una sola fecha global escondía que, por ejemplo, la cartilla de Scotiabank
 * es del 20/03/2026 y el Manual de Tarifas de Santander del 22/09/2026. Lo que la
 * ronda del 22/9/2026 NO pudo verificar y por eso no se toca: Prex (el sitio no
 * respondió), la lista de nueve emisores de Cabal (su página los muestra sólo como
 * imagen) y la fecha de inicio 1/5/2024 de los descuentos BROU Recompensa (las
 * fichas sólo dicen "hasta el 30/04/2027").
 */
export const CARD_REWARDS_LAST_REVIEWED = '2026-09-22'

// Corrección sólo de IVA gastronómico el 23/10/2026: DGI + Decreto 235/026.
// No actualiza la verificación de programas, tarifas ni puntuaciones del 22/9.

/**
 * Valor de la Unidad Indexada usado para convertir a pesos los costos que los
 * emisores publican en UI (Itaú, Scotiabank, BBVA, OCA, Santander). Fuente: INE,
 * informe "Unidad Indexada Setiembre 2026" (informe técnico del 3/9/2026), valor
 * del 22/9/2026. La conversión anterior (UI del 17/8/2026 = $U 6,6350) quedaba
 * ~0,18% corta.
 *
 * OJO: no tomar la conversión a pesos que imprime cada emisor. Itaú aclara en su
 * propio tarifario que los pesos que muestra son "a los solos efectos de
 * referencia" ("$5.010" al lado de UI 864), y esa referencia queda congelada a la
 * fecha de impresión.
 */
export const UI_VALUE_UYU = 6.6468

export type IssuerType = 'banco' | 'emisor_no_bancario' | 'fintech' | 'cooperativa' | 'retail'
export type CardNetwork = 'visa' | 'mastercard' | 'amex' | 'oca' | 'cabal' | 'otro'

/** One scoring dimension of the ranking rubric. */
export interface RubricDimension {
  id: RubricId
  label: string
  /** Weight in the overall score; the set sums to 100. */
  weight: number
  what: string
}

export type RubricId =
  'acumulacion' | 'canje' | 'descuentos' | 'costo' | 'flexibilidad' | 'cobertura'

/**
 * The transparent, weighted rubric. Weights reflect what matters most to a typical
 * cardholder in Uruguay: the everyday discount network and the real earn rate weigh
 * most, then redemption value and annual cost, then flexibility and acceptance.
 */
export const REWARD_RUBRIC: readonly RubricDimension[] = Object.freeze([
  {
    id: 'acumulacion',
    label: 'Acumulación',
    weight: 25,
    what: 'Cuánto valor real devuelve por cada peso gastado (puntos, millas o cashback).',
  },
  {
    id: 'descuentos',
    label: 'Red de descuentos',
    weight: 25,
    what: 'Amplitud y utilidad de los descuentos y beneficios (súper, gastronomía, combustible, cuotas).',
  },
  {
    id: 'canje',
    label: 'Canje',
    weight: 20,
    what: 'Qué se puede canjear y qué tan fácil y conveniente es hacerlo.',
  },
  {
    id: 'costo',
    label: 'Costo',
    weight: 15,
    what: 'Costo anual y de mantenimiento frente al beneficio que devuelve.',
  },
  {
    id: 'flexibilidad',
    label: 'Flexibilidad',
    weight: 8,
    what: 'Vencimiento de los puntos, transferencia y opciones de uso.',
  },
  {
    id: 'cobertura',
    label: 'Cobertura',
    weight: 7,
    what: 'Aceptación de la red y disponibilidad para distintos perfiles.',
  },
])

export interface CardProgram {
  id: string
  name: string
  /**
   * El nombre del tier list: hasta dos renglones en el celular y con la palabra que distingue a la
   * tarjeta de su hermana (Platinum, Internacional). Único; `name` sigue siendo el de la ficha, el
   * JSON-LD y las páginas por tarjeta.
   */
  shortName: string
  issuer: string
  issuerType: IssuerType
  networks: CardNetwork[]
  pointsProgramName: string
  earnRateNote: string
  pointValueNote?: string
  redemptionNote: string
  discountNote: string
  feeNote: string
  pros: string[]
  cons: string[]
  bestFor: string
  note?: string
  /** 0–100 per rubric dimension. */
  scores: Record<RubricId, number>
  /** One-paragraph objective justification of the scores. */
  rationale?: string
  /** true when the core program facts were confirmed against an authoritative source. */
  verified: boolean
  /**
   * Fecha (YYYY-MM-DD) de la última lectura de las fuentes del emisor para ESTA ficha. Distinta de
   * `CARD_REWARDS_LAST_REVIEWED` a propósito: la ronda global fija el día, esto dice qué se leyó.
   */
  verifiedOn?: string
  /**
   * Qué documento del emisor se leyó ese día y con qué fecha de vigencia (tarifario, cartilla,
   * bases), más lo que quedó SIN verificar. Se imprime en la página como "Verificado el …".
   */
  verifiedNote?: string
}

export const ISSUER_TYPE_LABELS: Readonly<Record<IssuerType, string>> = Object.freeze({
  banco: 'Banco',
  emisor_no_bancario: 'Emisor no bancario',
  fintech: 'Fintech',
  cooperativa: 'Cooperativa',
  retail: 'Retail',
})

export const NETWORK_LABELS: Readonly<Record<CardNetwork, string>> = Object.freeze({
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'Amex',
  oca: 'OCA',
  cabal: 'Cabal',
  otro: 'Otra',
})

// Populated after research (see the research + verify + rank workflow output).
//
// ADMISSION RULE — this page ranks TARJETAS DE CRÉDITO. A programme belongs here
// only if the card it rewards is a credit card a resident of Uruguay can hold.
// Prepaid cards are ranked in `utils/debitCards.ts` instead; a card cannot sit in
// both. Removed on 2026-08-17 for failing this rule:
//   - **Mercado Pago**. Mercado Pago Uruguay issues no credit card at all: its
//     own site offers a "Tarjeta prepaga" and nothing else, and the four products
//     it launched here in 2026 were rendimientos sobre el saldo, the
//     international PREPAID Mastercard, the Point Smart POS and Meli+. The
//     Mercado Pago credit card is an ARGENTINE product
//     (mercadopago.com.ar/tarjeta-de-credito) — the same country mix-up that puts
//     Argentine yield rates into Uruguayan coverage.
//   - **Prex** and **MiDinero**. Both are, by their own product name, "tarjeta
//     prepaga Mastercard". The verified finding that Prex publishes NO cashback
//     programme of its own moved with them, into their debitCards entries.
//
// A card that mentions a prepaid sibling still belongs here as long as the entry
// itself is the credit programme: BROU Recompensa, Puntos BBVA, OCA Metraje and
// ANDA all reference a prepaid variant while ranking the credit card.
// `tests/unit/cardRewards.test.ts` pins these exclusions so a future research
// pass does not silently re-add them.
export const CARD_PROGRAMS: readonly CardProgram[] = Object.freeze([
  {
    id: 'brou-recompensa',
    name: 'BROU Recompensa Mastercard (Crédito)',
    shortName: 'BROU Recompensa',
    issuer: 'Banco República (BROU)',
    issuerType: 'banco',
    networks: ['mastercard'],
    pointsProgramName: 'Programa BROU Recompensa',
    earnRateNote:
      'Sí tiene programa de puntos (no es solo descuentos): 1 punto por cada $U 100 pagados con la tarjeta de CRÉDITO BROU Recompensa, equivalente a $U 1. Con débito o prepaga la tasa es un tercio: 1 punto cada $U 300. Acumula en compras nacionales e internacionales y débitos automáticos reflejados en el estado de cuenta. Confirmado en brou.com.uy (agosto 2026).',
    pointValueNote:
      '1 punto = $U 1 (equivale a ~1% del consumo devuelto en puntos canjeables, y ~0,33% pagando con débito). Valor confirmado en fuente oficial.',
    redemptionNote:
      "Los puntos equivalen a dinero ('Puntos = dinero'), pero con dos condiciones duras que conviene saber antes: solo podés canjear si tenés al menos 400 puntos acumulados Y pagaste una compra con la tarjeta Recompensa en los últimos 7 días calendario.\n" +
      'El canje se acredita como dinero a favor en la tarjeta de crédito o prepaga, o directo en tu cuenta BROU. El plazo depende de dónde lo recibas:\n' +
      '- A la cuenta: llega dentro de las 48 horas.\n' +
      '- A la tarjeta: puede demorar hasta 60 días según la proximidad al cierre.',
    discountNote:
      'Fuerte red de descuentos automáticos, principal atractivo de la tarjeta, y a diferencia de otros bancos NO son campañas rotativas.\n' +
      'BROU los publica con vigencia declarada hasta el 30 de abril de 2027 (reverificado el 22/9/2026 en recompensa.brou.com.uy, ficha por ficha):\n' +
      '- (1) Supermercados: 10% en Ta-Ta, El Dorado, Macro Mercado, Micro Macro, Tienda Inglesa y Red Express, martes y jueves, tope de reintegro $U 2.000 por mes y por cuenta.\n' +
      '- (2) Farmacias: 10% en todas las farmacias del país salvo las de mutualistas, miércoles, sábados y domingos, tope $U 1.000/mes.\n' +
      '- (3) Combustible: 5% en estaciones ANCAP, lunes y viernes, tope $U 500/mes.\n' +
      'Gastronomía y hotelería van por otro lado: son beneficios rotativos del portal beneficios.brou.com.uy, sin días ni topes fijos publicados.',
    feeNote:
      'Primer año sin costo y todas las adicionales exoneradas. Después, el costo depende del segmento que te otorguen y se bonifica según tu consumo.\n' +
      'BROU no publica una línea "Recompensa" en su tarifario. Estos son los costos por segmento, vigentes desde el 1/2/2025, con IVA, cobrados en 3 cuotas mensuales:\n' +
      '- Internacional: $U 1.281.\n' +
      '- Oro: $U 2.928.\n' +
      '- Platinum: $U 4.575.\n' +
      '- Black: $U 5.856.\n' +
      'La bonificación va por consumo promedio mensual del año anterior:\n' +
      '- Internacional y Oro: 50% entre $U 25.000 y $U 35.000 y 100% desde $U 35.000. Es decir: con $U 25.000 por mes se bonifica la mitad, no todo.\n' +
      '- Platinum y Black: 50% entre $U 35.000 y $U 60.000 y 100% desde $U 60.000.',
    pros: [
      'Red de descuentos automáticos amplia, concreta y con vigencia publicada hasta el 30/4/2027 — no depende de campañas.',
      'Puntos con valor claro: 1 punto = $U 1, canjeables como dinero.',
      'Sin costo el primer año, adicionales exoneradas y anualidad bonificable por consumo.',
      'Respaldo del banco más grande y con mayor red de cajeros del país (RedBROU).',
    ],
    cons: [
      'Para canjear hay que juntar 400 puntos Y haber comprado con la tarjeta en los últimos 7 días: no es "usá tus puntos cuando quieras".',
      'Los puntos vencen a los 24 meses de generados (más corto que los 36 de Scotia Puntos).',
      'Solo red Mastercard (sin opción Visa/Amex en esta línea).',
      'Topes mensuales de reintegro ($U 2.000 súper, $U 1.000 farmacias, $U 500 ANCAP) limitan el ahorro máximo a unos $U 3.500 por mes.',
      'Con débito o prepaga la acumulación cae a 1 punto cada $U 300 (~0,33%).',
    ],
    bestFor:
      'Familias y usuarios de consumo cotidiano en Uruguay (supermercado, farmacia y combustible ANCAP): la combinación de descuentos automáticos + 1% en puntos suele rendir más que los programas de solo puntos.',
    note:
      'Los puntos vencen a los 24 meses desde su generación: lo dicen los Términos y Condiciones del programa (PDF enlazado desde la página oficial, cláusula 4.5).\n' +
      'Esas condiciones rigen desde el 30 de junio de 2026 y además reservan al BROU la potestad de fijar una fecha de fin avisando con no menos de 30 días corridos.\n' +
      'Esto fue reverificado el 22/9/2026, todo con fuente oficial de BROU:\n' +
      '- Tasa y valor del punto.\n' +
      '- Canje: 400 puntos y compra en los últimos 7 días.\n' +
      '- Días/topes de los tres descuentos.\n' +
      '- Tarifario de costos.\n' +
      'Lo único que no pudo confirmarse ese día es la fecha de inicio 1/5/2024 de los descuentos: las fichas sólo publican el fin (30/04/2027).',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Tarifario de tarjetas de crédito vigente desde el 1/2/2025 (sin cambio), página del programa BROU Recompensa, fichas de descuentos de recompensa.brou.com.uy (vigencia hasta el 30/04/2027) y Términos y Condiciones del programa (condiciones desde el 30/6/2026).',
    scores: {
      acumulacion: 72,
      canje: 74,
      descuentos: 86,
      costo: 80,
      flexibilidad: 60,
      cobertura: 80,
    },
    rationale:
      'Combinación más equilibrada del set, por su acumulación confirmada y la red de descuentos automáticos mejor documentada del país. Bajan canje y flexibilidad al verificarse la letra chica.\n' +
      'A favor:\n' +
      '- Acumulación: 1 punto por $ 100 con 1 punto = $ 1 (~1% líquido tratado como dinero).\n' +
      '- Descuentos: días, topes y vigencia hasta el 30/4/2027 publicados por el emisor (sube descuentos a 86).\n' +
      '- Costo: también confirmado y más barato de lo que se creía en la gama de entrada.\n' +
      'La letra chica que baja canje y flexibilidad:\n' +
      '- Mínimo de 400 puntos.\n' +
      '- Compra en los últimos 7 días.\n' +
      '- Vencimiento a 24 meses.',
    verified: true,
  },
  {
    id: 'club-tienda-inglesa-puntos',
    name: 'Tienda Inglesa — Programa de Puntos (Puntos Card / Club Card)',
    shortName: 'Tienda Inglesa Programa de Puntos',
    issuer:
      'Tienda Inglesa (retail); tarjeta Club Card emitida por Scotiabank Uruguay S.A. en Visa (Infinite, Platinum e Internacional), Mastercard Internacional y American Express Internacional',
    issuerType: 'retail',
    networks: ['visa', 'mastercard', 'amex'],
    pointsProgramName: 'Programa de Puntos Tienda Inglesa (Puntos Card); Club Card duplica puntos',
    earnRateNote:
      'Por operaciones mayores a $U 90 y menores a $U 900 se genera 1 Punto; por operaciones de $U 900 o más se generan 15 Puntos cada $U 900, sin prorrateo. Son las bases vigentes desde el 1 de enero de 2026.\n' +
      '- Tasa vieja: ya no existe la de "1 punto cada $600" ni el "puntito" de 0,1 punto.\n' +
      '- Con Club Card: pagando con tarjetas de débito o crédito Club Card emitidas por Scotiabank Uruguay S.A. se acumula el doble.\n' +
      '- Retorno efectivo: no cambió (15 puntos de $U 1 sobre $U 900 son ~1,67% base y ~3,33% con Club Card); lo que cambió es la unidad de medida.',
    pointValueNote:
      'Valor transparente y fijo: desde el 1/1/2026 cada Punto acumulado equivale a $U 1 (antes la equivalencia publicada era 1 punto = $ 10). Retorno: ~1,67% base ($U 15 cada $U 900) y ~3,33% con Club Card por doble punto.',
    redemptionNote:
      'Los puntos se descuentan contra la compra: se canjean total o parcialmente por cualquier producto excepto cigarros y servicios, en Tienda Inglesa y los locales del grupo.\n' +
      'El mínimo de canje pasó a 150 Puntos (equivalen a los mismos $U 150 de antes, pero la cifra publicada cambió).\n' +
      'La vigencia ahora depende del documento:\n' +
      '- Con documento uruguayo: 6 meses, renovables cada vez que se genera y acumula un punto.\n' +
      '- Con documento extranjero: 24 meses sin renovación.',
    discountNote:
      'Descuentos y promociones exclusivas para socios del Club/Club Card. El doble punto sigue vigente, pero solo dentro de Tienda Inglesa y los locales del grupo, lo que achica bastante el alcance del programa.\n' +
      'Recorte importante del año: desde el 01/01/2026 las compras hechas FUERA de Tienda Inglesa con tarjetas Club Card ya no acumulan puntos.\n' +
      'La Club Card la emite Scotiabank y agrega beneficios bancarios además de duplicar puntos.',
    feeNote:
      'El programa de Puntos del super es gratuito (adhesión con documento en caja). La tarjeta Club Card American Express es producto de Scotiabank con sus propios costos (no confirmados aquí).',
    pros: [
      'Valor del punto TRANSPARENTE y fijo: 1 punto = $U 1 (raro en el mercado local)',
      'Se puede pagar la compra directamente con puntos, total o parcialmente, por cualquier producto salvo cigarros y servicios',
      'Club Card duplica la acumulación dentro de Tienda Inglesa (~3,33% de retorno)',
      'Adhesión gratuita solo con documento; acepta cualquier medio de pago para acumular',
    ],
    cons: [
      "Retorno base modesto (~1,67%) y acotado al ecosistema Tienda Inglesa/Farma/Deli/Barny's",
      'Vigencia de 6 meses con documento uruguayo (renovable con cada acumulación); 24 meses sin renovación con documento extranjero',
      'Desde el 01/01/2026, con Club Card no se acumulan puntos por compras fuera de Tienda Inglesa',
      'La duplicación de puntos requiere la Club Card, que es tarjeta de un banco (Scotiabank), no de un emisor no bancario',
      'Mínimo de 150 Puntos para empezar a canjear',
    ],
    bestFor:
      'Clientes habituales de Tienda Inglesa que valoran un programa de puntos con valor claro y canjeable directamente contra la compra del súper.',
    note:
      'Desde el 1/1/2026 rigen nuevas bases del Programa Puntos, y las cifras del régimen anterior quedaron sin efecto. El emisor de la Club Card sigue siendo Scotiabank Uruguay S.A.\n' +
      'Las bases vigentes:\n' +
      '- Acumulación: 15 Puntos cada $U 900, y doble punto pagando con Club Card de Scotiabank.\n' +
      '- Valor: 1 Punto = $U 1.\n' +
      '- Mínimo de canje: 150 Puntos.\n' +
      '- Vigencia: 6 meses con documento uruguayo / 24 sin renovación con documento extranjero.\n' +
      'No hubo cambio de marca ni de emisor (confirmado en las bases de Tienda Inglesa y en scotiabank.com.uy, reverificado el 22/9/2026).\n' +
      'Lo que ya no corre:\n' +
      '- Cifras del régimen anterior: 1 punto cada $ 600, 1 punto = $ 10, mínimo 15 puntos.\n' +
      '- Canje por vales de combustible Petrobras: se retiró, porque esa marca dejó de operar en Uruguay (DISA compró la red en 2022) y las bases 2026 no incluyen ninguna cláusula de combustible.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Términos y condiciones del Programa Puntos de Tienda Inglesa (bases 2026), sin cambio: 1 Punto entre $U 90 y $U 900, 15 cada $U 900 sin prorrateo, doble con Club Card, mínimo 150, vigencia 6 meses renovables con documento uruguayo y 24 sin renovación con documento extranjero.',
    scores: {
      acumulacion: 82,
      canje: 78,
      descuentos: 48,
      costo: 85,
      flexibilidad: 60,
      cobertura: 66,
    },
    rationale:
      'Es la mejor tasa efectiva verificable del set: 15 Puntos cada $U 900 con 1 punto = $U 1 (~1,67% base y ~3,33% con Club Card por doble punto), valor transparente y fijo, y programa del súper gratuito.\n' +
      'Bajan descuentos y cobertura respecto de la revisión anterior porque desde el 01/01/2026 las compras fuera de Tienda Inglesa con Club Card dejaron de acumular: el programa quedó encerrado en una sola cadena.\n' +
      'La vigencia de 6 meses (documento uruguayo) y el mínimo de 150 Puntos siguen frenando la flexibilidad.',
    verified: true,
  },
  {
    id: 'scotia-puntos',
    name: 'Scotia Puntos',
    shortName: 'Scotia Puntos',
    issuer: 'Scotiabank Uruguay',
    issuerType: 'banco',
    networks: ['visa', 'mastercard', 'amex'],
    pointsProgramName: 'Scotia Puntos',
    earnRateNote:
      'La tasa es escalonada por categoría de tarjeta, no un 1 punto cada $U 100 general. Las tarjetas de entrada, que son las más masivas, rinden un tercio menos de lo que sugiere el "1%" con el que se asocia al programa.\n' +
      '- Visa Internacional y Mastercard Internacional: 1 punto cada $U 150 (~0,67% de retorno).\n' +
      '- Visa Platinum: 1 punto cada $U 100 (~1%).\n' +
      '- Visa Infinite: 1 punto cada $U 80 (~1,25%).\n' +
      'Las bases de julio de 2026 (Nuevo Scotia Puntos, para tarjetas solicitadas desde el 14/7/2025 y las migradas) traen como novedad dos bonos:\n' +
      '- Por primera compra: 500 puntos en Visa Platinum y Visa Infinite (las Internacionales no lo tienen).\n' +
      '- Por consumo mínimo: en los primeros 4 meses, 700 puntos en las Internacionales ($U 50.000), 1.500 en Platinum ($U 90.000) y 2.500 en Infinite ($U 120.000).\n' +
      'Los puntos se acreditan hasta 10 días hábiles después del cierre.',
    pointValueNote:
      '1 Scotia Punto = $U 1 al canjear. El retorno real depende de la categoría: ~0,67% en las Internacionales, ~1% en Platinum y ~1,25% en Infinite. Valor confirmado en el sitio oficial.',
    redemptionNote:
      'El canje es 100% autogestionado desde la App Scotia Móvil: podés canjear puntos por cualquier compra que se pueda pagar con la tarjeta, a razón de 1 punto = $U 1, pero con condiciones.\n' +
      "El eslogan ('si lo podés pagar con la tarjeta, lo podés canjear con puntos') tiene letra chica:\n" +
      '- Mínimo: la compra tiene que superar los $U 700.\n' +
      '- Antigüedad: tiene que tener menos de 90 días desde la fecha de compra.\n' +
      '- Puntos necesarios: hay que tener puntos para cubrir el monto TOTAL (no se admite canje parcial).\n' +
      '- Dónde: se canjea únicamente por la App, no hay canje por web ni por sucursal.\n' +
      'Los puntos vencen a los 36 meses de generados, y las bases de julio de 2026 agregan el vencimiento del saldo TOTAL a los 180 días corridos sin una compra con la tarjeta.',
    discountNote:
      'El foco del programa es la acumulación de puntos; los descuentos con comercios van por campañas puntuales (no un cuadro fijo de días como BROU).\n' +
      'Los programas asociados vigentes a setiembre de 2026 son:\n' +
      '- Scotia Puntos.\n' +
      '- Membership Rewards (American Express).\n' +
      '- Copa ConnectMiles.\n' +
      '- Club Card (Tienda Inglesa, puntos dobles).\n' +
      'Dos que el ranking listaba ya no corresponden: Gaviotas fue discontinuado el 1 de febrero de 2026 (saldo canjeable hasta el 31/12/2026 en Montevideo Shopping) y Sonrisas fue reemplazado por Scotia Puntos.\n' +
      'MileagePlus (United) y Smiles figuran en el sitio solo como enlaces de consulta, sin texto de vigencia ni aviso de baja: quedan como a confirmar.',
    feeNote:
      'La emisión y el primer año son sin costo. El cargo anual es obligatorio y está denominado en Unidades Indexadas, o sea indexado a la inflación en pesos, no al dólar.\n' +
      'Los datos son del tarifario oficial vigente (Cartilla Tarjetas de Crédito Personas Físicas F.2540, 20/03/2026). El cargo anual, con IVA incluido, es:\n' +
      '- Visa y Mastercard Internacional: UI 1.000 (≈ $U 6.647).\n' +
      '- Platinum: UI 1.250 (≈ $U 8.309).\n' +
      '- Infinite: UI 1.600 (≈ $U 10.635).\n' +
      'La conversión a pesos es con la UI del 22/9/2026 ($U 6,6468). La referencia de mercado de "~$U 6.000/año" para la Platinum quedó corta: el valor real es ~38% más alto.\n' +
      'Las compras en el exterior tienen un cargo obligatorio + IVA por compra:\n' +
      '- Internacionales y Mastercard Oro: 3%.\n' +
      '- American Express Oro y Visa Platinum: 1,5%.\n' +
      '- American Express Platinum y Visa Infinite: 0%.\n' +
      'Y hay un cargo que la ficha comercial no cuenta, el "adicional tipo de cambio" por cada transacción en moneda distinta al dólar:\n' +
      '- Visa Internacional: 6%.\n' +
      '- Visa Platinum: 4,5%.\n' +
      '- Visa Infinite: 3%.\n' +
      '- Mastercard: 3%.\n' +
      'Las adicionales son sin costo y la reimpresión cuesta UI 180. La gestión de cobranza por atraso cuesta UI 10 + IVA, hasta 5 veces al año.',
    pros: [
      'Valor del punto simple y transparente: 1 punto = $U 1 (sin catálogos con tasas de canje ocultas).',
      'Canje por cualquier compra pagable con la tarjeta, no un catálogo cerrado: sigue siendo de lo más líquido entre los programas bancarios.',
      'Programa unificado: los puntos de Visa y Mastercard acumulan en la misma bolsa Scotia Puntos.',
      'Emisión, primer año y adicionales sin costo, con tarifario público y fechado (cartilla F.2540 del 20/03/2026).',
      'Bonos de las bases de julio de 2026: 500 puntos por la primera compra en Platinum e Infinite y 700/1.500/2.500 puntos por consumir $U 50.000/90.000/120.000 en los primeros 4 meses.',
    ],
    cons: [
      'Los puntos vencen a los 36 meses, y además se vence el TOTAL acumulado si pasás 180 días corridos sin comprar con la tarjeta.',
      'Las tarjetas Internacionales acumulan 1 punto cada $U 150 (~0,67%), no el ~1% que se le atribuye al programa.',
      'Para canjear, la compra debe superar $U 700, tener menos de 90 días y cubrirse 100% con puntos: no hay canje parcial.',
      'El canje es solo por la App Scotia Móvil: no hay web ni sucursal.',
      'Descuentos con comercios menos estructurados que el esquema fijo de días y topes de BROU.',
    ],
    bestFor:
      'Clientes Scotiabank de gama Platinum o Infinite que usan la tarjeta seguido: el canje por App es de lo más flexible del mercado, pero castiga al que la deja guardada.',
    note: 'Reverificado el 22/9/2026 contra el sitio oficial, las bases del Nuevo Scotia Puntos de julio de 2026 y la cartilla F.2540, que sigue siendo la del 20/03/2026 (el cargo anual no cambió). Scotiabank Uruguay sigue operando con normalidad: la venta a Davivienda alcanzó Colombia, Costa Rica y Panamá, no Uruguay.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Bases y condiciones Nuevo Scotia Puntos 07.2026 (ratios sin cambio, bonos de bienvenida y por consumo nuevos, vencimiento total a los 180 días), página del programa (canje > $U 700, < 90 días, sólo App) y cartilla F.2540 vigente desde el 20/03/2026 (UI 1.000 / 1.250 / 1.600, adicional tipo de cambio).',
    scores: {
      acumulacion: 58,
      canje: 72,
      descuentos: 58,
      costo: 55,
      flexibilidad: 60,
      cobertura: 80,
    },
    rationale:
      'Es una corrección grande respecto de la revisión anterior: la acumulación baja de 74 a 58, el canje baja de 95 a 72 y el costo sube levemente.\n' +
      'Los motivos de cada cambio son:\n' +
      '- Acumulación: la tasa no es 1 punto cada $U100 de forma general. Las Internacionales, que son el grueso de la cartera, acumulan 1 cada $U150 (~0,67%).\n' +
      '- Canje, por las condiciones: el eslogan "si lo podés pagar con la tarjeta, lo podés canjear" tiene cuatro que el ranking no contemplaba (mínimo $U700, menos de 90 días, cubrir el 100% del monto y solo por App).\n' +
      '- Canje, por la inactividad: una cláusula borra TODO el saldo a los 6 meses sin comprar.\n' +
      '- Costo: apareció el tarifario oficial, que además confirma que el cargo está en UI y no en dólares.',
    verified: true,
  },
  {
    id: 'santander-soy-santander-puntos',
    name: 'Soy Santander (Puntos)',
    shortName: 'Soy Santander',
    issuer: 'Banco Santander Uruguay',
    issuerType: 'banco',
    networks: ['visa', 'mastercard'],
    pointsProgramName: 'Soy Santander',
    earnRateNote:
      'Acumulás puntos por consumo con tarjeta de crédito, en una escala por segmento según las bases vigentes desde el 1/2/2026. Con débito se acumula bastante menos.\n' +
      'Con crédito, la acumulación es:\n' +
      '- Internacional: 1 punto cada $U 100.\n' +
      '- Platinum: 1 punto cada $U 90.\n' +
      '- Infinite Select y Black Select (Pack Trilogy Select) 1 cada $U 80.\n' +
      '- Infinite Banca Privada y Black Banca Privada 1 cada $U 70.\n' +
      'Con débito, la acumulación es:\n' +
      '- Internacional: 1 punto cada $U 240.\n' +
      '- Infinite Select: 1 punto cada $U 200.\n' +
      '- Infinite Banca Privada: 1 punto cada $U 180.\n' +
      'Los requisitos por segmento son:\n' +
      '- Internacional: ingresos líquidos desde $U 10.000.\n' +
      '- Platinum: ingresos líquidos desde $U 70.000.\n' +
      '- Pack Trilogy Select: ingresos líquidos desde $U 200.000 o patrimonio en el banco desde USD 100.000.\n' +
      '- Pack Trilogy Banca Privada: patrimonio desde USD 700.000.\n' +
      'Las exclusiones son distintas según el plástico:\n' +
      '- En CRÉDITO: no acumulan los adelantos de efectivo en cajeros locales o del exterior, los cargos del banco y sus impuestos ni los préstamos con débito automático en cuenta.\n' +
      '- En DÉBITO: no acumulan los débitos automáticos, los retiros en cajeros ni los consumos en redes de cobranza.\n' +
      'Los puntos de crédito se acreditan dentro de los 5 días hábiles posteriores al cierre.',
    pointValueNote:
      '1 punto = $U 1 para gastar en cualquiera de los centros de canje habilitados (confirmado en dos páginas oficiales vigentes). Dato material que faltaba: el saldo total de puntos se vence si pasan 12 meses corridos sin al menos una compra válida con tarjeta de crédito o débito Santander. El "hasta $U 1,5 en promociones" se retiró: ya no figura en ninguna página oficial vigente.',
    redemptionNote:
      '1 punto = $U 1, y no hay canje mínimo: podés pagar parte con puntos y el saldo en pesos o dólares, incluso en cuotas.\n' +
      'Los puntos se canjean en:\n' +
      '- Tienda Soy Santander: electrodomésticos, muebles, tecnología.\n' +
      '- Viajes Soy Santander: pasajes, hoteles, experiencias.\n' +
      '- Vales/gift cards.\n' +
      'Dato clave que explica el precio del catálogo: esos centros de canje NO los opera el banco.\n' +
      'La Tienda la administra RIOLUX S.A. y Viajes la administra DIEGAL S.A., y Santander se deslinda expresamente de la venta y la posventa.\n' +
      'Hay dos plazos a tener en cuenta:\n' +
      '- Vales canjeados: vencen a los 60 días corridos y no se reembolsan.\n' +
      '- Cambios y devoluciones: en la tienda se piden dentro de los 5 días hábiles de recibido el producto y con el embalaje intacto.\n' +
      'Los bonos de bienvenida son escalonados (santander.com.uy/soysantander, 22/9/2026):\n' +
      '- Internacional: 1.000 puntos.\n' +
      '- Platinum: 3.000 puntos.\n' +
      '- Pack Trilogy Select: 5.000 puntos.\n' +
      '- Pack Trilogy Banca Privada: 8.000 puntos.\n' +
      'A eso se suma un bono por consumo con crédito:\n' +
      '- Internacional: 1.000 puntos al alcanzar $U 200.000.\n' +
      '- Platinum: 3.000 puntos al alcanzar $U 300.000.\n' +
      '- Black e Infinite Select: 5.000 puntos al alcanzar $U 750.000, acumulado entre ambas.\n' +
      '- Banca Privada: 8.000 puntos al alcanzar $U 1.000.000.\n' +
      'También hay bonos por acreditación de sueldo, pagos automáticos y saldos mínimos.',
    discountNote:
      "Red de descuentos 'Descuentos Santander' en comercios adheridos (gastronomía, indumentaria, viajes, etc.) y promociones/cuotas sin recargo puntuales publicadas en 'Bases y condiciones de promociones'.\n" +
      'No se pudo confirmar en fuente oficial un esquema fijo y permanente de descuento por día en supermercados ni un reintegro fijo en combustible bajo esta marca; las promos son rotativas.\n' +
      'Detalle de rubros y topes no verificado punto por punto.',
    feeNote:
      'Ahora sí está publicado: el costo anual con IVA incluido es UI 895 (≈ $U 5.949) en Internacional, UI 1.085 (≈ $U 7.212) en Platinum y UI 1.560 (≈ $U 10.369) en Black e Infinite.\n' +
      'Es el costo de administración de la tarjeta de crédito que fija el Manual de Tarifas de Santander (versión 22/09/2026):\n' +
      '- Forma de cobro: 3 cuotas consecutivas sin recargo.\n' +
      '- Tarjeta nueva y adicionales: $ 0.\n' +
      '- Internacional SOY: sin costo el primer año; desde la renovación paga el 50% del costo anual (≈ UI 448, unos $U 2.974).\n' +
      'Las compras en el exterior tienen un cargo obligatorio por compra:\n' +
      '- Internacional: 3% + IVA.\n' +
      '- Platinum: 2,5% + IVA.\n' +
      '- Black e Infinite: 0%.\n' +
      '- Si la moneda no es el dólar: se suma 3% sobre el tipo de cambio.\n' +
      'También hay otros cargos:\n' +
      '- Seguro sobre saldo deudor: 3 por mil mensual en Internacional y Platinum, 2 por mil en Black e Infinite (salvo Banca Privada), mínimo USD 0,75 y máximo USD 40 por mes.\n' +
      '- Salas VIP Lounge Key: USD 35 por cada ingreso adicional a los bonificados por tipo de tarjeta.\n' +
      '- Estado de cuenta en papel: $ 90 con IVA (opcional).\n' +
      '- Pago en redes de cobranza: UI 5 + IVA por transacción, sin costo por canales digitales.\n' +
      'Conversión con la UI del 22/9/2026 ($U 6,6468).',
    pros: [
      'Punto con valor claro y estable: 1 punto = $U 1, fácil de calcular',
      'Acumulación acelerada en segmentos altos (1 pto/$U 80 en Select y 1 pto/$U 70 en Banca Privada)',
      'Canje flexible: productos, viajes y vales, sin necesidad de juntar el 100% en puntos',
      'Bonos de bienvenida (1.000 a 8.000 puntos según segmento), bonos por consumo y bonos por sueldo, pagos automáticos y saldos mínimos',
      'Costo anual publicado en el Manual de Tarifas (22/09/2026), primer año gratis en la Internacional SOY y 0% de recargo en el exterior en Black e Infinite',
    ],
    cons: [
      'El catálogo cotiza por encima de la tienda oficial de la marca en la mayoría de los modelos, aunque no en todos: en un relevamiento propio del 17/8/2026 sobre 9 televisores Samsung con modelo coincidente, 7 salían más caros en la Tienda Soy Santander (entre +1,1% y +8,7%, mediana +6,3%) y 2 más baratos. Los dos catálogos corren promos rotativas, así que es una foto del día.',
      'Los centros de canje los operan terceros (RIOLUX S.A. la Tienda, DIEGAL S.A. Viajes): el precio no lo fija el banco y la posventa tampoco',
      'El saldo entero de puntos se vence si pasás 12 meses corridos sin una compra válida',
      'Descuentos en supermercado/combustible son promocionales y rotativos, no un beneficio fijo garantizado',
      'Débito acumula a tasa muy baja (1 pto cada $U 180-240)',
      'La Internacional y la Platinum pagan 3% y 2,5% + IVA por cada compra en el exterior (más 3% sobre el cambio si no es en dólares): el 0% es sólo de Black e Infinite',
      'Los segmentos que aceleran la acumulación exigen ingresos desde $U 200.000 o patrimonio desde USD 100.000 (Select) y USD 700.000 (Banca Privada)',
    ],
    bestFor:
      'Clientes que ya operan con Santander (sueldo acreditado) y consumen alto con tarjeta de crédito, buscando canjear puntos por viajes o electrodomésticos con un valor de punto predecible.',
    note:
      'El valor oficial es 1 punto = 1 peso al canjear; el "hasta 1,5" ya no figura en ninguna página oficial vigente y se retiró.\n' +
      'Estos son los datos sobre vencimiento, anualidad y comparación de precios:\n' +
      '- Vencimiento: los puntos se vencen en bloque si pasan 12 meses corridos sin una compra válida (bases vigentes desde el 1/2/2026, confirmado el 22/9/2026).\n' +
      '- Corrección de la revisión anterior: la ficha decía que el banco no publicaba la anualidad; el Manual de Tarifas versión 22/09/2026 la publica (UI 895 / 1.085 / 1.560).\n' +
      '- Precios del catálogo: relevamiento propio del 17/8/2026 sobre 9 televisores Samsung con modelo coincidente entre tienda.soysantander.com.uy y stienda.uy (Tienda Oficial Samsung en Uruguay): 7 más caros en Santander y 2 más baratos.\n' +
      'Cuidado al reverificar las bases: el PDF tiene dos capas de texto superpuestas en la tabla de acumulación y bonos.\n' +
      'La capa dibujada encima, que es la visible y la que coincide con santander.com.uy, es la que publicamos (Select 1 cada $U 80, Banca Privada 1 cada $U 70).',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Manual de Tarifas versión 22/09/2026 (costo anual por tipo de tarjeta, exterior, seguro sobre saldo, salas VIP), página y bases de Soy Santander (vigencia 1/2/2026: tasas por segmento, bonos, vencimiento a los 12 meses). El relevamiento de precios del catálogo sigue siendo el del 17/8/2026.',
    scores: {
      acumulacion: 72,
      canje: 70,
      descuentos: 68,
      costo: 62,
      flexibilidad: 64,
      cobertura: 82,
    },
    rationale:
      'Programa sólido y bien documentado: 1 punto = $U1, acumulación escalonada por segmento (1 pt/$ 100 Internacional hasta 1 pt/$ 70 Banca Privada), canje flexible con pago parcial en puntos y bonos de bienvenida de 1.000 a 8.000.\n' +
      'Baja el canje de 80 a 70 tras verificar dos cosas:\n' +
      '- Operación del catálogo: está a cargo de terceros (RIOLUX y DIEGAL, con deslinde expreso del banco).\n' +
      '- Precios del catálogo: en un relevamiento propio del 17/8/2026 cotiza por encima de la tienda oficial de la marca en 7 de 9 televisores comparables (mediana +6,3%), o sea que el punto vale $U1 nominal pero compra menos.\n' +
      'Baja flexibilidad por el vencimiento en bloque a los 12 meses sin compras.\n' +
      'Sube costo de 58 a 62 el 22/9/2026: el Manual de Tarifas ya publica la anualidad (UI 895 en Internacional, con primer año gratis y 50% desde la renovación en la SOY).\n' +
      'Esa anualidad está en línea con Itaú y por debajo de Scotiabank, aunque la Internacional paga 3% + IVA en el exterior.',
    verified: true,
  },
  {
    id: 'bbva-puntos-bbva',
    name: 'Puntos BBVA (Tarjetas de Crédito)',
    shortName: 'Puntos BBVA',
    issuer: 'Banco Bilbao Vizcaya Argentaria (BBVA) Uruguay',
    issuerType: 'banco',
    networks: ['visa', 'mastercard'],
    pointsProgramName: 'Puntos BBVA',
    earnRateNote:
      'Acumulación por consumo con tarjeta de crédito: Internacional y Oro/Gold generan 1 Punto BBVA cada $ 100 consumidos; Platinum, Infinite y Black generan 1 Punto BBVA cada $ 80. Todos los titulares de una tarjeta de crédito BBVA participan automáticamente, sin necesidad de alta. Confirmado en la página oficial del Programa de Beneficios de BBVA Uruguay.',
    pointValueNote:
      '1 punto = $ 1 UYU (equivalencia declarada por el banco); valor efectivo real sujeto a los precios de la plataforma Despegar y a qué compras habilita el banco como canjeables.',
    redemptionNote:
      '1 Punto BBVA = $ 1 peso uruguayo. Canje principalmente en BBVA Viajes, la plataforma "Powered by Despegar" (operada por Holidays S.A.): vuelos, hoteles, paquetes y experiencias locales e internacionales.\n' +
      'En BBVA Viajes sí se puede pagar una parte con puntos y el resto con tarjeta BBVA.\n' +
      'Aparte, cada mes se habilitan "Compras Canjeables" que se pagan con puntos desde la app, sin mínimo de canje pero con letra chica dura:\n' +
      '- Plazo: tenés 15 días corridos desde la compra para canjear.\n' +
      '- Compras que entran: solo en pesos uruguayos, en una sola cuota y en comercios dentro de Uruguay.\n' +
      '- Canje parcial: no se permite (necesitás puntos para el 100% del importe).\n' +
      '- Cantidad: se canjea de a una compra por vez.\n' +
      '- Compras excluidas: las hechas por Mercado Pago, Mercado Libre y PedidosYa, porque no muestran el comercio original.',
    discountNote:
      'Amplia red de descuentos: más de 300 comercios adheridos todos los días.\n' +
      '- Supermercados: promo Tienda Inglesa 20% de descuento (tope de devolución $U 2.000 por cédula y por mes, vigente del 16/6/2022 al 15/6/2027).\n' +
      '- Gastronomía: descuentos en restaurantes y tiendas gourmet todo el año en todo el país.\n' +
      '- Promos con reintegro: hasta 15% (7,5% en el punto de venta + 7,5% en el estado de cuenta, acreditado en un plazo máximo de 30 días).\n' +
      'Los topes del reintegro los fija cada comercio y hoy van desde sin tope hasta $U 6.000 por cierre, no los $U 8.000-10.000 que figuraban antes. Por ejemplo:\n' +
      '- Zona Tecno: 7,5% + 7,5% sin tope.\n' +
      '- Prodéco: 7,5% en POS sin tope más 7,5% en estado de cuenta con tope de $U 6.000.\n' +
      'Ojo con una campaña que caducó: el canje de puntos en estaciones de servicio, restaurantes y cines, que era del programa general (no de la Comunidad Plus).\n' +
      'La propia página oficial declara vigencia hasta el 30/06/2026, así que a setiembre de 2026 sigue caída.',
    feeNote:
      'La emisión es gratuita, el primer año no tiene costo y después hay una renovación anual con IVA, en 3 cuotas sin recargo. Adicionales sin costo hasta 9.\n' +
      'Este es el costo estándar, que con pago de sueldos en BBVA baja a la mitad:\n' +
      '- Internacional: 743 UI (≈ $U 4.939); con sueldo, 372 UI (≈ $U 2.473).\n' +
      '- Oro: 872 UI (≈ $U 5.796); con sueldo, 436 UI (≈ $U 2.898).\n' +
      '- Platinum: 969 UI (≈ $U 6.441); con sueldo, 485 UI (≈ $U 3.224).\n' +
      '- Infinite y Black: 1.308 UI (≈ $U 8.694); con sueldo, 645 UI (≈ $U 4.287).\n' +
      'Las tarjetas con co-branding quedan excluidas de la bonificación y pagan el 100% del costo estándar.\n' +
      'Tarifario oficial: Manual de tarifas y comisiones, última actualización 3/9/2026 (valores en UI iguales a los de la versión del 20/7/2026). Conversión con la UI del 22/9/2026 ($U 6,6468).',
    pros: [
      'Alta automática: no hay que inscribirse. Con exclusiones expresas: no acumulan las tarjetas de débito y prepagas, las Mastercard Black adheridas a otro programa de puntos/millas/avios (se elige uno solo), las tarjetas de crédito ex-regionales ni las corporativas, y BBVA puede modificar esa lista avisando con 30 días hábiles',
      'Fuerte red de descuentos diarios (300+ comercios) y promos potentes en supermercado (Tienda Inglesa 20%) y gastronomía',
      'Acumulación mejorada en segmentos altos (1 pto cada $ 80 en Platinum/Infinite/Black)',
      'Canje de viajes vía Despegar con inventario amplio y experiencias locales',
      'Costo anual publicado en el tarifario y bonificado al 50% acreditando sueldo en el banco',
    ],
    cons: [
      'Los Puntos BBVA caducan a los 24 meses de acreditados y se debitan solos de la cuenta',
      'El banco puede darlos de baja antes si cortás el vínculo, si la tarjeta deja de estar activa y vigente o si tenés deuda de tarjeta; y no son transferibles en ningún caso',
      'El canje de puntos está muy orientado a viajes (Despegar); menos flexible para productos o efectivo',
      'Las "Compras Canjeables" tienen 15 días de plazo, exigen una sola cuota en pesos y en Uruguay, no admiten canje parcial y excluyen Mercado Pago, Mercado Libre y PedidosYa',
      "Los mejores descuentos (topes de reintegro) dependen de campañas y clientes 'seleccionados'",
    ],
    bestFor:
      'Clientes BBVA que compran seguido en la red de comercios (Tienda Inglesa, gastronomía) y que valoran canjear puntos por viajes y experiencias vía Despegar.',
    note:
      'Tasas de acumulación (1 pto/$ 100 Internacional-Oro; 1 pto/$ 80 Platinum-Infinite-Black), equivalencia 1 punto = $ 1 UYU, vencimiento a 24 meses y costo anual confirmados el 22/9/2026.\n' +
      'Se confirmaron en los T&C legales del programa y en el Manual de tarifas y comisiones (última actualización 3/9/2026, mismos valores en UI que el del 20/7/2026).\n' +
      'Cuidado al reverificar: las páginas de campaña de BBVA reciclan plantillas y dejan copy viejo; lo que manda son los T&C, el tarifario y la ficha de producto.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Programa de Fidelidad de Puntos BBVA (T&C: tasas, 1 punto = $ 1, 24 meses, Compras Canjeables) y Manual de tarifas con última actualización 3/9/2026 (mismos UI: 743 / 872 / 969 / 1.308, la mitad con sueldo, co-branding al 100%).',
    scores: {
      acumulacion: 66,
      canje: 62,
      descuentos: 85,
      costo: 62,
      flexibilidad: 62,
      cobertura: 80,
    },
    rationale:
      'Acumulación confirmada (1 pt/$ 100 base, 1 pt/$ 80 gama alta, 1 punto = $ 1) y la red de descuentos más potente y concreta del set (300+ comercios, 20% Tienda Inglesa, reintegros de hasta 15%).\n' +
      'Sube costo porque el tarifario oficial apareció y el cargo se bonifica a la mitad acreditando sueldo.\n' +
      'Bajan canje y flexibilidad al leerse la letra chica:\n' +
      '- Vencimiento: los puntos caducan a los 24 meses.\n' +
      '- Dónde se canjea: el canje está concentrado en Despegar.\n' +
      '- "Compras Canjeables": exigen 15 días, una sola cuota y cubrir el 100% con puntos, y excluyen Mercado Pago, Mercado Libre y PedidosYa.',
    verified: true,
  },
  {
    id: 'bbva-comunidad-plus',
    name: 'Tarjeta de Crédito BBVA Comunidad Plus (co-brand Ta-Ta / BAS / Multi Ahorro Hogar)',
    shortName: 'BBVA Comunidad Plus',
    issuer:
      'Banco Bilbao Vizcaya Argentaria (BBVA) Uruguay, en co-brand con GDN Uruguay (Grupo Vierci)',
    issuerType: 'banco',
    networks: ['visa'],
    pointsProgramName: 'Puntos BBVA + Puntos Plus (programa de fidelidad de GDN Uruguay)',
    earnRateNote:
      'La Comunidad Plus es una Visa Internacional (el tarifario y la ficha le aplican el costo de Internacional), así que acumula 1 Punto BBVA cada $ 100 consumidos, la tasa base del programa. Lo distintivo no es la tasa sino la acumulación dual: la misma compra suma Puntos BBVA y Puntos Plus, el programa de fidelidad de GDN Uruguay.',
    pointValueNote: '1 punto = $ 1 UYU (misma equivalencia del programa Puntos BBVA).',
    redemptionNote:
      'Lo que distingue a la Comunidad Plus no es un canje especial sino que acumula en dos programas en paralelo: Puntos BBVA y Puntos Plus, el de GDN Uruguay.\n' +
      '- Puntos BBVA: canjeables en BBVA Viajes, operado por Despegar, y en las Compras Canjeables de la app, sin mínimo de canje.\n' +
      '- Canje en cines, restaurantes y estaciones de servicio: nunca fue una función de esta tarjeta, era una campaña del programa general Puntos BBVA.\n' +
      '- Vigencia de esa campaña: la propia página oficial la declara hasta el 30/06/2026, o sea que a setiembre de 2026 sigue caída.',
    discountNote:
      'Es el co-brand de BBVA con GDN Uruguay (Grupo Vierci): sus beneficios propios son de súper y retail, no de combustible ni cines.\n' +
      '- En Ta-Ta: 20% extra en Ofertata todos los días en productos seleccionados, 10% los miércoles y Hometech sin IVA los viernes (18,03% de descuento).\n' +
      '- En BAS: 25% los miércoles y 12 cuotas sin recargo todos los días.\n' +
      '- En Multi Ahorro Hogar: 10% los miércoles e IVA Off los viernes en productos Hometech.\n' +
      '- En las tres cadenas: 25% de descuento de bienvenida en la primera compra.\n' +
      'Además accede a la red general de BBVA de más de 300 comercios adheridos.\n' +
      'Los topes puntuales de cada descuento remiten a las condiciones de cada beneficio.',
    feeNote:
      'Primer año gratis (emisión y mantenimiento bonificados). A partir del segundo año, el mantenimiento es de 743 UI con IVA incluido, ≈ $U 4.939 con la UI del 22/9/2026.\n' +
      '- Comparación: es el mismo valor que la Internacional del tarifario, porque la Comunidad Plus es una Visa Internacional.\n' +
      '- Adicionales: sin costo (de 2 a 9).\n' +
      '- Atención: por ser tarjeta con co-branding queda excluida de la bonificación del 50% por pago de sueldos y paga el 100% del costo estándar.\n' +
      '- Manual de tarifas: con última actualización 3/9/2026, mantiene esa exclusión y lista el paquete "VINCULADA (Comunidad Plus)" a $ 0 mensual.',
    pros: [
      'Acumula en dos programas con la misma compra: Puntos BBVA y Puntos Plus de GDN Uruguay',
      'Descuentos concretos y fuertes en Ta-Ta, BAS y Multi Ahorro Hogar (miércoles de 10%-25%, IVA off los viernes, 12 cuotas sin recargo en BAS)',
      'Se apoya además en la red general de BBVA de 300+ comercios',
      'Primer año gratis, adicionales sin costo y requisito de ingreso bajo ($U 10.000 líquidos)',
    ],
    cons: [
      'El descuento fuerte está atado a tres cadenas (Ta-Ta, BAS, Multi Ahorro Hogar): fuera de ahí es la red general de BBVA',
      'Por ser co-branded queda excluida de la bonificación del 50% del costo anual por pago de sueldos: paga el 100%',
      'Comparte la letra chica de las "Compras Canjeables" del programa Puntos BBVA (15 días, un pago, sin canje parcial, sin Mercado Pago/Mercado Libre/PedidosYa)',
      'Los topes puntuales de cada descuento no están publicados en la ficha: remiten a las condiciones de cada beneficio',
    ],
    bestFor:
      'Quien hace el súper en Ta-Ta, BAS o Multi Ahorro Hogar y quiere exprimir los miércoles de descuento, el IVA off de los viernes y las cuotas sin recargo, sumando en dos programas de puntos a la vez.',
    note:
      'Co-brand de BBVA con GDN Uruguay (Grupo Vierci) para Ta-Ta, BAS y Multi Ahorro Hogar, lanzado el 5 de julio de 2024. Es Visa Internacional (no Mastercard).\n' +
      'En la ficha oficial del producto, el 17/8/2026, se confirmaron estos datos:\n' +
      '- Costo anual.\n' +
      '- Acumulación dual: Puntos BBVA + Puntos Plus.\n' +
      '- Descuentos por cadena.\n' +
      '- Requisitos de ingreso: $U 10.000 líquidos, 18 a 79 años, sin antecedentes en Clearing ni BCU.\n' +
      'El resto de la revisión quedó así:\n' +
      '- Sin confirmar: solo los topes puntuales de cada descuento.\n' +
      '- Corrección respecto de la revisión anterior: esta ficha describía un "canje ampliado en cines, estaciones de servicio y Sodimac" que no es de esta tarjeta y además venció el 30/06/2026.\n' +
      '- Tarifario (3/9/2026): se releyó en la ronda del 22/9/2026 y no cambió.\n' +
      '- Página de producto de la Comunidad Plus: no se encontró ese día (404 en las rutas probadas; sólo figura como filtro en /descuentos), así que los descuentos por cadena siguen fechados el 17/8/2026.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Sólo el costo: Manual de tarifas de BBVA con última actualización 3/9/2026 (Internacional 743 UI, co-branding paga el 100%, paquete Vinculada a $ 0). La ficha del producto no estaba en línea el 22/9/2026; los descuentos por cadena quedan con la verificación del 17/8/2026.',
    scores: {
      acumulacion: 68,
      canje: 60,
      descuentos: 84,
      costo: 62,
      flexibilidad: 60,
      cobertura: 66,
    },
    rationale:
      'Ficha reescrita entera: la versión anterior describía una tarjeta que no existe. La Comunidad Plus es el co-brand con GDN Uruguay (Ta-Ta, BAS, Multi Ahorro Hogar).\n' +
      '- Suben acumulación y descuentos: su ventaja real es la acumulación dual (Puntos BBVA + Puntos Plus con la misma compra) más descuentos de góndola concretos.\n' +
      '- Baja canje de 72 a 60: el "canje ampliado en nafta, cines y Sodimac" que justificaba esa nota nunca fue de esta tarjeta y venció el 30/06/2026.\n' +
      '- Costo: publicado y moderado, aunque el co-branding la deja afuera de la bonificación del 50% por sueldo.',
    verified: true,
  },
  {
    id: 'itau-volar',
    name: 'Itaú Volar (Visa/Mastercard Internacional)',
    shortName: 'Itaú Volar Internacional',
    issuer: 'Banco Itaú Uruguay',
    issuerType: 'banco',
    networks: ['visa', 'mastercard'],
    pointsProgramName: 'Volar (millas Itaú)',
    earnRateNote:
      'Crédito: 1 milla Itaú por cada US$1 (o su equivalente en pesos) gastado en compras. Débito Volar: 1 milla cada US$2. Confirmado en FAQ oficial y millasItauVolar.html.',
    pointValueNote:
      'Sin ratio oficial publicado; el valor efectivo por milla depende del ítem canjeado en el catálogo/Jetmar. No confirmado.',
    redemptionNote:
      'Millas canjeables por pasajes aéreos (cualquier aerolínea, sin restricción de fechas), paquetes de turismo interno, tecnología, moda, espectáculos, libros y productos para el hogar. Pasajes provistos por Jetmar Viajes. Canje solo por el titular (adicionales no canjean). Acreditación dentro de 10 días hábiles del cierre.',
    discountNote:
      'Acceso a la red de beneficios Itaú: descuentos todo el año en farmacias, restaurantes, supermercados, moda y espectáculos. Los porcentajes/días concretos rotan y no se publican en la ficha del producto (detalle no verificado).',
    feeNote:
      '1er año sin costo; luego UI 864/año, que son ≈ $U 5.743 con la UI del 22/9/2026 ($U 6,6468, valor INE). Se cobra en 3 cuotas en moneda nacional, IVA incluido.\n' +
      '- Fuente: costo confirmado en el tarifario oficial, versión setiembre 2026 (portada "setiembre 10, 2026", mismos valores en UI que la versión del 1/8/2026), para la línea Internacional, Visa y Mastercard.\n' +
      '- Ojo: el tarifario imprime "$5.010" al lado de UI 864, pero es un valor de referencia congelado a la fecha de impresión, no el importe a cobrar.\n' +
      '- Ingreso mínimo declarado: ~$ 26.000.\n' +
      '- Adicionales: la primera bonificada al 100%, las siguientes al 50%.\n' +
      'El mismo tarifario lista las otras filas de la gama:\n' +
      '- Regional: UI 471 en Visa y UI 414 en Mastercard (≈ $U 3.131 / $U 2.752).\n' +
      '- Oro UI 961 (≈ $U 6.388) en ambos sellos.\n' +
      '- Visa Infinite UI 1.454 (≈ $U 9.664).\n' +
      'La alternativa al costo suelto son los paquetes de cuentas, que bonifican la tarjeta, con IVA incluido:\n' +
      '- Light: UI 91 por mes (incluye la Internacional, exterior 3% + IVA).\n' +
      '- Full: UI 190 por mes (incluye la Platinum, exterior 1% + IVA).\n' +
      '- Personal Bank: UI 280 por mes (incluye la Infinite, sin recargo en el exterior).',
    pros: [
      'Millas sin aerolínea fija: canje de pasajes en cualquier compañía y sin bloqueo de fechas',
      'Tasa simple y transparente: 1 milla = US$1 en crédito',
      'Bono de bienvenida de 2.500 millas con la primera compra (las 3.500 son de Platinum y Mastercard Black; 10.000, de la Infinite de Personal Bank)',
      'Adhesión automática al sacar la tarjeta y primera adicional bonificada al 100%',
      'Catálogo amplio (viajes, tecnología, hogar) además de pasajes',
    ],
    cons: [
      // Re-verificado el 2026-09-13 contra el Manual de tarifas de Itaú (versión setiembre 2026): el
      // recargo lo fija el PAQUETE de cuentas, no la tarjeta — 9.1 Personal Bank «Sin costo», 9.2
      // Full «1% + IVA», 9.3 Light «3% + IVA»; fuera de paquete rige la nota de tarjetas (3% + IVA).
      // Antes decía «3% + IVA en toda tarjeta» y que sólo la Infinite de Personal Bank tenía 0%.
      'Recargo por compras en el exterior: 3% + IVA (~3,66% efectivo), y en Visa un 3% adicional sobre el tipo de cambio de Visa Internacional. Entre las dos cosas se comen varias veces el ~1% que devuelve la milla, justo en el gasto que la tarjeta promete premiar. El recargo lo baja el paquete de cuentas, no la tarjeta: con el Paquete Full es 1% + IVA y con Personal Bank no hay recargo (tarifario de setiembre de 2026)',
      'Valor monetario de la milla no publicado; depende del catálogo/Jetmar (rendimiento real incierto)',
      'No acumulan retiros de efectivo, préstamos tasa 0, intereses/cargos del banco ni pagos por Abitab/Redpagos',
      'Millas vencen a los 5 años',
      'El detalle de la red de descuentos exige login/app, poco transparente en la web pública',
      'Al adherir crédito a Volar se deja de acumular en otros programas del banco (p. ej. LATAM)',
    ],
    bestFor:
      'Usuario que gasta en pesos/dólares y quiere flexibilidad total para canjear pasajes en cualquier aerolínea, sin atarse a un programa de millas específico.',
    note: 'Programa de fidelidad principal de Itaú Uruguay. \'Partiu\' es un programa de Itaú Brasil, no existe con ese nombre en Uruguay. Sobre el vencimiento de las millas hay dos documentos oficiales en conflicto: un PDF alojado en itau.com.uy dice 24 meses, pero es de 2013 (habla del "Programa Volare" y ni menciona la tasa de débito); las bases vigentes en tiendavolar.com.uy dicen 5 años, que es lo que publicamos.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Tarifario de Itaú versión setiembre 2026 (UI 864 sin cambio, primer año sin costo, adicionales, exterior por paquete, costo mensual de los paquetes Light/Full/Personal Bank) y página del programa Volar.',
    scores: {
      acumulacion: 62,
      canje: 72,
      descuentos: 68,
      costo: 65,
      flexibilidad: 65,
      cobertura: 68,
    },
    rationale:
      'Acumulación confirmada de 1 milla por US$1 (~1-1,5% asumiendo valor de mercado de la milla, no publicado por Itaú) y canje flexible (pasajes en cualquier aerolínea sin restricción de fechas + catálogo). Costo razonable (1er año gratis, luego UI 864 = $U 5.743 con la UI del 22/9/2026). Se puntúa conservador en acumulación/canje porque Itaú no publica ratio oficial de valor por milla; canje limitado al titular.',
    verified: true,
  },
  {
    id: 'itau-volar-platinum',
    name: 'Itaú Volar Visa Platinum',
    shortName: 'Itaú Volar Platinum',
    issuer: 'Banco Itaú Uruguay',
    issuerType: 'banco',
    networks: ['visa'],
    pointsProgramName: 'Volar (millas Itaú)',
    earnRateNote:
      '1 milla Itaú por cada US$1 (o su equivalente en pesos) en compras con crédito. Mismas reglas de acumulación que la línea Volar. Confirmado en tarjetaVolar.html.',
    pointValueNote: 'Sin ratio oficial publicado; valor efectivo depende del canje. No confirmado.',
    redemptionNote:
      'Igual que Volar base: pasajes en cualquier aerolínea + catálogo (tecnología, turismo interno, moda, espectáculos), vía itauvolar.com.uy/SuperApp. Canje solo por el titular.',
    discountNote:
      'Red de beneficios Itaú más los beneficios de nivel Platinum, con la letra chica que cambió el 1/2/2026: el acceso a salas VIP no es gratuito.\n' +
      '- Ingresos a salas VIP: el titular Visa Platinum tiene 10 a US$ 10 cada uno por año calendario y desde el 11° paga US$ 38 por ingreso.\n' +
      '- Cómo se entra: por la app Visa Airport Companion.\n' +
      '- Tarjetas adicionales: sus ingresos se descuentan de los 10 del titular.\n' +
      'Lo que sí es sin costo son dos coberturas distintas y no acumulables entre sí:\n' +
      '- Universal Assistance: hasta US$ 15.000 por persona en todo el mundo salvo Uruguay, para titular, cónyuge e hijos dependientes menores de 21 años.\n' +
      '- AXA USA: para emergencias médicas en viajes de hasta 60 días consecutivos; exige haber comprado el pasaje con la Visa Platinum y generar el certificado antes de cada viaje.',
    feeNote:
      '1er año sin costo; luego UI 1.058/año, ≈ $U 7.032 con la UI del 22/9/2026 ($U 6,6468). Se cobra en 3 cuotas en moneda nacional, IVA incluido.\n' +
      '- Fuente: confirmado en el tarifario oficial versión setiembre 2026 (mismo valor que la versión del 1/8/2026).\n' +
      '- Con el Paquete Full (UI 190 por mes, IVA incluido): la Platinum va incluida y el recargo en el exterior baja a 1% + IVA.\n' +
      '- Límite/crédito mínimo: el listado de Volar dice $U 125.000 y la ficha de la propia Visa Volar Platinum dice $U 120.000 (leídos el 22/9/2026).\n' +
      'Publicamos el límite del listado y dejamos constancia de la contradicción del banco.',
    pros: [
      '10 ingresos anuales a salas VIP a US$ 10 cada uno (tarifa preferencial, no acceso libre: desde el 11° son US$ 38 según el tarifario; la ficha del producto todavía imprime US$ 27)',
      'Universal Assistance sin costo hasta US$ 15.000 por persona para el titular y su familia (todo el mundo salvo Uruguay)',
      'Misma tasa 1 milla = US$1 y flexibilidad de canje de pasajes',
      'Bono de bienvenida de 3.500 millas',
    ],
    cons: [
      'Costo anual mayor (UI 1.058 ≈ $U 7.032) que la Internacional',
      'Recargo por compras en el exterior: 3% + IVA (1% + IVA con el Paquete Full; sin recargo con Personal Bank), más 3% adicional sobre el tipo de cambio de Visa Internacional',
      'Requiere ingreso/límite alto ($U 125.000 según el listado; $U 120.000 según la ficha)',
      'Millas vencen a los 5 años y sin valor de milla publicado',
      'Mismas exclusiones de acumulación (efectivo, intereses, redes de cobranza)',
    ],
    bestFor:
      'Cliente de ingresos medios-altos que viaja y valora la asistencia incluida y la sala VIP a tarifa preferencial, manteniendo la flexibilidad de canje de Volar.',
    note:
      'Límite mínimo declarado $ 125.000 en el listado de Volar (Itaú aclara que si tu ingreso es mayor, el crédito otorgado será mayor). Costo desde el año 2: UI 1.058/año ≈ $U 7.032.\n' +
      'El límite mínimo es el mismo que el de la Visa LATAM Pass Platinum. Valor de la milla sin ratio oficial publicado.\n' +
      'Hay una contradicción del propio banco, leída el 22/9/2026. Esto dice cada documento:\n' +
      '- Crédito, en la ficha de la Visa Volar Platinum: "Crédito mínimo: $ 120.000".\n' +
      '- Accesos, en la misma ficha: "Por encima de los 10 accesos la tarifa es de USD 27".\n' +
      '- Lounge Key, en la misma ficha: sigue diciendo que estará vigente "hasta el 30/06/2023".\n' +
      '- Tarifario de setiembre 2026: fija USD 38 desde el 11° ingreso.\n' +
      'Publicamos el tarifario, que es el documento que rige.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Tarifario versión setiembre 2026 (UI 1.058, salas VIP 10 ingresos a USD 10 y USD 38 desde el 11°, Paquete Full UI 190/mes), listado tarjetaVolar.html ($U 125.000) y ficha tarjetaVolarPlatinum.html ($U 120.000, USD 27: copy viejo).',
    scores: {
      acumulacion: 62,
      canje: 72,
      descuentos: 70,
      costo: 55,
      flexibilidad: 65,
      cobertura: 68,
    },
    rationale:
      'Misma mecánica de acumulación y canje que Volar base, con beneficios de nivel Platinum que siguen valiendo (asistencia Universal Assistance sin costo hasta US$15.000).\n' +
      'Baja descuentos de 75 a 70 tras verificar el tarifario. Desde el 1/2/2026, los ingresos a salas VIP son así:\n' +
      '- Ingresos gratis: la Platinum ya no tiene.\n' +
      '- Primeros 10 ingresos: a US$10.\n' +
      '- A partir del 11: a US$38.\n' +
      'O sea, es una tarifa preferencial y no un acceso incluido.\n' +
      'El mayor costo anual (UI 1.058 = $U 7.032) frente a la versión base la deja prácticamente empatada con Volar Internacional.',
    verified: true,
  },
  {
    id: 'itau-latam-pass-platinum',
    name: 'Itaú Visa LATAM Pass Platinum',
    shortName: 'Itaú LATAM Pass Platinum',
    issuer: 'Banco Itaú Uruguay',
    issuerType: 'banco',
    networks: ['visa'],
    pointsProgramName: 'LATAM Pass',
    earnRateNote:
      '1 milla LATAM Pass por cada US$1 (1 dólar = 1 milla) en compras con crédito. Confirmado en tarjetaLatam.html.',
    pointValueNote:
      'Valor de la milla LATAM Pass no publicado por Itaú; estimación de mercado ~US$0,01-0,015/milla, variable. No confirmado oficialmente.',
    redemptionNote:
      'Millas acreditadas en la cuenta LATAM Pass del socio; canje en programa LATAM Pass (vuelos LATAM/asociados, upgrades). Válidas 36 meses, renovables con 5.000 millas/año.',
    discountNote:
      'Red de beneficios Itaú más el nivel Platinum, con dos precisiones: las salas VIP no son gratis y la Platinum NO tiene check-in preferente.\n' +
      'Salas VIP, desde el 1/2/2026:\n' +
      '- Ingresos del titular: 10 a US$ 10 cada uno por año calendario y US$ 38 desde el 11°.\n' +
      '- Ingresos de las adicionales: se restan de los del titular.\n' +
      'Check-in preferente: en la tabla oficial de LATAM Pass esa fila lleva cruz para Platinum (solo la tiene el nivel Personal Bank, con acompañante).\n' +
      'Lo que sí tiene:\n' +
      '- Upgrade: 3 tramos anuales de cortesía para postular dentro de Sudamérica + 1 fuera de Sudamérica.\n' +
      '- Vuelos LATAM: 25% extra de acumulación.\n' +
      '- Shopping LATAM Pass: 5% de descuento.\n' +
      '- Asistencia al viajero.',
    feeNote:
      '1er año sin costo; luego UI 1.058/año, ≈ $U 7.032 con la UI del 22/9/2026.\n' +
      'El costo está confirmado en el tarifario versión setiembre 2026 (mismo valor que la versión del 1/8/2026).\n' +
      'En otros dos datos, las fuentes no coinciden (leído el 22/9/2026):\n' +
      '- Límite/crédito mínimo declarado: $U 125.000 en el listado de LATAM Pass; la ficha de la propia tarjeta dice $U 120.000.\n' +
      '- Ingreso extra a salas VIP: la ficha todavía imprime "USD 27", donde el tarifario fija USD 38.\n' +
      'Bono de bienvenida 3.500 millas. Primera adicional bonificada.',
    pros: [
      'Mejor tasa LATAM: 1 milla por US$1 (el doble que la Internacional)',
      '3 + 1 tramos anuales de cortesía para postular a upgrade de cabina y 25% extra de acumulación en vuelos LATAM',
      '5% de descuento en Shopping LATAM Pass y 1 punto calificable cada 2 millas sin tope, más 50% extra de puntos calificables sobre las millas acreditadas cada mes (los calificables son los que suben o mantienen categoría Elite; las millas solas no lo hacen)',
      'Millas directo a la cuenta LATAM Pass del socio',
      'Bono de bienvenida de 3.500 millas',
    ],
    cons: [
      'Para mantener los beneficios hay que acumular 15.625 millas en consumos entre el 1 de enero y el 31 de diciembre del año siguiente al de activación: a 1 milla por US$ 1, son US$ 15.625 de gasto anual solo para no perder el nivel que estás pagando',
      'Recargo por compras en el exterior: 3% + IVA (1% + IVA con el Paquete Full; sin recargo con Personal Bank), más 3% adicional sobre el tipo de cambio de Visa Internacional',
      'Costo anual mayor (UI 1.058 ≈ $U 7.032) y requisito de límite alto ($U 125.000)',
      'Millas atadas a LATAM/socios; menos flexible que Volar',
      'Vencimiento a 36 meses salvo renovación por actividad',
      'Mismas exclusiones (intereses, adelantos, casinos, tributos, reestructuras, préstamos)',
    ],
    bestFor:
      'Viajero LATAM de gasto alto (US$ 15.000+ al año) que quiere maximizar acumulación 1:1 y usar los tramos de cortesía de upgrade.',
    note:
      'Variante premium de la afinidad LATAM Pass.\n' +
      'LATAM Pass eliminó la categoría Elite Gold Plus:\n' +
      '- Hasta el 31 de marzo de 2026: rigieron sus beneficios.\n' +
      '- Desde el 1 de abril: esos socios fueron reasignados según los Puntos Calificables acumulados en 2025.\n' +
      'Los datos de la tarjeta fueron reverificados el 22/9/2026:\n' +
      '- Tarifario versión setiembre 2026: sin cambio de valores.\n' +
      '- Ficha tarjetaLatamPlatinum.html: contradice al listado y al tarifario (crédito mínimo $ 120.000 y USD 27 por ingreso extra) y se toma el tarifario.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Tarifario versión setiembre 2026 (UI 1.058; salas VIP 10 ingresos a USD 10, USD 38 desde el 11°), listado tarjetaLatam.html ($U 125.000) y ficha tarjetaLatamPlatinum.html ($U 120.000 y USD 27, copy viejo).',
    scores: {
      acumulacion: 62,
      canje: 62,
      descuentos: 76,
      costo: 55,
      flexibilidad: 70,
      cobertura: 72,
    },
    rationale:
      "Mejor tasa dentro de la línea LATAM (1 milla por US$1, confirmada) con beneficios Platinum (salas VIP, asistencia, check-in preferente, upgrades) y millas válidas 36 meses renovables. Baja frente a Volar porque el canje está atado al programa LATAM Pass (menos flexible que 'cualquier aerolínea') y el valor de la milla LATAM no es oficial (~US$0,01-0,015 estimado de mercado).",
    verified: true,
  },
  {
    id: 'itau-volar-black',
    name: 'Itaú Volar Mastercard Black',
    shortName: 'Itaú Volar Black',
    issuer: 'Banco Itaú Uruguay',
    issuerType: 'banco',
    networks: ['mastercard'],
    pointsProgramName: 'Volar (millas Itaú)',
    earnRateNote:
      '1 milla Itaú por cada US$1 (o equivalente en pesos) en compras con crédito, mismas reglas Volar. Una tasa diferenciada para el tramo Black no se detalla en la ficha pública (asumida igual a la línea; no verificada específicamente).',
    pointValueNote: 'Sin ratio oficial publicado. No confirmado.',
    redemptionNote:
      'Igual que Volar: pasajes cualquier aerolínea + catálogo, vía itauvolar.com.uy/SuperApp. Canje solo titular.',
    discountNote:
      'Red de beneficios Itaú más el nivel Mastercard Black, hoy publicado en el tarifario versión setiembre 2026.\n' +
      'Desde el 1/2/2026 el titular tiene, por año calendario, estos ingresos a salas VIP:\n' +
      '- Sin costo: 4 ingresos.\n' +
      '- A US$ 10 cada uno: 10 ingresos más.\n' +
      '- Desde el 15°: paga US$ 38 por ingreso.\n' +
      'Los ingresos de las adicionales se descuentan de los del titular.\n' +
      'En la línea Mastercard de Itaú, la asistencia en viaje sin costo de Universal Assistance aplica exclusivamente a las tarjetas Black, titular y adicional.',
    feeNote:
      'UI 1.454/año, ≈ $U 9.664 con la UI del 22/9/2026 ($U 6,6468). El primer año es sin costo también en la Black.\n' +
      '- Fuente del costo: confirmado en el tarifario oficial versión setiembre 2026 (mismo valor que la versión del 1/8/2026; la Visa Infinite cuesta lo mismo, UI 1.454).\n' +
      '- Primer año: el tarifario lo declara sin costo para todo tipo de tarjeta, aunque la ficha del producto no lo repita.\n' +
      '- Forma de cobro: en 3 cuotas en moneda nacional, IVA incluido.\n' +
      '- Adicionales: las de la Black pagan lo mismo que las de la Oro.\n' +
      '- Bono de bienvenida: 3.500 millas Itaú con la primera compra.\n' +
      '- Límite/crédito mínimo: a consultar.',
    pros: [
      'Nivel más alto de la gama Volar (Mastercard Black)',
      '4 ingresos anuales sin costo a salas VIP (el único nivel Itaú que conserva accesos gratis) más 10 a US$ 10',
      'Universal Assistance sin costo, exclusiva de la línea Black, para titular y adicional',
      'Misma flexibilidad de canje de pasajes en cualquier aerolínea',
      'Bono de bienvenida de 3.500 millas',
    ],
    cons: [
      'Costo anual más alto de la gama (UI 1.454 ≈ $U 9.664)',
      'Recargo por compras en el exterior: 3% + IVA (1% + IVA con el Paquete Full; sin recargo con Personal Bank)',
      'Millas vencen a los 5 años; sin valor de milla oficial',
      'Mismas exclusiones de acumulación',
    ],
    bestFor:
      'Cliente de alto gasto/patrimonio que quiere el tope de la gama Volar en red Mastercard con beneficios premium.',
    note: 'Variante tope Mastercard del programa Volar. Reverificado el 22/9/2026 contra el tarifario versión setiembre 2026: mismo costo (UI 1.454) y mismas reglas de salas VIP que la versión del 1/8/2026.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Tarifario versión setiembre 2026 (Mastercard Black UI 1.454, primer año sin costo, salas VIP 4 + 10 a USD 10 y USD 38 desde el 15°).',
    scores: {
      acumulacion: 60,
      canje: 70,
      descuentos: 78,
      costo: 42,
      flexibilidad: 63,
      cobertura: 60,
    },
    rationale:
      'Beneficios premium de nivel Black ahora confirmados en el tarifario (versión setiembre 2026, mismos valores que el del 1/8/2026), pero con el costo anual más alto de la gama.\n' +
      '- Salas VIP: es el único nivel Itaú que conserva ingresos gratis (4 al año).\n' +
      '- Universal Assistance: es el único nivel de la línea Mastercard que la tiene sin costo.\n' +
      'Dos puntos le juegan en contra:\n' +
      '- Costo anual: UI 1.454 = $U 9.664, no los $ 9.000 que decía la conversión vieja; sigue castigando el overall.\n' +
      '- Tasa diferenciada para el tramo Black: no se detalla en la ficha (asumida igual a Volar), lo que reduce cobertura.',
    verified: true,
  },
  {
    id: 'scotia-puntos-american-express',
    name: 'Tarjeta Scotia Puntos American Express (Gold / Platinum)',
    shortName: 'Scotia Puntos American Express',
    issuer: 'Scotiabank Uruguay',
    issuerType: 'banco',
    networks: ['amex'],
    pointsProgramName:
      'Scotia Puntos (la línea Amex Internacional/Centurión acumula en Membership Rewards, programa vigente y separado)',
    earnRateNote:
      'Cuidado con la unidad: la Amex Gold acumula un punto por cada dólar (o su equivalente en pesos uruguayos) consumido en Uruguay y en el exterior, dentro de Membership Rewards.\n' +
      'Qué pasa con Scotia Puntos y con los adelantos:\n' +
      '- Tabla oficial del programa Scotia Puntos: lista únicamente Visa Internacional, Mastercard Internacional, Visa Platinum y Visa Infinite, y no incluye ninguna American Express.\n' +
      '- 1 punto cada $U 100: es de Scotia Puntos, así que atribuírselo a la línea Amex no tiene respaldo.\n' +
      '- Adelantos en efectivo: no acumulan.',
    pointValueNote:
      'En Scotia Puntos, 1 punto = $U 1. En Membership Rewards, el valor del punto en canjes de viajes o experiencias no está publicado por el emisor: revisadas las fichas de Scotia Puntos American Express, Amex Internacional, Amex Gold, Amex Metal y la página de programas de premios, ninguna publica equivalencia ni tabla de conversión.',
    redemptionNote:
      'Conviven dos esquemas distintos y conviene no mezclarlos: Membership Rewards y Scotia Puntos.\n' +
      '- Línea Internacional/Centurión: estas Amex acumulan en Membership Rewards, el programa global de American Express, que sigue vigente, separado y con puntos que no vencen.\n' +
      '- Línea Scotia Puntos American Express: acumula en Scotia Puntos (1 punto = $U 1, canje por App).\n' +
      'En la Amex Internacional el cliente elige al contratar entre Membership Rewards y ConnectMiles.',
    discountNote:
      'Beneficios de viaje más que descuentos de góndola, pero con topes.\n' +
      '- Sala VIP en las Gold: acceso a Sala VIP del Aeropuerto de Carrasco con máximo de 3 ingresos anuales por titular y por adicional (no acumulables; desde el cuarto se paga un precio preferencial).\n' +
      '- Sala VIP en las Platinum: acceso vía Priority Pass con 10 ingresos anuales para el titular y 5 para el adicional.\n' +
      '- Parking: ambas suman 12 accesos anuales de 72 horas al parking del Aeropuerto de Carrasco.\n' +
      '- Asistencia en viaje: 24/7, hasta US$ 12.000.\n' +
      '- Otros beneficios: adicionales sin cargo y Express Cash en sucursales y cajeros Banred.\n' +
      '- Compras en el exterior: recargo 0% (Platinum) o 1,5% (Oro) + IVA según el tarifario vigente.\n' +
      'El seguro de accidentes en viaje depende de la línea, no hay una cifra única:\n' +
      '- Scotia Puntos American Express: hasta US$ 75.000 para socios Gold, según su ficha.\n' +
      '- Amex Gold de Membership Rewards: su ficha declara US$ 300.000.',
    feeNote:
      'Emisión, primer año y adicionales sin costo. Después hay un cargo anual obligatorio con IVA, en Unidades Indexadas, según el tarifario oficial vigente (Cartilla F.2540, 20/03/2026).\n' +
      'Cargo anual de las American Express Blue Box:\n' +
      '- Internacional: UI 1.000 (≈ $U 6.647).\n' +
      '- Gold: UI 1.250 (≈ $U 8.309).\n' +
      '- Platinum: UI 1.600 (≈ $U 10.635).\n' +
      'Cargo anual de las American Express Centurión:\n' +
      '- Green: UI 1.000.\n' +
      '- Internacional/Gold: UI 1.250.\n' +
      '- Platinum: UI 2.100 (≈ $U 13.958).\n' +
      'La reimpresión de la Centurión Platinum cuesta UI 640 con IVA.\n' +
      'La referencia de mercado de "~US$ 120/año" no corresponde a ninguna categoría y además estaba mal denominada: el cargo está en UI, no en dólares.\n' +
      'Conversión con la UI del 22/9/2026 ($U 6,6468); cartilla releída el 22/9/2026 sin cambios.',
    pros: [
      'Orientada a viajero: Sala VIP Carrasco, seguros y asistencia de viaje robustos, más 12 accesos anuales al parking del Aeropuerto de Carrasco.',
      'Compras en el exterior con recargo escalonado según el tarifario vigente: 0% en American Express Platinum, 1,5% en American Express Oro y 3% en las Internacionales, siempre + IVA. La ficha comercial dice "sin recargo", pero el tarifario del 20/03/2026 manda.',
      'Los puntos Membership Rewards no vencen, a diferencia de los 36 meses de Scotia Puntos.',
      'Adicionales sin costo.',
    ],
    cons: [
      'Red American Express: menor aceptación que Visa/Mastercard en comercios chicos de Uruguay.',
      'El "sin recargo en el exterior" dejó de ser general el 1 de octubre de 2025: Amex Internacional pasó a 3% + IVA y Amex Oro a 1,5% + IVA; el 0% quedó para The Platinum Card y ConnectMiles Platinum.',
      'Las salas VIP tienen tope: 3 ingresos anuales en Gold (después, precio preferencial) y 10 en Platinum.',
      'Adelantos en efectivo no generan puntos.',
      'Valor del punto Membership Rewards en viajes/experiencias no publicado por el emisor.',
      'Costo anual en Unidades Indexadas (indexado a la inflación en pesos, no al dólar): Blue Box Internacional UI 1.000 (≈ $U 6.647), Gold UI 1.250 (≈ $U 8.309), Platinum UI 1.600 (≈ $U 10.635); Centurión Platinum llega a UI 2.100 (≈ $U 13.958).',
    ],
    bestFor:
      'Viajeros frecuentes clientes de Scotiabank que valoran Sala VIP y seguros de viaje, y que usan otra tarjeta Visa/MC para el día a día local. Para el exterior sin recargo, hoy hay que ir a la gama Platinum.',
    note:
      'Corrección de la revisión anterior: "Green" no pertenece a esta línea sino a la Amex Internacional (The Green Card con Membership Rewards).\n' +
      '- Amex Internacional: acumula en Membership Rewards o ConnectMiles y paga 3% + IVA en el exterior.\n' +
      '- Membership Rewards: no es un programa "histórico integrado a Scotia Puntos", es uno de los cuatro programas activos que Scotiabank Uruguay lista hoy, con 1 punto por cada US$ 1 y puntos que no vencen.\n' +
      '- Reverificado el 22/9/2026: la cartilla F.2540 sigue siendo la del 20/03/2026.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Cartilla F.2540 vigente desde el 20/03/2026 (tabla American Express sin cambio, recargos en el exterior por nivel, reimpresión) y página de programas de premios de Scotiabank.',
    scores: {
      acumulacion: 62,
      canje: 58,
      descuentos: 64,
      costo: 48,
      flexibilidad: 68,
      cobertura: 60,
    },
    rationale:
      'Fuerte en beneficios de viaje (Sala VIP Carrasco, seguros, asistencia 24/7, parking de Carrasco), pero bajan descuentos y costo por dos hallazgos con fuente oficial.\n' +
      'Los dos hallazgos:\n' +
      '- Recargo en el exterior: el "sin recargo en el exterior" dejó de ser general el 1/10/2025 (hoy 3% en Internacional y 1,5% en Oro, 0% solo en Platinum).\n' +
      '- Cargo anual real del tarifario: va de UI 1.000 a UI 2.100 ($U 6.647 a $U 13.958 con la UI del 22/9/2026), muy por encima de la referencia de ~US$120 que se usaba antes.\n' +
      'Sube flexibilidad al confirmarse que los puntos Membership Rewards no vencen, contra los 36 meses de Scotia Puntos.\n' +
      'El valor del punto Membership Rewards en viajes sigue sin publicarse.',
    verified: true,
  },
  {
    id: 'scotia-connectmiles',
    name: 'Copa ConnectMiles American Express (Clásica / Gold / Platinum)',
    shortName: 'Copa ConnectMiles American Express',
    issuer: 'Scotiabank Uruguay',
    issuerType: 'banco',
    networks: ['amex'],
    pointsProgramName: 'Copa ConnectMiles (programa de viajero frecuente de Copa Airlines)',
    earnRateNote:
      'Una milla ConnectMiles por cada US$ 1 consumido, igual en los tres niveles de la línea (Clásica, Gold y Platinum). Es la misma tasa que las tarjetas LATAM Pass Platinum de Itaú y el doble que la LATAM Pass Internacional.',
    pointValueNote:
      'Scotiabank no publica el valor de la milla ConnectMiles en canjes: depende de la tarifa del vuelo que canjees en el programa de Copa. Sin ratio oficial, el retorno real no se puede calcular.',
    redemptionNote:
      'Las millas se acreditan en la cuenta ConnectMiles del socio y se canjean dentro del programa de Copa Airlines (vuelos de Copa y de la red Star Alliance, upgrades). No hay catálogo de productos.',
    discountNote:
      'Los beneficios son escalonados por nivel: descuentos desde 15% o 25% y, en compras en el exterior, un recargo que baja de 3% + IVA en la Clásica a 0% en la Platinum.\n' +
      '- Clásica: los descuentos desde 15% son en más de 300 comercios.\n' +
      '- Gold: descuentos desde 25% y recargo de 1,5% + IVA.\n' +
      '- Platinum: descuentos desde 25%, 5 ingresos anuales a salas VIP por Priority Pass y acceso al status PreferMember Silver por US$ 60 anuales.\n' +
      'Los bonos de lanzamiento por consumo son:\n' +
      '- Clásica: 2.000 millas gastando US$ 1.500 en 4 meses.\n' +
      '- Gold: 3.500 por US$ 2.000.\n' +
      '- Platinum: 7.000 por US$ 3.000.',
    feeNote:
      'Primer año bonificado y adicionales sin costo. El cargo anual sigue la tabla American Express del tarifario de Scotiabank (Cartilla F.2540, 20/03/2026, releída el 22/9/2026 sin cambios), en Unidades Indexadas: UI 1.000 (≈ $U 6.647), UI 1.250 (≈ $U 8.309) o UI 2.100 (≈ $U 13.958) según categoría, con la UI del 22/9/2026. Ingreso mínimo declarado: $U 30.000 (Clásica), $U 50.000 (Gold) y $U 100.000 (Platinum).',
    pros: [
      'Tasa clara y de las mejores del mercado local: 1 milla por cada US$ 1, en los tres niveles',
      'Única alternativa local de millas de aerolínea fuera de LATAM Pass',
      'La Platinum no cobra recargo por compras en el exterior, algo raro en plaza',
      'Bonos de lanzamiento por consumo de 2.000 a 7.000 millas',
    ],
    cons: [
      'El valor de la milla ConnectMiles no está publicado: sabés cuántas millas ganás, no cuánto valen',
      'Las millas solo sirven dentro del ecosistema Copa / Star Alliance: sin canje por productos',
      'Recargo de 3% + IVA en el exterior en la Clásica y 1,5% en la Gold; el 0% es solo Platinum',
      'Red American Express: menor aceptación que Visa/Mastercard en comercios chicos',
      'Ingreso mínimo alto en las categorías que traen los beneficios buenos ($U 50.000 y $U 100.000)',
    ],
    bestFor:
      'Quien vuela seguido por Copa o Star Alliance y quiere concentrar millas ahí en lugar de LATAM, y —en la Platinum— comprar en el exterior sin recargo.',
    note: 'Programa ausente del ranking hasta la revisión del 17/8/2026, pese a estar plenamente vigente: Scotiabank Uruguay lo lista entre sus cuatro programas de premios activos. Tasa, niveles, recargos, bonos e ingresos mínimos confirmados en el sitio del emisor el 17/8/2026 y reconfirmados el 22/9/2026 (1 milla por USD 1 en los tres niveles, recargos 3% / 1,5% / 0%, bonos 2.000 / 3.500 / 7.000).',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Página de programas de premios de Scotiabank (ConnectMiles: tasa, niveles, bonos) y cartilla F.2540 vigente desde el 20/03/2026 (cargo anual de la tabla American Express).',
    scores: {
      acumulacion: 62,
      canje: 55,
      descuentos: 68,
      costo: 48,
      flexibilidad: 52,
      cobertura: 58,
    },
    rationale:
      'Entra al ranking en la revisión del 17/8/2026, con acumulación confirmada y competitiva y beneficios reales en la gama alta, pero puntúa bajo en canje, flexibilidad y costo.\n' +
      '- Acumulación: 1 milla por US$\u00A01, el doble que la LATAM Pass Internacional de Itaú.\n' +
      '- Beneficios de la Platinum: 0% de recargo en el exterior y salas VIP.\n' +
      '- Canje y flexibilidad: las millas sólo sirven dentro de Copa/Star Alliance y el emisor no publica cuánto vale la milla.\n' +
      '- Costo: el cargo anual va de UI\u00A01.000 a UI\u00A02.100 ($U\u00A06.647 a $U\u00A013.958) y el 0% en el exterior exige el nivel más caro.',
    verified: true,
  },
  {
    id: 'itau-latam-pass-internacional',
    name: 'Itaú Visa LATAM Pass Internacional',
    shortName: 'Itaú LATAM Pass Internacional',
    issuer: 'Banco Itaú Uruguay',
    issuerType: 'banco',
    networks: ['visa'],
    pointsProgramName: 'LATAM Pass',
    earnRateNote:
      '1 milla LATAM Pass cada US$2 (o su equivalente en pesos) en compras con crédito. Confirmado en tarjetaLatam.html.',
    pointValueNote:
      'Valor de la milla LATAM Pass no publicado por Itaú; en el mercado se estima ~US$0,01-0,015 por milla, variable según ruta/disponibilidad. No confirmado oficialmente.',
    redemptionNote:
      'Acumula en la cuenta LATAM Pass del socio; millas se canjean en el programa LATAM Pass (vuelos LATAM y aerolíneas asociadas, upgrades), no en el catálogo Volar. Millas válidas 36 meses, renovables si se acumulan 5.000 millas/año.',
    discountNote:
      'Tiene la red de beneficios Itaú (farmacias, restaurantes, supermercados, moda, espectáculos) más lo que efectivamente trae este nivel de LATAM Pass, que es menos de lo que suele creerse.\n' +
      'Lo que trae este nivel de LATAM Pass:\n' +
      '- Puntos calificables: 1 cada 2 millas sin tope.\n' +
      '- Puntos calificables extra: 50% sobre las millas acreditadas cada mes.\n' +
      '- Upgrade: prioridad de postulación (no tramos de cortesía).\n' +
      '- Vigencia de las millas: se renueva acumulando 5.000 al año.\n' +
      '- Shopping LATAM Pass: 5% de descuento.\n' +
      'En la tabla oficial de LATAM Pass Uruguay, la columna Internacional lleva cruz en:\n' +
      '- Check-in preferente.\n' +
      '- Tramos de cortesía de upgrade dentro y fuera de Sudamérica.\n' +
      '- Selección anticipada de asiento.\n' +
      '- Equipaje prioritario y equipaje adicional de 23 kg.\n' +
      '- Acceso a Lounge Visa.\n' +
      '- 25% extra de acumulación.',
    feeNote:
      '1er año sin costo; luego UI 864/año, ≈ $U 5.743 con la UI del 22/9/2026, confirmado en el tarifario versión setiembre 2026 (mismo valor que la versión del 1/8/2026). Ingreso mínimo declarado ~$ 26.000. Bono de bienvenida 2.500 millas. Primera adicional bonificada.',
    pros: [
      'Millas se integran directo a la cuenta LATAM Pass del socio',
      'Bono de bienvenida de 2.500 millas con la primera compra',
      '5% de descuento en Shopping LATAM Pass y 1 punto calificable cada 2 millas sin tope, más 50% extra de puntos calificables sobre las millas acreditadas cada mes',
      'Costo anual accesible (UI 864 ≈ $U 5.743) y primera adicional bonificada',
    ],
    cons: [
      'Tasa baja: solo 1 milla cada US$2 (mitad que la Volar crédito)',
      'No trae los beneficios de viaje que se le suelen atribuir: sin check-in preferente, sin tramos de cortesía de upgrade, sin selección anticipada de asiento, sin equipaje prioritario y sin acceso a Lounge Visa',
      'Recargo por compras en el exterior: 3% + IVA (1% + IVA con el Paquete Full; sin recargo con Personal Bank), más 3% adicional sobre el tipo de cambio de Visa Internacional',
      'Millas atadas a LATAM y socios; menos flexible que Volar',
      'Vencimiento a 36 meses (más corto que Volar) salvo renovación por actividad',
      'No acumulan intereses, adelantos, juegos de azar/casinos, reestructuras, préstamos contra límite ni pago de tributos',
    ],
    bestFor:
      'Viajero frecuente de LATAM Airlines que prefiere concentrar millas en el programa LATAM Pass y usar sus asociados.',
    note: 'Tarjeta de afinidad LATAM; alternativa al programa Volar (no se acumula en ambos con la misma tarjeta de crédito). Reverificado el 22/9/2026 contra el tarifario versión setiembre 2026 (UI 864 sin cambio).',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Tarifario versión setiembre 2026 (Visa Internacional UI 864, primer año sin costo, exterior por paquete) y listado tarjetaLatam.html.',
    scores: {
      acumulacion: 45,
      canje: 62,
      descuentos: 58,
      costo: 65,
      flexibilidad: 70,
      cobertura: 70,
    },
    rationale:
      'Acumulación confirmada pero baja (1 milla cada US$2, ~0,5-0,75% de retorno estimado), la más floja entre las tarjetas de millas Itaú.\n' +
      'Baja descuentos de 68 a 58 tras leer la tabla oficial de LATAM Pass columna por columna. Este nivel NO tiene estos beneficios, que la ficha anterior le atribuía:\n' +
      '- Check-in preferente.\n' +
      '- Tramos de cortesía de upgrade.\n' +
      '- Selección de asiento.\n' +
      '- Equipaje prioritario.\n' +
      '- Lounge Visa.\n' +
      'Le quedan la red Itaú, el 5% de Shopping LATAM Pass y los puntos calificables.\n' +
      'Costo moderado (1er año gratis, luego UI 864 = $U 5.743) y bono de 2.500 millas.',
    verified: true,
  },
  {
    id: 'oca-oca-blue',
    name: 'OCA — Programa Metraje (Metros)',
    shortName: 'OCA Metraje',
    issuer: 'OCA S.A. (Grupo Itaú Unibanco); OCA Blue emitida por OCA Dinero Electrónico S.A.',
    issuerType: 'emisor_no_bancario',
    networks: ['mastercard', 'visa'],
    pointsProgramName: 'Metros (programa de puntos OCA) + amplia red de descuentos',
    earnRateNote:
      'OCA Blue da 1 Metro cada $U 120 de consumo según la cartilla vigente desde el 15/09/2026. Para la tarjeta de crédito OCA la tasa por peso sigue sin publicarse.\n' +
      '- Antes, en OCA Blue: la cartilla anterior, vigente desde el 01/10/2025, decía 1 Metro cada $U 104.\n' +
      '- Retorno de OCA Blue: ≈ 0,17% del gasto (era ≈ 0,19%), el más bajo del set, cruzado con el valor de canje en vales de combustible de $U 0,20 por Metro.\n' +
      '- Tarjeta de crédito OCA: la tasa varía con campañas x2/x3, y la cartilla de crédito Mastercard vigente desde el 01/09/2026 no menciona el Metraje.\n' +
      'No acumulan Metros:\n' +
      '- Los pagos.\n' +
      '- Los retiros en efectivo.\n' +
      '- Los costos de tarjetas.\n' +
      '- Los préstamos amortizables.\n' +
      '- Las refinanciaciones.\n' +
      'Con OCA VISA, además, solo acumulan los consumos locales, no las compras en el exterior.',
    pointValueNote:
      'El valor de canje en vales de combustible es $U 0,20 por Metro. Pero hay un canje que rinde más del doble: cancelar el costo trimestral de la tarjeta, ≈ $U 0,43 por Metro.\n' +
      'Los $U 0,20 salen de la propia tabla del Metraje, y las tres relaciones dan exactamente ese valor:\n' +
      '- $U 500 por 2.500 Metros\n' +
      '- $U 1.500 por 7.500 Metros\n' +
      '- $U 1.000 de gasoil por 5.000 Metros\n' +
      'El canje que rinde más está publicado en las preguntas frecuentes del Metraje (leídas el 22/9/2026):\n' +
      '- Qué cancela: 2.000 Metros cancelan el costo trimestral de la tarjeta Mastercard o Visa, que es UI 130 (≈ $U 864 con la UI del 22/9/2026).\n' +
      '- Dónde se hace: por ahora sólo presencial en sucursales OCA o Metraje o por el 1730.\n' +
      '- Condición: sólo si el costo ya fue facturado.\n' +
      'Cuidado con el "Valor del metro" que imprimía el tarifario anterior: es una referencia tarifaria, una tasa de sustitución de Metros faltantes por dinero, NO lo que el Metro rinde al canjear.\n' +
      'Ese valor era $U 52 / US$ 1,30 en la versión del 04/08/2026 y $U 37 / US$ 1,5 en el tarifario de 2019, que es de donde salía la cifra que publicábamos antes.\n' +
      'Combinar esa cifra con la tasa de acumulación daría un retorno del 50%, que es absurdo.',
    redemptionNote:
      'Los Metros se canjean por combustible, Riogas, saldo de celular, entradas, viajes y —el mejor canje publicado— el costo trimestral de la propia tarjeta.\n' +
      '- Combustible: vales de Nafta Súper 95, Premium 97 o Gasoil en estaciones DISA de todo el país.\n' +
      '- Riogas: garrafas y recargas.\n' +
      '- Entradas Movie: en modalidad dinero + Metros (2D $U 260 + 360 Metros).\n' +
      '- Viajes: vía Hiperviajes.\n' +
      '- Costo trimestral: Mastercard o Visa, por 2.000 Metros.\n' +
      'El canje exige estar al día con todos los productos de OCA.\n' +
      'Corrección importante: OCA Blue también acumula y canjea Metros (tasa propia según la cartilla: 1 Metro cada $U 120 desde el 15/09/2026); no es una tarjeta de "solo descuentos".',
    discountNote:
      'Amplísima red: 20% los viernes con crédito + 12 cuotas todos los días, con tope de $U 5.500 por cuenta y por mes en comercios adheridos.\n' +
      'Lo dice la página de beneficios de OCA, con vigencia declarada del 1/6/2026 al 31/5/2027.\n' +
      'Tres condiciones cambian el cálculo:\n' +
      '- +5% extra: pagando con OCA App, Apple Pay o Google Pay, tiene tope propio de $U 500 por mes, compartido entre todas las promociones activas de OCA App.\n' +
      '- 12 cuotas: son exclusivas de Mastercard.\n' +
      '- Exclusiones: la promo no aplica a compras hechas vía Mercado Pago ni es acumulable con otros descuentos.\n' +
      'Además, hay 10% diario en comercios seleccionados y descuentos de 10%-30% en gastronomía, moda, electrónica y educación.',
    feeNote:
      'El servicio de la tarjeta OCA Mastercard cuesta UI 130 por trimestre con IVA incluido (UI 520 al año, ≈ $U 3.456 con la UI del 22/9/2026).\n' +
      'Las fuentes son la cartilla de la tarjeta Mastercard vigente desde el 01/09/2026 y el documento "Tasas vigentes" del 15/09/2026.\n' +
      'Otros costos de tener la tarjeta:\n' +
      '- Adicional cónyuge: UI 0.\n' +
      '- Adicional hijo/otros: UI 65 por trimestre con IVA incluido.\n' +
      '- Reposición: UI 130.\n' +
      '- Renovación: UI 0.\n' +
      '- Visa Internacional: UI 130 por trimestre con IVA incluido, según "Tasas vigentes".\n' +
      '- Visa Oro: UI 162,50 por trimestre (≈ $U 4.320 al año) con IVA incluido, también según "Tasas vigentes".\n' +
      'Cargos por uso y seguro:\n' +
      '- Utilización en el exterior: 2,44% con IVA.\n' +
      '- Retiro en el exterior: US$ 2,459 + IVA.\n' +
      '- Seguro sobre saldos: 0,4% con IVA (máximo 50 UI).\n' +
      '- Retiros en cajeros y sucursales OCA: $ 0.\n' +
      'En financiación de saldos, los dos documentos de OCA no dicen lo mismo. Publicamos los dos hasta que OCA los unifique:\n' +
      '- Cartilla del 01/09/2026: 64% TEA + IVA en pesos (12% en dólares), adelanto en efectivo 80% + IVA y mora 75% + IVA (13% en dólares).\n' +
      '- "Tasas vigentes" del 15/09/2026: 63% (12% en dólares), adelanto en efectivo 80% y mora 72% (13%).\n' +
      'Multas y otros cargos:\n' +
      '- Pago total dentro de las 48 horas siguientes al vencimiento: UI 50 + IVA.\n' +
      '- Mora: UI 50 + IVA.\n' +
      '- Envío de estado de cuenta: UI 10 + IVA por mes (opcional).\n' +
      '- Reclamo de consumos sin fundamento: 10% + IVA del cupón, mínimo $ 100 / US$ 4 y máximo $ 600 / US$ 15.\n' +
      'OCA Blue tiene sus propios costos y topes:\n' +
      '- Sin costo: $ 0 en tarjeta titular, adicional, mantenimiento de cuenta, comisión por bajo promedio y reposición hasta la 2ª.\n' +
      '- Pagos en redes de cobranza: cobra 0,35% + IVA sobre el monto de la factura.\n' +
      '- Tope diario en compras: $U 20.000 / US$ 500 en compras locales e internacionales.\n' +
      '- Tope diario en retiros: $U 20.000 / US$ 520.',
    pros: [
      'La red de descuentos en comercio físico más amplia del mercado local',
      '20% los viernes + 12 cuotas es de las promos más agresivas de Uruguay',
      'Los Metros no vencen y son transferibles entre las tarjetas OCA, OCA Blue y OCA VISA del mismo titular',
      'Canje concreto y útil: vales de combustible en estaciones DISA, garrafas Riogas, recarga de celular, cine y viajes, y el costo trimestral de la propia tarjeta (2.000 Metros = UI 130, ≈ $U 0,43 por Metro)',
      'Extra 5% con billetera digital; emisor no bancario muy extendido',
    ],
    cons: [
      'El Metro rinde poquísimo: con la única tasa publicada (OCA Blue, 1 Metro cada $U 120 desde el 15/09/2026) y el canje en combustible de $U 0,20 por Metro, el retorno es ≈ 0,17% del gasto, un sexto del ~1% de los programas bancarios; ni pagando la tarjeta con Metros ($U 0,43) llega al 0,4%',
      'La tasa de acumulación de la tarjeta de crédito OCA no se publica y varía por campañas x2/x3',
      'Sin cashback líquido: el beneficio es descuento condicionado a días/comercios y con topes ($U 5.500 al mes, y $U 500 el extra de la app)',
      'El +5% de la app, las 12 cuotas (solo Mastercard) y la exclusión de compras vía Mercado Pago achican la promo estrella',
    ],
    bestFor:
      'Quien compra mucho en comercio físico local y organiza sus compras para los días de mayor descuento (viernes 20%). Por los Metros, no vale la pena: el valor está en el descuento.',
    note:
      'Los Metros no tienen vencimiento. Solo caducan de forma anticipada en algunos casos.\n' +
      '- Mora: superior a 60 días corridos.\n' +
      '- Fallecimiento del titular: en OCA Blue, es la única causal.\n' +
      '- Inactividad: tarjeta OCA/OCA VISA inactiva durante 24 meses.\n' +
      '- Devolución de la tarjeta.\n' +
      'Esto desmiente la versión de prensa de que "vencen a los 24 meses": los 24 meses son de inactividad de la tarjeta, no de vida del punto.\n' +
      'Sobre la titularidad, son dos empresas independientes, ambas reguladas por el BCU:\n' +
      '- OCA S.A.: es propiedad de Itaú Unibanco desde 2007.\n' +
      '- OCA Blue: no la emite OCA S.A. sino OCA Dinero Electrónico S.A.\n' +
      'Reverificado el 22/9/2026: la cartilla OCA Blue en línea superpone dos versiones. Publicamos la cifra visible, que es la vigente.\n' +
      '- Portada renderizada: dice 15/09/2026 y "$120".\n' +
      '- Página 3: conserva "01/10/2025" y la capa vieja "$104".\n' +
      'La promo del 20% los viernes se reconfirmó ese día en oca.uy, con estas condiciones:\n' +
      '- Tope: $U 5.500.\n' +
      '- +5% app: con tope $U 500.\n' +
      '- 12 cuotas: sólo Mastercard.\n' +
      '- Mercado Pago: no incluido.\n' +
      '- Vigencia: 1/6/2026–31/5/2027.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Cartilla Mastercard vigente desde el 01/09/2026 (costo trimestral, adicionales, exterior, TEA 64% / mora 75%), "Tasas vigentes" del 15/09/2026 (Visa, TEA 63% / mora 72%), cartilla OCA Blue vigente desde el 15/09/2026 (1 Metro cada $U 120), preguntas frecuentes del Metraje (2.000 Metros por el costo trimestral) y página de la promo de los viernes.',
    scores: {
      acumulacion: 30,
      canje: 60,
      descuentos: 86,
      costo: 62,
      flexibilidad: 62,
      cobertura: 55,
    },
    rationale:
      'La corrección más grande de la revisión del 17/8/2026 sigue vigente: el Metro vale $U 0,20 en vales de combustible, no los $U37 con que lo valuaba el ranking.\n' +
      'De dónde sale cada valor:\n' +
      '- $U37: es el "Valor del metro" del tarifario, una referencia tarifaria y no el valor de canje.\n' +
      '- $U 0,20: es lo que dan las tres relaciones de vales de combustible que publica el propio Metraje ($U500 por 2.500 Metros y equivalentes).\n' +
      'Así quedan los puntajes:\n' +
      '- Acumulación: se queda en 30, porque el retorno real es ~0,17% con la única tasa publicada (OCA Blue, 1 Metro cada $U120 desde el 15/09/2026, antes $U104).\n' +
      '- Canje: sube de 58 a 60 el 22/9/2026 porque el Metraje publica uno mejor que los vales: 2.000 Metros pagan el costo trimestral de la tarjeta (UI 130), o sea $U 0,43 por Metro.\n' +
      '- Flexibilidad: en 62 porque los Metros no vencen y son transferibles entre las tarjetas del titular, mejor que casi todo el set.\n' +
      'La red de descuentos sigue siendo su verdadero producto.',
    verified: true,
  },
  {
    id: 'scotia-club-card-tienda-inglesa',
    name: 'Club Card (co-brand Tienda Inglesa)',
    shortName: 'Club Card Tienda Inglesa',
    issuer: 'Scotiabank Uruguay',
    issuerType: 'banco',
    networks: ['visa', 'mastercard', 'amex'],
    pointsProgramName: 'Club Card (Tienda Inglesa), emitida por Scotiabank',
    earnRateNote:
      'Cada $ 900 en compras dentro de Tienda Inglesa generás 15 puntos, que se duplican a 30 pagando con Club Card ("puntos dobles"); 1 punto = $ 1 dentro de Tienda Inglesa (retorno efectivo ~3,33%).',
    pointValueNote:
      'Pagando con tarjeta Club Card de Scotiabank en Tienda Inglesa sumás 30 Puntos cada $U 900 (~3,33% de retorno), y cada punto vale $U 1 DENTRO de Tienda Inglesa.\n' +
      'Esto dice cada fuente:\n' +
      '- Scotiabank: publica que "cada punto generado vale por $1 en compras dentro de Tienda Inglesa" y que todas las compras en la cadena generan puntos dobles todos los días.\n' +
      '- Bases de Tienda Inglesa: vigentes desde el 1/1/2026, precisan la mecánica: base de 15 Puntos cada $U 900 y el doble con la Club Card.\n' +
      'Precisión importante: es el punto del programa de Tienda Inglesa, no es la bolsa genérica de Scotia Puntos.',
    redemptionNote:
      'El canje se rige por las bases del Programa Puntos de Tienda Inglesa vigentes desde el 1/1/2026: mínimo 150 Puntos, canjeables total o parcialmente por cualquier producto excepto cigarros y servicios, en los locales del grupo. No es un catálogo cerrado ni una bolsa Scotia Puntos: se descuenta contra la compra del súper.',
    discountNote:
      'El beneficio central es la acumulación acelerada (puntos dobles) dentro de Tienda Inglesa.\n' +
      'Recorte del año: desde el 01/01/2026 las compras fuera de Tienda Inglesa con Club Card ya no acumulan puntos, así que el beneficio quedó encerrado en la cadena.\n' +
      'Al 22/9/2026, la página de Scotiabank tenía vigente la promo "Save the Week":\n' +
      '- Ahorro: 10% en toda la tienda de lunes a viernes.\n' +
      '- Tarjetas: Club Card Visa Infinite, Visa Platinum, Amex Gold y Débito Premium.\n' +
      '- Límite: no acumulable con otras promociones.',
    feeNote:
      'Scotiabank publica que la tarjeta es gratis el primer año. El costo a partir del segundo año no está publicado en la web (ni en la ficha de Club Card ni en la de Club Card American Express): hay que pedir el tarifario.',
    pros: [
      'Puntos dobles en Tienda Inglesa todos los días para clientes fieles a esa cadena (~3,33% de retorno).',
      'El punto vale $U 1 y se descuenta contra la compra del súper, sin catálogo intermedio.',
      'Disponible en Visa (Infinite, Platinum e Internacional), Mastercard Internacional y American Express Internacional.',
      'Gratis el primer año.',
    ],
    cons: [
      'Beneficio muy concentrado en un solo retailer (Tienda Inglesa).',
      'Desde el 01/01/2026 las compras fuera de Tienda Inglesa no acumulan puntos.',
      'El costo anual a partir del segundo año no está publicado; el primero es gratis.',
      'Poco atractivo si no comprás regularmente en Tienda Inglesa.',
    ],
    bestFor:
      'Clientes de Scotiabank que hacen buena parte de sus compras de supermercado en Tienda Inglesa y quieren maximizar la acumulación en esa cadena.',
    note:
      'Con documento uruguayo los puntos vencen a los 6 meses, renovables con cada acumulación; con documento extranjero, 24 meses sin renovación.\n' +
      '- Fuente del vencimiento: la página de Scotiabank dice sólo "¿Los puntos vencen? Sí, cada 6 meses"; la distinción por documento está en las bases de Tienda Inglesa.\n' +
      '- Compras fuera de Tienda Inglesa: no acumulan puntos desde el 01/01/2026.\n' +
      '- Costo: gratis el primer año; desde el 2º año no publicado (reverificado el 22/9/2026, sigue sin publicarse).',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Página Club Card de Scotiabank (15 puntos cada $ 900, dobles, 1 punto = $ 1, sin acumulación fuera de Tienda Inglesa desde el 01/01/26, gratis el primer año, Save the Week) y bases del Programa Puntos de Tienda Inglesa. El costo del segundo año sigue sin publicarse.',
    scores: {
      acumulacion: 78,
      canje: 70,
      descuentos: 52,
      costo: 55,
      flexibilidad: 58,
      cobertura: 55,
    },
    rationale:
      'Ventaja concreta y ahora confirmada en fuente oficial: 15 Puntos cada $U900 en Tienda Inglesa que se duplican a 30 pagando con Club Card (~3,33% de retorno), con el punto valiendo $U1 dentro de la cadena y descontándose directo de la compra.\n' +
      'Sube acumulación y canje respecto de la revisión anterior, que castigaba con "la mecánica exacta del doble no está publicada" cuando ya lo está.\n' +
      'Baja por tres motivos:\n' +
      '- Corte del 01/01/2026: fuera de Tienda Inglesa no acumula.\n' +
      '- Concentración: en un solo retailer.\n' +
      '- Costo del segundo año: sigue sin publicarse.',
    verified: true,
  },
  {
    id: 'pronto-visa',
    name: 'Pronto! — Tarjeta Visa Pronto+ (puntos + beneficios)',
    shortName: 'Pronto! Visa Pronto+',
    issuer: 'Pronto! (Scotiabank Uruguay)',
    issuerType: 'emisor_no_bancario',
    networks: ['visa'],
    pointsProgramName: 'Pronto Premios (con Alerta de Compra Gratis de Visa como beneficio aparte)',
    earnRateNote:
      'Tasa confirmada en el sitio oficial de Pronto!: 1 punto cada $ 30 de compra, con 1.000 puntos de bienvenida al solicitar la Pronto+. El programa se llama Pronto Premios y tiene sitio propio (prontopremios.com.uy).',
    pointValueNote:
      'La equivalencia del punto en pesos no se publica, y tampoco el vencimiento de los puntos: sabés cuántos puntos ganás, no cuánto valen. El atractivo principal sigue siendo la red de descuentos.',
    redemptionNote:
      'El catálogo es público: en prontopremios.com.uy los puntos se canjean por electrodomésticos, hogar, moda, artículos infantiles, entretenimiento y tecnología, más vales de recarga de celular y de Mercado Libre. Aparte del programa, la "Alerta de Compra Gratis" de Visa puede bonificar una compra.',
    discountNote:
      "Red de descuentos muy amplia: p. ej. 25% McDonald's, 50% Grido, 50% cines, 25% Colonia Express; hasta 35% hospedajes, hasta 50% gastronomía, hasta 60% entretenimiento; 15% fijo en confiterías, jugueterías y pizzerías del país.",
    feeNote:
      'El "primer año gratis" NO es general: depende de la cartera que te asignen.\n' +
      'Los costos están publicados en los términos y condiciones oficiales (vigencia setiembre 2026, mismo cuadro de cargos que la versión de agosto). El cargo anual, según la cartera:\n' +
      '- Cartera 259: $ 1.308 + IVA ya desde el primer año.\n' +
      '- Cartera 52: $ 3.468 + IVA.\n' +
      '- Carteras 299 y 312: $ 5.148 + IVA.\n' +
      '- Cartera 313: $ 0 el primer año y $ 1.308 + IVA después.\n' +
      '- Cartera 201: $ 0 el primer año y $ 2.970 + IVA después.\n' +
      'Otros cargos:\n' +
      '- Adicional: entre $ 594 y $ 1.485 + IVA al año.\n' +
      '- Envío de estado de cuenta: 10 UI + IVA por mes.\n' +
      '- Denuncia y reposición: 90 UI + IVA.\n' +
      'La financiación, ahora publicada en los mismos términos:\n' +
      '- TEA máxima de financiación: 63,56% + IVA.\n' +
      '- Retiros de efectivo: 63,56% + IVA.\n' +
      '- Mora: 73,82% + IVA.\n' +
      '- Multa por impago: el menor entre el 50% del impago y 50 UI + IVA.\n' +
      '- Gestión de cobranza: 10 UI + IVA por aviso con tope de 50 UI + IVA por año.\n' +
      'La comisión del 3% por compra internacional existe: lo que Pronto! ofrece es bonificarla, y solo en su lista de "servicios favoritos" (compras, reservas o suscripciones adheridas), no en todo consumo en el exterior.',
    pros: [
      'Red de descuentos muy fuerte y variada (comida rápida, cines, viajes)',
      // Hasta el 30/11/2026 decía "se solicita solo con cédula, sin recibo de sueldo". En la página
      // de Pronto! el "solo con tu cédula" es de los PRÉSTAMOS; la tarjeta dice "sujeto a
      // aprobación crediticia" y no lista requisitos (pronto.com.uy/solicita-tu-tarjeta).
      'La solicitud online arranca sólo con la cédula y no pide cuenta bancaria (la aprobación es crediticia y Pronto! no publica qué ingresos exige)',
      'Tasa publicada y de las más densas del mercado: 1 punto cada $ 30, más 1.000 puntos de bienvenida',
      'Catálogo de canje público (electrodomésticos, tecnología, vales de Mercado Libre y recarga de celular)',
      'Bonificación del 3% de comisión internacional en los "servicios favoritos" adheridos',
    ],
    cons: [
      'No se publica ni la equivalencia del punto en pesos ni el vencimiento de los puntos',
      'El "primer año gratis" depende de la cartera: hay carteras que pagan $ 1.308 + IVA desde el año uno y otras $ 5.148 + IVA',
      'La bonificación del 3% internacional aplica solo a los servicios adheridos, no a toda compra en el exterior',
      'Financiación cara: TEA máxima 63,56% + IVA y mora 73,82% + IVA (términos con vigencia setiembre 2026), en la zona de OCA y lejos del 27,30% + IVA de ANDA',
    ],
    bestFor:
      'Personas sin cuenta bancaria o sin historial crediticio (jóvenes, primer plástico) que quieren descuentos amplios de consumo cotidiano.',
    note:
      'Reverificado el 22/9/2026: el cuadro de cargos por cartera es idéntico al de agosto, los términos ahora dicen "Vigencia: setiembre 2026" y agregan la TEA máxima.\n' +
      'La tasa (1 punto cada $ 30) y los 1.000 puntos de bienvenida no están en los términos sino en la página de la Visa Pronto+ Premium del propio emisor. Nada sale de comparadores comerciales.\n' +
      'Existe además ese nivel superior, Visa Pronto+ Premium, que acumula igual y suma el 3% de ahorro en servicios favoritos y beneficios en el exterior, pero no publica costo ni requisitos.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Términos y condiciones de tarjeta de Pronto! con vigencia setiembre 2026 (cargos por cartera sin cambio, TEA máxima 63,56%, mora 73,82%) y página de la Visa Pronto+ Premium (1 punto cada $ 30, 1.000 puntos de bienvenida).',
    scores: {
      acumulacion: 58,
      canje: 58,
      descuentos: 85,
      costo: 58,
      flexibilidad: 50,
      cobertura: 48,
    },
    rationale:
      "Red de descuentos muy amplia y agresiva (25% McDonald's, 50% Grido/cines, hasta 50% gastronomía, hasta 60% entretenimiento).\n" +
      'Qué cambia respecto de la revisión anterior y qué sigue pendiente:\n' +
      '- Suben acumulación y canje: desapareció el motivo del castigo, porque la tasa de 1 punto cada $ 30 y el catálogo ya están publicados por el emisor, no en comparadores.\n' +
      '- Baja costo de 68 a 58: al aparecer el tarifario, el primer año gratis no es universal y hay carteras que pagan hasta $ 5.148 + IVA al año.\n' +
      '- Valor del punto: sigue sin publicarse cuánto vale en pesos.',
    verified: true,
  },
  {
    id: 'mas-grupo-disco-sumaclub',
    name: 'Programa Más (Grupo Disco–Devoto–Géant–Fresh Market) + tarjeta Hipermás Santander',
    shortName: 'Programa Más + Hipermás Santander',
    issuer:
      'Grupo Disco (Devoto, Disco, Géant, Fresh Market); programa de puntos gestionado con Santander (tarjeta Hipermás)',
    issuerType: 'retail',
    networks: ['otro'],
    pointsProgramName: 'Programa Más (puntos del supermercado) / SumaClub (variante Santander)',
    earnRateNote:
      'Consumos DENTRO de Devoto/Disco/Devoto Express/Géant/Fresh Market: 2 puntos cada $ 420. Consumos FUERA de esas cadenas (con tarjeta Hipermás Santander): 1 punto cada $ 650.\n' +
      '- Fuente de las tasas: publicadas en la página oficial del producto en santander.com.uy.\n' +
      '- Medios de pago: se generan pagando con efectivo, débito, cheque, gift card o con las tarjetas de crédito Visa/Mastercard Hipermás Santander.\n' +
      'El reglamento del supermercado agrega matices:\n' +
      '- Valor del punto: los puntos se generan "en relación al monto de compra y el valor del punto vigente", o sea que el $ 420 no está fijado en el reglamento.\n' +
      '- Cambios: Supermercados Disco S.A. puede modificar ese valor publicándolo en sus sitios.\n' +
      '- Compras que no llegan al valor del punto: igual generan un punto, hasta 3 veces por día, por local y por socio.',
    pointValueNote:
      'Valor del punto no publicado como cifra fija; se materializa en el catálogo de regalos canjeable en los supermercados. No confirmado.',
    redemptionNote:
      'Canje de puntos por productos y servicios del catálogo de regalos de Disco, Devoto, Géant y Fresh Market; las redenciones se realizan en los locales del grupo.',
    discountNote:
      'Beneficios y descuentos del ecosistema del supermercado; la variante con tarjeta Hipermás Santander suma descuentos del banco (moda, cines, heladerías, gastronomía, +200 marcas) y primer año sin costo.',
    feeNote:
      'El programa Más de acumulación en el súper es gratuito (adhesión con documento). La tarjeta de crédito Hipermás Santander tiene primer año gratis y tarjetas adicionales sin costo; para los años siguientes la propia página del producto remite al manual de tarifas sin publicar la cifra, así que el costo posterior sigue sin ser público — pero eso ahora lo dice el banco, no es una inferencia nuestra.',
    pros: [
      'Acumulación clara y diferenciada (2 pts/$ 420 dentro, 1 pt/$ 650 fuera)',
      'Se acumula pagando en efectivo, débito, cheque, gift card o con las tarjetas de crédito Hipermás Santander, no solo con la tarjeta',
      'Catálogo de regalos canjeable directamente en el super',
      'La tarjeta Hipermás potencia la acumulación fuera del super y agrega descuentos del banco',
    ],
    cons: [
      'El máximo valor se logra comprando dentro del ecosistema Disco/Devoto/Géant',
      "La acumulación potenciada 'fuera del super' depende de la tarjeta Hipermás, que es producto de un banco (Santander), no de un emisor no bancario",
      'Valor monetario del punto no transparente',
    ],
    bestFor:
      'Clientes habituales de Disco/Devoto/Géant que quieren acumular puntos incluso pagando en efectivo/débito y canjear por productos del super.',
    note:
      'Tasas de 2 puntos cada $ 420 (dentro de las cadenas) y 1 punto cada $ 650 (fuera, con Hipermás Santander), publicadas en la página oficial del producto en santander.com.uy, no en prensa.\n' +
      'Sigue sin publicarse el valor monetario del punto: por eso la ficha queda sin verificar.\n' +
      'Aclaración sobre los nombres:\n' +
      '- SumaClub: "SumaClub" fue el viejo programa de puntos de Santander (los "billetes"), discontinuado y reemplazado por Soy Santander en 2021. Queda solo como alias histórico.\n' +
      '- Página oficial de la Hipermás: no lo menciona y llama al beneficio simplemente "Programa de fidelidad".\n' +
      '- Nombre correcto hoy: Programa Más del lado del supermercado y tarjeta Hipermás Santander del lado bancario.\n' +
      'El cambio de control del Grupo Disco (Grupo Calleja, enero 2024) no alteró marcas ni esquema de puntos.\n' +
      'Reverificado el 22/9/2026 en santander.com.uy/todas-las-tarjetas/hipermas: mismas tasas, primer año gratis, adicionales sin costo y "ver costo en manual de tarifas".',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Ficha de la tarjeta Hipermás en santander.com.uy (2 puntos cada $ 420 dentro, 1 cada $ 650 fuera, primer año gratis, adicionales sin costo). El valor del punto y el costo del segundo año siguen sin publicarse.',
    scores: {
      acumulacion: 45,
      canje: 50,
      descuentos: 65,
      costo: 75,
      flexibilidad: 52,
      cobertura: 58,
    },
    rationale:
      'Tasas de acumulación conocidas (2 pt/$ 420 dentro de las cadenas, 1 pt/$ 650 fuera con Hipermas Santander) y adhesión gratuita al programa de super. Baja porque el valor del punto no se publica como cifra fija, el canje se realiza solo en los locales del grupo y el diferencial fuera del super depende de un producto bancario con costos propios.',
    verified: false,
  },
  {
    id: 'creditel-credipuntos',
    name: 'Creditel — Credipuntos',
    shortName: 'Creditel Credipuntos',
    issuer: 'Creditel S.A. (Grupo Santander)',
    issuerType: 'emisor_no_bancario',
    networks: ['mastercard'],
    pointsProgramName: 'Credipuntos',
    earnRateNote:
      'Cada $ 25 en compras con la tarjeta Mastercard Creditel genera 1 Credipunto (según comunicación oficial de Creditel). Tasa confirmada para pesos; equivalencia para consumos en dólares no confirmada aquí.',
    pointValueNote:
      'Valor monetario por Credipunto (equivalencia $ del punto en canje) NO publicado claramente; con acumulación de $ 25 = 1 punto, el retorno efectivo depende del catálogo. No confirmado.',
    redemptionNote:
      'Canje por productos del catálogo desde la app o la web, con envío a domicilio. El canje por SMS enviando CANJE al 4242 y la marca "ShopCreditel" figuraban en comunicaciones de Creditel de 2021-2023 pero ya no aparecen en el sitio oficial: tomarlos como canal histórico, no confirmado hoy.',
    discountNote:
      'Fuerte foco en descuentos: hasta 20% de descuento todos los días en distintos rubros y promociones/cuotas sin recargo. Primer año de tarjeta internacional bonificado según campaña.',
    feeNote:
      'Costo de emisión/mantenimiento no confirmado en las fuentes consultadas; frecuentes promos de bonificación el primer año.',
    pros: [
      'Regla de acumulación clara y simple ($ 25 = 1 Credipunto)',
      'Canje online desde la app o la web, con envío a domicilio',
      'Descuentos diarios de hasta 20% competitivos',
      'Respaldo de Grupo Santander',
    ],
    cons: [
      'El valor real del punto en el canje no es transparente: la propia página tiene un acordeón titulado "¿Cuál es su valor?" cuya respuesta no llega a servirse',
      'Es el único emisor de su segmento que no publica cartilla ni tarifario descargable, pese a que la normativa BCU exige cartilla',
      'El programa está más orientado a descuentos que a la acumulación como generador de valor',
    ],
    bestFor:
      'Usuario que prioriza descuentos diarios inmediatos y una mecánica de puntos simple, sin depender de un banco.',
    note:
      'Acumulación $ 25 = 1 Credipunto confirmada en el sitio oficial. Sigue sin publicarse el valor monetario del Credipunto y el costo de la tarjeta.\n' +
      '- Documentación: esa sección del sitio no expone PDFs.\n' +
      '- Valor del Credipunto: la respuesta del acordeón "¿Cuál es su valor?" se carga por JavaScript desde el back-office y no se sirve.\n' +
      '- TEA en pesos: el ~101,9% que dan los comparadores de plaza es fuente secundaria sin respaldo del emisor, así que no se publica.\n' +
      '- Reverificado el 17/8/2026 y de nuevo el 22/9/2026: "Cada $25 en compras con tu tarjeta Mastercard generás un Credipunto", adicionales sin costo, y la sección Documentación sigue sin PDFs.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Página creditel.com.uy/tarjeta ($ 25 = 1 Credipunto, tarjeta Mastercard, adicionales sin costo). Valor del punto y costo anual siguen sin publicarse.',
    scores: {
      acumulacion: 45,
      canje: 50,
      descuentos: 75,
      costo: 58,
      flexibilidad: 52,
      cobertura: 55,
    },
    rationale:
      'Buen foco en descuentos (hasta 20% todos los días, cuotas sin recargo) y tasa de acumulación comunicada ($ 25 = 1 Credipunto). Se puntúa conservador porque la equivalencia monetaria del Credipunto no está publicada (el retorno efectivo depende del catálogo ShopCreditel), la acumulación en dólares no está confirmada y el costo de mantenimiento no aparece en las fuentes.',
    verified: false,
  },
  {
    id: 'passcard-puntos-pass',
    name: 'PassCard — Puntos Pass',
    shortName: 'PassCard Puntos Pass',
    issuer: 'Pass Card S.A.',
    issuerType: 'emisor_no_bancario',
    networks: ['otro'],
    pointsProgramName: 'Puntos Pass',
    earnRateNote:
      '1 Punto Pass por cada $ 100 de consumo con la tarjeta; al canjear, 1 punto = $ 1 del valor del producto. Ambas cifras están en las bases oficiales de la Tienda Passcard: es de los programas más transparentes del segmento no bancario.',
    pointValueNote: '1 punto = $ 1 (canje en la Tienda Passcard)',
    redemptionNote:
      'Canje por productos en la Tienda Passcard, con 1 punto = $ 1 del valor del producto y un tope del 50% de ese valor.\n' +
      'Hay que contar con disponible en la tarjeta Passcard por al menos la otra mitad, que se abona únicamente con Passcard.\n' +
      'Condiciones de los puntos:\n' +
      '- Vencimiento: a los 12 meses corridos desde su acreditación.\n' +
      '- Transferencia: no son transferibles a otra persona ni a otra cuenta.\n' +
      '- Efectivo: no se canjean por efectivo.\n' +
      '- Adicionales: no pueden canjear, aunque el titular sí acumula por los consumos de sus adicionales.',
    discountNote:
      'Descuentos diarios por rubro: de lunes a viernes, en todos los casos 25% con Passcard Clásica y Like y 30% con Passcard Black y Experta, con tope de reintegro de $U 400 por cierre.\n' +
      'Los rubros de lunes a viernes son:\n' +
      '- Lunes: librerías.\n' +
      '- Martes: peluquerías.\n' +
      '- Miércoles: gastronomía.\n' +
      '- Jueves: transporte de pasajeros.\n' +
      '- Viernes: cine, teatros y red ticket (excluida la categoría Deportes).\n' +
      'Sábados heladerías 50% con tope $U 400 y domingos telepeaje 50% con tope $U 200.\n' +
      'Las bases están vigentes desde el 31 de enero de 2026 y son válidas hasta diciembre de 2027.\n' +
      'Cuatro versiones: Clásica, Like (18–29, estudiantes), Black y Experta (60+).',
    feeNote:
      'Primer año sin costo. Después, el costo es de $U 133,75 + IVA con periodicidad MENSUAL y carácter obligatorio (≈ $U 163,2 por mes con IVA, ≈ $U 1.958 al año).\n' +
      'Sobre ese costo:\n' +
      '- Fuente: lo fija como "Costo anual Grupo de Afinidad" la cartilla oficial de Pass Card S.A. (FC 02 Revisión 30, la versión servida el 22/9/2026; no imprime fecha de vigencia).\n' +
      '- Aumento: es un 70% más que los $U 78,58 + IVA de la cartilla que leímos el 17/8/2026.\n' +
      '- Tarjetas adicionales: sin costo.\n' +
      'Otros cargos obligatorios:\n' +
      '- Seguro antifraudes: $U 39 + IVA por mes.\n' +
      '- Seguro sobre saldo: 2,5 por mil mensual.\n' +
      '- Retiro en efectivo: $U 24 + IVA por retiro.\n' +
      '- Pago de servicios en redes de cobranza: $U 24 + IVA por transacción.\n' +
      '- Atraso de más de 30 días: cargo por gestión de 10 UI + IVA.\n' +
      '- Desconocimiento de cargo: $U 18,03 + IVA.\n' +
      'El envío del estado de cuenta (10 UI) es opcional.\n' +
      'Financiación: 107% TEA y mora 125% TEA (la cartilla anterior decía 113% y 128%).',
    pros: [
      'Descuentos diarios muy marcados (25%-30% de lunes a viernes, 50% sábados y domingos)',
      'Tasa y valor del punto publicados en las bases: 1 punto cada $ 100 y 1 punto = $ 1',
      'Se obtiene y opera vía Redpagos, sin necesidad de cuenta bancaria',
      'Primer año sin cargo y adicionales gratis',
      'Versiones segmentadas (jóvenes/estudiantes, Black y 60+)',
    ],
    cons: [
      'Los puntos vencen a los 12 meses corridos desde que se acreditan',
      'El canje topea al 50% del valor del producto: la otra mitad se paga sí o sí con la propia Passcard',
      'Financiación de 107% TEA (mora 125%), la más cara del segmento: contra 27,30% + IVA de ANDA y 63-64% de OCA',
      'Desde el segundo año el mantenimiento es de $U 133,75 + IVA MENSUAL (≈ $U 1.958 al año con IVA), más un seguro antifraudes obligatorio de $U 39 + IVA por mes',
      'Los puntos no son transferibles y los adicionales no pueden canjear',
    ],
    bestFor:
      'Quien quiere descuentos diarios agresivos por rubro (gastronomía, cines, heladerías, telepeaje) sin depender de un banco, y opera por Redpagos.',
    note:
      'Tope de canje: hasta el 50% del valor del producto; la otra mitad se abona con la propia tarjeta Passcard.\n' +
      'Las bases exigen además:\n' +
      '- Haber generado "puntos suficientes o mínimos" en la cuenta TiendaPass.\n' +
      '- Tener la tarjeta activa.\n' +
      '- Estar al día.\n' +
      'El programa es gratuito (no paga suscripción) y la adhesión es automática al aceptar la tarjeta.\n' +
      'Correcciones y verificación de esta ficha:\n' +
      '- Tope de canje: la revisión anterior decía 80% en un campo y 50% en otro (el correcto es 50%).\n' +
      '- Supermercados Líder / Grupo Ta-Ta: se retiró el vínculo que la revisión anterior atribuía a Passcard, porque no aparece en ninguna fuente del emisor (ni en las bases, ni en la home, ni en la cartilla).\n' +
      '- Reverificado el 22/9/2026: la cartilla servida ese día (FC 02 Revisión 30) cambió el costo mensual, las tasas y el seguro sobre saldo respecto de la que leímos el 17/8/2026.\n' +
      '- Fecha del cambio: no podemos fecharlo, porque esa cartilla no trae fecha de vigencia impresa; sólo consta que es la versión en línea.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Cartilla de tarjeta de crédito de Pass Card S.A. (FC 02 Rev. 30, sin fecha de vigencia impresa): $U 133,75 + IVA mensual desde el 2º año, 107% TEA, mora 125%, seguro sobre saldo 2,5 por mil, seguro antifraudes $U 39 + IVA. Las bases de la Tienda Passcard (1 punto cada $ 100, 1 punto = $ 1) siguen fechadas el 17/8/2026.',
    scores: {
      acumulacion: 55,
      canje: 48,
      descuentos: 80,
      costo: 48,
      flexibilidad: 38,
      cobertura: 48,
    },
    rationale:
      'Descuentos diarios fuertes y ahora bien documentados (25%-30% de lunes a viernes según versión, 50% sábados y domingos, todos con tope de $U400 por cierre).\n' +
      'Así cambian los puntajes:\n' +
      '- Acumulación: sube porque el contra de "tasa y valor no transparentes" era falso: las bases publican 1 punto cada $ 100 y 1 punto = $ 1.\n' +
      '- Costo y flexibilidad: bajan (68 a 52 y 45 a 38) al aparecer la cartilla oficial: el mantenimiento es mensual desde el segundo año y los puntos vencen a los 12 meses, no son transferibles y los adicionales no pueden canjear.\n' +
      '- Costo, otra vez: baja de 52 a 48 el 22/9/2026: la cartilla en línea subió el mantenimiento mensual de $U 78,58 a $U 133,75 + IVA (+70%) y agregó un seguro antifraudes obligatorio de $U 39 + IVA por mes.\n' +
      'La baja de la TEA de 113% a 107% no compensa esos aumentos.',
    verified: true,
  },
  {
    id: 'tarjeta-anda',
    name: 'ANDA — Tarjeta de crédito ANDA + Programa Dale + Prepaga DEANDA',
    shortName: 'Tarjeta ANDA',
    issuer: 'Asociación Nacional de Afiliados (ANDA)',
    issuerType: 'cooperativa',
    networks: ['visa', 'otro'],
    pointsProgramName: 'Dale (programa de fidelización con acumulación de puntos)',
    earnRateNote:
      'La tasa está publicada servicio por servicio: con la tarjeta de crédito, cada $U 40 gastados = 1 punto.\n' +
      'En los demás servicios, la tasa es:\n' +
      '- Préstamos: cada $U 125 solicitados = 1 punto.\n' +
      '- Retiros de efectivo: cada $U 125 retirados = 1 punto.\n' +
      '- Adelanto de pasividad: 4 puntos por adelanto.\n' +
      '- Comercios internos: turismo, farmacia, clínica médica y odontológica y otros, cada $U 40 = 1 punto.\n' +
      '- Garantías de alquiler: 1.000 puntos por año de contrato al momento de la firma o renovación, sólo para contratos desde el 01/01/2026.\n' +
      'Los puntos se acreditan diariamente, con un plazo máximo de 72 horas hábiles.',
    pointValueNote:
      'El valor monetario del punto Dale no se publica: ese es el dato que impide calcular un retorno real. Lo que sí está publicado: los puntos vencen a los 24 meses desde su generación y el canje se hace en andatienda.com.uy.',
    redemptionNote:
      "Canje de puntos por productos exclusivos, descuentos y beneficios en la tienda 'Dale' (andatienda.com.uy).",
    discountNote:
      "'Días de descuentos' por rubro para socios; convenios en educación, deporte, salud, hogar y recreación. Con la prepaga DEANDA se accede a los descuentos de IVA por ley.\n" +
      '- Descuentos de IVA con DEANDA: −2 puntos en comercios en general y −9 puntos en gastronomía hasta el 30/4/2027 (Decreto 235/026; DGI consultada el 23/10/2026), con 7,38% sobre el total para contribuyentes de IVA Mínimo.\n' +
      '- IMESI: también hay devolución en estaciones de la franja fronteriza.\n' +
      '- Cuotas: planes de 2 a 6 o hasta 12 sin recargo en comercios adheridos.\n' +
      'La Tarjeta ANDA VISA es internacional y tiene estas condiciones:\n' +
      '- Costo anual: no tiene.\n' +
      '- Compra internacional y retiro de efectivo en el exterior: sin comisión.\n' +
      '- Tipo de cambio: preferencial, definido por ANDA.\n' +
      '- Aceptación: en toda la red VISA (más de 45.000 comercios en el país).\n' +
      'La tarjeta ANDA vieja sigue funcionando hasta el recambio.',
    feeNote:
      'La tarjeta no tiene costo anual (ni la ANDA ni la ANDA VISA) y los adicionales son sin cargo. Lo que sí se paga es la cuota social.\n' +
      'Los montos de la cuota social son:\n' +
      '- Socio Integral: $U 831.\n' +
      '- Socio suscriptor: 50 UI (≈ $U 332 con la UI del 22/9/2026) en las categorías turismo y financiero.\n' +
      '- Servicio fúnebre: $U 132 con IVA.\n' +
      'Sobre la financiación, los préstamos y el acceso a la tarjeta:\n' +
      '- Financiación de compras: T.E.A. 27,30% + IVA según la ficha oficial leída el 22/9/2026 (la revisión del 17/8/2026 publicaba 27,40%), la más baja del segmento no bancario por amplio margen.\n' +
      '- Retiros de préstamos: en Abitab, Redpagos, cajeros Banred y sucursales ANDA.\n' +
      '- Clearing de Informes: se puede acceder a la tarjeta estando en él (según antecedentes, eventualmente con garantía).\n' +
      '- Pago: se hace por retención de haberes.',
    pros: [
      'Tarjeta sin costo anual (ANDA y ANDA VISA) y adicionales sin cargo',
      'La financiación más barata del segmento no bancario: 27,30% + IVA, contra 63-64% de OCA, 63,56% de Pronto! y 107% de Passcard',
      'Tasa de acumulación publicada servicio por servicio, y la más densa en puntos por peso del set ($U 40 = 1 punto)',
      'La ANDA VISA es internacional y no cobra comisión por compra ni por retiro en el exterior',
      'Modelo cooperativo con convenios sociales (educación, salud, deporte) además de la tarjeta',
      'Se puede acceder estando en el Clearing de Informes',
    ],
    cons: [
      'Exige ser socio (cuota social: $U 831 Socio Integral, 50 UI suscriptor) para acceder a los beneficios plenos',
      'ANDA no publica el valor monetario del punto Dale: sabés cuántos puntos ganás, no cuánto valen',
      'Los puntos Dale vencen a los 24 meses y el canje se limita a andatienda.com.uy',
      'El pago por retención de haberes ata la tarjeta al vínculo laboral o jubilatorio',
    ],
    bestFor:
      'Socios de ANDA que aprovechan convenios sociales, cuotas sin recargo y una tarjeta internacional sin costo anual ni comisión en el exterior.',
    note:
      'Reverificado el 22/9/2026 en el sitio oficial de ANDA. Lo único que sigue sin publicarse es el valor monetario del punto Dale, y la cuota social no se reverificó ese día.\n' +
      'Esto es lo que se reverificó:\n' +
      '- Programa Dale: tasa servicio por servicio (novedad: los 1.000 puntos por garantía de alquiler rigen para contratos desde el 01/01/2026).\n' +
      '- Vencimiento de los puntos: a 24 meses.\n' +
      '- Costo: tarjeta sin costo anual.\n' +
      '- T.E.A.: 27,30% + IVA (la ficha del 17/8/2026 decía 27,40%).\n' +
      '- ANDA VISA internacional: su existencia.\n' +
      'Corrección de la revisión de agosto, que decía:\n' +
      '- Que la tasa no estaba publicada.\n' +
      '- Que la TEA era 27,50% y "relativamente alta" (es la más baja del segmento).\n' +
      '- Que la aceptación era menor que Visa/Mastercard, cosa que la ANDA VISA desmiente.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Fichas de la Tarjeta ANDA y ANDA VISA (T.E.A. 27,30% + IVA, sin costo anual, adicionales sin cargo, sin comisión en el exterior) y página del programa Dale (tasas por servicio, garantías desde el 01/01/2026, 24 meses). El valor del punto y la cuota social siguen sin reverificarse.',
    scores: {
      acumulacion: 45,
      canje: 45,
      descuentos: 68,
      costo: 62,
      flexibilidad: 48,
      cobertura: 62,
    },
    rationale:
      'Tres correcciones al alza con fuente oficial: costo sube de 45 a 62, cobertura de 45 a 62 y acumulación de 35 a 45. El lastre sigue siendo la cuota social, no la tarjeta.\n' +
      'Los motivos de cada suba:\n' +
      '- Costo: la tarjeta no tiene costo anual, los adicionales son sin cargo y la TEA de 27,30% + IVA (ficha del 22/9/2026) es de lejos la más barata del segmento no bancario (OCA 63-64%, Passcard 107%).\n' +
      '- Cobertura: la ANDA VISA es internacional, con red VISA y sin comisión por compra ni retiro en el exterior.\n' +
      '- Acumulación: la tasa del programa Dale sí está publicada servicio por servicio ($U40 = 1 punto con la tarjeta).\n' +
      'Acumulación no sube más porque ANDA sigue sin publicar cuánto vale el punto: sin eso no se puede calcular un retorno real.',
    verified: false,
  },
  {
    id: 'cabal-uruguay',
    name: 'Cabal Uruguay — Tarjeta de crédito Cabal',
    shortName: 'Cabal Uruguay',
    issuer:
      'Cabal Uruguay; emitida por Bandes Uruguay, Credicompras, Crédito de la Casa, Crédito Valor (Grupo BBVA), Credi Yi, Edenred, Fastcred, Fucerep y Nativa',
    issuerType: 'emisor_no_bancario',
    networks: ['cabal'],
    pointsProgramName:
      'Sin programa de puntos masivo propio claramente publicado (foco en asistencias, descuentos y financiación; existen programas de fidelidad puntuales)',
    earnRateNote:
      'Cabal Uruguay NO comunica de forma clara un programa de acumulación de puntos por consumo tipo catálogo. Su propuesta se centra en asistencias, descuentos y cuotas sin recargo. Cualquier tasa de puntos NO está confirmada.',
    pointValueNote:
      'No aplica un valor de punto claro: el programa no es de puntos-catálogo sino de asistencias/descuentos. No confirmado.',
    redemptionNote:
      "No hay un catálogo de canje por puntos claramente publicado en Uruguay; el 'retorno' es vía asistencias, descuentos y financiación (no vía redención de puntos).",
    discountNote:
      'Cabal publica promos vigentes en cine, supermercados, hogar y telepeaje. Su beneficio más fuerte es el cine, con 50% de descuento.\n' +
      '- Macromercado: 10% los miércoles, con vigencia hasta el 31/12/2026.\n' +
      '- Ta-Ta: 2 y 3 cuotas sin recargo en comestibles y limpieza.\n' +
      '- Sodimac y Divino: hasta 24 cuotas sin recargo en pesos.\n' +
      '- Tienda Inglesa: cuotas sin recargo en cualquier local.\n' +
      '- El Dorado: hasta 3 cuotas en alimentos.\n' +
      '- Telepeaje: $ 45 de descuento.\n' +
      'Aparte, hay 40% en medicamentos con receta y un paquete de asistencias (viajero, auxilio mecánico auto/moto, hogar, mascotas, tarjeta blindada).\n' +
      'Las asistencias tienen condiciones importantes:\n' +
      '- Servicio contratado: cada asistencia es "válida sólo para tarjetas con el servicio contratado".\n' +
      '- Consumos previos: para usarlas hay que registrar consumos facturados en el estado de cuenta del mes anterior.\n' +
      '- Asistencia al viajero: además tiene costo mensual, bonificada solo en las tarjetas de Bandes y Crédito de Valor.\n' +
      'Hay más de 30.000 comercios adheridos en Uruguay y 3.000.000 en la región.',
    feeNote:
      'Costo de emisión/mantenimiento no confirmado: ni cabal.com.uy ni la página de Cabal en Bandes publican tarifario (Bandes remite a FonoBandes 1716). Adicionales sin cargo para familiares (cónyuge, padres, hijos 16+).',
    pros: [
      'Paquete de asistencias amplio (viajero, auxilio mecánico, hogar, mascotas), aunque hay que contratarlas',
      '50% de descuento en cine y 40% en medicamentos con receta',
      'Cuotas sin recargo en cadenas grandes (hasta 24 en Sodimac y Divino)',
      'Red de comercios regional muy amplia (Cono Sur); adicionales sin cargo',
    ],
    cons: [
      'No ofrece un programa de puntos/canje por catálogo claro en Uruguay',
      'Las asistencias no vienen incluidas por defecto: son un servicio contratado y exigen consumos facturados el mes anterior',
      'No publica tarifario: el costo de emisión y mantenimiento hay que preguntarlo',
      'El retorno depende de usar las asistencias/descuentos, no de acumular',
    ],
    bestFor:
      'Usuario que valora asistencias y financiación en cuotas sin recargo por encima de acumular puntos, y que ya opera con alguno de sus emisores.',
    note:
      'Corrección de la revisión anterior: Cabal en Uruguay no se emite solo vía cooperativas de ahorro y crédito. El origen de la marca es cooperativo, la emisión local es mixta.\n' +
      'Su lista oficial de emisores son nueve entidades, en su mayoría administradoras de crédito: Bandes Uruguay (banco), Credicompras, Crédito de la Casa, Crédito Valor (Grupo BBVA), Credi Yi, Edenred, Fastcred, Fucerep y Nativa.\n' +
      'Resultado de la ronda del 22/9/2026:\n' +
      '- Promo de Macromercado: se reconfirmó en cabal.com.uy (10% los miércoles, hasta el 31/12/26, tope por cuenta según emisor).\n' +
      '- Lista de emisores: NO pudo reverificarse ese día porque cabal.com.uy/emisores la muestra sólo como imagen, sin nombres en texto, así que queda con la verificación del 17/8/2026.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Sólo la promo de Macromercado (página oficial, vigencia hasta el 31/12/26). La lista de nueve emisores y el resto de la ficha quedan con la verificación del 17/8/2026; el tarifario sigue sin publicarse.',
    scores: {
      acumulacion: 20,
      canje: 25,
      descuentos: 78,
      costo: 55,
      flexibilidad: 45,
      cobertura: 50,
    },
    rationale:
      'Propuesta valiosa en asistencias (viajero, auxilio mecánico, hogar, mascotas), 40% en medicamentos, cuotas sin recargo y red muy amplia (30.000 comercios locales, 3.000.000 regionales). Puntúa muy bajo en acumulación y canje porque no comunica un programa de puntos-catálogo: el retorno es vía descuentos/financiación, no por redención de puntos.',
    verified: false,
  },
  {
    id: 'tarjeta-lider',
    name: 'Tarjeta Líder / Italmundo (Platino, Oro y Plata)',
    shortName: 'Líder / Italmundo',
    issuer: 'Italmundo (sello Líder para la variante nacional; Mastercard para la internacional)',
    issuerType: 'emisor_no_bancario',
    networks: ['mastercard'],
    pointsProgramName:
      'Sin programa de puntos-catálogo destacado (propuesta centrada en accesibilidad, descuentos y cuotas)',
    earnRateNote:
      'No se identifica un programa de acumulación de puntos propio claramente publicado. La propuesta gira en torno a accesibilidad (requisitos flexibles), descuentos y financiación. Cualquier tasa de puntos NO está confirmada.',
    pointValueNote:
      'No aplica un valor de punto (sin programa de puntos-catálogo claro). No confirmado.',
    redemptionNote:
      'No hay catálogo de canje por puntos claramente publicado; el beneficio es vía descuentos/promos y cuotas sin recargo en comercios adheridos.',
    discountNote:
      'Italmundo sí publica descuentos concretos y fuertes, escalonados por nivel.\n' +
      '- Platino: 30% en supermercados, 25% en combustible y 20% en débitos automáticos el primer mes, más hasta 6 cuotas sin interés en Mercado Libre.\n' +
      '- Oro: 20% / 20% / 20% y hasta 6 cuotas en Mercado Libre.\n' +
      '- Plata: 15% / 15% / 20% y hasta 3 cuotas.\n' +
      'Los tres niveles permiten hasta 4 adicionales sin costo extra. La cobertura cambia según la tarjeta:\n' +
      '- Platino y Oro: son "Tarjeta Internacional".\n' +
      '- Plata: es "Tarjeta Nacional de sello Líder" (todo el país, donde veas el sello Líder o la marca Italmundo).\n' +
      '- Variante Mastercard: da la cobertura internacional, incluidas las compras online.',
    feeNote:
      'El costo anual sigue sin confirmarse, porque Italmundo no publica tarifario.\n' +
      'Lo que sí publica:\n' +
      '- Compras en el exterior: tienen un cargo administrativo de 3% más IVA sobre el importe.\n' +
      '- Tarjeta Plata: exige un "pago de activación" por única vez que funciona como garantía para emitirla (el monto no se publica).\n' +
      '- Vigencia: 3 años, con renovación automática.\n' +
      '- Adicionales: se permiten hasta 4 sin cargo, sin plazo declarado.',
    pros: [
      'Requisitos de acceso flexibles: buena opción para primer plástico o sin historial',
      'Descuentos publicados y altos, escalonados por nivel: hasta 30% en supermercados y 25% en combustible en la Platino',
      'Hasta 4 adicionales sin costo extra en los tres niveles',
      'Tres niveles (Platino, Oro y Plata) con la opción Mastercard para el exterior',
    ],
    cons: [
      'Sin programa de puntos/canje destacado: el valor está en descuentos y financiación, no en acumular',
      'La variante Líder es de cobertura nacional únicamente: para comprar afuera o en línea hay que ir a la Mastercard',
      'Las compras en el exterior pagan 3% + IVA de cargo administrativo',
      'La tarjeta Plata exige un pago de activación en garantía cuyo monto no se publica, y no hay tarifario público',
    ],
    bestFor:
      'Personas que buscan un primer plástico de acceso flexible y descuentos altos en supermercado y combustible, priorizando aprobación por sobre un programa de puntos.',
    note:
      'Corrección de la revisión anterior: se retiraron ACAC como coemisor y First Data como red. El costo anual sigue sin publicarse.\n' +
      '- ACAC: la única fuente que la respaldaba es un artículo de prensa de 2011 que ni siquiera la nombra (decía que el segundo emisor "sería un banco").\n' +
      '- First Data: se fusionó con Fiserv en 2019 y no aparece en el sitio de Italmundo.\n' +
      'Descuentos, niveles, cobertura, cargo del 3% en el exterior, pago de activación y vigencia de 3 años salen del sitio oficial de Italmundo (17/8/2026, reconfirmados el 22/9/2026).\n' +
      'Detalle de lo reconfirmado:\n' +
      '- Descuentos: 30/25/20, 20/20/20 y 15/15/20.\n' +
      '- Cuotas en Mercado Libre: 6/6/3.\n' +
      '- Plata: con pago de activación.\n' +
      '- Adicionales: 4 gratis.',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Página italmundo.com.uy/tarjetas (descuentos por nivel, cuotas en Mercado Libre, tipo de tarjeta por nivel, adicionales). Sin tarifario: el costo anual sigue sin publicarse.',
    scores: {
      acumulacion: 18,
      canje: 25,
      descuentos: 68,
      costo: 55,
      flexibilidad: 45,
      cobertura: 35,
    },
    rationale:
      'Dos correcciones en direcciones opuestas: Descuentos sube de 50 a 68 y Cobertura baja de 45 a 35.\n' +
      '- Descuentos: el emisor publica 30% en supermercados, 25% en combustible y cuotas sin interés en Mercado Libre, escalonados por nivel, así que el contra de "menor red de descuentos" no se sostenía.\n' +
      '- Cobertura: la tarjeta Lider es solo nacional; la internacional es la variante Mastercard, y además paga 3% + IVA de cargo en el exterior.\n' +
      '- Costo: baja levemente al aparecer el pago de activación en garantía de la Plata.\n' +
      'Sigue sin haber programa de puntos ni catálogo de canje.',
    verified: false,
  },
  {
    id: 'btg-uruguay-tdc',
    name: 'Tarjetas de Crédito BTG Pactual, ex HSBC (Visa Classic, Oro e Infinite; Mastercard Platinum)',
    shortName: 'BTG Pactual (ex HSBC)',
    issuer: 'Banco BTG Pactual Uruguay S.A. (ex HSBC Bank (Uruguay) S.A.)',
    issuerType: 'banco',
    networks: ['visa', 'mastercard'],
    pointsProgramName: 'Sin programa de puntos propio en Uruguay',
    earnRateNote:
      'No hay programa de puntos ni recompensas: la cartilla propia de BTG "Tarjeta de Crédito" tiene un apartado "Características y beneficios" con solo dos ítems (reducción del IVA en restaurantes y aviso gratis por SMS).\n' +
      '- Cartilla: está fechada julio de 2026 y publicada en btgpactual.uy/tarifas-y-cartillas ya con el nombre Banco BTG Pactual.\n' +
      "- Programas 'HSBC Rewards / Puntos Premia / Más': correspondían a HSBC México y Argentina, no a Uruguay.\n" +
      '- Reverificación: cerrada el 17/8/2026; ya no es la cartilla heredada de HSBC.',
    redemptionNote:
      'No aplica: no hay canje de puntos. El retorno al cliente pasa por descuentos y beneficios directos, no por acumulación.',
    discountNote:
      'Beneficios centrados en descuentos, no en puntos: reducción de 9 puntos del IVA en gastronomía al pagar con la tarjeta (Ley 17.934) hasta el 30/4/2027 (Decreto 235/026; DGI consultada el 23/10/2026), con 7,38% sobre el total para contribuyentes de IVA Mínimo; aviso gratis vía SMS por cada compra. Perfil de banca Premier/premium (hoy "Excellence" en BTG) más que de acumulación de puntos.',
    feeNote:
      'Visa Classic US$ 85/año, Oro US$ 100 e Infinite US$ 120; Mastercard Platinum, $U 5.974/año para residentes y $U 7.294 para no residentes, todo + IVA. Sin costo de emisión el primer año.\n' +
      'Son los costos oficiales de la cartilla de tarjetas de crédito de BTG (fecha julio 2026, releída el 22/9/2026; una sola tabla). El resto:\n' +
      '- Visa: adicionales sin costo, reimpresión US$ 10 + IVA, recargo en el exterior 3% / 3% / 1% + IVA (Classic, Oro e Infinite); sin tarifa distinta para no residentes.\n' +
      '- Mastercard Platinum: adicionales a $U 2.827 (residente) o $U 3.642 (no residente) + IVA, reimpresión sin costo, exterior 3% + IVA, importes ajustables trimestralmente por IPC.\n' +
      'Ingreso mínimo: $U 25.000 nominales/mes o $U 15.000 (nómina).\n' +
      'Corrección de la revisión del 17/8/2026: se retiró lo que esa ficha atribuía a un "tarifario de Banca Persona" y no está en la cartilla vigente:\n' +
      '- Una Mastercard Internacional y una Mastercard Excellence.\n' +
      '- Una tarifa Visa distinta para no residentes.\n' +
      '- Un costo mensual de estado de cuenta.',
    pros: [
      'Reducción de 9 puntos de IVA en gastronomía al pagar con la tarjeta, hasta el 30/4/2027 (Decreto 235/026).',
      'Aviso por SMS de cada consumo (control y seguridad).',
      'Primer año sin costo de emisión (Visa/Mastercard) y adicionales sin costo en Visa.',
      'Tarjetas de alto rango (Visa Infinite / Mastercard Platinum) para perfil premium y uso internacional.',
      'Para clientes de la banca Excellence, las tarjetas suman acceso a salas VIP y seguro de viaje. Ojo: es un beneficio del paquete, no de la tarjeta suelta — la cartilla de tarjetas no lo lista.',
    ],
    cons: [
      'No hay programa de puntos ni cashback: cero acumulación por consumo.',
      'Recargo por compras en el exterior: 3% + IVA en Visa Classic, Visa Oro y Mastercard Platinum, y 1% + IVA en Visa Infinite (es el único beneficio concreto de subir a Infinite).',
      'Las adicionales de Mastercard se pagan: $U 2.827 a $U 3.642 + IVA al año.',
      'Costos anuales relativamente altos a partir del segundo año, y más caros todavía para no residentes en la Mastercard.',
      'Ingreso mínimo elevado ($U 25.000/mes) orientado a segmento medio-alto/Premier.',
      'Menos competitiva que BROU o Scotiabank para quien busca puntos o descuentos de góndola.',
    ],
    bestFor:
      'Clientes de perfil Premier/premium que priorizan servicio bancario internacional, tarjetas de alto rango y el descuento de IVA en gastronomía, y a quienes no les interesa acumular puntos.',
    note:
      'El rebranding se materializó durante el fin de semana del 11 y 12 de julio de 2026 y BTG Pactual comenzó a operar el lunes 13 de julio de 2026 (dato de prensa; el banco no publicó fecha).\n' +
      'El nombre de producto "Mastercard Premier" es de la era HSBC y ya no existe.\n' +
      'La cartilla de BTG habla de Visa Classic, Oro e Infinite y de Mastercard Platinum, y ningún otro nombre. Reverificado el 22/9/2026 contra esa cartilla (julio 2026).',
    verifiedOn: '2026-09-22',
    verifiedNote:
      'Cartilla de tarjetas de crédito de BTG Pactual (julio 2026): tabla única de costos, exterior por tarjeta, primer año sin costo, rebaja de IVA en restaurantes, sin programa de puntos. Las cifras de "Banca Persona" de la revisión anterior no están en el documento y se retiraron.',
    scores: {
      acumulacion: 15,
      canje: 25,
      descuentos: 45,
      costo: 42,
      flexibilidad: 45,
      cobertura: 55,
    },
    rationale:
      'Último puesto de forma objetiva: estas tarjetas NO tienen programa de puntos ni recompensas, por lo que carecen de acumulación y canje, las dos dimensiones de mayor peso.\n' +
      '- Fuente: verificado en la cartilla propia de BTG de julio de 2026, ya bajo la marca nueva, no en la heredada de HSBC, y releída el 22/9/2026.\n' +
      '- Retorno: se limita a la reducción de IVA en gastronomía (9 puntos hasta el 30/4/2027, Decreto 235/026) y al aviso por SMS.\n' +
      'Costo baja de 48 a 42 al leerse la cartilla completa, donde aparecen:\n' +
      '- Mastercard: el tramo no residente.\n' +
      '- Adicionales de Mastercard: son pagas, de $U 2.827 a $U 3.642 + IVA.\n' +
      '- Compras en el exterior: recargo de 3% + IVA (1% en Infinite).',
    verified: true,
  },
])

/** A source the credit-card ranking cites, with the programmes whose figures it backs. */
export interface CardRewardsSource {
  label: string
  url: string
  /** Ids in {@link CARD_PROGRAMS} whose ficha takes figures from this source. */
  programs: readonly string[]
}

const ITAU_PROGRAMS = [
  'itau-volar',
  'itau-volar-platinum',
  'itau-latam-pass-platinum',
  'itau-volar-black',
  'itau-latam-pass-internacional',
] as const

const SCOTIA_PROGRAMS = [
  'scotia-puntos',
  'scotia-puntos-american-express',
  'scotia-connectmiles',
] as const

/**
 * The sources behind the credit-card ranking, in the order /tarjetas-de-credito-uruguay lists
 * them.
 *
 * They used to be a literal array inside that page, which left the per-programme pages
 * (/tarjetas-de-credito-uruguay/<programa>) no way to cite them. Moved here — and `programs` says
 * which fichas each one backs, going by what each ficha's own notes cite: an issuer's programme
 * page backs its programmes, its tariff backs their costs, INE's UI value backs every cost quoted
 * in Unidades Indexadas and converted with the UI of 22/9/2026, and DGI's notes back the fichas
 * that describe the IVA cuts. The 22/9/2026 round replaced the generic home pages (santander.com.uy,
 * brou.com.uy) with the exact document each figure comes from — the tariff PDF, the programme
 * bases, the cartilla — because a reader checking a number needs the page that prints it.
 * `tests/unit/cardProgramPages.test.ts` fails if a listed id stops existing or a URL repeats.
 */
export const CARD_REWARDS_SOURCES: readonly CardRewardsSource[] = Object.freeze([
  {
    label: 'Itaú — Programa Volar (millas)',
    url: 'https://www.itau.com.uy/inst/millasItauVolar.html',
    programs: ['itau-volar', 'itau-volar-platinum', 'itau-volar-black'],
  },
  {
    label: 'Santander — Soy Santander (programa, bonos y bases vigentes desde el 1/2/2026)',
    url: 'https://www.santander.com.uy/soysantander',
    programs: ['santander-soy-santander-puntos'],
  },
  {
    label: 'Santander — Manual de Tarifas (versión 22/09/2026)',
    url: 'https://www.santander.com.uy/sites/default/files/manual-de-tarifas/Manual_de_Tarifas_20260922.pdf',
    programs: ['santander-soy-santander-puntos', 'mas-grupo-disco-sumaclub'],
  },
  {
    label: 'Santander — Tarjeta Hipermás',
    url: 'https://www.santander.com.uy/todas-las-tarjetas/hipermas',
    programs: ['mas-grupo-disco-sumaclub'],
  },
  {
    label: 'BBVA Uruguay — Programa de Fidelidad de Puntos BBVA (T&C)',
    url: 'https://www.bbva.com.uy/personas/productos/tarjetas/programa-de-beneficios.html',
    programs: ['bbva-puntos-bbva', 'bbva-comunidad-plus'],
  },
  {
    label: 'BBVA Uruguay — Manual de tarifas (última actualización 3/9/2026)',
    url: 'https://www.bbva.com.uy/content/dam/public-web/uruguay/documents/NuevoTarifario2024.pdf',
    programs: ['bbva-puntos-bbva', 'bbva-comunidad-plus'],
  },
  {
    label: 'Scotiabank — Programas de premios (Scotia Puntos, Membership Rewards, ConnectMiles)',
    url: 'https://www.scotiabank.com.uy/Personas/Tarjetas/Programas-de-premios',
    programs: SCOTIA_PROGRAMS,
  },
  {
    label: 'Scotiabank — Bases y condiciones Nuevo Scotia Puntos (07.2026)',
    url: 'https://cdn.aglty.io/scotiabank-uruguay/beneficios/2026/07-julio/23-scotiapuntos/BASES_Y_CONDICIONES_07.2026.pdf',
    programs: ['scotia-puntos'],
  },
  {
    label: 'Scotiabank — Club Card Tienda Inglesa',
    url: 'https://www.scotiabank.com.uy/Personas/Tarjetas/Programas-de-premios/club-card',
    programs: ['scotia-club-card-tienda-inglesa', 'club-tienda-inglesa-puntos'],
  },
  {
    label: 'BROU — Programa BROU Recompensa',
    url: 'https://www.brou.com.uy/personas/recompensa/programa-brou-recompensa',
    programs: ['brou-recompensa'],
  },
  {
    label: 'BROU — Términos y Condiciones del programa Recompensa (rigen desde el 30/6/2026)',
    url: 'https://www.brou.com.uy/documents/20182/462361/TyC-Programa_BROU_Recompensa.PDF/08f63602-3a83-4dc5-9095-e0fd385a430c',
    programs: ['brou-recompensa'],
  },
  {
    label: 'OCA — Programa Metraje (Bases y Condiciones)',
    url: 'https://metraje.oca.com.uy/files/terminos_y_condicionesB.pdf',
    programs: ['oca-oca-blue'],
  },
  {
    label: 'OCA — Cartilla de la tarjeta Mastercard (vigente desde el 01/09/2026)',
    url: 'https://oca.uy/download/cartillaOCA.pdf',
    programs: ['oca-oca-blue'],
  },
  {
    label: 'OCA — Tasas vigentes (desde el 15/09/2026)',
    url: 'https://oca.uy/download/TasasVigentes.pdf',
    programs: ['oca-oca-blue'],
  },
  {
    label: 'OCA Dinero Electrónico — Cartilla OCA Blue (vigente desde el 15/09/2026)',
    url: 'https://oca.uy/download/Cartilla_OCABlue.pdf',
    programs: ['oca-oca-blue'],
  },
  {
    label: 'Pronto! — Términos y condiciones de tarjeta (tarifario, vigencia setiembre 2026)',
    url: 'https://www.pronto.com.uy/terminos-y-condiciones-de-tarjeta/',
    programs: ['pronto-visa'],
  },
  {
    label: 'PassCard — Bases y condiciones de la Tienda Passcard',
    url: 'https://www.passcard.com.uy/descargar/Bases%20y%20condiciones%20Tienda%20Passcard',
    programs: ['passcard-puntos-pass'],
  },
  {
    label: 'PassCard — Cartilla de tarjeta de crédito (FC 02 Rev. 30, servida el 22/9/2026)',
    url: 'https://www.passcard.com.uy/descargar/Cartilla%20Passcard',
    programs: ['passcard-puntos-pass'],
  },
  {
    label: 'Tienda Inglesa — Bases del Programa Puntos (vigentes desde el 1/1/2026)',
    url: 'https://www.tiendainglesa.com.uy/supermercado/landing/bases-y-condiciones-programa-puntos/349',
    programs: ['club-tienda-inglesa-puntos', 'scotia-club-card-tienda-inglesa'],
  },
  {
    label: 'Scotiabank — Cartilla Tarjetas de Crédito Personas Físicas (F.2540, 20/03/2026)',
    url: 'https://cdn.aglty.io/scotiabank-uruguay/cartillas-condiciones-de-productos/bp/2026/04-abril/24-actualizacion-cartillas/F2540_20260320_TARJETAS_DE_CREDITO_PERSONAS_FISICAS.pdf',
    programs: SCOTIA_PROGRAMS,
  },
  {
    label: 'BROU — Costos y exoneraciones de tarjetas de crédito (vigente desde el 1/2/2025)',
    url: 'https://www.brou.com.uy/personas/tarjetas/costos-y-exoneraciones-visa-y-master/credito',
    programs: ['brou-recompensa'],
  },
  {
    label: 'Itaú — Tarifario oficial (versión setiembre 2026)',
    url: 'https://www.itau.com.uy/inst/aci/docs/tarifario.pdf',
    programs: ITAU_PROGRAMS,
  },
  {
    label: 'ANDA — Tarjeta de crédito (T.E.A. 27,30% + IVA)',
    url: 'https://anda.com.uy/tarjeta-de-credito/',
    programs: ['tarjeta-anda'],
  },
  {
    label: 'ANDA — Programa de puntos Dale',
    url: 'https://anda.com.uy/programa-de-puntos-dale/',
    programs: ['tarjeta-anda'],
  },
  {
    label: 'OCA — Preguntas frecuentes del Metraje (tabla de canje y pago del costo trimestral)',
    url: 'https://metraje.oca.com.uy/site/view-preguntas-frecuentes',
    programs: ['oca-oca-blue'],
  },
  {
    label: 'OCA — 20% los viernes (vigencia 1/6/2026 al 31/5/2027)',
    url: 'https://oca.uy/tiendas-de-tu-ciudad/',
    programs: ['oca-oca-blue'],
  },
  {
    label: 'Creditel — Tarjeta (Credipuntos)',
    url: 'https://www.creditel.com.uy/tarjeta',
    programs: ['creditel-credipuntos'],
  },
  {
    label: 'Italmundo — Tarjetas (Platino, Oro y Plata)',
    url: 'https://italmundo.com.uy/tarjetas/',
    programs: ['tarjeta-lider'],
  },
  {
    label: 'Cabal Uruguay — Promo Macromercado (hasta el 31/12/26)',
    url: 'https://www.cabal.com.uy/promo-macromercado-2/',
    programs: ['cabal-uruguay'],
  },
  {
    label: 'BTG Pactual — Cartilla de tarjetas de crédito (julio 2026)',
    url: 'https://static.btgpactual.com/media/tarjetas-de-credito.pdf',
    programs: ['btg-uruguay-tdc'],
  },
  {
    label: 'INE — Unidad Indexada setiembre 2026 (valor del 22/9/2026: $U 6,6468)',
    url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/UI/2026/UI%20Setiembre%202026.pdf',
    programs: [
      ...ITAU_PROGRAMS,
      ...SCOTIA_PROGRAMS,
      'santander-soy-santander-puntos',
      'bbva-puntos-bbva',
      'bbva-comunidad-plus',
      'oca-oca-blue',
      'tarjeta-anda',
    ],
  },
  {
    label:
      'DGI — Nueve puntos de IVA en gastronomía hasta el 30/4/2027 (Decreto 235/026; consultado el 23/10/2026)',
    url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/reduccion-9-puntos-iva-determinados-servicios-siempre-sean-abonados',
    programs: ['btg-uruguay-tdc', 'tarjeta-anda'],
  },
  {
    label:
      'DGI — Reducción de 2 puntos de IVA por medios electrónicos (Ley 19.210, sólo débito y dinero electrónico)',
    url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/reduccion-iva-para-adquisiciones-se-abonen-traves-medios-electronicos-0',
    programs: ['tarjeta-anda'],
  },
])

/**
 * Which Reddit-tracked issuer each programme belongs to (ids from REDDIT_ENTITIES
 * in utils/redditSentiment.ts). Reddit talks about the *issuer* ("Itaú", "OCA"),
 * not about a specific plastic, so the four Itaú cards share one entity.
 *
 * Deliberately incomplete: ANDA, Pronto! and Líder are NOT tracked because their
 * names are ordinary Spanish words ("anda", "pronto", "líder") and any pattern
 * loose enough to catch the brand also catches everyday speech. A programme with
 * no entry shows no Reddit block — silence beats a wrong attribution.
 */
export const PROGRAM_REDDIT_ENTITY: Readonly<Record<string, string>> = Object.freeze({
  'brou-recompensa': 'brou',
  'club-tienda-inglesa-puntos': 'tiendainglesa',
  'scotia-puntos': 'scotiabank',
  'santander-soy-santander-puntos': 'santander',
  'bbva-puntos-bbva': 'bbva',
  'bbva-comunidad-plus': 'bbva',
  'itau-volar': 'itau',
  'itau-volar-platinum': 'itau',
  'itau-latam-pass-platinum': 'itau',
  'itau-volar-black': 'itau',
  'scotia-puntos-american-express': 'scotiabank',
  'scotia-connectmiles': 'scotiabank',
  'itau-latam-pass-internacional': 'itau',
  'oca-oca-blue': 'oca',
  'scotia-club-card-tienda-inglesa': 'scotiabank',
  'creditel-credipuntos': 'creditel',
  'passcard-puntos-pass': 'passcard',
  'cabal-uruguay': 'cabal',
  'btg-uruguay-tdc': 'btg',
})

/** The distinct Reddit entities behind the credit-card programmes we rank. */
export const PROGRAM_REDDIT_IDS: readonly string[] = Object.freeze([
  ...new Set(Object.values(PROGRAM_REDDIT_ENTITY)),
])

const WEIGHT_SUM = REWARD_RUBRIC.reduce((s, d) => s + d.weight, 0)

/** Weighted 0–100 overall score computed from a program's per-dimension scores. */
export function computeOverall(scores: Record<RubricId, number>): number {
  const total = REWARD_RUBRIC.reduce((s, d) => s + (scores[d.id] ?? 0) * d.weight, 0)
  return Math.round(total / WEIGHT_SUM)
}

export interface RankedProgram extends CardProgram {
  overall: number
  rank: number
}

/** Programs with computed overall score, sorted best-first, 1-indexed rank. */
export function rankedPrograms(programs: readonly CardProgram[] = CARD_PROGRAMS): RankedProgram[] {
  return programs
    .map(p => ({ ...p, overall: computeOverall(p.scores) }))
    .sort((a, b) => b.overall - a.overall || a.name.localeCompare(b.name))
    .map((p, i) => ({ ...p, rank: i + 1 }))
}

/** Medal for the top three, else null. */
export function medalFor(rank: number): string | null {
  return rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null
}

export function getCardProgram(id: string): CardProgram | undefined {
  return CARD_PROGRAMS.find(p => p.id === id)
}

// ─────────────────────────────────────────────────────────────────────────────
// Reverificación del 22/9/2026 — qué cambió y las preguntas que la gente hace
// ─────────────────────────────────────────────────────────────────────────────

/** One dated difference between what the page said and what the issuer publishes today. */
export interface CardRewardsReviewChange {
  /** Emisor o programa. */
  issuer: string
  /** Qué decía el sitio y qué dice hoy la fuente, en una frase. */
  what: string
  /** Documento del emisor (u organismo) que lo respalda. */
  sourceLabel: string
  sourceUrl: string
  /** Fecha (YYYY-MM-DD) en que se leyó esa fuente. */
  seenOn: string
}

/**
 * Las diferencias que la ronda del 22/9/2026 encontró entre lo publicado y las fuentes del
 * emisor, en el orden en que cambian el veredicto. Se imprime como lista fechada en la página:
 * es la respuesta a "¿esto está actualizado?" sin obligar al lector a abrir 23 fichas. Las
 * cifras salen de las mismas notas de `CARD_PROGRAMS`, nunca de acá: esto es el índice.
 */
export const CARD_REWARDS_REVIEW_CHANGES: readonly CardRewardsReviewChange[] = Object.freeze([
  {
    issuer: 'Santander',
    what: 'El costo anual ya está publicado: Internacional UI 895, Platinum UI 1.085, Black e Infinite UI 1.560 (IVA incluido, 3 cuotas). La ficha decía que el banco no lo publicaba. Exterior: 3% + IVA en Internacional, 2,5% en Platinum, 0% en Black e Infinite.',
    sourceLabel: 'Manual de Tarifas, versión 22/09/2026',
    sourceUrl:
      'https://www.santander.com.uy/sites/default/files/manual-de-tarifas/Manual_de_Tarifas_20260922.pdf',
    seenOn: '2026-09-22',
  },
  {
    issuer: 'PassCard',
    what: 'El mantenimiento mensual desde el 2º año pasó de $U 78,58 a $U 133,75 + IVA (+70%), con un seguro antifraudes obligatorio de $U 39 + IVA por mes; la tasa financiera bajó de 113% a 107% TEA (mora 125%). La cartilla no imprime fecha de vigencia.',
    sourceLabel: 'Cartilla de tarjeta de crédito, FC 02 Rev. 30',
    sourceUrl: 'https://www.passcard.com.uy/descargar/Cartilla%20Passcard',
    seenOn: '2026-09-22',
  },
  {
    issuer: 'OCA',
    what: 'OCA Blue acumula 1 Metro cada $U 120 (era $U 104) y el Metraje publica un canje que no listábamos y es el que más rinde: 2.000 Metros pagan el costo trimestral de la tarjeta (UI 130), ≈ $U 0,43 por Metro contra $U 0,20 en combustible. La cartilla Mastercard del 01/09/2026 dice TEA 64% y mora 75%; el documento "Tasas vigentes" del 15/09/2026, 63% y 72%.',
    sourceLabel: 'Cartilla OCA Blue (vigente 15/09/2026), cartilla Mastercard y Tasas vigentes',
    sourceUrl: 'https://oca.uy/download/Cartilla_OCABlue.pdf',
    seenOn: '2026-09-22',
  },
  {
    issuer: 'ANDA',
    what: 'La T.E.A. de la tarjeta es 27,30% + IVA (publicábamos 27,40%). Los 1.000 puntos Dale por garantía de alquiler rigen sólo para contratos desde el 01/01/2026.',
    sourceLabel: 'Ficha de la Tarjeta ANDA',
    sourceUrl: 'https://anda.com.uy/tarjeta-de-credito/',
    seenOn: '2026-09-22',
  },
  {
    issuer: 'Scotiabank',
    what: 'Scotia Puntos suma bonos que no publicábamos: 500 puntos por la primera compra en Platinum e Infinite y 700 / 1.500 / 2.500 por consumir $U 50.000 / 90.000 / 120.000 en 4 meses. Ratios y cargo anual (UI 1.000 / 1.250 / 1.600, cartilla del 20/03/2026) sin cambio; se agrega el adicional por tipo de cambio en moneda no dólar (6% / 4,5% / 3%).',
    sourceLabel: 'Bases Nuevo Scotia Puntos 07.2026',
    sourceUrl:
      'https://cdn.aglty.io/scotiabank-uruguay/beneficios/2026/07-julio/23-scotiapuntos/BASES_Y_CONDICIONES_07.2026.pdf',
    seenOn: '2026-09-22',
  },
  {
    issuer: 'Itaú',
    what: 'El tarifario en línea es la versión de setiembre 2026 (antes citábamos la del 1/8/2026), con los mismos valores: Internacional UI 864, Oro UI 961, Platinum UI 1.058, Infinite y Black UI 1.454. Las fichas de Volar Platinum y LATAM Pass Platinum contradicen al tarifario (USD 27 por ingreso extra a salas VIP donde el tarifario dice USD 38).',
    sourceLabel: 'Tarifario Itaú, versión setiembre 2026',
    sourceUrl: 'https://www.itau.com.uy/inst/aci/docs/tarifario.pdf',
    seenOn: '2026-09-22',
  },
  {
    issuer: 'BBVA y Pronto!',
    what: 'Sólo cambió la fecha del documento, no las cifras: el Manual de tarifas de BBVA dice "última actualización 3/9/2026" (mismos UI que el del 20/7/2026) y los términos de Pronto! dicen "vigencia setiembre 2026" (mismo cuadro por cartera), que ahora publican la TEA máxima: 63,56% + IVA y mora 73,82%.',
    sourceLabel: 'Manual de tarifas de BBVA y términos de Pronto!',
    sourceUrl: 'https://www.pronto.com.uy/terminos-y-condiciones-de-tarjeta/',
    seenOn: '2026-09-22',
  },
  {
    issuer: 'BTG Pactual',
    what: 'La cartilla de julio de 2026 tiene una sola tabla: Visa Classic US$ 85, Oro US$ 100, Infinite US$ 120 (+ IVA) y Mastercard Platinum $U 5.974 (residente) o $U 7.294 (no residente) + IVA. Se retiraron una "Mastercard Excellence", una "Mastercard Internacional" y una tarifa Visa para no residentes que la ficha atribuía a otro tarifario y no están en el documento.',
    sourceLabel: 'Cartilla de tarjetas de crédito de BTG, julio 2026',
    sourceUrl: 'https://static.btgpactual.com/media/tarjetas-de-credito.pdf',
    seenOn: '2026-09-22',
  },
  {
    issuer: 'INE',
    what: 'Todas las conversiones de UI a pesos se rehicieron con la Unidad Indexada del 22/9/2026 ($U 6,6468); la anterior ($U 6,6350, del 17/8/2026) quedaba ~0,18% corta.',
    sourceLabel: 'INE — Unidad Indexada setiembre 2026',
    sourceUrl:
      'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/UI/2026/UI%20Setiembre%202026.pdf',
    seenOn: '2026-09-22',
  },
])

/** Una pregunta frecuente del ranking, con la forma que `FaqSection` consume. */
export interface CardRewardsFaqItem {
  id: string
  question: string
  answer: string
}

/**
 * Las preguntas con las que la gente llega a esta página, escritas como las escribe (r/uruguay,
 * setiembre 2026: "cuánto cuesta la tarjeta por año", "descuenta IVA", "más barata para
 * financiar"), respondidas con las cifras de las fichas y la fecha de cada fuente. Todo número
 * de acá tiene que estar también en alguna nota de `CARD_PROGRAMS` o en `ivaTarjeta.ts`.
 */
export const CARD_REWARDS_FAQ: readonly CardRewardsFaqItem[] = Object.freeze([
  {
    id: 'anualidad-santander',
    question: '¿Cuánto cuesta por año la tarjeta de crédito de Santander?',
    answer:
      'Según el Manual de Tarifas versión 22/09/2026: Internacional UI 895, Platinum UI 1.085, Black e Infinite UI 1.560, IVA incluido y cobrado en 3 cuotas; tarjeta nueva y adicionales $ 0. Con la UI del 22/9/2026 ($U 6,6468) son ≈ $U 5.949, $U 7.212 y $U 10.369. La Internacional SOY es gratis el primer año y desde la renovación paga el 50% del costo anual.',
  },
  {
    id: 'anualidad-itau',
    question: '¿Cuánto cuestan las tarjetas de Itaú y qué tarifario rige?',
    answer:
      'Cuestan de UI 864 a UI 1.454, IVA incluido, en 3 cuotas; primer año sin costo. Rige el tarifario publicado, versión de setiembre 2026 (≈ en pesos con la UI del 22/9/2026):\n' +
      '- Visa y Mastercard Internacional: UI 864 (≈ $U 5.743).\n' +
      '- Oro UI 961 (≈ $U 6.388).\n' +
      '- Visa Platinum: UI 1.058 (≈ $U 7.032).\n' +
      '- Visa Infinite y Mastercard Black: UI 1.454 (≈ $U 9.664).\n' +
      'Primera adicional bonificada al 100% y las siguientes al 50%.\n' +
      'Salas VIP: Platinum, 10 ingresos a USD 10 (USD 38 desde el 11°); Infinite y Black, 4 gratis más 10 a USD 10 (USD 38 desde el 15°).',
  },
  {
    id: 'iva-tarjeta-credito',
    question: '¿Pagar con tarjeta de crédito descuenta IVA en Uruguay?',
    answer:
      'No en compras generales: la rebaja de 2 puntos de la Ley 19.210 es sólo para débito y dinero electrónico (guía DGI del 08/04/2026). Con crédito sí rige la rebaja de gastronomía.\n' +
      'La rebaja de gastronomía (restaurantes, bares, hoteles sin hospedaje) funciona así:\n' +
      '- Medios de pago: crédito, débito o dinero electrónico.\n' +
      '- Cuánto y hasta cuándo: 9 puntos hasta el 30/4/2027 (7,38% sobre el total en comercios de IVA Mínimo).\n' +
      '- Para quién: el beneficio es para consumo final, con un medio de pago de una persona física, residente o no.\n' +
      '- Fuentes: Decreto 235/026 y guía DGI del 02/10/2026, consultada el 23/10/2026.',
  },
  {
    id: 'scotia-puntos-2026',
    question: '¿Qué cambió en Scotia Puntos en 2026?',
    answer:
      'Las bases de julio de 2026 mantienen los ratios (Internacionales 1 punto cada $U 150, Platinum $U 100, Infinite $U 80; 1 punto = $U 1; canje por App de compras mayores a $U 700 y con menos de 90 días; vencimiento a 36 meses o del total a los 180 días sin compra) y agregan bonos: 500 puntos por la primera compra en Platinum e Infinite y 700 / 1.500 / 2.500 puntos por consumir $U 50.000 / 90.000 / 120.000 en 4 meses.',
  },
  {
    id: 'metraje-oca',
    question: '¿Cuánto rinde el Metraje de OCA hoy?',
    answer:
      'En OCA Blue la cartilla vigente desde el 15/09/2026 fija 1 Metro cada $U 120 (antes $U 104). Canjeado en vales de combustible el Metro vale $U 0,20 (retorno ≈ 0,17%), pero el Metraje permite pagar el costo trimestral de la tarjeta Mastercard o Visa con 2.000 Metros, que equivalen a UI 130 (≈ $U 864): ≈ $U 0,43 por Metro, el mejor canje publicado.',
  },
  {
    id: 'passcard-segundo-anio',
    question: '¿Cuánto cuesta la Passcard después del primer año?',
    answer:
      'La cartilla vigente (FC 02 Rev. 30, leída el 22/9/2026) fija un "Costo anual Grupo de Afinidad" de $U 133,75 + IVA con periodicidad mensual y carácter obligatorio (≈ $U 1.958 al año con IVA); el primer año es sin costo y los adicionales gratis. Suma un seguro antifraudes de $U 39 + IVA por mes y un seguro sobre saldo de 2,5 por mil. Tasa financiera 107% TEA, mora 125% TEA.',
  },
  {
    id: 'tarjeta-mas-barata-financiar',
    question: '¿Cuál es la tarjeta de crédito más barata para financiar?',
    answer:
      'Entre los emisores relevados con tasa publicada al 22/9/2026: ANDA 27,30% + IVA (ficha oficial), OCA 63% o 64% + IVA según el documento (Tasas vigentes del 15/09/2026 o cartilla del 01/09/2026), Pronto! hasta 63,56% + IVA y Passcard 107% TEA. Santander, BBVA e Itaú no publican una TEA única de financiación en los tarifarios de tarjetas relevados ese día.',
  },
  {
    id: 'tarjeta-sin-costo-anual',
    question: '¿Qué tarjeta de crédito no tiene costo anual en Uruguay?',
    answer:
      'ANDA (Tarjeta ANDA y ANDA VISA) no cobra costo anual ni adicionales, aunque exige ser socio (ficha oficial del 22/9/2026).\n' +
      'El resto bonifica el primer año y después cobra, según el tarifario de cada uno leído ese día:\n' +
      '- BROU: exonera el 50% o el 100% por consumo promedio mensual (tarifario vigente desde el 1/2/2025).\n' +
      '- BBVA: cobra la mitad acreditando sueldo (Manual de tarifas del 3/9/2026).\n' +
      '- Santander: cobra el 50% en la Internacional SOY desde la renovación (Manual de Tarifas del 22/09/2026).\n' +
      '- Itaú: incluye la tarjeta en sus paquetes de cuentas: Light UI 91, Full UI 190 y Personal Bank UI 280 por mes (tarifario versión setiembre 2026).',
  },
])

// ─────────────────────────────────────────────────────────────────────────────
// "¿Conviene pagar cuentas con tarjeta de crédito?" — worth-it calculator
// ─────────────────────────────────────────────────────────────────────────────

export interface BillPayInputs {
  /** Monthly amount paid in bills through the card, in UYU. */
  monthlyBills: number
  /** Effective reward rate as a percentage of spend (e.g. 0.5 means 0.5%). */
  rewardRatePct: number
  /** Surcharge/recargo charged for paying by credit card, as a percentage. */
  surchargePct: number
}

export interface BillPayResult {
  /** Yearly reward value earned, in UYU. */
  yearlyReward: number
  /** Yearly surcharge cost, in UYU. */
  yearlySurcharge: number
  /** Net yearly benefit (reward − surcharge), in UYU. */
  net: number
  /** True when it comes out ahead (net > 0). */
  worthIt: boolean
}

/**
 * Pure economics of routing bill payments through a rewards card: yearly reward
 * value vs. yearly surcharge. Ignores financing cost — the page states the
 * assumption that you pay the statement in full (otherwise interest dwarfs any
 * reward). Negative/invalid inputs are clamped to zero.
 */
export function billPayWorthIt(inputs: BillPayInputs): BillPayResult {
  const bills = Math.max(0, inputs.monthlyBills || 0)
  const reward = Math.max(0, inputs.rewardRatePct || 0)
  const surcharge = Math.max(0, inputs.surchargePct || 0)
  const yearlySpend = bills * 12
  const yearlyReward = Math.round((yearlySpend * reward) / 100)
  const yearlySurcharge = Math.round((yearlySpend * surcharge) / 100)
  const net = yearlyReward - yearlySurcharge
  return { yearlyReward, yearlySurcharge, net, worthIt: net > 0 }
}
