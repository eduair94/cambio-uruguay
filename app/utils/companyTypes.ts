// Which legal form should a Uruguayan entrepreneur open? Verified catalogue of
// regimes, the legal eligibility gates that rule each one in or out, and the cost
// model, for `pages/que-empresa-abrir-uruguay.vue`.
//
// PURE module (no Vue/Nuxt runtime, relative imports only) so it can be unit-tested
// in plain Node via vitest.
//
// EVERY numeric constant declares what kind of number it is, and there are exactly three
// kinds: a `Figure` (FIGURES / the bracket tables) carries a PRIMARY SOURCE and a verification
// date; an `Estimate` in MARKET_ESTIMATES is a market price nobody publishes; an `Estimate` in
// PRODUCT_THRESHOLDS is an editorial choice about when to warn. `tests/unit/companyTypes.test.ts`
// walks this file's AST and fails the build on any numeric literal that is none of those — where
// "is" means the literal's `fig()`/`est()` call is itself BOUND to the real FIGURES /
// MARKET_ESTIMATES / PRODUCT_THRESHOLDS declaration, not merely sitting inside a same-named call
// anywhere in the file (a decoy `est(0.22, ...)` outside all three is rejected, not waved
// through) — plus a short, individually-justified allowlist of structural facts (an array
// index, a lockout's `years`, the {0, 1, 12} calendar/identity constants) that are not claims
// about the world at all. This is a legal-information page: an unsourced number is a bug, and a
// number wearing the WRONG kind of provenance is a worse one.
//
// The peso ceilings are ANNUAL CONSTANTS published by BPS/DGI, fixed with the UI at
// the close of the previous ejercicio. They are NOT recomputed from today's UI.
// Refresh them, and the BPS/DGI tables below, every January (the Telegram drift
// watchdog in server/utils/uyFiguresLive.ts will nag).

import { STAMP_VALUES_URL, stampAmount } from './professionalStamp'

/** A number that is safe to publish: it has a primary source and a verification date. */
export interface Figure {
  value: number
  label: string
  /** URL of the primary source (BPS / DGI / IMPO / INE / BCU). */
  source: string
  /** ISO date (YYYY-MM-DD) the value was last checked against that source. */
  verifiedAt: string
}

const V = '2026-07-13'
/**
 * The date of the export/IVA/software audit. A SEPARATE constant on purpose: bumping `V` would
 * have re-dated all 86 pre-existing figures, silently claiming every one of them was
 * re-verified on this pass. They were not — only the ones stamped with this constant were. A
 * verification date that travels with a figure it did not verify is the same class of defect as
 * a citation that does not support its use, which is what this whole module exists to avoid.
 */
const V_EXPORT = '2026-07-25'
const fig = (value: number, label: string, source: string, verifiedAt: string = V): Figure => ({
  value,
  label,
  source,
  verifiedAt,
})

/**
 * A number that is honest but NOT sourceable: a market estimate. It is the exact opposite
 * claim to a `Figure` — "no primary source exists for this, and here is why" — and it is
 * every bit as structured, so the page can render the caveat FROM DATA instead of
 * hardcoding a disclaimer string next to a bare literal.
 *
 * It deliberately does NOT satisfy `Figure`: it has no `source`, so the "every figure is
 * sourced to a primary domain" test never sees it, and it can never be mistaken for a
 * verified legal/financial figure by anything that iterates `FIGURES` to render "Fuentes".
 */
export interface Estimate {
  value: number
  label: string
  unsourced: true
  rationale: string
}

const est = (value: number, label: string, rationale: string): Estimate => ({
  value,
  label,
  unsourced: true,
  rationale,
})

/**
 * Estimates of market prices. NOT figures. Never publish these as if they were sourced.
 *
 * The AST guard in `tests/unit/companyTypes.test.ts` approves numeric literals inside an
 * `est(...)` call exactly as it approves those inside a `fig(...)` call: the approval is a
 * structural claim about WHERE the number lives, not about which digits it has. (The
 * previous mechanism — allowlisting the string `'4000'` — approved those four digits
 * anywhere in the file, for any purpose. That was the exception pointed backwards.)
 */
export const MARKET_ESTIMATES = {
  contadorMensual: est(
    4000,
    'Honorarios mensuales de un contador',
    'Estimación de mercado. No existe fuente primaria: ninguna repartición publica un arancel de contadores. El usuario puede ajustarla.'
  ),
} as const satisfies Record<string, Estimate>

/**
 * Numbers that decide WHEN WE SPEAK, not what anything costs or what the law says.
 *
 * These are `Estimate`s (unsourced, with a rationale) for the same reason the accountant fee
 * is — no primary source exists — but they are a DIFFERENT kind of unsourced. The accountant
 * fee is a claim about the world that nobody happens to publish. A threshold like "how close
 * to the ceiling counts as CLOSE?" is not a claim about the world at all: it is an editorial
 * choice about when a warning is more useful than noise. There is nothing to source, and
 * inventing a bps/dgi/impo URL for it would be exactly the defect IMPORTANT 7 caught — a
 * citation that does not support its use, wearing compliance as a costume.
 *
 * They live apart from `MARKET_ESTIMATES` so that neither can be rendered as the other: a page
 * that prints "Estimaciones de mercado" must not list a UX threshold among its prices.
 */
export const PRODUCT_THRESHOLDS = {
  lockoutAlertRatio: est(
    0.85,
    'Proporción del tope a partir de la cual avisamos del cerrojo',
    'Umbral editorial, no una cifra legal ni un precio: NINGUNA norma define "estar cerca del tope" — el Dto. 199/007 art. 14 no tiene ese concepto, solo tiene el tope. Elegimos el 85% porque a esa altura un solo mes bueno, un aumento de precios o la inflación te cruzan dentro del mismo ejercicio, y el cerrojo de 3 años se dispara sin que lo hayas decidido. Es una decisión de producto sobre cuándo hablar, y la declaramos como tal en vez de fabricarle una fuente.'
  ),
} as const satisfies Record<string, Estimate>

const BPS_VALORES = 'https://www.bps.gub.uy/5478/valores-actuales.html'
const BPS_TOPES = 'https://www.bps.gub.uy/23987/tope-de-ingresos-y-capital-de-la-empresa.html'
const BPS_MONO = 'https://www.bps.gub.uy/6668/monotributo-ley-18083.html'
const BPS_MONO_GRAD = 'https://www.bps.gub.uy/18051/monotributo-ley-19942.html'
// MINOR 4 — six figures used to cite the two HTML pages above for values those pages DO NOT
// CONTAIN. bps.gub.uy/6668 publishes only the "con hijos" columns (6.996 and 7.888); the
// "sin hijos" ones (6.327 / 7.219) live in the PDF it links. Same for bps.gub.uy/18051 (only
// 5.430/6.322 and 5.953/6.845 on the page; 4.761 / 5.653 / 5.284 / 6.176 in the PDF). All six
// values were CORRECT — the citations just did not support them, which is precisely the defect
// the last round's IMPORTANT 7 was about ("a citation that does not support its use"). They now
// point at the PDFs, which is where BPS actually publishes them. Same domain, so the
// primary-source test is satisfied for the right reason rather than by luck.
const BPS_MONO_PDF = 'https://www.bps.gub.uy/bps/file/6668/23/monotributo-ley-18.083---2026.pdf'
const BPS_MONO_GRAD_PDF =
  'https://www.bps.gub.uy/bps/file/18051/8/monotributo-ley-19.942---2026.pdf'
const BPS_MONO_SOCIAL = 'https://www.bps.gub.uy/6667/monotributo-social-mides-ley-18874.html'
const BPS_IC = 'https://www.bps.gub.uy/6665/industria-y-comercio.html'
const BPS_GRADUAL =
  'https://www.bps.gub.uy/17829/regimen-de-aportacion-gradual-vigente-desde-1_2021-ley-19889.html'
// Ley 16.713 art. 172 — the article that decides WHO pays the socio's BPS, and how many of
// them. Verbatim: "los socios integrantes de las sociedades colectivas, de responsabilidad
// limitada, en comandita y de capital e industria, TENGAN O NO LA CALIDAD DE ADMINISTRADORES,
// QUE DESARROLLEN ACTIVIDAD DE CUALQUIER NATURALEZA DENTRO DE LA EMPRESA, efectuarán su
// aportación ficta patronal ... sin que pueda ser inferior al equivalente a QUINCE veces el
// valor de la Base Ficta de Contribución."
const LEY16713_172 = 'https://www.impo.com.uy/bases/leyes/16713-1995/172'
// Ley 19.820 art. 43 sends the SAS administrator to that same art. 172; arts. 29 and 30 decide
// how many administrators there are (see `sasBps`).
const LEY19820_29 = 'https://www.impo.com.uy/bases/leyes/19820-2019/29'
const LEY19820_43 = 'https://www.impo.com.uy/bases/leyes/19820-2019/43'
// Ley 17.738 art. 43 — the CJPPU's own ámbito. See `cjppuEnJuego`.
const LEY17738_43 = 'https://www.impo.com.uy/bases/leyes/17738-2004/43'
/**
 * Ley 17.738 arts. 64 y 65 — "no ejercicio" is a DEFINED TERM, and it belongs to the CJPPU, not to
 * BPS. Art. 64: "(Declaración jurada de no ejercicio).- Los profesionales universitarios incluidos
 * en la Caja podrán declarar etapas de no ejercicio libre en su profesión". Art. 65: "Los
 * profesionales deberán formular la declaración jurada de no ejercicio dentro de los 90 (noventa)
 * días del egreso o habilitación profesional si correspondiere, o de haber cesado en la
 * actividad", con multa si llega fuera de plazo. `/preguntas-economia-personal` ya lo publica así.
 * The lifecycle block used to call the BPS inactividad "la figura de no ejercicio" — another
 * organismo, another trámite, another plazo. See `pausa-inactividad`.
 */
const LEY17738_64 = 'https://www.impo.com.uy/bases/leyes/17738-2004/64'
const LEY17738_65 = 'https://www.impo.com.uy/bases/leyes/17738-2004/65'
/**
 * Ley 18.083 art. 75 ("Determinación del Monotributo") — the norm behind the monotributo's own
 * ficto, which `bps-no-para` asserted without citing: "El monto mensual del Monotributo resultará
 * de aplicar la suma de las alícuotas correspondientes a los tributos recaudados por el Banco de
 * Previsión Social vigentes ... SOBRE UN SUELDO FICTO".
 */
const LEY18083_75 = 'https://www.impo.com.uy/bases/leyes/18083-2006/75'
const DGI_LITERAL_E =
  'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/tope-ingresos-anuales-para-pequenas-empresas-iva-minimo'
const DGI_IVA_MINIMO =
  'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/cuota-iva-minimo-valores-vigentes'
const DGI_EFACTURA_BENEF =
  'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/beneficios-tributarios-para-contribuyentes-iva-minimo'
const DGI_ICOSA =
  'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/impuesto-control-sociedades-anonimas-icosa-valores-2026'
const DGI_UI =
  'https://www.gub.uy/direccion-general-impositiva/datos-y-estadisticas/datos/unidad-indexada'
const SAS_TRAMITE =
  'https://www.gub.uy/tramites/registro-sociedad-acciones-simplificada-sas-persona-fisica'
const UNIP_TRAMITE = 'https://www.gub.uy/tramites/inscripcion-empresa-unipersonal'
const IRPF_ESCALA =
  'https://www.bps.gub.uy/bps/file/23860/3/2026---comunicado-r-5---valores-escalas-irpf-2026.pdf'
const DEC150_64 = 'https://www.impo.com.uy/bases/decretos/150-2007/64'
const DEC150_168 = 'https://www.impo.com.uy/bases/decretos/150-2007/168'
// ROUND-3 CRITICAL 2 — the article that ACTUALLY closes IRPF Cat. II above the límite, and it
// is NOT art. 168 lit. c. Art. 168 governs CONTABILIDAD SUFICIENTE (who must keep books), and
// its lit. c reaches "los contribuyentes del IRPF ... que OPTEN por liquidar este tributo de
// acuerdo a lo dispuesto en el artículo 6º" — i.e. people who are ALREADY in the IRAE. It never
// mentions servicios personales at all (that is lit. d, about a socio who bills their own
// company). Citing it for the preceptividad would have been a citation that does not support
// its use — the exact defect this module exists to catch.
//
// Dto. 150/007 art. 7, "Rentas comprendidas en el IRPF. Inclusión preceptiva", VERBATIM:
//   "Los contribuyentes del Impuesto a las Rentas de las Personas Físicas deberán comparar el
//    monto de las rentas que obtengan EN EL EJERCICIO derivadas de la prestación de servicios
//    personales fuera de la relación de dependencia con el que resulte de convertir a moneda
//    nacional UI 4.000.000 (cuatro millones de unidades indexadas) A LA COTIZACIÓN DE CIERRE DEL
//    EJERCICIO. Cuando el monto de las rentas referidas supere el antedicho límite, deberá
//    liquidarse obligatoriamente el impuesto que se reglamenta A PARTIR DEL PRIMER MES DEL
//    EJERCICIO SIGUIENTE."
// Three things follow, and we implement all three rather than the version in our heads:
//   1. the límite is measured on the rentas of THE CURRENT ejercicio (unlike art. 168 lit. b,
//      which looks at the ejercicio ANTERIOR) — so the wizard's own estimate is the right ruler;
//   2. it is valued at the UI de CIERRE, which is why this uses `uiToUyuCierre`;
//   3. the obligation bites FROM THE FOLLOWING EJERCICIO — so this year the visitor really is
//      still an IRPF taxpayer, and a hard `excluido` would overstate the norm. What it is NOT is
//      a régimen we may price, rank and RECOMMEND: within a year it becomes IRAE, by law.
const DEC150_7 = 'https://www.impo.com.uy/bases/decretos/150-2007/7'
const LEY18083_70 = 'https://www.impo.com.uy/bases/leyes/18083-2006/70'
const LEY18874_1 = 'https://www.impo.com.uy/bases/leyes/18874-2011/1'
const LEY16060_1 = 'https://www.impo.com.uy/bases/leyes/16060-1989/1'

// ── EXPORTACIÓN, IVA Y SOFTWARE ───────────────────────────────────────────────────────
// Added when the page's `clients: 'exterior'` answer stopped being a no-op. Every URL here is
// T.O. 2023 (Decreto 101/024), which is the ordenamiento the rest of the file already cites.
//
// Título 10 art. 5 ("Territorialidad"), verbatim on the point that matters: "...y no lo estarán
// las exportaciones de bienes. Tampoco estarán gravadas aquellas exportaciones de servicios QUE
// DETERMINE EL PODER EJECUTIVO." The law does NOT define exportación de servicios — it delegates.
// That delegation is why the Dto. 220/998 art. 34 list below is TAXATIVE, and why "my client is
// abroad" is not, on its own, an IVA answer.
const TITULO10_5 = 'https://www.impo.com.uy/bases/todgi2023/101-2024/5_T10'
/**
 * Título 10 art. 14 — where the exporter's credit actually comes from. It is NOT a "0% rate":
 * there is no 0% alícuota in art. 18 (basic 22%, minimum 10%). The operation is NOT TAXED and the
 * input VAT is still recoverable.
 *
 * ROUND-4 GRAVE — this comment used to say the vehículos/mobiliario trim lived in the article's
 * "last inciso" and belonged to the servicios-personales provider who does not pay IRAE. Reading
 * the article end to end, that is wrong twice, and the module's prose inherited both errors:
 *
 *   1. There are TWO vehicle rules, not one, and the first is GENERAL. It sits in the very inciso
 *      that states the vinculación test, verbatim: "En los casos previstos en los apartados
 *      precedentes se requerirá que dichos impuestos provengan de bienes y servicios que integran
 *      directa o indirectamente el costo de bienes y servicios destinados a las operaciones
 *      gravadas. CUANDO SE TRATE DEL IMPUESTO INCLUIDO EN LA ADQUISICIÓN DE VEHÍCULOS, SÓLO SE
 *      PERMITIRÁ DEDUCIR, EN LAS CONDICIONES DE ESTE INCISO, el correspondiente a vehículos
 *      utilitarios (camiones y camionetas) y el de los restantes vehículos que en base a la
 *      reglamentación que dicte el Poder Ejecutivo, SEAN NECESARIOS PARA LA GESTIÓN DEL
 *      CONTRIBUYENTE, debiéndose comunicar a la Dirección General Impositiva (DGI), en cada caso,
 *      el precio de compra, marca, tipo, modelo de vehículo y finalidad de su uso." No sujeto is
 *      named: it binds every sujeto pasivo, SAS/SRL/unipersonal en IRAE included.
 *   2. The subjective trim ("Los sujetos pasivos que perciban retribuciones por servicios
 *      personales prestados fuera de la relación de dependencia y no tributen el IRAE, no podrán
 *      deducir el impuesto incluido en sus adquisiciones de: A) Vehículos. B) Mobiliario y gastos
 *      de naturaleza personal") is NOT the last inciso. Two more follow it, and the last one is
 *      the express rule for buying from a Literal E — see `sinIvaDiscriminado`.
 */
const TITULO10_14 = 'https://www.impo.com.uy/bases/todgi2023/101-2024/14_T10'
/**
 * Título 10 art. 6 ("Sujetos pasivos. Contribuyentes"), needed to read the reglamentación of the
 * vehicle rule: its lit. C is "Quienes perciban retribuciones por servicios personales prestados
 * fuera de la relación de dependencia, no comprendidos en los literales anteriores" — exactly the
 * taxpayer of art. 14's subjective blacklist, and exactly the one Dto. 220/998 art. 124 EXCLUDES
 * from its vehicle procedure (because that taxpayer may not deduct a vehicle at all).
 */
const TITULO10_6 = 'https://www.impo.com.uy/bases/todgi2023/101-2024/6_T10'
/**
 * Dto. 220/998 art. 124 — the "reglamentación que dicte el Poder Ejecutivo" that art. 14 delegates
 * the vehicle rule to. It EXISTS and it is vigente (redacción dada por Dto. 207/007 art. 21, con
 * incisos posteriores), so the module must not publish this as an absence. Verbatim: "A los
 * efectos de la deducción del Impuesto al Valor Agregado correspondiente a la adquisición de
 * vehículos por los sujetos pasivos EXCEPTO LOS DEL LITERAL C) DEL ARTÍCULO 6º del Título que se
 * reglamenta: a) Se considerarán utilitarios, aquellos vehículos incluidos en las Categorías 'A' y
 * 'B' del artículo 35° del Decreto N° 96/990 de 21 de febrero de 1990. b) Para los restantes
 * vehículos, deberán detallarse en anexo a la declaración jurada del período en que corresponda la
 * deducción, los siguientes datos por cada unidad: marca, tipo, modelo de vehículo, fecha de
 * compra, precio, Nº de motor, padrón, matrícula u otro indicador que permita su individualización
 * y actividad o actividades específicas en que será utilizado."
 *
 * The "excepto los del literal C)" is the proof that the art. 14 vehicle inciso is GENERAL: the
 * reglamentación is written FOR the companies (lits. A and B), and skips the profesional only
 * because his own inciso already bans the deduction outright.
 */
const DTO220_124 = 'https://www.impo.com.uy/bases/decretos/220-1998/124'
const TITULO10_34 = 'https://www.impo.com.uy/bases/todgi2023/101-2024/34_T10'
// Dto. 220/998 art. 34, verbatim opener: "Las operaciones comprendidas en el concepto de
// exportación de servicios SON:" — followed by numbered items. DGI, Consulta 6.635 (09/02/2024):
// "Las operaciones de exportación de servicios se encuentran LISTADAS TAXATIVAMENTE en el
// artículo 34 del Decreto Nº 220/998". Software lives in numeral 11 lits. b), c) y d).
const DTO220_34 = 'https://www.impo.com.uy/bases/decretos/220-1998/34'
// Título 4 art. 12 — the article that decides WHICH TAX you are in, and the one the reader's
// comment was really about. Lit. B num. 1: "Se considera empresa toda unidad productiva que
// COMBINA CAPITAL Y TRABAJO ... Se entenderá que no existe actividad empresarial cuando: i) El
// capital no esté activamente dirigido a la obtención de la renta sino a facilitar la actividad
// personal del titular de los bienes. ii) En el caso de la prestación de servicios, la actividad
// personal se desarrolle utilizando EXCLUSIVAMENTE BIENES DE ACTIVO FIJO APORTADOS POR EL
// PRESTATARIO." Note the word: PRESTATARIO (the client who receives the service), never
// "empleador" — an empleador would mean relación de dependencia, a different regime entirely.
// Lit. A num. 2 is the one that names the SAS (text of Ley 20.446 art. 646, in force 2026-01-01).
const TITULO4_12 = 'https://www.impo.com.uy/bases/todgi2023/101-2024/12_T4'
// Título 4 art. 16 — source of income. Uruguay taxes by TERRITORIALITY, and exporting does not
// move the needle: "las rentas provenientes de actividades desarrolladas ... en la República,
// CON INDEPENDENCIA DE LA NACIONALIDAD, DOMICILIO O RESIDENCIA de quienes intervengan en las
// operaciones y del lugar de celebración de los negocios jurídicos". The IVA may go to zero; the
// income tax does not.
const TITULO4_16 = 'https://www.impo.com.uy/bases/todgi2023/101-2024/16_T4'
// Título 4 art. 66 lit. S — the IRAE software exoneration. Its alcance subjetivo is CLOSED:
// "Estarán incluidas en el alcance subjetivo de la exoneración a que refiere el presente
// literal, EXCLUSIVAMENTE LAS ENTIDADES COMPRENDIDAS EN EL LITERAL A) DEL ARTÍCULO 12º de este
// Título, con excepción de las sociedades de hecho y civiles". A unipersonal is not one of them.
const TITULO4_66S = 'https://www.impo.com.uy/bases/todgi2023/101-2024/66_T4'
// Título 7 art. 38 lit. K — the IRPF software exoneration, which this page did not know existed.
// Verbatim: "Las rentas derivadas de investigación y desarrollo en las áreas de biotecnología y
// bioinformática, y las obtenidas por la actividad de producción de soportes lógicos y de los
// servicios vinculados a los mismos, que determine el Poder Ejecutivo, SIEMPRE QUE LOS BIENES Y
// SERVICIOS ORIGINADOS EN LAS ANTEDICHAS ACTIVIDADES SEAN APROVECHADOS ÍNTEGRAMENTE EN EL
// EXTERIOR."
const TITULO7_38K = 'https://www.impo.com.uy/bases/todgi2023/101-2024/38_T7'
// Dto. 148/007 art. 34 lit. K — the IRPF reglamento that lists which software tasks qualify.
const DTO148_34 = 'https://www.impo.com.uy/bases/decretos/148-2007/34'
// Dto. 150/007 arts. 161 bis / ter — the IRAE nexus and the formalities. 161 bis ap. ii requires
// the entity to "emplee a tiempo completo recursos humanos en número acorde a los servicios
// prestados, calificados y remunerados adecuadamente" AND that gastos y costos directos incurred
// in the country exceed 50%. 161 ter lit. c) makes the missing constancia fatal for the whole
// ejercicio. Neither is a thing a wizard can ask about honestly — see `softwareExoneracionNotes`.
const DTO150_161BIS = 'https://www.impo.com.uy/bases/decretos/150-2007/161_BIS'
const DTO150_161TER = 'https://www.impo.com.uy/bases/decretos/150-2007/161_TER'
// Dto. 150/007 art. 6 — the OPTION to liquidate IRAE, and its 3-ejercicio lock-in: "Una vez
// ejercida la opción, deberá continuarse liquidando este impuesto por al menos tres ejercicios".
const DTO150_6 = 'https://www.impo.com.uy/bases/decretos/150-2007/6'
// DGI consultas. NOT norms — Código Tributario art. 74 binds the Administración "con respecto al
// consultante" only, and the criterio may change going forward. They are cited here the same way
// the file already cites Consulta 4.761 for the Literal E: as administrative criterion, never as
// a rule of general application.
const CONSULTA6614 = 'https://www.impo.com.uy/bases/consultas-tributarias/6614-2023'
const CONSULTA6703 = 'https://www.impo.com.uy/bases/consultas-tributarias/6703-2025'
const CONSULTA6356 = 'https://www.impo.com.uy/bases/consultas-tributarias/6356-2021'
const LEY19942 = 'https://www.impo.com.uy/bases/leyes/19942-2021'

// ── CICLO DE VIDA (pausar y cerrar) E IVA DE LAS COMPRAS ──────────────────────────────
/**
 * The date of the lifecycle + IVA-compras audit. A THIRD verification constant, for exactly the
 * reason `V_EXPORT` was a second one: bumping `V` would have re-dated the 89 figures already in
 * this file, silently claiming every one of them was re-checked on this pass. Only the figures
 * stamped with THIS constant were.
 */
const V_CICLO = '2026-08-10'

/**
 * Título 10 art. 13 ("Impuesto a facturar"). The reason a comprobante that does not show the IVA
 * gives no credit: "El importe resultante se incluirá en forma separada en la factura o documento
 * equivalente". Art. 14's credit is "el impuesto correspondiente a las compras" — if the seller
 * never facturó one, there is nothing to deduct.
 */
const TITULO10_13 = 'https://www.impo.com.uy/bases/todgi2023/101-2024/13_T10'
/**
 * Título 10 art. 21 ("Pagos mensuales") — the IVA mínimo of the Literal E, and the article that
 * closes the credit for it: "De surgir un excedente en la liquidación de este último impuesto, el
 * mismo no dará derecho a crédito." Was inlined at its one call site; now it has a name because a
 * second block cites it.
 */
const TITULO10_21 = 'https://www.impo.com.uy/bases/todgi2023/101-2024/21_T10'
/**
 * Dto. 220/998 art. 106, verbatim on the point that matters here: "Los citados contribuyentes no
 * deberán facturar ni liquidar el Impuesto al Valor Agregado correspondiente a sus operaciones".
 */
const DTO220_106 = 'https://www.impo.com.uy/bases/decretos/220-1998/106'
/**
 * Ley 16.713 art. 171. The page invokes it TWICE as an exception ("en ningún caso regirá la
 * exoneración del art. 171") and never as the rule it is. Its own epígrafe fixes the scope:
 * "(Exención Directores, Administradores y Síndicos de sociedades anónimas)", and lit. A exempts
 * those who "no perciben remuneración de clase alguna, debiéndose probar dicho extremo, mediante
 * certificado notarial o contable". So: only the SA, and only if PROVEN. Everyone else's BPS is a
 * ficto that does not switch itself off when the invoicing stops — which is the whole point of
 * `CICLO_DE_VIDA`.
 */
const LEY16713_171 = 'https://www.impo.com.uy/bases/leyes/16713-1995/171'
// gub.uy / BPS trámites. The lifecycle block is a procedure, so its sources are the trámites
// themselves, not norms — the same way `UNIP_TRAMITE` and `SAS_TRAMITE` source the alta.
const TRAMITE_CLAUSURA = 'https://www.gub.uy/tramites/clausura-empresa-unipersonal'
const BPS_CLAUSURA_UNIP = 'https://www.bps.gub.uy/20137/clausura-empresa-unipersonal.html'
const BPS_CLAUSURA_SITUACIONES =
  'https://www.bps.gub.uy/23260/situaciones-particulares-para-la-clausura-de-empresa-unipersonal.html'
const BPS_INACTIVAR = 'https://www.bps.gub.uy/10193/inactivar-empresas.html'
const BPS_INACTIVIDAD_UNIP =
  'https://www.bps.gub.uy/11316/inactividad-de-unipersonal-de-servicios-personales.html'
const BPS_INACTIVIDAD_SAS = 'https://www.bps.gub.uy/22379/'
const BPS_INACTIVIDAD_SOCIO = 'https://www.bps.gub.uy/11317/inactividad-de-socio.html'
const BPS_INACTIVO_DE_OFICIO =
  'https://www.bps.gub.uy/23261/clausura-de-unipersonal-monotributo-o-monotributo-social-mides-inactivo-de-oficio.html'
/**
 * DGI answers the exact question the reader asks ("dejo de facturar unos meses, ¿pago igual?"),
 * and answers it BOTH WAYS depending on e-factura. Verbatim: "La cuota de IVA mínimo se comienza a
 * abonar a partir del mes en que el contribuyente genere el primer ingreso y debe continuar
 * abonándola hasta el último mes del ejercicio, más allá de que en el correr del mismo haya dejado
 * de tener ingresos" — and, for those who document with facturación electrónica, "si en un
 * determinado mes no obtuvo ventas, no estará obligado a abonar la cuota de IVA mínimo por dicho
 * mes". The 3,3% cap of `FIGURES.ivaMinimoTopeEfactura` applied to zero income is zero.
 */
const DGI_IVA_MINIMO_SIN_VENTAS =
  'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/vez-se-comienza-abonar-cuota-iva-minimo-contribuyente-tiene-ventas-puede'

/** Verified 2026 constants. Nothing numeric may live outside this object. */
export const FIGURES = {
  // --- Índices ---
  uiHoy: fig(6.615, 'Unidad Indexada (13/07/2026)', DGI_UI),
  uiCierre2025: fig(6.4237, 'UI al 01/01/2026 (fija los topes 2026)', DGI_UI),
  bpc: fig(6864, 'BPC 2026', BPS_VALORES),
  bfc: fig(1847.96, 'BFC 2026', BPS_VALORES),

  // --- Topes (constantes anuales; NO recalcular con la UI de hoy) ---
  topeMonotributoUnipersonalUi: fig(183_000, 'Tope monotributo unipersonal (UI)', BPS_TOPES),
  topeMonotributoUnipersonalUyu: fig(1_175_537, 'Tope monotributo unipersonal 2026', BPS_TOPES),
  topeMonotributoSociedadUyu: fig(1_959_229, 'Tope monotributo sociedad de hecho 2026', BPS_TOPES),
  topeMonotributoActivosUyu: fig(979_614, 'Tope de activos del monotributo 2026', BPS_TOPES),
  topeLiteralEUi: fig(305_000, 'Tope Literal E (UI)', DGI_LITERAL_E),
  topeLiteralEUyu: fig(1_959_229, 'Tope Literal E 2026', DGI_LITERAL_E),
  // Dec. 150/007 art. 168 lit. b), verbatim: obligados a contabilidad suficiente "siempre que
  // sus ingresos hayan superado en el ejercicio anterior las UI 4:000.000 ... a valores de
  // cierre de ejercicio". Above it, el ficto del art. 64 deja de estar disponible (art. 64:
  // "Los contribuyentes que NO ESTÉN OBLIGADOS a llevar contabilidad suficiente podrán
  // determinar sus rentas netas en forma ficta"). Antes estaba sourced a la página de topes
  // del Literal E de DGI, que no dice nada de esto.
  topeIraePreceptivoUi: fig(
    4_000_000,
    'Tope por encima del cual la contabilidad suficiente es preceptiva y el IRAE ficto deja de estar disponible (UI, ingresos del ejercicio anterior)',
    DEC150_168
  ),
  // The SAME number, set by a DIFFERENT norm for a DIFFERENT taxpayer, and therefore its own
  // Figure. `topeIraePreceptivoUi` (art. 168 lit. b) decides whether an IRAE taxpayer may still
  // use the ficto del art. 64. This one (art. 7) decides whether a servicios-personales IRPF
  // taxpayer stays in the IRPF at all. Sharing one constant between them would have been exactly
  // the source-laundering the module already removed once: one number, one arbitrary URL, two
  // unrelated legal uses. They happen to be equal in 2026; nothing in either norm makes them so.
  topeIrpfIraePreceptivoUi: fig(
    4_000_000,
    'Rentas anuales por servicios personales por encima de las cuales el IRAE es preceptivo desde el primer mes del ejercicio siguiente (UI, rentas del ejercicio, cotización de cierre)',
    DEC150_7
  ),
  // THE THIRD one. Same digits, third unrelated norm — and until this pass the SAS note reused
  // `topeIraePreceptivoUi` (contabilidad suficiente, Dto. 150/007 art. 168) to talk about the
  // IRPF EXEMPTION ON DIVIDENDS, which is Título 7 / Dto. 148/007 art. 34. The file had already
  // split this constant in two for exactly this reason (see the comment above); it just missed
  // the third use. A number is not a source, and three norms that agree on 4.000.000 UI in 2026
  // are still three norms.
  topeDividendosExentosUi: fig(
    4_000_000,
    'Ingresos por debajo de los cuales las utilidades distribuidas por sociedades personales y SAS quedan exentas de IRPF (UI)',
    DTO148_34,
    V_EXPORT
  ),
  topeLocalM2: fig(
    15,
    'Superficie máxima del local (monotributo)',
    'https://www.impo.com.uy/bases/decretos/199-2007'
  ),

  // --- Composición societaria del monotributo (Ley 18.083 art. 70 / Ley 18.874 art. 1) ---
  // Art. 70 es taxativo sobre quién puede ser monotributista: lit. B admite una sociedad
  // de hecho de hasta 2 socios sin dependientes; lit. C la extiende a 3 socios SI son
  // exclusivamente familiares (hasta 4° grado de consanguinidad o 2° de afinidad). El
  // monotributo social MIDES tiene su propio tope de socios (Ley 18.874 art. 1): no es el
  // mismo número y no debe copiarse del monotributo común.
  monotributoSociosMaxSinFamilia: fig(
    2,
    'Monotributo: máx. de socios en sociedad de hecho sin vínculo familiar (art. 70 lit. B)',
    LEY18083_70
  ),
  monotributoSociosMaxFamilia: fig(
    3,
    'Monotributo: máx. de socios en sociedad de hecho integrada exclusivamente por familiares (art. 70 lit. C)',
    LEY18083_70
  ),
  monotributoSocialSociosMax: fig(
    5,
    'Monotributo Social MIDES: máx. de socios del emprendimiento asociativo (art. 1 lit. B)',
    LEY18874_1
  ),

  // --- Pluralidad societaria (Ley 16.060 art. 1) ---
  // "Habrá sociedad comercial cuando DOS O MÁS personas, físicas o jurídicas se obliguen a
  // realizar aportes". This is the norm that sets the 2-person floor — for the SRL, for the
  // SA, and for the sociedad de hecho alike. It is NOT art. 223, which only caps the SRL at
  // 50 socios and sets no minimum at all. The SAS is the express exception: Ley 19.820
  // art. 11 lets it be constituted "por una persona física".
  pluralidadMinimaSocios: fig(
    2,
    'Mínimo de personas para que haya sociedad comercial (Ley 16.060 art. 1)',
    LEY16060_1
  ),

  // --- Monotributo (BPS, vigencia enero 2026) ---
  monoPlenoSinFonasa: fig(2637, 'Monotributo pleno, sin FONASA', BPS_MONO),
  // 6.327 and 7.219 are NOT on the HTML page (it publishes only the "con hijos" columns).
  // They are in the PDF, block "Aporte total", row "Con opción al SNIS". See BPS_MONO_PDF.
  monoPlenoFonasaSolo: fig(
    6327,
    'Monotributo pleno, con FONASA, sin cónyuge ni hijos',
    BPS_MONO_PDF
  ),
  monoPlenoFonasaHijos: fig(6996, 'Monotributo pleno, con FONASA, con hijos', BPS_MONO),
  monoPlenoFonasaConyuge: fig(7219, 'Monotributo pleno, con FONASA, con cónyuge', BPS_MONO_PDF),
  monoPlenoFonasaConyugeHijos: fig(
    7888,
    'Monotributo pleno, con FONASA, con cónyuge e hijos',
    BPS_MONO
  ),
  // La gradualidad de la Ley 19.942 rebaja el JUBILATORIO (522 / 1.045 / 2.088), no el
  // FONASA: el aporte al SNS es el mismo en los tres tramos (4.239 solo, 4.908 con hijos,
  // 5.131 con cónyuge, 5.800 con cónyuge e hijos). Por eso las cuatro columnas familiares
  // existen en los años 1 y 2 igual que en el régimen pleno — y cobrarle a todos la columna
  // "solo" durante la rampa subfacturaba hasta $1.561/mes al monotributista con familia.
  // Fuente: BPS, "monotributo-ley-19.942---2026.pdf", bloque "Aporte total" (con opción al
  // SNIS), que es inequívoco donde los encabezados del HTML no lo son.
  monoAnio1SinFonasa: fig(1071, 'Monotributo año 1 (25%), sin FONASA', BPS_MONO_GRAD),
  // 4.761 / 5.653 / 5.284 / 6.176: the HTML page publishes only the "con hijos" columns. These
  // four are in the PDF, block "Aporte total", row "Con opción al SNIS". See BPS_MONO_GRAD_PDF.
  monoAnio1FonasaSolo: fig(
    4761,
    'Monotributo año 1 (25%), con FONASA, sin cónyuge ni hijos',
    BPS_MONO_GRAD_PDF
  ),
  monoAnio1FonasaHijos: fig(5430, 'Monotributo año 1 (25%), con FONASA, con hijos', BPS_MONO_GRAD),
  monoAnio1FonasaConyuge: fig(
    5653,
    'Monotributo año 1 (25%), con FONASA, con cónyuge',
    BPS_MONO_GRAD_PDF
  ),
  monoAnio1FonasaConyugeHijos: fig(
    6322,
    'Monotributo año 1 (25%), con FONASA, con cónyuge e hijos',
    BPS_MONO_GRAD
  ),
  monoAnio2SinFonasa: fig(1594, 'Monotributo año 2 (50%), sin FONASA', BPS_MONO_GRAD),
  monoAnio2FonasaSolo: fig(
    5284,
    'Monotributo año 2 (50%), con FONASA, sin cónyuge ni hijos',
    BPS_MONO_GRAD_PDF
  ),
  monoAnio2FonasaHijos: fig(5953, 'Monotributo año 2 (50%), con FONASA, con hijos', BPS_MONO_GRAD),
  monoAnio2FonasaConyuge: fig(
    6176,
    'Monotributo año 2 (50%), con FONASA, con cónyuge',
    BPS_MONO_GRAD_PDF
  ),
  monoAnio2FonasaConyugeHijos: fig(
    6845,
    'Monotributo año 2 (50%), con FONASA, con cónyuge e hijos',
    BPS_MONO_GRAD
  ),

  // Monotributo de una SOCIEDAD DE HECHO: BPS publica el aporte POR SOCIO y lo multiplica
  // por la cantidad de socios (tabla "Monotributo: sociedad de hecho ley 19.942": un socio
  // 522/1.045/2.088, dos socios 1.045/2.088/4.176, tres socios 1.566/3.132/6.265). Esa
  // tabla NO tiene columna de FONASA/SNS: BPS no la publica. No la inventamos.
  monoSocioSociedadHechoAnio1: fig(
    522,
    'Monotributo sociedad de hecho, año 1 (25%): jubilatorio + FRL por socio',
    BPS_MONO_GRAD
  ),
  monoSocioSociedadHechoAnio2: fig(
    1045,
    'Monotributo sociedad de hecho, año 2 (50%): jubilatorio + FRL por socio',
    BPS_MONO_GRAD
  ),
  monoSocioSociedadHecho: fig(2088, 'Monotributo, jubilatorio + FRL por socio', BPS_MONO),

  // --- Monotributo Social MIDES ---
  monoSocialAnio1SinFonasa: fig(659, 'Monotributo social año 1 (25%), sin FONASA', BPS_MONO_SOCIAL),
  monoSocialAnio2SinFonasa: fig(
    1320,
    'Monotributo social año 2 (50%), sin FONASA',
    BPS_MONO_SOCIAL
  ),
  monoSocialAnio3SinFonasa: fig(
    1979,
    'Monotributo social año 3 (75%), sin FONASA',
    BPS_MONO_SOCIAL
  ),

  // --- BPS del titular / socios ---
  // BPS "Industria y Comercio", tabla "Empresas unipersonales sin dependientes → Aporte total
  // del beneficiario del SNS", 1.ª categoría, 11 BFC, monto gravado 20.328. BPS publishes FOUR
  // family columns, not one:
  //     sin cónyuge · sin hijos (SS 15) =  8.833
  //     sin cónyuge · con hijos (SS 1)  =  9.502   (+669)
  //     con cónyuge · sin hijos (SS 17) =  9.725   (+892)
  //     con cónyuge · con hijos (SS 16) = 10.394   (+1.561)
  // Charging every unipersonal the "solo" column was the same defect the monotributo had last
  // round, one regime over — and it handed Literal E a fake advantage of up to $1.561/mes over
  // the monotributo (which HAD been fixed) in the single comparison this page exists to decide.
  // The deltas are identical to the monotributo's, which is what confirms the mapping: it is
  // the same FONASA supplement in both tables.
  bpsUnipersonalPleno: fig(8833, 'BPS titular unipersonal (11 BFC, FONASA, soltero)', BPS_IC),
  bpsUnipersonalPlenoHijos: fig(9502, 'BPS titular unipersonal, con hijos', BPS_IC),
  bpsUnipersonalPlenoConyuge: fig(9725, 'BPS titular unipersonal, con cónyuge', BPS_IC),
  bpsUnipersonalPlenoConyugeHijos: fig(
    10_394,
    'BPS titular unipersonal, con cónyuge e hijos',
    BPS_IC
  ),
  // The Ley 19.889 ramp publishes the SAME four columns in each of its year tables (BPS_GRADUAL,
  // "Unipersonales", 1.ª cat / 11 BFC). Nothing here had to be derived.
  bpsUnipersonalAnio1: fig(7689, 'BPS titular unipersonal, año 1 (Ley 19.889)', BPS_GRADUAL),
  bpsUnipersonalAnio1Hijos: fig(8358, 'BPS titular unipersonal, año 1, con hijos', BPS_GRADUAL),
  bpsUnipersonalAnio1Conyuge: fig(8581, 'BPS titular unipersonal, año 1, con cónyuge', BPS_GRADUAL),
  bpsUnipersonalAnio1ConyugeHijos: fig(
    9250,
    'BPS titular unipersonal, año 1, con cónyuge e hijos',
    BPS_GRADUAL
  ),
  bpsUnipersonalAnio2: fig(8070, 'BPS titular unipersonal, año 2', BPS_GRADUAL),
  bpsUnipersonalAnio2Hijos: fig(8739, 'BPS titular unipersonal, año 2, con hijos', BPS_GRADUAL),
  bpsUnipersonalAnio2Conyuge: fig(8962, 'BPS titular unipersonal, año 2, con cónyuge', BPS_GRADUAL),
  bpsUnipersonalAnio2ConyugeHijos: fig(
    9631,
    'BPS titular unipersonal, año 2, con cónyuge e hijos',
    BPS_GRADUAL
  ),
  bpsUnipersonalAnio3: fig(8451, 'BPS titular unipersonal, año 3', BPS_GRADUAL),
  bpsUnipersonalAnio3Hijos: fig(9120, 'BPS titular unipersonal, año 3, con hijos', BPS_GRADUAL),
  bpsUnipersonalAnio3Conyuge: fig(9343, 'BPS titular unipersonal, año 3, con cónyuge', BPS_GRADUAL),
  bpsUnipersonalAnio3ConyugeHijos: fig(
    10_012,
    'BPS titular unipersonal, año 3, con cónyuge e hijos',
    BPS_GRADUAL
  ),
  // The module USED to assert — in a comment and in a user-facing note — that BPS "does NOT
  // publish a ramped version of this column". It does. BPS_GRADUAL carries "Con aporte al SNS
  // por actividad dependiente (SS 2, 28, 29 y 30)" in all four year tables: 3.999 / 4.380 /
  // 4.761 / 5.143. We were overcharging a brand-new Literal E titular by $1.144/mes and telling
  // them BPS had not published the number that was sitting on BPS's page.
  bpsUnipersonalConFonasaDeEmpleo: fig(
    5143,
    'BPS titular que ya aporta FONASA por un empleo',
    BPS_IC
  ),
  bpsUnipersonalConFonasaDeEmpleoAnio1: fig(
    3999,
    'BPS titular con FONASA por un empleo, año 1 (Ley 19.889)',
    BPS_GRADUAL
  ),
  bpsUnipersonalConFonasaDeEmpleoAnio2: fig(
    4380,
    'BPS titular con FONASA por un empleo, año 2',
    BPS_GRADUAL
  ),
  bpsUnipersonalConFonasaDeEmpleoAnio3: fig(
    4761,
    'BPS titular con FONASA por un empleo, año 3',
    BPS_GRADUAL
  ),
  // BPS_GRADUAL, tabla "Sociedades de hecho y SRL", footnote: "(*) Los socios de SRL aportan
  // como mínimo por la SEGUNDA CATEGORÍA" (15 BFC) — which is the authority for this figure,
  // and for the sociedad de hecho's 1.ª categoría (11 BFC) one below. Both tables are indexed
  // by a "Cant. socios" column: the charge is PER SOCIO, and Ley 16.713 art. 172 conditions it
  // on the socio developing activity in the company.
  bpsSocioSrl: fig(6265, 'BPS socio de SRL con actividad (15 BFC, sin FONASA)', BPS_IC),
  // BPS "Industria y comercio", tabla "Sociedad de hecho sin dependientes": 1 socio, 11 BFC,
  // monto gravado 20.328 → total a pagar 4.594. Es POR SOCIO, y NO incluye FONASA (igual que
  // el socio de SRL). No es el titular de la unipersonal (8.833 = 11 BFC + FONASA): el socio
  // de una sociedad personal no queda amparado por el FONASA por esta actividad.
  bpsSocioSociedadHecho: fig(
    4594,
    'BPS socio de sociedad de hecho sin dependientes (11 BFC, sin FONASA)',
    BPS_IC
  ),
  // The SAS administrator sits in the SAME "beneficiario del SNS" table as the unipersonal
  // titular, one categoría up (2.ª, 15 BFC), and therefore carries the SAME four family
  // columns — 10.504 / 11.173 / 11.396 / 12.065, the identical +669/+892/+1.561 supplement.
  // It ignored `family` too: the same defect as the unipersonal, one regime over. Ley 19.820
  // art. 43 in fine puts it beyond doubt that the FONASA columns are the right ones: the
  // administrator queda "incorporado al Seguro Nacional de Salud regulado por la Ley 18.211".
  bpsAdminSas: fig(10_504, 'BPS administrador de SAS (15 BFC, FONASA obligatorio)', BPS_IC),
  bpsAdminSasHijos: fig(11_173, 'BPS administrador de SAS, con hijos', BPS_IC),
  bpsAdminSasConyuge: fig(11_396, 'BPS administrador de SAS, con cónyuge', BPS_IC),
  bpsAdminSasConyugeHijos: fig(12_065, 'BPS administrador de SAS, con cónyuge e hijos', BPS_IC),

  // --- IVA mínimo (Literal E) ---
  ivaMinimo: fig(5910, 'Cuota de IVA mínimo 2026', DGI_IVA_MINIMO),
  ivaMinimoAnio1: fig(1478, 'IVA mínimo año 1 (25%)', DGI_IVA_MINIMO),
  ivaMinimoAnio2: fig(2955, 'IVA mínimo año 2 (50%)', DGI_IVA_MINIMO),
  ivaMinimoTopeEfactura: fig(
    0.033,
    'Tope: 3,3% de los ingresos del mes con e-factura',
    DGI_EFACTURA_BENEF
  ),

  // --- IVA: las dos tasas que existen ---
  // Título 10 art. 18 publishes exactly two alícuotas. Neither is zero — which is why the page
  // must not say "IVA tasa 0%" about an export: the operation is NOT TAXED (art. 5), and that is
  // a different legal animal from a zero rate (and from an exención, whose credit is prorated).
  ivaTasaBasica: fig(0.22, 'Tasa básica de IVA', TITULO10_34, V_EXPORT),
  ivaTasaMinima: fig(0.1, 'Tasa mínima de IVA', TITULO10_34, V_EXPORT),

  // --- Sociedades ---
  irae: fig(0.25, 'Tasa de IRAE', 'https://www.impo.com.uy/bases/todgi-2023/4-2024'),
  irpfDividendos: fig(
    0.07,
    'IRPF Cat. I sobre dividendos',
    'https://www.impo.com.uy/bases/todgi-2023/7-2024'
  ),
  icosaConstitucion: fig(55_732, 'ICOSA a la constitución (solo SA)', DGI_ICOSA),
  icosaAnual: fig(27_866, 'ICOSA anual (solo SA)', DGI_ICOSA),

  // --- Costos de constitución ---
  setupUnipersonal: fig(
    stampAmount('declaration', 2027),
    'Timbre profesional de 2027 (unipersonal)',
    STAMP_VALUES_URL
  ),
  setupSas: fig(2530, 'Costo estatal SAS digital (DGR + DGI + BPS)', SAS_TRAMITE),
  setupSrl: fig(
    2 * stampAmount('declaration', 2027),
    'Timbres SRL de 2027 (sin publicaciones ni escribano)',
    STAMP_VALUES_URL
  ),

  // --- IRPF Cat. II ---
  irpfFictoGastos: fig(0.3, 'Ficto de gastos deducible (IRPF Cat. II)', IRPF_ESCALA),
  irpfMinimoNoImponibleMensual: fig(48_048, 'Mínimo no imponible mensual (7 BPC)', IRPF_ESCALA),

  // --- Servicios personales: BPS (verificado en Task 1) ---
  // El aporte NO es "ficto o ingreso real": es LAS DOS COSAS A LA VEZ.
  // Jubilatorio + FRL sobre un ficto FIJO, y FONASA sobre lo realmente facturado.
  spJubilatorioFicto: fig(
    4594,
    'Jubilatorio + FRL de servicios personales (11 BFC, columna SS 9/SS 99)',
    BPS_IC
  ),
  spFonasaCoefIrpf: fig(
    0.7,
    'Base de FONASA = facturado sin IVA × 70% (IRPF)',
    'https://www.bps.gub.uy/7524/base-de-calculo.html'
  ),
  spFonasaTasaSolo: fig(
    0.045,
    'Tasa FONASA personal, sin cónyuge ni hijos (base > 2,5 BPC)',
    'https://www.bps.gub.uy/10314/tasas-fonasa.html'
  ),
  spFonasaTasaHijos: fig(
    0.06,
    'Tasa FONASA personal, con hijos',
    'https://www.bps.gub.uy/10314/tasas-fonasa.html'
  ),
  spFonasaTasaConyuge: fig(
    0.065,
    'Tasa FONASA personal, con cónyuge',
    'https://www.bps.gub.uy/10314/tasas-fonasa.html'
  ),
  spFonasaTasaConyugeHijos: fig(
    0.08,
    'Tasa FONASA personal, con cónyuge e hijos',
    'https://www.bps.gub.uy/10314/tasas-fonasa.html'
  ),
  spFonasaMinimo: fig(
    5020,
    'Aporte mínimo mensual al FONASA, actividad exclusiva (75% del CPE, Decreto 25/026)',
    'https://www.bps.gub.uy/21425/actividad-exclusiva.html'
  ),
  spFacturacionMinimaAnualBpc: fig(
    30,
    'Facturación mínima anual (30 BPC) para conservar la cobertura FONASA',
    'https://www.bps.gub.uy/21425/actividad-exclusiva.html'
  ),

  // --- Ficto jubilatorio de referencia (monotributo) ---
  // BPS, verbatim: "realizan sus aportes jubilatorios y el Fondo de Reconversión Laboral
  // (FRL) sobre la base de un monto predeterminado que equivale a 5 BFC" — a DIFFERENT,
  // smaller ficto than the 11 BFC of the unipersonal titular.
  monoBfcFicto: fig(
    5,
    'BFC del ficto jubilatorio del monotributo (a diferencia de las 11 BFC de la unipersonal)',
    'https://www.bps.gub.uy/10444/aportacion-de-monotributo.html'
  ),

  // --- Ciclo de vida: plazos y pruebas de la pausa y del cierre ---
  // Two DIFFERENT trámites publish the SAME 30 días corridos, and they get two Figures for the
  // same reason `topeIraePreceptivoUi` / `topeIrpfIraePreceptivoUi` / `topeDividendosExentosUi`
  // are three: one number, three norms, three uses. Sharing one constant between the clausura and
  // the inactividad would source whichever page happened to win to a trámite it does not describe.
  plazoClausuraDias: fig(
    30,
    'Plazo para comunicar la clausura ante DGI y BPS (días corridos desde la fecha de clausura)',
    TRAMITE_CLAUSURA,
    V_CICLO
  ),
  plazoInactividadDias: fig(
    30,
    'Plazo para declarar la inactividad ante BPS (días corridos desde la fecha de inactividad)',
    BPS_INACTIVIDAD_UNIP,
    V_CICLO
  ),
  inactividadRetroactivaDias: fig(
    90,
    'Antigüedad de la inactividad a partir de la cual BPS exige documentación adicional (días)',
    BPS_INACTIVIDAD_UNIP,
    V_CICLO
  ),
  actaNotarialTestigos: fig(
    3,
    'Testigos del acta notarial de declaración que BPS admite cuando no hay certificado',
    BPS_INACTIVIDAD_UNIP,
    V_CICLO
  ),
  inactivacionDeOficioMeses: fig(
    2,
    'Meses consecutivos sin pago tras los cuales BPS inactiva de oficio al monotributista',
    BPS_INACTIVO_DE_OFICIO,
    V_CICLO
  ),
  // ROUND-4 — same "one number, two norms, two uses" discipline as the two 30-day plazos above:
  // this is NOT BPS's inactividad plazo, it is the CJPPU's "no ejercicio" plazo (Ley 17.738
  // art. 65, "dentro de los 90 (noventa) días"). It gets its own Figure so the page can name the
  // difference between the two trámites instead of collapsing them, and so the number in the
  // prose cannot drift from the article it comes from.
  plazoNoEjercicioCjppuDias: fig(
    90,
    'Plazo para formular la declaración jurada de no ejercicio ante la CJPPU (días)',
    LEY17738_65,
    V_CICLO
  ),

  // NOTE — `gradualidadAnio2Umbral` / `gradualidadAnio3Umbral` USED to live here and were
  // REMOVED (IMPORTANT 7). They were tier ORDINALS ("año 2", "año 3"), not quantities: each
  // was handed one arbitrary source and then used across four different legal regimes — the
  // "año 3" boundary was sourced to Ley 18.874 (monotributo SOCIAL) while deciding the Ley
  // 19.889 UNIPERSONAL boundary, a different law entirely. Both the AST guard and the
  // primary-domain test passed while the citation attached to the number did not support its
  // use: the exact failure the guard exists to prevent, wearing compliance as a costume. And
  // if the page ever iterates FIGURES to render "Fuentes", they would have shown up as
  // sourced legal figures. They are not. The ramps are arrays now (see `rampPick`), and the
  // boundaries are their INDICES — which is all they ever were. The VALUES in each ramp are
  // still Figures, each sourced to the norm that actually publishes it.
} as const satisfies Record<string, Figure>

/**
 * Monthly IRPF Cat. II scale for 2026, in UYU. `upTo: null` = top bracket.
 * Carries its own provenance (like a `Figure`) because it is a table, not a
 * single value, so it can't be built with `fig()`.
 */
export const IRPF_CAT2 = {
  source: IRPF_ESCALA,
  verifiedAt: V,
  brackets: Object.freeze([
    { upTo: 48_048, rate: 0 },
    { upTo: 68_640, rate: 0.1 },
    { upTo: 102_960, rate: 0.15 },
    { upTo: 205_920, rate: 0.24 },
    { upTo: 343_200, rate: 0.25 },
    { upTo: 514_800, rate: 0.27 },
    { upTo: 789_360, rate: 0.31 },
    { upTo: null, rate: 0.36 },
  ]) as ReadonlyArray<{ upTo: number | null; rate: number }>,
} as const

/**
 * IRAE ficto: the empresarial scale of Decreto 150/007 art. 64 (inciso 3º, redacción dada
 * por Dec. 71/023), for ejercicios iniciados a partir del 1/1/2023. Carries its own
 * provenance, like `IRPF_CAT2`, because it is a table rather than a single value.
 *
 * The brackets are denominated in UI and run on the ANNUAL "ventas, servicios y demás
 * rentas brutas del ejercicio". The resulting renta neta ficta is then taxed at
 * `FIGURES.irae` (25%).
 *
 * MARGINAL, NOT A SINGLE-RATE LOOKUP — and the article settles it in its own words.
 * Inciso 3º, verbatim:
 *
 *   "Para ejercicios iniciados a partir del 1º de enero de 2023, a las ventas, servicios y
 *    demás rentas brutas del ejercicio COMPRENDIDAS EN CADA TRAMO, se aplicará el porcentaje
 *    correspondiente A DICHO TRAMO, de acuerdo a la siguiente escala".
 *
 * "comprendidas en cada tramo ... el porcentaje correspondiente a dicho tramo" is a
 * bracket-by-bracket instruction: each SLICE of revenue carries its own percentage. The
 * contrast with the inciso it replaced is deliberate and decisive — the old (pre-2023)
 * scale, still visible right above it in the norm, WAS a lookup: "la renta neta se
 * determinará ... a la cifra que resulte de MULTIPLICAR las ventas, servicios y demás
 * rentas brutas del ejercicio POR EL PORCENTAJE QUE CORRESPONDA según la siguiente escala".
 * The 2023 redacción swapped that wording out. So: marginal.
 *
 * (Had the text been ambiguous, the conservative reading — the one that does not understate
 * the tax — would have been the single-rate lookup, since the upper tramos are far higher.
 * It is not ambiguous, so we implement what it says.)
 */
export const IRAE_FICTO = {
  source: DEC150_64,
  verifiedAt: V,
  brackets: Object.freeze([
    { upToUi: 1_000_000, rate: 0.12 },
    { upToUi: 2_000_000, rate: 0.14 },
    { upToUi: 3_000_000, rate: 0.48 },
    { upToUi: null, rate: 0.6 },
  ]) as ReadonlyArray<{ upToUi: number | null; rate: number }>,
} as const

/**
 * UYU value of `unidades` UI at TODAY's UI.
 *
 * Correct for the art. 64 TRAMOS, and only for them: art. 64 denominates its scale in UI and
 * says nothing whatsoever about the date at which to value them, so today's UI is our
 * disclosed approximation (and `iraeFictoMonthly` discloses it). It is NOT correct for the
 * art. 168 tope — see `uiToUyuCierre`.
 */
const uiToUyuHoy = (unidades: number): number => unidades * FIGURES.uiHoy.value

/**
 * UYU value of `unidades` UI at the UI de CIERRE DE EJERCICIO.
 *
 * MINOR 5 — the art. 168 tope used to be converted with `uiHoy`, a value that moves every
 * single day, when the norm expressly fixes the date. Art. 168 lit. b), verbatim: obligados a
 * contabilidad suficiente "siempre que sus ingresos hayan superado en el ejercicio anterior las
 * UI 4:000.000 ... A VALORES DE CIERRE DE EJERCICIO". Lit. c) repeats it in so many words: "A
 * tales efectos se tomará la cotización de la unidad indexada vigente AL CIERRE DE EJERCICIO."
 *
 * `FIGURES.uiCierre2025` was already in the file, labelled "fija los topes 2026", and was
 * referenced NOWHERE. It is the right number and this is the one place it belongs.
 */
const uiToUyuCierre = (unidades: number): number => unidades * FIGURES.uiCierre2025.value

/**
 * Renta neta ficta (ANNUAL, UYU) for an annual gross revenue, applying the art. 64 tramos
 * marginally. Exported so the tests can pin the arithmetic independently of `estimateCost`.
 *
 * Does NOT deduct "los sueldos de dueños o socios admitidos por la reglamentación", which
 * art. 64 subtracts from the ficto — we do not collect whether the owner draws a sueldo. The
 * omission is CONSERVATIVE (it overstates the IRAE); `estimateCost` discloses it.
 */
export function iraeFictoRentaNetaAnual(annualRevenueUyu: number): number {
  if (annualRevenueUyu <= 0) return 0
  let renta = 0
  let floor = 0
  for (const b of IRAE_FICTO.brackets) {
    const ceiling = b.upToUi === null ? Infinity : uiToUyuHoy(b.upToUi)
    if (annualRevenueUyu <= floor) break
    const slice = Math.min(annualRevenueUyu, ceiling) - floor
    renta += slice * b.rate
    floor = ceiling
  }
  return renta
}

/**
 * Is the ficto legally available at this revenue? Dec. 150/007 art. 168 lit. b): above
 * UI 4.000.000 of ingresos, contabilidad suficiente is PRECEPTIVA, and art. 64 opens with
 * "Los contribuyentes que NO ESTÉN OBLIGADOS a llevar contabilidad suficiente podrán
 * determinar sus rentas netas en forma ficta". Above the tope, the tax is IRAE REAL — 25%
 * of (ingresos − gastos reales) — which depends on an expense structure this model does not
 * have, and must not be faked by extrapolating the ficto past its legal range.
 *
 * Approximation we own: the norm tests the ingresos of the EJERCICIO ANTERIOR, and we only have
 * the visitor's estimate for the CURRENT one. We no longer compound that with a second error —
 * the tope itself is now valued at the UI de cierre the norm names (`uiToUyuCierre`), not at
 * today's UI, which moves daily and would slide the boundary under the reader's feet.
 */
function iraeFictoDisponible(annualRevenueUyu: number): boolean {
  return annualRevenueUyu <= uiToUyuCierre(FIGURES.topeIraePreceptivoUi.value)
}

/**
 * Has this servicios-personales provider crossed the límite that makes the IRAE PRECEPTIVO?
 *
 * ROUND-3 CRITICAL 2. `applyGates` had no revenue gate at all on `irpf-servicios`, and
 * `irpfCat2Monthly` always returns a number — so the regime stayed `comparable` at ANY revenue,
 * and the page recommended IRPF Cat. II, with a precise monthly total, on the very screen whose
 * comparison table said the IRAE was preceptivo above the tope. `unipersonal-irae` and `sas`
 * said "No calculable" at the same revenue. The same visitor, three regimes, two answers.
 *
 * Dto. 150/007 art. 7 (verbatim at `DEC150_7`): the rentas of THE EJERCICIO are compared against
 * UI 4.000.000 at the COTIZACIÓN DE CIERRE, and above it the IRAE must be liquidated "a partir
 * del primer mes del ejercicio siguiente". Note what the article does NOT say: it does not
 * expel anyone from the IRPF in the current ejercicio. So this is not an exclusion — it is the
 * end of the road, one ejercicio out, and the honest thing is to refuse to put a monthly price
 * on a path the law closes within the year.
 */
function irpfIraePreceptivo(annualRevenueUyu: number): boolean {
  return annualRevenueUyu > uiToUyuCierre(FIGURES.topeIrpfIraePreceptivoUi.value)
}

/**
 * NOBODY IS IN THE COMPANY — and until ROUND-3, nothing noticed.
 *
 * The wizard can be told, at the same time, that NO socio works in the company ("la maneja un
 * gerente contratado") and that there are NO dependientes. Those two answers cannot both be
 * true: a hired gerente IS a dependiente, and with neither socios nor dependientes there is
 * nobody left to perform the activity at all.
 *
 * It is not a harmless inconsistency, because both regimes below are priced off BPS's
 * "SIN DEPENDIENTES" tables — and for the monotributo the "sin dependientes" is not a table
 * heading but the law itself (Ley 18.083 art. 70 lits. B y C). Multiplying a per-socio figure by
 * zero produced $0/mes, `bpsUnknown: false`, `comparable: true` — and the ranker duly put
 * Monotributo · TOTAL MENSUAL $0 first, three clicks from the wizard's defaults.
 *
 * A contradiction is an UNKNOWN, not a zero. We say which two answers collide and ask for one
 * of them again. (The SRL is deliberately NOT here: art. 172 charges only socios "que
 * desarrollen actividad", and an SRL whose cuotistas are purely capitalist is an ordinary,
 * lawful shape whose measured zero the module already blesses.)
 */
function nadieEnLaEmpresa(input: WizardInput): boolean {
  return input.people === 'socios' && input.sociosActivos === 0 && input.employees === 0
}

// =======================================================================================
// EXPORTAR — the answer that used to change nothing
// =======================================================================================

/**
 * Does any part of this visitor's turnover go abroad?
 *
 * `'mixto'` counts: it is "part consumidores finales, part empresas", and either part can be
 * foreign. The notes this gates are all conditional in their own text ("si el servicio encuadra
 * en…"), so including `'mixto'` shows a true statement to someone it may apply to, whereas
 * excluding it would hide a true statement from someone it does apply to.
 */
function exporta(input: WizardInput): boolean {
  return input.clients === 'exterior' || input.clients === 'mixto'
}

/**
 * A block of notes together with the norms that back them. Every helper below returns one, so a
 * conditional claim and its citation are produced by the same expression and cannot drift apart —
 * you cannot add a sentence here without deciding what sources it.
 */
interface NoteBlock {
  notes: string[]
  sources: Source[]
}

const EMPTY_NOTES: NoteBlock = { notes: [], sources: [] }

/** `L` entries are `{norm, url}`; a `Source` is `{label, url}`. Same fact, two shapes. */
const src = (l: { norm: string; url: string }): Source => ({ label: l.norm, url: l.url })

/** Sells services (pure or mixed) — the side of `sells` the export rules mostly turn on. */
function vendeServicios(input: WizardInput): boolean {
  return input.sells === 'servicios' || input.sells === 'ambos'
}

/**
 * A solo software exporter whose IRPF may be exonerated by Título 7 art. 38 lit. K.
 *
 * `people === 'solo'` is deliberate and not a simplification: the lit. K exoneration is an IRPF
 * one, and IRPF Cat. II is the tax of a PERSONA FÍSICA prestando servicios personales. A
 * sociedad is not in that tax at all.
 */
function exoneracionIrpfSoftwareEnJuego(input: WizardInput): boolean {
  return (
    input.actividadSoftware === true &&
    input.clients === 'exterior' &&
    vendeServicios(input) &&
    input.people === 'solo' &&
    // `'propio'` closes this door, and not out of caution: DGI's reading of the capital+trabajo
    // test for THIS rubro (Consulta 6.703) puts a developer working on their own equipment in the
    // IRAE, and the lit. K exoneration is an IRPF one. Offering it to them would contradict, in
    // the same verdict, the gate `applyGates` puts on `irpf-servicios` for exactly that answer.
    // `undefined` keeps it open on purpose: an unasked question is not a "no".
    input.equipoDeTrabajo !== 'propio'
  )
}

/**
 * THE IVA NOTE, told once and told CONDITIONALLY — the defect this replaces had all three
 * failure modes at once. The old note (a) lived only in `irpf-servicios`, the one regime among
 * six; (b) fired unconditionally, so someone who answered "Consumidor final" read about their
 * exports; and (c) said "el IVA es tasa 0%", which is not what the norm does.
 *
 * The three legal points it now makes, none of which the page made before:
 *   1. The list is TAXATIVE. Título 10 art. 5 does not define exportación de servicios — it
 *      delegates ("aquellas exportaciones de servicios QUE DETERMINE EL PODER EJECUTIVO"), and
 *      Dto. 220/998 art. 34 opens "Las operaciones comprendidas en el concepto de exportación de
 *      servicios SON:". DGI, Consulta 6.635: "listadas taxativamente". Outside the list you pay
 *      IVA even with a foreign client. "Mi cliente está afuera" is not an IVA answer.
 *   2. It is NOT a 0% rate. Art. 18 publishes two alícuotas, 22% and 10%; neither is zero. The
 *      operation is NOT TAXED (art. 5) and the input credit survives (art. 14) — which is also
 *      why it is not an EXENCIÓN, whose credit art. 14 makes you prorate.
 *   3. Exporting does not move the income tax. Título 4 art. 16 fixes fuente uruguaya by where
 *      the activity is performed, "con independencia de la nacionalidad, domicilio o residencia
 *      de quienes intervengan". A reader who learns their IVA went to zero must not conclude
 *      their IRAE/IRPF did too.
 *
 * `bienes` gets its own sentence because the norm does: exports of GOODS are excluded by art. 5
 * itself, with no Poder Ejecutivo list in between.
 */
function ivaExportacionNotes(input: WizardInput): NoteBlock {
  if (!exporta(input)) return EMPTY_NOTES
  const out: string[] = []
  const srcs: Source[] = []
  const mixto = input.clients === 'mixto'
  const prefijo = mixto ? 'Por la parte que vendas al exterior: ' : ''

  if (input.sells === 'bienes' || input.sells === 'ambos') {
    srcs.push(src(L.titulo10_5))
    out.push(
      `${prefijo}la exportación de BIENES no está gravada por IVA directamente por la ley (Título 10 art. 5: "no lo estarán las exportaciones de bienes"), sin necesidad de que ningún decreto la habilite, y conservás el crédito del IVA de tus compras.`
    )
  }
  if (vendeServicios(input)) {
    srcs.push(src(L.titulo10_5), src(L.dto220_34), src(L.titulo10_14))
    out.push(
      `${prefijo}con los SERVICIOS no alcanza con que el cliente esté afuera. Si tu servicio no encuadra en ningún numeral del Dto. 220/998 art. 34, pagás IVA aunque factures al exterior.\n` +
        '- Qué dice la ley: no define "exportación de servicios": delega en el Poder Ejecutivo (Título 10 art. 5, "aquellas exportaciones de servicios que determine el Poder Ejecutivo").\n' +
        '- Qué dice el decreto: el art. 34 abre con "Las operaciones comprendidas en el concepto de exportación de servicios SON:", una lista TAXATIVA (así la llama DGI en la Consulta 6.635).\n' +
        '- Software: está en el numeral 11 de esa lista.'
    )
    out.push(
      `Y no es una "tasa 0%": esa alícuota no existe (el Título 10 publica dos, ${pct(FIGURES.ivaTasaBasica.value)} y ${pct(FIGURES.ivaTasaMinima.value)}). La operación NO ESTÁ GRAVADA por territorialidad (art. 5) y aun así conservás el crédito del IVA de tus compras, que se devuelve o se imputa a otros impuestos y aportes (art. 14). No es lo mismo que una exención, donde el crédito hay que prorratearlo.`
    )
  }
  srcs.push(src(L.titulo4_16))
  out.push(
    'Ojo con la conclusión de más: exportar puede llevarte el IVA a cero, pero NO mueve el impuesto a la renta. El Título 4 art. 16 considera de fuente uruguaya las rentas por actividades desarrolladas en la República "con independencia de la nacionalidad, domicilio o residencia de quienes intervengan en las operaciones". Si el trabajo lo hacés desde acá, el IRAE o el IRPF se pagan igual.'
  )
  return { notes: out, sources: srcs }
}

/**
 * THE IRAE SOFTWARE EXONERATION (Título 4 art. 66 lit. S), told per regime — because the norm
 * itself is told per regime. Its alcance subjetivo is a closed list, and which side of that list
 * a visitor is on is decided by the legal form they are asking us about.
 *
 * What this deliberately does NOT do is put a number on it. Modelling the exoneration as a
 * discount would make the SAS flat-cheap and win every comparison above ~USD 95k/año — off three
 * facts a wizard cannot honestly ask about:
 *   1. >50% de los gastos y costos directos incurridos en el país (art. 66 lit. S num. 2);
 *   2. "emplee A TIEMPO COMPLETO recursos humanos en número acorde a los servicios prestados,
 *      calificados y REMUNERADOS ADECUADAMENTE" (Dto. 150/007 art. 161 bis ap. ii) — which the
 *      one-administrator-drawing-no-sueldo SAS this page models by default probably fails;
 *   3. DJ anual y constancia del monto exonerado en TODA la documentación del ejercicio, cuya
 *      ausencia cuesta la exoneración del ejercicio entero (art. 161 ter lit. c).
 * So: a note that names the door and its lock, never a total that assumes it is open.
 */
function softwareIraeNotes(input: WizardInput, regime: RegimeId): NoteBlock {
  if (input.actividadSoftware !== true) return EMPTY_NOTES

  // The unipersonal is excluded BY TEXT, and this is the trap the reader's comment walks into:
  // it is the regime the page recommends to a software exporter from ~USD 40k/año upward.
  if (regime === 'unipersonal-irae') {
    return {
      notes: [
        'La exoneración de IRAE por software NO te alcanza en esta figura: una empresa unipersonal no es ninguna de las entidades incluidas.\n' +
          '- Qué dice la ley: el Título 4 art. 66 lit. S cierra su alcance subjetivo.\n' +
          '- Entidades incluidas: "exclusivamente las entidades comprendidas en el literal A) del artículo 12º de este Título, con excepción de las sociedades de hecho y civiles".\n' +
          '- Qué resolvió DGI: que la unipersonal no está entre ellas, en las Consultas 6.082, 6.356 y 6.614.\n' +
          'Si tu actividad es software y exportás, mirá lo que dice la ficha del IRPF y la de la SAS antes de elegir esta.',
      ],
      sources: [src(L.titulo4_66S), src(L.titulo4_12), src(L.consulta6614), src(L.consulta6356)],
    }
  }
  if (regime === 'sociedad-hecho') {
    return {
      notes: [
        'La exoneración de IRAE por software NO alcanza a la sociedad de hecho: el Título 4 art. 66 lit. S incluye "exclusivamente las entidades comprendidas en el literal A) del artículo 12º de este Título, CON EXCEPCIÓN DE LAS SOCIEDADES DE HECHO Y CIVILES". La excepción es expresa.',
      ],
      sources: [src(L.titulo4_66S), src(L.titulo4_12)],
    }
  }
  if (regime === 'sas' || regime === 'srl' || regime === 'sa') {
    return {
      notes: [
        'Esta figura SÍ está en el alcance subjetivo de la exoneración de IRAE por software (Título 4 art. 66 lit. S: "exclusivamente las entidades comprendidas en el literal A) del artículo 12º"; el numeral 2 de ese literal nombra a la SAS desde la Ley 20.446). No la descontamos del número que ves, y no es un olvido: la exoneración depende de tres cosas que no te podemos preguntar sin inventar la respuesta.',
        'Primera: desde la Ley 19.637 el test ya NO es "aprovechado en el exterior" sino de NEXO — que los gastos y costos directos incurridos en el país superen el 50% del total (art. 66 lit. S num. 2). Es un beneficio a producir en Uruguay, no a vender afuera: un desarrollador con clientes 100% uruguayos puede calificar, y uno que exporta todo pero subcontrata el grueso afuera, no.',
        'Segunda: el Dto. 150/007 art. 161 bis exige que la entidad "emplee a tiempo completo recursos humanos en número acorde a los servicios prestados, calificados y remunerados adecuadamente". Una sociedad de un solo administrador que no cobra sueldo —que es exactamente el caso que estamos costeando— difícilmente lo cumpla.',
        'Tercera: hay formalidades con sanción. Declaración jurada ante DGI y constancia del monto exonerado en toda la documentación del ejercicio; sin esa constancia, el art. 161 ter lit. c) dispone que "la totalidad de las rentas generadas en el ejercicio estarán imposibilitadas de acceder a la misma, no pudiendo revertirse dicha situación hasta el ejercicio siguiente". Se pierde el año entero.',
        'Si las tres se cumplen, el IRAE que ves acá puede caer mucho o a cero, y esta figura pasa a ser la más conveniente por lejos. Es la conversación que hay que tener con un contador, y la única de toda esta página donde el número que mostramos puede estar MUY por encima del real.',
      ],
      sources: [
        src(L.titulo4_66S),
        src(L.titulo4_12A),
        src(L.dto150_161bis),
        src(L.dto150_161ter),
        src(L.consulta6356),
      ],
    }
  }
  return EMPTY_NOTES
}

/**
 * THE IRPF SOFTWARE EXONERATION (Título 7 art. 38 lit. K) — the one the page did not know
 * existed, and the one a solo exporting developer is most likely to actually have.
 *
 * Returned as notes; the CALLER is what matters: `estimateCost` sets `taxMonthly = null` in this
 * branch, so the regime becomes `taxUnknown` → not `comparable` → never recommended by price.
 * That is deliberate and it is the module's existing discipline, not a new one: the exoneration
 * turns on facts we cannot verify (aprovechamiento ÍNTEGRO en el exterior, encuadre en la lista
 * del Dto. 148/007 art. 34 lit. K), so the honest output is "we will not price this", exactly as
 * with `bpsUnknown`. Printing full IRPF Cat. II would keep overcharging a possibly-exempt
 * taxpayer; printing zero would be inventing the answer in the other direction.
 */
function softwareIrpfNotes(input: WizardInput): NoteBlock {
  if (!exoneracionIrpfSoftwareEnJuego(input)) return EMPTY_NOTES
  return {
    sources: [src(L.titulo7_38K), src(L.dto148_34K), src(L.consulta6614)],
    notes: [
      'No te ponemos un IRPF acá, y esta vez la razón es buena: tu renta puede estar EXONERADA.\n' +
        'El Título 7 art. 38 lit. K exonera "las rentas obtenidas por la actividad de producción de soportes lógicos y de los servicios vinculados a los mismos, que determine el Poder Ejecutivo, siempre que los bienes y servicios originados en las antedichas actividades sean APROVECHADOS ÍNTEGRAMENTE EN EL EXTERIOR".\n' +
        'DGI la aplicó a este caso exacto (un desarrollador solo, facturando a una empresa del exterior) en la Consulta 6.614.',
      'Las tareas cubiertas las lista el Dto. 148/007 art. 34 lit. K. Lo que queda AFUERA es la consultoría genérica no vinculada al software del contratante (Consulta 6.509): si parte de lo que facturás es eso, esa parte paga IRPF.\n' +
        'La lista del decreto incluye:\n' +
        '- Desarrollo e implementación en el cliente\n' +
        '- Actualización y corrección de versiones\n' +
        '- Personalización (GAPs)\n' +
        '- Prueba y certificación de calidad\n' +
        '- Mantenimiento, capacitación y asesoramiento\n' +
        '- Servicios vinculados: como hosting, call center y BPO',
      '"Íntegramente" se lee literal: si el aprovechamiento es parcial en Uruguay, la exoneración no aplica a esa renta. Y la exoneración es del IMPUESTO, no de los aportes: el BPS que ves arriba lo pagás igual.',
      'Por eso no le ponemos precio ni lo comparamos con los demás regímenes. No es que no sepamos calcular el IRPF: es que puede ser cero y puede ser el total, y la diferencia depende de hechos tuyos que un formulario no puede verificar. Con un contador, este suele ser el camino más barato de toda esta página para un exportador de software.',
    ],
  }
}

/**
 * The fork the whole reader comment was about, surfaced as a note whenever we know which side of
 * it the visitor is on — or that we do NOT know, which is the more common and more useful case.
 *
 * Título 4 art. 12 lit. B num. 1 ap. ii decides IRPF vs IRAE by an objective fact: who supplies
 * the bienes de activo fijo. For this rubro DGI reads it hard (Consulta 6.703: los equipos de
 * computación son "un aspecto determinante"), so an own notebook lands you in the IRAE and the
 * IRPF exoneration above becomes unreachable.
 */
function capitalTrabajoNotes(input: WizardInput): NoteBlock {
  if (!vendeServicios(input)) return EMPTY_NOTES
  if (input.equipoDeTrabajo === undefined) {
    return {
      sources: [src(L.titulo4_12)],
      notes: [
        'Falta un dato que puede cambiarte de impuesto, y no lo adivinamos: quién pone los bienes de activo fijo con los que trabajás.\n' +
          '- Qué dice la ley: según el Título 4 art. 12 lit. B num. 1, "no existe actividad empresarial" cuando "la actividad personal se desarrolle utilizando exclusivamente bienes de activo fijo APORTADOS POR EL PRESTATARIO".\n' +
          '- Quién es el prestatario: el cliente, no un empleador. Si hubiera empleador habría relación de dependencia, que es otra cosa.\n' +
          '- Qué impuesto corresponde: sin combinación de capital y trabajo no hay empresa, y sin empresa el impuesto es IRPF, no IRAE.',
      ],
    }
  }
  if (input.equipoDeTrabajo === 'del-cliente') {
    return {
      sources: [src(L.titulo4_12)],
      notes: [
        'Nos dijiste que los equipos los pone tu cliente. Así no hay combinación de capital y trabajo, no hay actividad empresarial, y tu renta es de TRABAJO: IRPF Cat. II.\n' +
          'Es exactamente el supuesto del Título 4 art. 12 lit. B num. 1 ap. ii: "utilizando exclusivamente bienes de activo fijo aportados por el prestatario".\n' +
          '"Exclusivamente" se lee literal; un equipo propio que uses en serio para el trabajo alcanza para romperlo.',
      ],
    }
  }
  return {
    sources: [src(L.titulo4_12), src(L.consulta6703), src(L.consulta6356)],
    notes: [
      'Nos dijiste que trabajás con equipos propios. Para el rubro informático eso te empuja al IRAE, no al IRPF. Una notebook propia alcanza.\n' +
        'DGI sostiene en la Consulta 6.703 que "para el desarrollo de programas informáticos, la utilización de equipos de computación constituye un aspecto determinante para concluir que existe utilización de capital y trabajo en forma conjunta", salvo que se usen exclusivamente bienes aportados por el prestatario.\n' +
        'Mismo criterio en las Consultas 6.082 y 6.356.',
    ],
  }
}

export type RegimeId =
  | 'monotributo-social'
  | 'monotributo'
  | 'unipersonal-literal-e'
  | 'irpf-servicios'
  | 'unipersonal-irae'
  | 'sociedad-hecho'
  | 'srl'
  | 'sas'
  | 'sa'

export type Eligibility = 'elegible' | 'dudoso' | 'excluido'

/** Why a regime was ruled out (or flagged), always with the norm that says so. */
export interface GateReason {
  status: 'excluido' | 'dudoso'
  text: string
  norm: string
  url: string
}

/** How long you are barred from coming back after leaving a regime. */
export interface Lockout {
  years: number
  text: string
  norm: string
  url: string
}

export interface Source {
  label: string
  url: string
}

export interface Regime {
  id: RegimeId
  name: string
  short: string
  liability: 'ilimitada' | 'limitada'
  lockout?: Lockout
  sources: readonly Source[]
}

const L = {
  ley18083_70: {
    norm: 'Ley 18.083 art. 70',
    url: 'https://www.impo.com.uy/bases/leyes/18083-2006/70',
  },
  ley18083_71: {
    norm: 'Ley 18.083 art. 71',
    url: 'https://www.impo.com.uy/bases/leyes/18083-2006/71',
  },
  ley18083_72: {
    norm: 'Ley 18.083 art. 72',
    url: 'https://www.impo.com.uy/bases/leyes/18083-2006/72',
  },
  ley18874_1: {
    norm: 'Ley 18.874 art. 1',
    url: LEY18874_1,
  },
  ley18874_2: {
    norm: 'Ley 18.874 art. 2',
    url: 'https://www.impo.com.uy/bases/leyes/18874-2011/2',
  },
  ley18874_4: {
    norm: 'Ley 18.874 art. 4',
    url: 'https://www.impo.com.uy/bases/leyes/18874-2011/4',
  },
  dto199: { norm: 'Decreto 199/007', url: 'https://www.impo.com.uy/bases/decretos/199-2007' },
  titulo4_66E: {
    norm: 'Título 4 art. 66 lit. E',
    url: 'https://www.impo.com.uy/bases/todgi-2023/4-2024',
  },
  // IRPF is Título 7. Título 4 is IRAE — a different tax on a different taxpayer, and the
  // wrong authority for anything said about servicios personales as renta de trabajo.
  // Título 7 art. 45: "Serán rentas de esta naturaleza, las originadas en la prestación de
  // servicios personales fuera de la relación de dependencia".
  titulo7: {
    norm: 'Título 7 (IRPF) art. 45',
    url: 'https://www.impo.com.uy/bases/todgi-2023/7-2024',
  },
  consulta4761: {
    norm: 'Consulta DGI 4761',
    url: 'https://www.impo.com.uy/bases/consultas-tributarias/4761-2008',
  },
  // The inclusión preceptiva of a servicios-personales provider in the IRAE. See `DEC150_7`
  // for the verbatim text and for why art. 168 lit. c — the article we nearly cited — is the
  // wrong one.
  dto150_7: {
    norm: 'Dto. 150/007 art. 7',
    url: DEC150_7,
  },
  // The 2-person floor of every sociedad comercial. NOT art. 223, which caps the SRL at 50
  // socios and sets no minimum whatsoever.
  ley16060_1: {
    norm: 'Ley 16.060 art. 1',
    url: LEY16060_1,
  },
  // Solidary, unlimited liability of the socios of a sociedad de hecho: "los socios serán
  // responsables solidariamente por las obligaciones sociales sin poder invocar el beneficio
  // de excusión". This governs SOCIEDADES — it says nothing about a persona física.
  ley16060_39: {
    norm: 'Ley 16.060 art. 39',
    url: 'https://www.impo.com.uy/bases/leyes/16060-1989/39',
  },
  // A monotributista / unipersonal / IRPF taxpayer is a PERSONA FÍSICA, not a sociedad. The
  // source of their unlimited liability is the prenda general: "Los bienes todos del deudor,
  // exceptuándose los no embargables, son la garantía común de sus acreedores".
  codigoCivil2372: {
    norm: 'Código Civil art. 2372',
    url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/2372',
  },
  // Ley 16.060 has nothing to say about the unipersonal: it is not a sociedad at all. The
  // authority for "one titular" is the DGI/BPS registration itself.
  unipersonal: {
    norm: 'DGI/BPS — Inscripción de empresa unipersonal',
    url: UNIP_TRAMITE,
  },
  // ── Exportación, IVA y software. See the URL block near the top for the verbatim texts. ──
  titulo10_5: { norm: 'Título 10 art. 5', url: TITULO10_5 },
  titulo10_6: { norm: 'Título 10 art. 6 lit. C', url: TITULO10_6 },
  titulo10_14: { norm: 'Título 10 art. 14', url: TITULO10_14 },
  dto220_124: { norm: 'Dto. 220/998 art. 124', url: DTO220_124 },
  dto220_34: { norm: 'Dto. 220/998 art. 34', url: DTO220_34 },
  titulo4_12: { norm: 'Título 4 art. 12 lit. B num. 1', url: TITULO4_12 },
  titulo4_12A: { norm: 'Título 4 art. 12 lit. A num. 2', url: TITULO4_12 },
  titulo4_16: { norm: 'Título 4 art. 16', url: TITULO4_16 },
  titulo4_66S: { norm: 'Título 4 art. 66 lit. S', url: TITULO4_66S },
  titulo7_38K: { norm: 'Título 7 art. 38 lit. K', url: TITULO7_38K },
  dto148_34K: { norm: 'Dto. 148/007 art. 34 lit. K', url: DTO148_34 },
  dto150_161bis: { norm: 'Dto. 150/007 art. 161 bis', url: DTO150_161BIS },
  dto150_161ter: { norm: 'Dto. 150/007 art. 161 ter', url: DTO150_161TER },
  dto150_6: { norm: 'Dto. 150/007 art. 6', url: DTO150_6 },
  consulta6614: { norm: 'Consulta DGI 6.614', url: CONSULTA6614 },
  consulta6703: { norm: 'Consulta DGI 6.703', url: CONSULTA6703 },
  consulta6356: { norm: 'Consulta DGI 6.356', url: CONSULTA6356 },
  ley19942: { norm: 'Ley 19.942', url: LEY19942 },
  // ── Ciclo de vida (pausar / cerrar) e IVA de las compras. Ver los comentarios de cada URL. ──
  ley16713_171: { norm: 'Ley 16.713 art. 171', url: LEY16713_171 },
  ley16713_172: { norm: 'Ley 16.713 art. 172', url: LEY16713_172 },
  ley19820_43: { norm: 'Ley 19.820 art. 43', url: LEY19820_43 },
  ley18083_75: { norm: 'Ley 18.083 art. 75', url: LEY18083_75 },
  ley17738_64: { norm: 'Ley 17.738 art. 64', url: LEY17738_64 },
  ley17738_65: { norm: 'Ley 17.738 art. 65', url: LEY17738_65 },
  // The unipersonal titular's 11-BFC ficto is NOT in art. 172 (that article reaches the
  // non-dependent worker who OCUPA PERSONAL and the socios of the sociedades it lists). Its
  // source is the BPS Industria y Comercio table that `FIGURES.bpsUnipersonalPleno` is priced
  // from, so `bps-no-para` has to cite it rather than borrow art. 172's authority.
  bpsIndustriaComercio: {
    norm: 'BPS — Industria y Comercio (aportes de empresarios)',
    url: BPS_IC,
  },
  titulo10_13: { norm: 'Título 10 art. 13', url: TITULO10_13 },
  titulo10_21: { norm: 'Título 10 art. 21', url: TITULO10_21 },
  dto220_106: { norm: 'Dto. 220/998 art. 106', url: DTO220_106 },
  tramiteClausura: {
    norm: 'gub.uy — Clausura de empresa unipersonal (DGI y BPS)',
    url: TRAMITE_CLAUSURA,
  },
  bpsClausuraUnip: { norm: 'BPS — Clausura de empresa unipersonal', url: BPS_CLAUSURA_UNIP },
  bpsClausuraSituaciones: {
    norm: 'BPS — Situaciones particulares para la clausura de empresa unipersonal',
    url: BPS_CLAUSURA_SITUACIONES,
  },
  bpsInactivar: { norm: 'BPS — Inactivar empresas', url: BPS_INACTIVAR },
  bpsInactividadUnip: {
    norm: 'BPS — Inactividad de unipersonal de servicios personales',
    url: BPS_INACTIVIDAD_UNIP,
  },
  bpsInactividadSas: {
    norm: 'BPS — Inactividad de sociedad por acciones simplificadas (SAS)',
    url: BPS_INACTIVIDAD_SAS,
  },
  bpsInactividadSocio: { norm: 'BPS — Inactividad de socio', url: BPS_INACTIVIDAD_SOCIO },
  bpsInactivoDeOficio: {
    norm: 'BPS — Clausura de unipersonal monotributo inactivo de oficio',
    url: BPS_INACTIVO_DE_OFICIO,
  },
  dgiIvaMinimoSinVentas: {
    norm: 'DGI — Si el contribuyente no tiene ventas, ¿puede dejar de abonar la cuota de IVA mínimo?',
    url: DGI_IVA_MINIMO_SIN_VENTAS,
  },
} as const

/** What the visitor told the wizard. */
export interface WizardInput {
  /** Estimated annual revenue, in UYU. */
  annualRevenueUyu: number
  sells: 'bienes' | 'servicios' | 'ambos'
  clients: 'consumidor-final' | 'empresas' | 'exterior' | 'mixto'
  people: 'solo' | 'conyuge' | 'socios'
  /**
   * Total number of socios in the sociedad de hecho, INCLUDING the visitor. Only
   * meaningful when `people === 'socios'` — a `'solo'`/`'conyuge'` visitor is asking
   * about the unipersonal branch of Ley 18.083 art. 70 lit. A, which has no socio count.
   *
   * Art. 70 lits. B and C are taxative about who may be a monotributista sociedad de
   * hecho: at most 2 socios with zero dependientes (lit. B), or at most 3 if
   * `sociosFamiliares` is true (lit. C). When this is left `undefined` for a `'socios'`
   * visitor, the gate must NOT guess 2 — a fact that decides legality has to be asked
   * for, not assumed. See `applyGates`, which returns `dudoso` in that case.
   */
  sociosCount?: number
  /**
   * Whether every socio in the sociedad de hecho is a familiar within the degrees Ley
   * 18.083 art. 70 lit. C requires (hasta 4° grado de consanguinidad o 2° de afinidad).
   * Only meaningful together with `sociosCount`, when `people === 'socios'`. It raises
   * the cap from 2 socios (lit. B) to 3 (lit. C); a `false`/`undefined` value falls back
   * to the stricter 2-socio, non-family cap — it never widens anything on its own.
   */
  sociosFamiliares?: boolean
  /**
   * How many socios actually WORK in the company — not how many own it. This is the datum
   * Ley 16.713 art. 172 makes the socio's BPS depend on, and it is a different fact from
   * `sociosCount`.
   *
   * Art. 172, verbatim: "los socios integrantes de las sociedades colectivas, DE
   * RESPONSABILIDAD LIMITADA, en comandita y de capital e industria, TENGAN O NO LA CALIDAD DE
   * ADMINISTRADORES, QUE DESARROLLEN ACTIVIDAD DE CUALQUIER NATURALEZA DENTRO DE LA EMPRESA,
   * efectuarán su aportación ficta patronal ... sin que pueda ser inferior al equivalente a
   * quince veces el valor de la Base Ficta de Contribución."
   *
   * So the trigger is ACTIVITY, not ownership: a purely capitalist socio who does not work in
   * the company falls outside the article and pays nothing. And the aportación is made by each
   * socio ("los socios ... efectuarán SU aportación"), so it MULTIPLIES.
   *
   * When this is left `undefined` for a `'socios'` visitor, the SRL and the sociedad de hecho
   * must NOT guess 1 — `estimateCost` returns `bpsUnknown`. Guessing 1 is what made the SRL
   * print $6.265 for a company whose two working socios owe $12.530, and it INVERTED the
   * ranking: the SRL came out cheapest when it was the dearest of the three.
   *
   * 0 is a legitimate, MEASURED value (an SRL run by a hired manager, with purely capitalist
   * socios) — it is not the same thing as `undefined`.
   */
  sociosActivos?: number
  /**
   * How many administradores / representantes legales the SAS has. Ley 19.820 art. 43 sends
   * them to the same art. 172 of Ley 16.713 as the SRL socio, so this multiplies too.
   *
   * Unlike `sociosActivos`, its absence is ANSWERABLE, and not by a guess of ours: Ley 19.820
   * art. 29 supplies the default itself — "Salvo que otra cosa se dispusiera en los estatutos,
   * la TOTALIDAD de las funciones de administración y representación legal le corresponderán AL
   * REPRESENTANTE LEGAL" (singular). One is the statutory shape of a SAS; the SRL has no such
   * residual rule (Ley 16.060 art. 1 forces it to ≥2 socios, so 1 is never its default).
   *
   * There is NO legal maximum: art. 30 says the representación legal is "a cargo de UNA O MÁS
   * personas físicas o jurídicas, designadas en la forma prevista en los estatutos".
   */
  administradoresSas?: number
  /**
   * Number of dependientes. Meaningfully 0, 1, or "2 o más" — kept as `number`
   * (not a `0 | 1 | 2` literal union) because the file's own no-unsourced-number
   * guard walks the AST for `ts.NumericLiteral` nodes and does not distinguish
   * type positions from value positions: a literal type `0 | 1 | 2` would trip it
   * on the bare `2`, which is not a legal/financial figure and does not belong in
   * FIGURES or the STRUCTURAL_ALLOWLIST either.
   */
  employees: number
  /** Has employees, debt, credit inventory, contracts with penalties, or can harm third parties. */
  needsLimitedLiability: boolean
  /** Already a socio of another sociedad personal, or a director of an SA — even a dormant one. */
  otherCompanyRole: boolean
  /** Qualified by MIDES (household below the poverty line). */
  midesEligible?: boolean
  /** Local larger than 15 m², or inside a shopping centre. */
  localTooBig?: boolean
  /** Business assets, in UYU. */
  assetsUyu?: number
  /** Documents every operation by e-factura (unlocks the 3,3% IVA mínimo cap). */
  eFactura?: boolean
  /** Full years already operating. 0 = brand new (unlocks the gradual regimes). */
  yearsOperating?: number
  /** Drives the FONASA column of the BPS tables. */
  family?: 'solo' | 'con-hijos' | 'con-conyuge' | 'con-conyuge-e-hijos'
  /** Already covered by FONASA through a salaried job. */
  fonasaFromJob?: boolean
  /**
   * The activity is producción de soportes lógicos or a servicio vinculado to one — the trigger
   * of BOTH software exonerations, which live in different taxes and do NOT reach the same
   * taxpayers:
   *
   *   - IRPF (Título 7 art. 38 lit. K): reaches a PERSONA FÍSICA, conditioned on the output
   *     being "aprovechado ÍNTEGRAMENTE en el exterior". This is the one the page was missing
   *     entirely, and the one a solo exporting developer most likely qualifies for.
   *   - IRAE (Título 4 art. 66 lit. S): reaches ONLY "las entidades comprendidas en el literal
   *     A) del artículo 12º ... con excepción de las sociedades de hecho y civiles" — so a SAS
   *     yes, a unipersonal NEVER (DGI Consultas 6.082, 6.356, 6.614). Since Ley 19.637 its test
   *     is no longer "aprovechado en el exterior" at all but a NEXUS one (>50% of gastos y
   *     costos directos incurred in the country), so it must never be hung off `clients`.
   *
   * Which is why this is its own field and not an inference from `clients`: the two exonerations
   * ask different questions, and only one of them is about where the customer is.
   */
  actividadSoftware?: boolean
  /**
   * Who supplies the bienes de activo fijo used to perform the service. This is the fact Título 4
   * art. 12 lit. B num. 1 ap. ii turns on, verbatim: "Se entenderá que no existe actividad
   * empresarial cuando ... ii) En el caso de la prestación de servicios, la actividad personal se
   * desarrolle utilizando EXCLUSIVAMENTE BIENES DE ACTIVO FIJO APORTADOS POR EL PRESTATARIO."
   *
   * It decides WHICH TAX applies — IRPF Cat. II (no empresa) vs IRAE (empresa) — by an objective
   * fact rather than by preference, and for this rubro DGI reads it hard: Consulta 6.703
   * (16/06/2025) holds that "para el desarrollo de programas informáticos, la utilización de
   * equipos de computación constituye UN ASPECTO DETERMINANTE para concluir que existe
   * utilización de capital y trabajo en forma conjunta", so an own notebook is enough to land in
   * the IRAE. Same conclusion in Consultas 6.082 and 6.356.
   *
   * `undefined` = never asked, and it stays unasked: the engine surfaces the fork instead of
   * guessing which side of it the visitor is on. NOT derivable from `assetsUyu`, which measures
   * an AMOUNT of assets against the monotributo ceiling — the norm's test is TITULARIDAD.
   *
   * The word in the norm is PRESTATARIO, the client who receives the service. Never "empleador":
   * an empleador would mean relación de dependencia (Título 7 art. 42), which is not this page's
   * subject at all. The reader who reported this had the article right and the noun wrong.
   */
  equipoDeTrabajo?: 'propio' | 'del-cliente'
  /**
   * Holds a university title covered by the CJPPU (contador, abogado, arquitecto,
   * ingeniero, médico…) and exercises it. Their JUBILATORIO goes to the CJPPU, not
   * to BPS, on a scale the CJPPU does not publish openly — so we must NOT show them
   * the BPS ficto. Their FONASA still goes to BPS.
   *
   * BPS's own test is the ACTIVITY, "tengan o no título universitario": a software
   * developer is `no profesional` (VF 92) and pays BPS. See spec §5.5-ter.
   */
  cajaProfesional?: boolean
}

export interface GateOutcome {
  regime: RegimeId
  status: Eligibility
  reasons: GateReason[]
}

const uyu = (n: number) => `$\u00A0${Math.round(n).toLocaleString('es-UY')}`

/**
 * A rate, rendered from its Figure rather than typed into the prose.
 *
 * B11 — "22%", "7%" and "30,25%" used to be typed straight into template literals. The AST guard
 * walks `ts.NumericLiteral` nodes and cannot see a number living inside a string (the file
 * already documents this blind spot where the 11-BFC claim was removed), so those three were
 * unsourced figures hiding in plain sight, and one of them (`irpfDividendos`) even had a Figure
 * sitting unused a few hundred lines away.
 */
const pct = (rate: number) =>
  rate.toLocaleString('es-UY', { style: 'percent', maximumFractionDigits: 1 })

/**
 * The revenue ceiling shared by the monotributo (Ley 18.083 art. 71) and the monotributo
 * social (Ley 18.874 art. 4, which reuses the SAME two importes — 60% del límite del
 * unipersonal / 100% del asociativo — rather than defining its own; DGI's published topes
 * already ARE those 60%/100% figures, so no multiplication happens here).
 *
 * `applyGates` (both the `monotributo` and `monotributo-social` cases) and `ceilingOf` used to
 * each re-derive "which of the two topes applies" independently. The two VALUES could never
 * drift — they read the same `FIGURES` either way — but the RULE could, if one copy were
 * edited and the other forgotten. One helper, so there is only one rule to edit.
 */
function monotributoTope(input: WizardInput): number {
  return input.people === 'socios'
    ? FIGURES.topeMonotributoSociedadUyu.value
    : FIGURES.topeMonotributoUnipersonalUyu.value
}

/**
 * Rule each regime in or out on LEGAL grounds alone. Cost never enters here: a
 * regime you don't qualify for isn't "more expensive", it's illegal.
 *
 * `dudoso` is reserved for a genuine legal grey zone (a freelance in Literal E),
 * where we surface the tension rather than pretend to resolve it.
 */
export function applyGates(input: WizardInput): GateOutcome[] {
  const servicios = input.sells === 'servicios'
  const anyServicios = input.sells === 'servicios' || input.sells === 'ambos'
  const socios = input.people === 'socios'

  return REGIMES.map(regime => {
    const reasons: GateReason[] = []
    const out = (text: string, l: { norm: string; url: string }) =>
      reasons.push({ status: 'excluido', text, norm: l.norm, url: l.url })
    const doubt = (text: string, l: { norm: string; url: string }) =>
      reasons.push({ status: 'dudoso', text, norm: l.norm, url: l.url })

    // Unlimited liability kills every simple regime when the visitor needs a shield — but the
    // NORM that imposes it depends on what the taxpayer IS. A sociedad de hecho's socios are
    // liable under Ley 16.060 art. 39 (solidary, no beneficio de excusión). A monotributista,
    // a unipersonal or an IRPF taxpayer is a PERSONA FÍSICA — not a sociedad, so art. 39 has
    // nothing to say about them. Their exposure is the prenda general of Código Civil
    // art. 2372: "Los bienes todos del deudor ... son la garantía común de sus acreedores".
    if (input.needsLimitedLiability && regime.liability === 'ilimitada') {
      if (regime.id === 'sociedad-hecho') {
        out(
          'Necesitás responsabilidad limitada, y acá respondés con tu patrimonio personal, en forma solidaria con los demás socios y sin beneficio de excusión.',
          L.ley16060_39
        )
      } else {
        out(
          'Necesitás responsabilidad limitada, y en esta figura respondés con tu patrimonio personal: no hay separación entre vos y la empresa.',
          L.codigoCivil2372
        )
      }
    }

    // A sociedad needs "dos o más personas" (Ley 16.060 art. 1). One socio is not a legal
    // outcome, it is inconsistent input — we say so rather than silently rating it elegible.
    const minSocios = FIGURES.pluralidadMinimaSocios.value
    const sociosCountInconsistent =
      socios && input.sociosCount !== undefined && input.sociosCount < minSocios
    const flagInconsistentSociosCount = () => {
      if (sociosCountInconsistent) {
        doubt(
          `Nos dijiste que sos ${String(input.sociosCount)} socio(s), pero una sociedad requiere un mínimo de ${minSocios} personas. Revisá el dato: si en realidad vas solo, corresponde la rama unipersonal.`,
          L.ley16060_1
        )
      }
    }

    /**
     * MINOR 10 — the gate used to leave `sociedad-hecho` and `srl` sitting at `elegible` for a
     * `'socios'` visitor who never told us how many socios there are, while `monotributo` was
     * correctly `dudoso` on exactly the same gap. It never asked for the datum those regimes
     * cannot be described without — and Ley 16.060 art. 1's own 2-socio minimum cannot even be
     * CHECKED without it, so the `elegible` verdict was not something the gate had established.
     * It was something it had skipped.
     */
    const flagMissingSociosCount = () => {
      if (socios && input.sociosCount === undefined) {
        doubt(
          `No sabemos cuántos socios son, y sin ese dato no podemos confirmar que se cumpla el mínimo de ${minSocios} personas (ni calcular el aporte a BPS, que se cobra por cada socio con actividad). Necesitamos ese dato.`,
          L.ley16060_1
        )
      }
    }

    switch (regime.id) {
      // Monotributo Social is governed by Ley 18.874 and its reglamento (Decreto 220/012) —
      // NOT by Ley 18.083 arts. 71-72. Art. 1, verbatim: "Quienes producen y comercializan
      // bienes Y PRESTAN SERVICIOS, no tengan personal dependiente y cumplan con las
      // condiciones establecidas en LOS ARTÍCULOS SIGUIENTES" — i.e. 18.874's own arts. 2-4.
      // So: servicios personales are ALLOWED; there is NO consumidor-final rule, NO 15 m²
      // local rule, and NO activos ceiling. Gating this regime on art. 71/72 denied it to
      // exactly the below-poverty-line households it was written for.
      case 'monotributo-social': {
        if (!input.midesEligible) {
          out(
            'Requiere calificación previa de MIDES: el hogar debe estar bajo la línea de pobreza o en situación de vulnerabilidad. La calificación es previa y está exclusivamente a cargo del MIDES.',
            L.ley18874_2
          )
        }
        // Art. 1: "no tengan personal dependiente" — zero, with no unipersonal exception.
        if (input.employees > 0) {
          out(
            'El monotributo social no admite ningún dependiente: el art. 1 exige que no tengan personal dependiente.',
            L.ley18874_1
          )
        }
        if (socios) {
          flagInconsistentSociosCount()
          const maxSocial = FIGURES.monotributoSocialSociosMax.value
          if (input.sociosCount === undefined) {
            doubt(
              `El monotributo social admite un emprendimiento asociativo de hasta ${maxSocial} socios, sin dependientes. No sabemos cuántos socios son: necesitamos ese dato para confirmar si calificás.`,
              L.ley18874_1
            )
          } else if (input.sociosCount > maxSocial) {
            out(
              `El monotributo social admite un emprendimiento asociativo de hasta ${maxSocial} socios.`,
              L.ley18874_1
            )
          }
        }
        // Art. 4 sets its own tope: 60% del límite para el unipersonal, 100% para el
        // asociativo — los mismos importes que ya tenemos verificados (see `monotributoTope`).
        const topeSocial = monotributoTope(input)
        if (input.annualRevenueUyu > topeSocial) {
          out(`Superás el tope de ingresos (${uyu(topeSocial)} al año en 2026).`, L.ley18874_4)
        }
        break
      }

      case 'monotributo': {
        if (anyServicios) {
          out(
            'El monotributo excluye a quienes prestan servicios personales fuera de la relación de dependencia.',
            L.ley18083_72
          )
        }
        if (input.otherCompanyRole) {
          out(
            'No podés ser monotributista si sos socio de otra sociedad personal o director de una SA, aun cuando esté inactiva.',
            L.ley18083_72
          )
        }
        // Art. 70 is taxative about who may be a monotributista:
        //   lit. A — empresa unipersonal (incl. cónyuge/concubino colaborador), máx. 1 dependiente
        //   lit. B — sociedad de hecho de hasta 2 socios, sin dependientes
        //   lit. C — sociedad de hecho de hasta 3 socios SI son exclusivamente familiares
        //            (hasta 4° grado de consanguinidad o 2° de afinidad), sin dependientes
        // A sociedad de hecho of 2 (or 3, if family) socios genuinely CAN be a monotributista
        // — it is NOT excluded outright.
        if (socios) {
          flagInconsistentSociosCount()
          const maxSinFamilia = FIGURES.monotributoSociosMaxSinFamilia.value
          const maxFamilia = FIGURES.monotributoSociosMaxFamilia.value
          if (input.sociosCount === undefined) {
            doubt(
              `El monotributo está disponible para una sociedad de hecho de hasta ${maxSinFamilia} socios, o hasta ${maxFamilia} si son todos familiares (hasta 4° grado de consanguinidad o 2° de afinidad). No sabemos cuántos socios son: necesitamos ese dato para confirmar si calificás.`,
              L.ley18083_70
            )
          } else if (input.sociosFamiliares) {
            if (input.sociosCount > maxFamilia) {
              out(
                `Como sociedad de hecho integrada exclusivamente por familiares, el monotributo admite como máximo ${maxFamilia} socios.`,
                L.ley18083_70
              )
            }
          } else if (input.sociosCount > maxSinFamilia) {
            out(
              `El monotributo admite como máximo ${maxSinFamilia} socios sin vínculo familiar (hasta ${maxFamilia} si son todos familiares).`,
              L.ley18083_70
            )
          }
        }
        // Art. 71 lit. D, verbatim: "Enajenen bienes y presten servicios EXCLUSIVAMENTE a
        // consumidores finales." Exclusivamente is the whole condition.
        if (input.clients === 'empresas') {
          out(
            'El régimen exige vender exclusivamente a consumidores finales, y una empresa que compra para su giro no lo es.',
            L.ley18083_71
          )
        }
        if (input.clients === 'mixto') {
          out(
            'El régimen exige vender EXCLUSIVAMENTE a consumidores finales: una clientela mixta (parte consumidores finales, parte empresas) no cumple esa exclusividad, aunque la mayoría de tus ventas sean a consumidores.',
            L.ley18083_71
          )
        }
        // Exporting is NOT settled by the text. A foreign end consumer IS a consumidor final,
        // and lit. D says nothing about the buyer being domestic — the article only empowers
        // the Poder Ejecutivo to carve out exceptions "en función de la naturaleza de los
        // bienes y servicios". So we surface the tension instead of inventing an exclusion.
        if (input.clients === 'exterior') {
          doubt(
            'La norma exige vender exclusivamente a consumidores finales, pero no dice nada sobre si el comprador puede estar en el exterior — y un consumidor final del exterior sigue siendo un consumidor final. Que una exportación califique no está resuelto por el texto: consultá un contador. (Si lo que exportás son servicios, el punto suele ser abstracto: el art. 72 lit. C ya excluye del monotributo a los servicios personales.)',
            L.ley18083_71
          )
        }
        // Lits. B and C both say "sin dependientes": a sociedad de hecho admits none, even
        // though the unipersonal (lit. A) may have 1.
        const maxEmployees = socios ? 0 : 1
        if (input.employees > maxEmployees) {
          if (socios) {
            out(
              'La sociedad de hecho monotributista no admite ningún dependiente: los lits. B y C del art. 70 exigen "sin dependientes".',
              L.ley18083_70
            )
          } else {
            out('La unipersonal monotributista admite como máximo 1 dependiente.', L.ley18083_70)
          }
        }
        if (input.localTooBig) {
          out(
            'El local no puede superar los 15 m² ni estar dentro de un centro comercial.',
            L.dto199
          )
        }
        const tope = monotributoTope(input)
        if (input.annualRevenueUyu > tope) {
          out(`Superás el tope de ingresos (${uyu(tope)} al año en 2026).`, L.ley18083_71)
        }
        if (
          input.assetsUyu !== undefined &&
          input.assetsUyu > FIGURES.topeMonotributoActivosUyu.value
        ) {
          out(
            `Superás el tope de activos (${uyu(FIGURES.topeMonotributoActivosUyu.value)}).`,
            L.dto199
          )
        }
        break
      }

      case 'unipersonal-literal-e':
      case 'unipersonal-irae': {
        // Ley 16.060 governs SOCIEDADES; a unipersonal is not one, so it is the wrong
        // authority here. The DGI/BPS registration is what defines the single titular.
        if (socios) {
          out('Una unipersonal, por definición, tiene un solo titular.', L.unipersonal)
        }
        if (regime.id === 'unipersonal-literal-e') {
          if (input.annualRevenueUyu > FIGURES.topeLiteralEUyu.value) {
            out(
              `Superás el tope del Literal E (${uyu(FIGURES.topeLiteralEUyu.value)} al año en 2026).`,
              L.titulo4_66E
            )
          }
          if (servicios) {
            doubt(
              'El Literal E excluye a quien obtiene rentas NO empresariales, y los servicios personales puros son renta de trabajo, no renta empresarial. En la práctica se hace, pero la norma está en tensión: consultá un contador.',
              L.consulta4761
            )
          }
        }
        // THE CAPITAL+TRABAJO GATE — the half of the reader's report that a note alone could not
        // fix. Both of these regimes are EMPRESARIALES: the Literal E is a carve-out of the IRAE
        // (Título 4 art. 66 lit. E) and `unipersonal-irae` is the IRAE itself. If the visitor has
        // told us the bienes de activo fijo are supplied exclusively by the client, the norm says
        // there is no empresa to tax — Título 4 art. 12 lit. B num. 1 ap. ii, verbatim: "Se
        // entenderá que NO EXISTE ACTIVIDAD EMPRESARIAL cuando ... la actividad personal se
        // desarrolle utilizando exclusivamente bienes de activo fijo aportados por el
        // prestatario". Recommending an empresarial regime to someone the norm says is not an
        // empresa is the same defect as the export note, one layer down.
        //
        // `dudoso`, not `excluido`, and the reason is a real norm rather than caution: art. 14 of
        // Título 4 lets a servicios-personales taxpayer OPT into the IRAE anyway. So the door is
        // open — it is just not the door we may quietly walk them through. And `dudoso` is never
        // recommended, which is the outcome the norm deserves.
        if (servicios && input.equipoDeTrabajo === 'del-cliente') {
          doubt(
            'Nos dijiste que los bienes con los que trabajás los aporta exclusivamente tu cliente. El Título 4 art. 12 lit. B num. 1 dice que en ese caso "no existe actividad empresarial" — y este es un régimen empresarial. Podés igual optar por tributar IRAE (Título 4 art. 14), pero es una opción tuya, no tu régimen natural, y te ata por al menos tres ejercicios (Dto. 150/007 art. 6). Tu camino por defecto es el IRPF Cat. II.',
            L.titulo4_12
          )
        }
        break
      }

      case 'irpf-servicios': {
        // IRPF is Título 7. Título 4 is IRAE — a different tax entirely.
        if (socios) {
          out('Es el régimen de una persona física, no de una sociedad.', L.titulo7)
        }
        if (!anyServicios) {
          out(
            'Aplica a servicios personales fuera de la relación de dependencia, no a la venta de bienes.',
            L.titulo7
          )
        }
        // ROUND-3 CRITICAL 2 — the gate that was not there. `dudoso`, not `excluido`, and the
        // article is the reason: art. 7 does not take the IRPF away from you in the ejercicio
        // you cross the límite, it obliges the IRAE "a partir del primer mes del EJERCICIO
        // SIGUIENTE". So the honest verdict is not "you may not use this" — it is "the law is
        // taking this away from you within the year, and we will not recommend it to you".
        // `dudoso` is never recommended, however cheap, which is exactly the outcome we need.
        if (anyServicios && irpfIraePreceptivo(input.annualRevenueUyu)) {
          const tope = FIGURES.topeIrpfIraePreceptivoUi.value
          doubt(
            'Con esa facturación el IRAE deja de ser opcional. No te recomendamos un régimen del que la ley te saca en menos de un año: mirá directamente el IRAE.\n' +
              `- Qué se compara: el Dto. 150/007 art. 7 manda comparar las rentas del EJERCICIO por servicios personales con ${tope.toLocaleString('es-UY')} UI (≈ ${uyu(uiToUyuCierre(tope))} a la cotización de cierre).\n` +
              '- Por encima de ese límite: "deberá liquidarse obligatoriamente el impuesto [IRAE] a partir del primer mes del ejercicio siguiente".\n' +
              '- Este ejercicio: todavía liquidás IRPF Cat. II.\n' +
              '- El ejercicio siguiente: ya no, y ahí el IRAE es real (contabilidad suficiente preceptiva), que depende de tus gastos y no podemos estimarte.',
            L.dto150_7
          )
        }
        // The MIRROR of the gate on the two empresarial regimes above. DGI reads the capital+
        // trabajo test hard for this rubro specifically — Consulta 6.703 (16/06/2025), on a
        // programming unipersonal: "para el desarrollo de programas informáticos, la utilización
        // de equipos de computación constituye UN ASPECTO DETERMINANTE para concluir que existe
        // utilización de capital y trabajo en forma conjunta ... salvo que la actividad se
        // desarrolle utilizando exclusivamente bienes de activo fijo aportados por el
        // prestatario", and concludes that with own equipment "las rentas derivadas de su
        // actividad serán de naturaleza empresarial, quedando comprendidas en el ámbito del
        // IRAE". So a software developer with their own notebook is in the IRAE by operation of
        // the norm, not by choice — and telling them "your regime is IRPF Cat. II" would be the
        // symmetric error to the one above.
        //
        // Scoped to software ON PURPOSE. For other services the criterion is softer (ap. i of the
        // same numeral asks whether the capital merely "facilita la actividad personal"), and DGI
        // has applied it the other way with own equipment (Consulta 6.396). We only claim the
        // hard reading where DGI actually made it.
        if (
          anyServicios &&
          input.actividadSoftware === true &&
          input.equipoDeTrabajo === 'propio'
        ) {
          doubt(
            'Nos dijiste que hacés software con equipos propios, y DGI lee ese caso de forma dura. Este camino está en tensión con ese criterio: mirá los regímenes empresariales y consultá un contador.\n' +
              'En la Consulta 6.703 DGI sostiene que "para el desarrollo de programas informáticos, la utilización de equipos de computación constituye un aspecto determinante para concluir que existe utilización de capital y trabajo en forma conjunta", salvo que los bienes los aporte el prestatario.\n' +
              'Y concluye que entonces las rentas "serán de naturaleza empresarial, quedando comprendidas en el ámbito del IRAE".',
            L.consulta6703
          )
        }
        break
      }

      case 'sociedad-hecho': {
        if (!socios) {
          out(
            `Requiere dos o más personas operando juntas: habrá sociedad cuando ${minSocios} o más personas se obliguen a realizar aportes.`,
            L.ley16060_1
          )
        }
        flagInconsistentSociosCount()
        flagMissingSociosCount()
        break
      }

      // Ley 16.060 art. 1's pluralidad requirement ("Habrá sociedad comercial cuando DOS O MÁS
      // personas...") applies to the SRL and the SA IDENTICALLY. Gating one and not the other
      // was arbitrary. The SAS is the genuine exception — Ley 19.820 art. 11 lets it be
      // constituted "por una persona física" — so it stays ungated.
      case 'srl':
      case 'sa': {
        if (!socios) {
          const figura = regime.id === 'srl' ? 'La SRL' : 'La SA'
          out(
            `${figura} exige un mínimo de ${minSocios} socios. Si vas solo, la figura equivalente es la SAS, que sí puede constituirse por una sola persona física.`,
            L.ley16060_1
          )
        }
        flagInconsistentSociosCount()
        // MINOR 10 — only the SRL. The SA's BPS does not depend on the socio count (a director
        // who draws no sueldo aporta nada), so the datum is not missing for it in the way it is
        // for the SRL, whose every socio con actividad adds 15 BFC.
        if (regime.id === 'srl') flagMissingSociosCount()
        break
      }

      case 'sas':
        break
    }

    const status: Eligibility = reasons.some(r => r.status === 'excluido')
      ? 'excluido'
      : reasons.some(r => r.status === 'dudoso')
        ? 'dudoso'
        : 'elegible'

    return { regime: regime.id, status, reasons }
  })
}

export const REGIMES: readonly Regime[] = Object.freeze([
  {
    id: 'monotributo-social',
    name: 'Monotributo Social MIDES',
    short:
      'Para emprendimientos de hogares en situación de vulnerabilidad. Requiere calificación previa de MIDES.',
    liability: 'ilimitada',
    lockout: {
      years: 3,
      text: 'Si superás el tope quedás fuera; podés volver al ejercicio siguiente con el aval de MIDES.',
      norm: 'Ley 18.874 art. 4',
      url: 'https://www.impo.com.uy/bases/leyes/18874-2011/4',
    },
    sources: [
      { label: 'BPS — Monotributo social', url: BPS_MONO_SOCIAL },
      { label: 'Ley 18.874', url: 'https://www.impo.com.uy/bases/leyes/18874-2011' },
      {
        label: 'Decreto 220/012 (reglamento)',
        url: 'https://www.impo.com.uy/bases/decretos/220-2012',
      },
    ],
  },
  {
    id: 'monotributo',
    name: 'Monotributo',
    // B10 — el `short` decía "que venden a consumidor final" como si el gate excluyera al
    // exportador. No lo hace, y a propósito: el art. 71 lit. D no dice nada sobre dónde vive el
    // comprador, así que ahí emitimos `dudoso`, no `out()`. Un `short` que afirma lo que el gate
    // deliberadamente no afirma le enseña al lector una regla que la página no aplica.
    short:
      'Un pago único que sustituye impuestos y aportes. Solo unipersonales y sociedades de hecho, y solo si vendés exclusivamente a consumidores finales.',
    liability: 'ilimitada',
    lockout: {
      years: 3,
      text: 'Si incumplís cualquier condición salís de pleno derecho e inmediato, y no podés volver hasta que termine el tercer año civil posterior. Aplica incluso si te vas voluntariamente.',
      norm: 'Decreto 199/007 arts. 13 y 14',
      url: 'https://www.impo.com.uy/bases/decretos/199-2007',
    },
    sources: [
      { label: 'BPS — Monotributo', url: BPS_MONO },
      { label: 'Ley 18.083 arts. 70-84', url: 'https://www.impo.com.uy/bases/leyes/18083-2006/70' },
    ],
  },
  {
    id: 'unipersonal-literal-e',
    name: 'Unipersonal — Literal E',
    short:
      'Pequeña empresa: exonerada de IRAE, paga IVA mínimo. Con e-factura, el IVA mínimo pasa a ser el menor entre la cuota y el 3,3% de lo facturado.',
    liability: 'ilimitada',
    lockout: {
      years: 3,
      text: 'Si superás el tope liquidás IRAE desde el excedente, en ese mismo ejercicio, y quedás obligado a liquidar IRAE por un mínimo de 3 ejercicios.',
      norm: 'Título 4 art. 66 lit. E',
      url: 'https://www.impo.com.uy/bases/todgi-2023/4-2024',
    },
    sources: [
      { label: 'DGI — Tope de ingresos, pequeñas empresas', url: DGI_LITERAL_E },
      { label: 'DGI — Beneficios de e-factura (3,3%)', url: DGI_EFACTURA_BENEF },
    ],
  },
  {
    id: 'irpf-servicios',
    name: 'Servicios personales — IRPF Cat. II',
    // B3 — el `short` cerraba con "e IVA con exportación a tasa 0%": una afirmación condicional
    // (solo vale si exportás) y además incorrecta (no existe la alícuota 0%; la operación no está
    // gravada, Título 10 art. 5). Un `short` se muestra SIEMPRE, así que no puede llevar una
    // cláusula que solo vale para algunos. Lo que le corresponde a cada quien lo dicen ahora las
    // notas, condicionadas por `clients`.
    short:
      'El camino del profesional independiente: IRPF progresivo, con mínimo no imponible y un ficto de gastos del 30%, más IVA en régimen general.',
    liability: 'ilimitada',
    sources: [
      { label: 'BPS — Escalas de IRPF 2026', url: IRPF_ESCALA },
      { label: 'Ley 17.738 art. 43 — actividad profesional amparada (CJPPU)', url: LEY17738_43 },
    ],
  },
  {
    id: 'unipersonal-irae',
    name: 'Unipersonal — IRAE',
    // B10 — decía "Cuando superás el tope de Literal E", que describe el caso típico y no el
    // gate: este régimen no tiene piso ninguno, y un visitante de $300.000 al año lo recibe como
    // `elegible`. El `short` lo daba por excluido y el motor no.
    short:
      'La unipersonal en el régimen general: IRAE (ficto o real) más IVA. No tiene piso — podés estar acá facturando poco —, pero es a donde caés sí o sí al pasar el tope del Literal E.',
    liability: 'ilimitada',
    sources: [
      { label: 'Título 4 (IRAE)', url: 'https://www.impo.com.uy/bases/todgi-2023/4-2024' },
      // La puerta que este régimen cierra para un exportador de software, y la que lo ata.
      { label: 'Título 4 art. 66 lit. S', url: TITULO4_66S },
      { label: 'Dto. 150/007 art. 6', url: DTO150_6 },
    ],
  },
  {
    id: 'sociedad-hecho',
    name: 'Sociedad de hecho',
    short:
      'Se configura sola cuando dos personas operan juntas sin formalizar. Responsabilidad solidaria e ilimitada, y cualquier socio puede disolverla.',
    liability: 'ilimitada',
    sources: [
      { label: 'Ley 16.060 arts. 36-43', url: 'https://www.impo.com.uy/bases/leyes/16060-1989' },
      { label: 'BPS — Industria y Comercio (aporte por socio)', url: BPS_IC },
      {
        label: 'Ley 16.713 art. 172 — aporta el socio que desarrolla actividad',
        url: LEY16713_172,
      },
    ],
  },
  {
    id: 'srl',
    name: 'SRL',
    short:
      'Responsabilidad limitada, mínimo 2 socios. Ceder cuotas exige unanimidad si son 5 socios o menos, más escribano y publicación.',
    liability: 'limitada',
    sources: [
      { label: 'Ley 16.060', url: 'https://www.impo.com.uy/bases/leyes/16060-1989' },
      { label: 'BPS — Industria y Comercio (aporte por socio)', url: BPS_IC },
      {
        label: 'Ley 16.713 art. 172 — 15 BFC por socio que desarrolla actividad',
        url: LEY16713_172,
      },
    ],
  },
  {
    id: 'sas',
    name: 'SAS',
    short:
      'Responsabilidad limitada con un solo socio, sin capital mínimo, sin escribano y 100% online. Pero el administrador paga BPS aunque no facture.',
    liability: 'limitada',
    sources: [
      { label: 'Ley 19.820', url: 'https://www.impo.com.uy/bases/leyes/19820-2019' },
      { label: 'Ley 19.820 art. 29 — órgano de administración', url: LEY19820_29 },
      {
        label: 'Ley 19.820 art. 43 — contribuciones de seguridad social del administrador',
        url: LEY19820_43,
      },
      { label: 'Trámite SAS digital', url: SAS_TRAMITE },
    ],
  },
  {
    id: 'sa',
    name: 'SA',
    short:
      'Cara y lenta: escritura pública, control de la AIN, y ICOSA para siempre. Hoy rara vez conviene a una empresa chica.',
    liability: 'limitada',
    sources: [{ label: 'DGI — ICOSA 2026', url: DGI_ICOSA }],
  },
])

// =======================================================================================
// CICLO DE VIDA E IVA DE LAS COMPRAS — prosa con fuentes, nunca con cuentas
// =======================================================================================

/**
 * One claim (or a short run of claims about one thing) plus the sources that back it.
 *
 * Same contract as `NoteBlock`, one layer up and EXPORTED: the prose and its citations are
 * produced by the same expression, so you cannot add a sentence without deciding what sources it.
 * The difference is that a `NoteBlock` is conditional on the wizard's answers and this is not —
 * these two blocks are true for every visitor, so they are data the page renders directly rather
 * than something `estimateCost` assembles.
 */
export interface ExplainerNote {
  id: string
  title: string
  body: readonly string[]
  sources: readonly Source[]
}

/** A titled run of `ExplainerNote`s with its own verification date, like `IRPF_CAT2` has. */
export interface Explainer {
  id: string
  heading: string
  intro: string
  /** ISO date these notes were last checked against their sources. Its own, never `V`. */
  verifiedAt: string
  notes: readonly ExplainerNote[]
}

/**
 * CÓMO TERMINA CADA FIGURA — el tramo que este módulo no modelaba.
 *
 * Todo lo demás en este archivo cotiza el ALTA. Nada decía qué pasa cuando la cosa se apaga, y las
 * dos preguntas que la gente hace son en realidad la misma: "dejo de facturar unos meses, ¿pago
 * igual?" y "¿cómo cierro la unipersonal?". Contestar sólo la primera con el lado DGI —donde con
 * e-factura un mes sin ventas efectivamente no paga cuota— y callar el lado BPS enseña el error
 * caro: el aporte del titular, del socio y del administrador se calcula sobre un FICTO, no sobre
 * lo facturado, y no se apaga solo. Por eso van juntas y en este orden.
 *
 * Es PROSA CON FUENTES, no un cálculo: no le ponemos número a la deuda que se acumula mientras el
 * trámite no se hace, porque ni BPS ni DGI publican hasta qué mes se devenga cuando se hace tarde.
 * La última nota publica esa ausencia en vez de rellenarla.
 *
 * Los "0351" / "0355" / "0453" que aparecen en el texto son NÚMEROS DE FORMULARIO, no cifras: son
 * identificadores, del mismo tipo que "art. 70". No son magnitudes y no van a FIGURES.
 */
export const CICLO_DE_VIDA: Explainer = {
  id: 'ciclo-de-vida',
  heading: 'Pausar y cerrar: lo que no se apaga solo',
  intro:
    'Abrir es un trámite y cerrar es otro. Entre medio no hay nada automático: dejar de facturar no da de baja nada, y la deuda que se junta mientras tanto es de las pocas cosas de esta página que crecen sin que hagas nada.',
  verifiedAt: V_CICLO,
  notes: [
    {
      id: 'mes-sin-facturar',
      title: 'Un mes sin facturar: qué se apaga (poco) y qué no (casi todo)',
      body: [
        'DGI contestó exactamente esta pregunta, y la respuesta por defecto es que NO se apaga. Si arrancaste el año facturando, la cuota de IVA mínimo te acompaña hasta el cierre aunque en el medio no vendas nada.\n' +
          '"La cuota de IVA mínimo se comienza a abonar a partir del mes en que el contribuyente genere el primer ingreso y debe continuar abonándola hasta el último mes del ejercicio, más allá de que en el correr del mismo haya dejado de tener ingresos".',
        `La excepción es la e-factura, y es pura aritmética: quien documenta con facturación electrónica paga el MENOR entre el importe que le toca y el ${pct(FIGURES.ivaMinimoTopeEfactura.value)} de los ingresos del mes, y el ${pct(FIGURES.ivaMinimoTopeEfactura.value)} de cero es cero. DGI lo dice con todas las letras: "en estos casos si en un determinado mes no obtuvo ventas, no estará obligado a abonar la cuota de IVA mínimo por dicho mes". Es la única puerta que existe, y es sólo del lado de DGI.`,
        'Al cambiar de ejercicio el reloj se reinicia: la cuota vuelve a arrancar "a partir del mes en que se efectúe la primera venta y hasta el fin de ese ejercicio". Un año entero sin vender no genera cuota; medio año sí, y hasta el cierre.',
      ],
      sources: [src(L.dgiIvaMinimoSinVentas), src(L.dto220_106), src(L.titulo10_21)],
    },
    {
      id: 'bps-no-para',
      title: 'El BPS no se apaga con la facturación, y ahí es donde duele',
      body: [
        // B11 — los "11 BFC" / "15 BFC" NO se escriben acá: un número tipeado dentro de un string
        // es una cifra sin fuente invisible para el guard de AST, y los importes ya son Figures.
        `Todo lo que este módulo te cobra de BPS —el titular de la unipersonal (${uyu(FIGURES.bpsUnipersonalPleno.value)}), el socio de SRL (${uyu(FIGURES.bpsSocioSrl.value)}), el administrador de SAS (${uyu(FIGURES.bpsAdminSas.value)}), el monotributista— se calcula sobre una base ficta de contribución: es un FICTO, y no mira lo que facturaste. El mes sin ventas lo pagás entero.`,
        // ROUND-4 LEVE — la nota sostenía los cuatro sujetos con tres normas que sólo cubren dos.
        // El art. 172 alcanza a quien "ejerza una actividad lucrativa no dependiente Y OCUPE
        // PERSONAL" y a los socios de las sociedades que enumera: no al titular de una unipersonal
        // sin dependientes. Y el monotributo no está en ninguna de las tres.
        'No es una sola norma, y conviene saber cuál te toca: son cuatro caminos distintos con el mismo final, un ficto.\n' +
          '- El socio de SRL y el no dependiente que ocupa personal aportan por el art. 172 de la Ley 16.713.\n' +
          '- El administrador de SAS aporta por la Ley 19.820 art. 43, que lo manda a ese mismo art. 172.\n' +
          '- El monotributista aporta por la Ley 18.083 art. 75, que calcula el tributo "sobre un sueldo ficto".\n' +
          '- El titular de la unipersonal aporta por la tabla de aportes de empresarios de Industria y Comercio que publica BPS.',
        'La única exoneración que la ley da por "no cobrar" es de la SA, y hay que PROBARLA: no alcanza con dejar de cobrar.\n' +
          'Es la del art. 171 de la Ley 16.713, y su propio epígrafe dice hasta dónde llega: "(Exención Directores, Administradores y Síndicos de sociedades anónimas)".\n' +
          'El lit. A exime a los que "no perciben remuneración de clase alguna, debiéndose probar dicho extremo, mediante certificado notarial o contable".',
        'A la SAS se la cierran expresamente. La Ley 19.820 art. 43 manda al administrador al régimen general del art. 172 de la Ley 16.713 y agrega que "en ningún caso regirá la exoneración prevista por el artículo 171 de la Ley N° 16.713". Esta página usa esa frase dos veces como excepción; la regla que confirma es esta: fuera del director de SA que no cobra y lo prueba, a nadie se le apaga el aporte por no facturar.',
        'Para todos los demás la salida no es dejar de facturar: es un trámite. Y hay dos distintos, con efectos distintos.',
      ],
      sources: [
        src(L.ley16713_171),
        src(L.ley16713_172),
        src(L.ley19820_43),
        src(L.ley18083_75),
        src(L.bpsIndustriaComercio),
      ],
    },
    {
      id: 'pausa-inactividad',
      title: 'La pausa: la inactividad ante BPS',
      body: [
        'BPS publica un trámite aparte de la clausura, "para declarar el cese temporal de actividad", y existe de verdad: se llama inactivar la empresa.',
        // ROUND-4 MEDIO — esto decía "es la figura de «no ejercicio» que este tema suele buscar".
        // "No ejercicio" ya es un término definido en este sitio, y es OTRA COSA: otro organismo
        // (CJPPU, no BPS), otra norma (Ley 17.738 arts. 64-65) y otro plazo. Este módulo modela
        // explícitamente al profesional amparado por la CJPPU (`cjppuEnJuego`), así que la
        // confusión caía justo sobre el lector que tiene las dos obligaciones a la vez.
        'La inactividad ante BPS no es el "no ejercicio". Ojo con esto, porque son dos trámites de dos organismos y apagar uno no apaga el otro.\n' +
          '- INACTIVIDAD: es de la empresa y es ante BPS.\n' +
          '- NO EJERCICIO: es una declaración jurada del profesional y es ante la Caja de Profesionales.\n' +
          `- Plazo del NO EJERCICIO: la Caja manda formularla "dentro de los ${String(FIGURES.plazoNoEjercicioCjppuDias.value)} (noventa) días del egreso o habilitación profesional si correspondiere, o de haber cesado en la actividad" (Ley 17.738 arts. 64 y 65), con multa si llega tarde.\n` +
          'La declaración de NO EJERCICIO la contamos entera en /preguntas-economia-personal.',
        'Si sos escribano o profesional universitario, primero la Caja y después BPS: de hecho, BPS te pide la constancia del otro organismo.\n' +
          'Para el titular PROFESIONAL, el requisito no es el certificado contable o notarial de más abajo sino "constancia de inactividad de Caja Notarial o de Caja de Profesionales Universitarios (CJPPU)".\n' +
          'Esa constancia "podrá ser sustituida por certificado contable o notarial que contenga la misma información que para no profesionales".',
        `Tiene el mismo plazo corto que todo lo demás acá: hasta ${String(FIGURES.plazoInactividadDias.value)} días corridos a partir de la fecha de inactividad, y el trámite "genera sanciones si se presenta fuera de plazo".`,
        'La inactividad ante BPS admite mirar hacia atrás, pero con prueba.\n' +
          'Para el titular NO profesional hace falta un certificado notarial o contable que establezca:\n' +
          '- Falta de actividad: "que no se desarrolló actividad gravada".\n' +
          '- Comienzo: la fecha en que empezó la inactividad.\n' +
          '- Última factura: el detalle de la última emitida.\n' +
          `BPS exige expresamente ese certificado "cuando la inactividad comenzó hace más de ${String(FIGURES.inactividadRetroactivaDias.value)} días o se realizaron pagos posteriores al cese".\n` +
          `Si no podés conseguirlo, la alternativa que BPS acepta es un acta notarial de declaración (art. 203 del Reglamento Notarial) protocolizada "en la que ${String(FIGURES.actaNotarialTestigos.value)} testigos declaren el período de inactividad y que no se realizó actividad gravada".`,
        'Hay una versión por persona además de la versión por empresa: la "inactividad de socio", que sirve "para declarar el cese de actividad de un socio que permanece en la empresa".\n' +
          'Es el correlato exacto del dato que este módulo te pide y sin el cual se niega a cotizar una sociedad.\n' +
          'El art. 172 cobra por cada socio QUE DESARROLLE ACTIVIDAD, y este es el trámite con el que un socio deja de desarrollarla sin salirse de la sociedad.',
        'Y una SAS SÍ puede inactivarse: BPS publica el trámite para la sociedad por acciones simplificada como para las demás. Lo que la Ley 19.820 art. 43 le niega al administrador es otra cosa —la exoneración del art. 171 por no cobrar sueldo—, y son dos puertas distintas que conviene no confundir.',
        // ROUND-4 LEVE — el listado se publicaba recortado ("cantinas en centros educativos" a
        // secas) y a renglón seguido se lo usaba como prueba de una AUSENCIA. Una lista que
        // sostiene un "esto no está" tiene que estar completa: son los ocho trámites que BPS
        // publica en 10193, y el séptimo se llama "Inactiviad de cantinas en centros educativos y
        // becarios de posgrado".
        'Ojo con quién puede: BPS publica la inactividad en ocho trámites, y esos ocho son todos. Para la unipersonal de industria y comercio y para el monotributo común no publica un trámite equivalente: publica la clausura.\n' +
          'No afirmamos que la ley les prohíba la inactividad a esos dos casos, eso no lo verificamos; afirmamos qué publica BPS.\n' +
          'Los ocho trámites que BPS publica son para:\n' +
          '- La unipersonal de SERVICIOS PERSONALES.\n' +
          '- El monotributo social MIDES.\n' +
          '- La SAS, las sociedades de hecho y las sociedades personales con contrato.\n' +
          '- La cooperativa de trabajo o social.\n' +
          '- Las cantinas en centros educativos y becarios de posgrado.\n' +
          '- Los consorcios.',
      ],
      sources: [
        src(L.bpsInactivar),
        src(L.bpsInactividadUnip),
        src(L.bpsInactividadSas),
        src(L.bpsInactividadSocio),
        src(L.ley16713_172),
        src(L.ley17738_64),
        src(L.ley17738_65),
      ],
    },
    {
      id: 'cierre-clausura',
      title: 'El cierre: la clausura, un solo trámite ante DGI y BPS',
      body: [
        'Se cierra como se abre, en conjunto. El alta es el formulario 0351 de DGI y BPS; la baja es el 0355, "Cancelación", que se presenta indicando el último día de actividad.',
        'Arranca por la web: primero la solicitud de clausura en los Servicios en Línea de DGI (Registro Único Tributario → Solicitud de clausura) y después el trámite. Si el titular tiene usuario de BPS autenticado, "la información necesaria para la clausura se completa en línea, por lo que no se requiere presentar documentación".',
        `El plazo es de ${String(FIGURES.plazoClausuraDias.value)} días corridos "a partir de la fecha de clausura", y la página del trámite avisa que "el no cumplimiento de los plazos genera sanciones": entre los requisitos figura el comprobante de la multa, para el que lo hace fuera de plazo.`,
        'La fecha que vale es la que declarás como último día de actividad, no la del día que hacés el trámite; por eso el cierre puede mirar hacia atrás. Lo que cambia con el atraso es la PRUEBA: si quedaron declaraciones o pagos posteriores a esa fecha, BPS pide certificado contable o notarial que acredite que no hubo actividad posterior.',
        'Antes hay que ordenar la papelería: formulario 0453 si emitiste comprobantes no electrónicos, reporte previo de todos los comprobantes fiscales electrónicos si estás en e-factura, y constancia de clausura ante el MTSS si tuviste dependientes.',
        // ROUND-4 LEVE — la cita estaba reescrita: ni "se incluirá" ni "de la empresa" junto a
        // "factura de obligaciones" existen en ninguna de las dos fuentes. En un archivo cuya
        // disciplina es citar verbatim, entrecomillar una paráfrasis es la deriva que el resto del
        // módulo evita. Las dos frases reales, cada una de su fuente, dicen lo mismo y son cortas.
        'Cerrar también cuesta: lleva timbre profesional. Hecho por internet con usuario de BPS no lo adjuntás — gub.uy avisa que "no debe adjuntar timbre profesional ya que su costo será incluido en la próxima factura de obligaciones de BPS", y BPS lo dice del otro lado: "Este trámite genera el costo de un timbre profesional que será incluido en la cuenta de la empresa".',
      ],
      sources: [
        src(L.tramiteClausura),
        src(L.bpsClausuraUnip),
        src(L.bpsClausuraSituaciones),
        src(L.unipersonal),
      ],
    },
    {
      id: 'de-oficio',
      title: 'Si simplemente dejás de pagar',
      body: [
        `BPS te marca inactivo DE OFICIO, y no es un favor. Alcanza al monotributista y al monotributo social MIDES "por no realizar el pago de los aportes durante ${String(FIGURES.inactivacionDeOficioMeses.value)} meses consecutivos". Es un estado administrativo, no un cierre.`,
        `Quien queda ahí igual tiene que hacer la clausura —BPS publica un trámite específico para ese caso— y con el mismo plazo de ${String(FIGURES.plazoClausuraDias.value)} días. El silencio no borra la deuda: la deja creciendo mientras vos creés que cerraste.`,
      ],
      sources: [src(L.bpsInactivoDeOficio), src(L.bpsClausuraUnip)],
    },
    {
      id: 'ciclo-lo-que-no-sabemos',
      title: 'Lo que no pudimos verificar',
      body: [
        'No pudimos verificar hasta qué mes se devengan el aporte del titular y la cuota de IVA mínimo cuando el trámite se hace tarde.\n' +
          'BPS y DGI publican tres cosas:\n' +
          `- El plazo: ${String(FIGURES.plazoClausuraDias.value)} días.\n` +
          '- La sanción: la hay fuera de plazo.\n' +
          '- La prueba: la que exigen para aceptar una fecha anterior.\n' +
          'Ninguno de los dos publica si los aportes y las cuotas generados entre el cese real y el trámite se anulan, se reliquidan o quedan firmes.\n' +
          'Es la pregunta más cara de este bloque y no la vamos a contestar de memoria.',
        'Lo único publicado en esa dirección es la regla del contribuyente que SIGUE inscripto: el IVA mínimo se paga "hasta el último mes del ejercicio" aunque dejes de tener ingresos. No es la regla del que clausura, y no la extendemos a él.',
      ],
      sources: [src(L.dgiIvaMinimoSinVentas), src(L.tramiteClausura)],
    },
  ],
}

/**
 * QUÉ COMPRAS DAN DERECHO A DESCONTAR EL IVA, en régimen general.
 *
 * La cobertura previa era mayor de lo que parecía, y este bloque la REUSA en vez de repetirla:
 *   - la exportación y por qué conserva el crédito ya la cuenta `ivaExportacionNotes`;
 *   - que en el Literal E el IVA de las compras es costo ya lo dice la ficha de ese régimen, con
 *     el Dto. 220/998 art. 106 y el Título 10 art. 21;
 *   - el recorte de vehículos, mobiliario y gastos de naturaleza personal ya estaba citado, pero
 *     SÓLO como límite del profesional que no tributa IRAE (y encima como si fuera el "inciso
 *     final" del art. 14, que no lo es: después vienen dos incisos más).
 *
 * Lo que faltaba era la REGLA AFIRMATIVA, la que vale para la SAS, la SRL y la unipersonal en
 * IRAE: qué te habilita a descontar. Está en el mismo art. 14 que el archivo ya citaba de un solo
 * lado, y no es "si es un gasto de la empresa" — es un test de VINCULACIÓN con las operaciones
 * gravadas. Y el corolario que hace la mitad del daño en la práctica: un comprobante que no
 * discrimina IVA no da crédito, y hay dos regímenes que por norma no lo discriminan.
 */
export const IVA_CREDITO_COMPRAS: Explainer = {
  id: 'iva-compras',
  heading: 'Qué compras te dejan descontar el IVA',
  intro:
    'En régimen general el IVA que pagás en tus compras se resta del que cobrás en tus ventas. La pregunta que casi todo el mundo hace —"¿esto lo puedo poner a la empresa?"— no es la que hace la norma: la norma pregunta a qué operación va destinada la compra, y para el vehículo agrega una regla propia que no depende de quién seas.',
  verifiedAt: V_CICLO,
  notes: [
    {
      id: 'regla-vinculacion',
      title:
        'La regla no es si es un gasto de la empresa: es a qué operación va destinada la compra',
      body: [
        'El Título 10 art. 14 se llama "Liquidación del impuesto" y funciona en dos pasos. Primero el débito: "El tributo a pagar se liquidará partiendo del total de los impuestos facturados" a tus clientes. Después el crédito: de ahí se deduce "el impuesto correspondiente a las compras de bienes y servicios adquiridos por el sujeto pasivo, documentado en la forma establecida en el apartado A) del artículo anterior".',
        'La condición central —la que hay que aprender— es la vinculación: el crédito procede en tanto "dichos impuestos provengan de bienes y servicios que integran directa o indirectamente el costo de bienes y servicios destinados a las operaciones gravadas".',
        // ROUND-4 GRAVE — esto decía "el crédito tiene UNA condición" y "no hay lista de compras
        // permitidas". Las dos afirmaciones son del propio artículo hacia abajo: el lit. A pide
        // documentación, faculta al PE a exigir proveedor al día y a limitar la deducción de los
        // literales B) y C) del art. 6, y el mismo inciso de la vinculación recorta los vehículos
        // PARA TODOS. Decir "una condición" era convertir un filtro en ninguno.
        'El destino de la compra no es la única condición: el propio lit. A suma otras. Y hay un recorte por rubro que alcanza a cualquiera: el del vehículo, dos notas más abajo.\n' +
          '- Documentación: exige que la compra esté DOCUMENTADA como manda el art. 13.\n' +
          '- Proveedor al día: faculta al Poder Ejecutivo a establecer que la deducción sólo proceda cuando "surja que el proveedor está al día con el Impuesto al Valor Agregado (IVA)".\n' +
          '- Afectación parcial: lo habilita a "limitar la deducción del impuesto incluido en las adquisiciones de los sujetos pasivos establecidos en los literales B) y C) del artículo 6°" cuando se afecten sólo en parte a la actividad gravada.',
        'Con esas salvedades, no hay una lista general de compras permitidas: hay un test de vinculación, y el mismo bien da crédito o no según a qué esté destinado. "Directa o indirectamente" es amplio a propósito: el alquiler del local, la energía o el software con el que facturás integran indirectamente el costo de lo que vendés, aunque no se toquen con el producto.',
      ],
      sources: [src(L.titulo10_14), src(L.titulo10_13), src(L.titulo10_6)],
    },
    {
      id: 'exentas-y-prorrateo',
      title: 'Operaciones exentas y no gravadas: el prorrateo',
      body: [
        'Si todo lo que vendés está gravado, el crédito es entero. Si parte no lo está, lo que se pueda imputar a unas u otras operaciones se imputa y lo común se prorratea.\n' +
          'El art. 14 no te hace elegir: "Cuando se realicen a la vez operaciones gravadas y exentas, la deducción del impuesto a los bienes y servicios no destinados exclusivamente a unas o a otras se efectuará en la proporción correspondiente al monto de las operaciones gravadas".',
        'La exportación es el caso que rompe la intuición: no está gravada y AUN ASÍ conserva el crédito. Esta página ya lo trata en la ficha de cada régimen.\n' +
          'Es así porque el mismo art. 14 admite deducir "el impuesto correspondiente a los bienes y servicios que integren directa o indirectamente el costo del producto exportado".\n' +
          'Por eso una exención y una exportación no son lo mismo para tu bolsillo, aunque las dos terminen en "no cobrás IVA".',
      ],
      sources: [src(L.titulo10_14), src(L.titulo10_5)],
    },
    // ROUND-4 GRAVE — esta nota NO existía, y su ausencia era el error más caro de la página: el
    // módulo le decía a una SRL o a una SAS que para el vehículo "el único filtro que queda es el
    // de la vinculación". El art. 14 dice lo contrario, y lo dice en el mismo inciso donde fija la
    // vinculación. Va ANTES del recorte subjetivo porque es el que alcanza al lector típico de
    // esta página (que es, precisamente, quien está por abrir una empresa).
    {
      id: 'vehiculo-recorte-general',
      title: 'El vehículo tiene su propia regla, y alcanza a TODOS — también a la SAS y a la SRL',
      body: [
        'Esta es la pregunta cara del tema —"¿pongo la camioneta a la empresa?"— y no se contesta sólo con la vinculación. El art. 14 le pone al vehículo un recorte POR RUBRO, y ese recorte no nombra a ningún sujeto: está dentro del mismo inciso que acaba de fijar la vinculación ("en las condiciones de este inciso"), así que alcanza a todo sujeto pasivo del IVA. SAS, SRL y unipersonal en IRAE incluidas.',
        'Sólo se deduce por utilitarios y otros necesarios para la gestión.\n' +
          ('Sólo se deduce por utilitarios y otros necesarios para la gestión.\n' +
            'Textual: "Cuando se trate del impuesto incluido en la adquisición de vehículos, sólo se permitirá deducir, en las condiciones de este inciso, el correspondiente a vehículos utilitarios (camiones y camionetas) y el de los restantes vehículos que en base a la reglamentación que dicte el Poder Ejecutivo, sean necesarios para la gestión del contribuyente, debiéndose comunicar a la Dirección General Impositiva (DGI), en cada caso, el precio de compra, marca, tipo, modelo de vehículo y finalidad de su uso".'),
        'Son dos puertas, no una. Si es utilitario —camión o camioneta— entra. Si no lo es, entra sólo si la reglamentación lo admite como necesario para la gestión del contribuyente, y encima hay que comunicarle a DGI el precio de compra, la marca, el tipo, el modelo y la finalidad de uso. Que la factura vaya a nombre de la empresa no abre ninguna de las dos.',
        'La reglamentación no es una promesa: existe, es el Dto. 220/998 art. 124 y está vigente. Y confirma para quién está escrita la regla: para las empresas.\n' +
          '- Qué deducción rige: la "correspondiente a la adquisición de vehículos por los sujetos pasivos EXCEPTO los del literal C) del artículo 6º".\n' +
          '- Profesional: queda afuera sólo porque a él ya se lo prohíbe de plano el inciso de la nota siguiente.\n' +
          '- Utilitario: se define ahí por remisión a "las Categorías «A» y «B» del artículo 35° del Decreto N° 96/990".\n' +
          '- Demás vehículos: se manda detallar en anexo a la declaración jurada, por unidad, "marca, tipo, modelo de vehículo, fecha de compra, precio, Nº de motor, padrón, matrícula u otro indicador que permita su individualización y actividad o actividades específicas en que será utilizado".',
        'Lo que no publicamos: qué modelos concretos caen en cada categoría del Decreto 96/990. Es otra norma y no la verificamos. Lo que sí afirmamos es lo que decide la pregunta: para el vehículo hay lista y hay trámite, y no dependen de qué figura elegiste.',
      ],
      sources: [src(L.titulo10_14), src(L.dto220_124), src(L.titulo10_6)],
    },
    {
      id: 'recorte-por-sujeto',
      title: 'El otro recorte, el que sí es por sujeto: vehículos Y mobiliario del profesional',
      body: [
        'Más abajo el art. 14 trae una segunda lista negra, de dos ítems, y esta sí tiene dueño: "Los sujetos pasivos que perciban retribuciones por servicios personales prestados fuera de la relación de dependencia y no tributen el Impuesto a las Rentas de las Actividades Económicas (IRAE), no podrán deducir el impuesto incluido en sus adquisiciones de: A) Vehículos. B) Mobiliario y gastos de naturaleza personal".',
        'Este recorte alcanza a quien presta servicios personales fuera de la relación de dependencia Y no tributa IRAE. Las dos condiciones son acumulativas y son SUBJETIVAS.\n' +
          '- Profesional independiente de IRPF Cat. II: está adentro. No puede deducir el vehículo, que para él no tiene siquiera las dos puertas de la nota anterior, y tampoco el mobiliario ni los gastos de naturaleza personal.\n' +
          '- Una SAS, una SRL o una unipersonal en IRAE no caen en ESTA lista.',
        'No caer en esta lista no deja a la SAS, la SRL o la unipersonal en IRAE sin ningún recorte: sobre ellas siguen corriendo, encimados, el test de vinculación y el recorte general del vehículo.\n' +
          '- Test de vinculación: un vehículo que no integra ni directa ni indirectamente el costo de operaciones gravadas no da crédito.\n' +
          '- Recorte general del vehículo: uno que sí integra ese costo tampoco da crédito si no es utilitario ni entra por la reglamentación con comunicación a DGI.\n' +
          'Lo único que la empresa se saca de encima respecto del profesional es el ítem B), el mobiliario y los gastos de naturaleza personal.',
      ],
      sources: [src(L.titulo10_14), src(L.dto220_124)],
    },
    {
      id: 'sin-iva-discriminado',
      title: 'Un comprobante sin IVA discriminado no da crédito',
      body: [
        'El crédito del art. 14 es "el impuesto correspondiente a las compras", y el impuesto tiene que estar ahí: el art. 13 manda que "el importe resultante se incluirá en forma separada en la factura o documento equivalente". Sin IVA discriminado no hay nada que deducir. No es un tecnicismo de formato: es que el crédito no existe.',
        'Dos regímenes no facturan IVA por diseño: el Literal E y el monotributo.\n' +
          '- Literal E: el Dto. 220/998 art. 106 dice que "los citados contribuyentes no deberán facturar ni liquidar el Impuesto al Valor Agregado correspondiente a sus operaciones".\n' +
          '- Monotributo: la Ley 18.083 art. 70 lo define como un pago "en sustitución de las contribuciones especiales de seguridad social generadas por su propia actividad, y de todos los impuestos nacionales vigentes, excluidos los que gravan la importación".',
        // ROUND-4 LEVE — el crédito nulo de la compra al Literal E se deducía por inferencia
        // (art. 13 + Dto. 220/998 art. 106) teniendo la regla EXPRESA en el mismo art. 14 que la
        // nota anterior ya cita. Es su último inciso, y no hace falta razonarlo desde el
        // comprobante: lo dice de frente y desde el lado del comprador.
        'Para el Literal E ni siquiera hay que razonarlo desde el comprobante: el último inciso del art. 14 lo resuelve de frente y desde el lado del comprador. "El impuesto incluido en las circulaciones de bienes o prestaciones de servicios realizadas por los contribuyentes incluidos en el literal E) del artículo 66° del Título 4 de este Texto Ordenado, no podrá ser deducido por los adquirentes".',
        'Corre para los dos lados, cuando comprás y cuando vendés, y conviene tenerlo claro ANTES de elegir régimen.\n' +
          '- Si le comprás a alguien del régimen chico: esa compra no te deja crédito.\n' +
          '- Si el del régimen chico sos vos: tus clientes empresa tampoco tienen crédito, y al mismo precio de lista les salís más caro que un competidor en régimen general.\n' +
          '- Tus propias compras en ese régimen: el IVA te queda de costo. El Título 10 art. 21 remata que si surge un excedente "no dará derecho a crédito".',
      ],
      sources: [
        src(L.titulo10_13),
        src(L.titulo10_14),
        src(L.dto220_106),
        src(L.ley18083_70),
        src(L.titulo10_21),
      ],
    },
  ],
}

/**
 * The two blocks, in reading order, so a page renders them (and lists their sources) with one
 * loop and cannot ship a block it forgot to register.
 */
export const EXPLAINERS: readonly Explainer[] = Object.freeze([CICLO_DE_VIDA, IVA_CREDITO_COMPRAS])

/**
 * The later of two ISO `YYYY-MM-DD` dates. Lexicographic order IS chronological order for that
 * format, which is the whole reason the module stores dates that way.
 *
 * ROUND-4 LEVE — the page's "Fuentes primarias" builder deduped by URL and kept the date of the
 * FIRST registration, while its own comment claimed each source "lleva la fecha del PROPIO
 * bloque". Because the `REGIMES` loop runs before the `EXPLAINERS` one, every norm that already
 * appeared in `REGIMES[].sources` — Ley 16.713 art. 172 (sociedad de hecho, SRL) and Ley 19.820
 * art. 43 (SAS) — was published with the module-wide date even though the lifecycle audit
 * re-verified it later. Order-independence is the fix, not loop order: a URL re-verified in a
 * later audit carries the later date, whoever registers it first.
 */
export const laterIsoDate = (a: string, b: string): string => (a > b ? a : b)

/**
 * What a regime costs — or, where we cannot know, an explicit admission that we cannot.
 *
 * INCOMPLETENESS IS MACHINE-READABLE. It used to be a substring in `notes` while the
 * numbers quietly said something else: `bpsMonthly = sp ?? 0` turned "we cannot know this"
 * into "this is free" the moment it crossed the function boundary, and a CJPPU professional
 * came back with `totalAnnual: 0`. A consumer that RANKS regimes would have put the most
 * expensive path first, as the cheapest, with a footnote nobody reads.
 *
 * THE CONTRACT, for any consumer that compares or ranks these (Task 5):
 *   `totalMonthly` / `totalAnnual` are `null` IF AND ONLY IF some component is unknown
 *   (`bpsUnknown || taxUnknown`). A null total is NOT zero, NOT cheap, and NOT comparable.
 *   REFUSE TO RANK IT — show it separately, with its `notes`. Never `?? 0` it, never
 *   `?? Infinity` it into a sort and call that handled.
 */
export interface CostBreakdown {
  /** Owner's BPS contribution, UYU/month. `null` when we cannot source it. */
  bpsMonthly: number | null
  /** True iff `bpsMonthly` is null. Never infer this from the text of `notes`. */
  bpsUnknown: boolean
  /**
   * Revenue-dependent tax, UYU/month (IVA mínimo, IRPF, IRAE ficto — whichever applies).
   * `null` when the tax cannot be modelled at all: IRAE real, above the ficto's legal
   * range, or an SA (always contabilidad suficiente).
   */
  taxMonthly: number | null
  /** True iff `taxMonthly` is null. */
  taxUnknown: boolean
  /** Fixed taxes that do not depend on the renta and stay knowable regardless (ICOSA). */
  otherTaxesMonthly: number
  /** Market estimate (`MARKET_ESTIMATES.contadorMensual`), NOT an official figure. */
  accountantMonthly: number
  /** `null` iff the cost is incomplete. See the contract above. */
  totalMonthly: number | null
  /** `null` iff the cost is incomplete. See the contract above. */
  totalAnnual: number | null
  /**
   * The sum of the components we DO know. For DISPLAY only — so an incomplete regime can
   * still show the reader something real ("al menos X, más lo que no podemos calcular").
   * It is NOT a total and must never be ranked against one.
   */
  knownPartialMonthly: number
  /** One-off cost to open, UYU. */
  setupCost: number
  /** Plain-language caveats shown under the number. */
  notes: string[]
  /**
   * The norms behind the notes above, as clickable sources — deduplicated by URL, in the order
   * they were cited.
   *
   * `Regime.sources` already lists what a regime rests on in general, but it is STATIC: it cannot
   * cover a note that only exists for some answers, and the export/IVA/software notes are exactly
   * that. A claim that appears conditionally needs a citation that appears conditionally with it,
   * or the reader is asked to take the conditional half on trust while the unconditional half is
   * sourced. Same rule the module already enforces on `GateReason` and `Warning`, where `norm` and
   * `url` are REQUIRED fields — this is that rule reaching the last layer that lacked it.
   */
  noteSources: readonly Source[]
}

/** Monthly IRPF Cat. II on an already-net taxable amount, applying the brackets marginally. */
export function irpfCat2Monthly(taxableMonthly: number): number {
  if (taxableMonthly <= 0) return 0
  let tax = 0
  let floor = 0
  for (const b of IRPF_CAT2.brackets) {
    const ceiling = b.upTo ?? Infinity
    if (taxableMonthly <= floor) break
    const slice = Math.min(taxableMonthly, ceiling) - floor
    tax += slice * b.rate
    floor = ceiling
  }
  return tax
}

/**
 * Pick the tier of a gradual regime by full years of activity: `ramp[0]` is the first year,
 * `ramp[1]` the second, and anything past the end of the ramp is the full (pleno) figure.
 *
 * The tier boundaries ("año 2", "año 3") are ORDINALS — they are the INDICES of this array.
 * They are deliberately NOT FIGURES entries: a URL bolted onto the number `2` would be
 * provenance theatre, not provenance (and the one we used to have cited the wrong law
 * entirely — see the NOTE at the end of FIGURES). The VALUES in each ramp are Figures, each
 * sourced to the norm that actually publishes it. That is where the sourcing belongs.
 */
const rampPick = <T>(ramp: readonly T[], pleno: T, yearsOperating?: number): T => {
  const y = Math.floor(Math.max(0, yearsOperating ?? 0))
  return ramp[y] ?? pleno
}

/** The BPS monotributo column (año 1 / año 2 / pleno) for a family situation. */
function monoFamilyColumn(input: WizardInput): { ramp: number[]; pleno: number } {
  switch (input.family ?? 'solo') {
    case 'con-hijos':
      return {
        ramp: [FIGURES.monoAnio1FonasaHijos.value, FIGURES.monoAnio2FonasaHijos.value],
        pleno: FIGURES.monoPlenoFonasaHijos.value,
      }
    case 'con-conyuge':
      return {
        ramp: [FIGURES.monoAnio1FonasaConyuge.value, FIGURES.monoAnio2FonasaConyuge.value],
        pleno: FIGURES.monoPlenoFonasaConyuge.value,
      }
    case 'con-conyuge-e-hijos':
      return {
        ramp: [
          FIGURES.monoAnio1FonasaConyugeHijos.value,
          FIGURES.monoAnio2FonasaConyugeHijos.value,
        ],
        pleno: FIGURES.monoPlenoFonasaConyugeHijos.value,
      }
    default:
      return {
        ramp: [FIGURES.monoAnio1FonasaSolo.value, FIGURES.monoAnio2FonasaSolo.value],
        pleno: FIGURES.monoPlenoFonasaSolo.value,
      }
  }
}

/**
 * BPS of a monotributista. Returns `null` when we cannot know it.
 *
 * Two things used to be wrong here:
 *   - the family switch was only reached from year 2 on, so a year-1 monotributista con
 *     cónyuge e hijos was charged the SOLO column (4.761 instead of 6.322). BPS publishes
 *     all four family columns for the ramp years too — the gradualidad rebaja el
 *     jubilatorio, not el FONASA — so there was never anything to derive.
 *   - a sociedad de hecho was priced as a single unipersonal at the PLENO column (6.327),
 *     for any number of socios, while the per-socio figure BPS publishes for exactly this
 *     went unreferenced.
 */
function monoBps(input: WizardInput): number | null {
  if (cjppuEnJuego(input)) return null
  if (input.people === 'socios') {
    // ROUND-3 CRITICAL 1(a) — this used to read `input.sociosActivos ?? input.sociosCount`, and
    // the fallback hid the error: `sociosActivos` is the datum of Ley 16.713 art. 172 ("el socio
    // QUE DESARROLLE ACTIVIDAD"), and art. 172 does not govern the monotributo at all — this file
    // says so itself, in `cannotCostReasons`. The monotributo is the SUBSTITUTIVE pago único of
    // Ley 18.083 art. 70, and the BPS table that fixes it ("Monotributo: sociedad de hecho") is
    // indexed by a "Cant. socios" column: it charges per SOCIO, not per socio con actividad.
    // Reading art. 172's field here made a 2-socio sociedad de hecho whose socios do not
    // personally work in it cost 2 × $522 × 0 = $0/mes. The right answer is $1.044.
    //
    // A fact that decides the number is asked for, not assumed. (Guessing 2 here would be
    // the same class of bug as `sp ?? 0`: an unknown quietly becoming a measurement.)
    if (nadieEnLaEmpresa(input)) return null
    const socios = input.sociosCount
    if (socios === undefined) return null
    const perSocio = rampPick(
      [FIGURES.monoSocioSociedadHechoAnio1.value, FIGURES.monoSocioSociedadHechoAnio2.value],
      FIGURES.monoSocioSociedadHecho.value,
      input.yearsOperating
    )
    return perSocio * socios
  }
  const { ramp, pleno } = monoFamilyColumn(input)
  return rampPick(ramp, pleno, input.yearsOperating)
}

/**
 * Is the visitor's compulsory retirement contribution (wholly or partly) OUTSIDE BPS, in the
 * Caja de Profesionales Universitarios — making the owner's contribution unknowable?
 *
 * ROUND-2 CRITICAL 2. `irpf-servicios` refused to total a CJPPU professional and then handed
 * the SAME PERSON a complete, cheaper-looking total on the very next regime, whose BPS
 * component is an 11-BFC jubilatorio they do not pay to BPS at all. An unknown that is fatal
 * to one regime and free for its neighbour is not an unknown, it is a ranking bug.
 *
 * Ley 17.738 art. 43, verbatim: "Quedan personal y obligatoriamente sujetos al régimen
 * establecido en la presente ley, los profesionales universitarios que ejerzan en el país en
 * forma libre EN NOMBRE PROPIO y para terceros ... El ejercicio de la profesión para terceros
 * puede ser individual o, repartiéndose los beneficios que de ello provengan, EN SOCIEDAD con
 * otros profesionales o no profesionales o en cooperativas de profesionales, SIN PERJUICIO DE
 * LAS AFILIACIONES A OTROS INSTITUTOS DE SEGURIDAD SOCIAL QUE PUDIERAN CORRESPONDER."
 *
 * WE CANNOT RESOLVE THIS, AND WE SAY SO RATHER THAN PICK A SIDE. Two facts pull against each
 * other and neither norm settles the collision:
 *   - an empresa unipersonal has no separate legal personality, so invoicing through one is
 *     still "en nombre propio" — squarely inside art. 43, jubilatorio to the CJPPU;
 *   - but art. 43's closing clause expressly contemplates that BPS may ALSO be owed on top
 *     ("sin perjuicio de las afiliaciones ... que pudieran corresponder"), and for the SAS,
 *     Ley 19.820 art. 43 positively directs the administrator to art. 172 of Ley 16.713 — i.e.
 *     to BPS — without saying what happens when that administrator is CJPPU-amparado.
 * Both readings are defensible; the CJPPU does not publish its scale either way. So the answer
 * is `null` and a note pointing them at the Caja, in EVERY regime — not a number in either
 * direction, and above all not a number in one regime and a refusal in the next.
 *
 * Scoped to the ACTIVITY that triggers the amparo: a CJPPU title-holder whose company only
 * sells bienes is not exercising the profession through it, so BPS is knowable as usual.
 */
function cjppuEnJuego(input: WizardInput): boolean {
  return input.cajaProfesional === true && input.sells !== 'bienes'
}

/** The BPS unipersonal-titular column (año 1 / 2 / 3 / pleno) for a family situation. */
function unipersonalFamilyColumn(input: WizardInput): { ramp: number[]; pleno: number } {
  switch (input.family ?? 'solo') {
    case 'con-hijos':
      return {
        ramp: [
          FIGURES.bpsUnipersonalAnio1Hijos.value,
          FIGURES.bpsUnipersonalAnio2Hijos.value,
          FIGURES.bpsUnipersonalAnio3Hijos.value,
        ],
        pleno: FIGURES.bpsUnipersonalPlenoHijos.value,
      }
    case 'con-conyuge':
      return {
        ramp: [
          FIGURES.bpsUnipersonalAnio1Conyuge.value,
          FIGURES.bpsUnipersonalAnio2Conyuge.value,
          FIGURES.bpsUnipersonalAnio3Conyuge.value,
        ],
        pleno: FIGURES.bpsUnipersonalPlenoConyuge.value,
      }
    case 'con-conyuge-e-hijos':
      return {
        ramp: [
          FIGURES.bpsUnipersonalAnio1ConyugeHijos.value,
          FIGURES.bpsUnipersonalAnio2ConyugeHijos.value,
          FIGURES.bpsUnipersonalAnio3ConyugeHijos.value,
        ],
        pleno: FIGURES.bpsUnipersonalPlenoConyugeHijos.value,
      }
    default:
      return {
        ramp: [
          FIGURES.bpsUnipersonalAnio1.value,
          FIGURES.bpsUnipersonalAnio2.value,
          FIGURES.bpsUnipersonalAnio3.value,
        ],
        pleno: FIGURES.bpsUnipersonalPleno.value,
      }
  }
}

/**
 * Titular of a unipersonal: ficto of 11 BFC. Returns `null` when the CJPPU is in play.
 *
 * The Ley 19.889 art. 229 ramp (75%/50%/25% off the patronal jubilatorio) is NOT a
 * general "new company" discount: art. 229 → art. 228 → art. 30 Ley 18.083 = the
 * LITERAL E regime, and art. 229 says the exoneration "cesará en la hipótesis en que
 * el contribuyente ingrese al régimen general de liquidación del IVA". So it applies
 * to Literal E and NOT to a unipersonal in IRAE/IVA general. Passing `gradual: false`
 * is what keeps us from promising a discount that does not exist.
 *
 * IMPORTANT 3 — this function used to ignore `input.family` entirely and always return the
 * "solo" column (8.833). BPS publishes FOUR columns, and the monotributo (which HAD been fixed
 * last round) rises with the family while this one did not — so Literal E, the monotributo's
 * direct rival in the one comparison this page exists to decide, pocketed an artificial
 * advantage of up to $1.561/mes for every visitor with a family.
 *
 * `fonasaFromJob` selects BPS's separate "con aporte al SNS por actividad dependiente" column —
 * and that column IS ramped, contrary to what this module used to assert. See
 * `bpsUnipersonalConFonasaDeEmpleoAnio1`.
 */
function unipersonalBps(input: WizardInput, gradual: boolean): number | null {
  if (cjppuEnJuego(input)) return null
  if (input.fonasaFromJob) {
    if (!gradual) return FIGURES.bpsUnipersonalConFonasaDeEmpleo.value
    return rampPick(
      [
        FIGURES.bpsUnipersonalConFonasaDeEmpleoAnio1.value,
        FIGURES.bpsUnipersonalConFonasaDeEmpleoAnio2.value,
        FIGURES.bpsUnipersonalConFonasaDeEmpleoAnio3.value,
      ],
      FIGURES.bpsUnipersonalConFonasaDeEmpleo.value,
      input.yearsOperating
    )
  }
  const { ramp, pleno } = unipersonalFamilyColumn(input)
  if (!gradual) return pleno
  return rampPick(ramp, pleno, input.yearsOperating)
}

/**
 * How many socios owe the aportación: the ones who WORK in the company (Ley 16.713 art. 172),
 * not the ones who merely own it. `undefined` = we were never told, and we do not guess.
 *
 * The sociedad de hecho may fall back to `sociosCount`: BPS's own table for it is indexed by a
 * "Cant. socios" column, and a sociedad de hecho — which arises precisely FROM people operating
 * together without formalising — has no capitalist socios to exclude. An SRL is a capital
 * company whose cuotistas genuinely may not work there, so it gets no such fallback: for it,
 * `sociosActivos` is the only answer, and its absence is an unknown, not a 1.
 */
function sociosQueAportan(input: WizardInput, allowSociosCountFallback: boolean): number | null {
  const activos = input.sociosActivos
  if (activos !== undefined) return activos
  if (allowSociosCountFallback) return input.sociosCount ?? null
  return null
}

/** BPS of an SRL: 15 BFC per socio CON ACTIVIDAD (Ley 16.713 art. 172). Never assumes one. */
function srlBps(input: WizardInput): number | null {
  if (cjppuEnJuego(input)) return null
  const socios = sociosQueAportan(input, false)
  if (socios === null) return null
  return FIGURES.bpsSocioSrl.value * socios
}

/**
 * BPS of a sociedad de hecho: 11 BFC per socio, sin FONASA.
 *
 * ROUND-3 CRITICAL 1(b) — priced off BPS's "Sociedad de hecho SIN DEPENDIENTES" table, so
 * "ningún socio trabaja" + "ningún dependiente" is not a company with no BPS bill: it is a
 * company with nobody in it. See `nadieEnLaEmpresa`.
 */
function sociedadHechoBps(input: WizardInput): number | null {
  if (cjppuEnJuego(input)) return null
  if (nadieEnLaEmpresa(input)) return null
  const socios = sociosQueAportan(input, true)
  if (socios === null) return null
  return FIGURES.bpsSocioSociedadHecho.value * socios
}

/** The BPS SAS-administrador column (2.ª categoría, 15 BFC, FONASA) for a family situation. */
function sasAdminFamilyColumn(input: WizardInput): number {
  switch (input.family ?? 'solo') {
    case 'con-hijos':
      return FIGURES.bpsAdminSasHijos.value
    case 'con-conyuge':
      return FIGURES.bpsAdminSasConyuge.value
    case 'con-conyuge-e-hijos':
      return FIGURES.bpsAdminSasConyugeHijos.value
    default:
      return FIGURES.bpsAdminSas.value
  }
}

/**
 * BPS of a SAS: the administrador/representante legal's 15-BFC ficto, per head.
 *
 * Ley 19.820 art. 43, inciso 1: "El administrador o quienes integren el órgano de administración
 * o, en su caso, el representante legal ... Y NO ADOPTEN LA FORMA DE DIRECTORIO, tributarán
 * contribuciones especiales de seguridad social conforme el régimen general previsto en el
 * ARTÍCULO 172 DE LA LEY N° 16.713" — the very same article as the SRL socio, so it is per-head on
 * the same activity logic.
 *
 * ROUND-4 MEDIO — that "no adopten la forma de Directorio" is load-bearing and used to be dropped
 * from the quote. Inciso 2 governs the Directorio: with remuneración it goes to art. 170, and
 * "cuando dichos miembros no perciban remuneración, efectuarán su aportación ficta patronal POR AL
 * MENOS UNO DE SUS INTEGRANTES". The wizard does not ask which form the órgano takes, so per-head
 * is the CEILING, not a certainty: the estimate keeps multiplying (the un-asked default for a SAS
 * is a representante legal, not a Directorio — art. 29), but `estimateCost` now publishes the
 * limit next to the number instead of asserting art. 43 says something it does not.
 *
 * Defaulting to ONE is not a guess here, and that is what separates it from the SRL: Ley 19.820
 * art. 29 supplies the default itself — "Salvo que otra cosa se dispusiera en los estatutos, la
 * TOTALIDAD de las funciones de administración y representación legal le corresponderán AL
 * REPRESENTANTE LEGAL". A SAS with no estatuto stipulation HAS exactly one. An SRL can never
 * default to one (Ley 16.060 art. 1 forces ≥2 socios), which is why its unknown stays unknown.
 *
 * Accionistas pay NOTHING qua accionistas: art. 172 of Ley 16.713 lists "sociedades colectivas,
 * de responsabilidad limitada, en comandita y de capital e industria" — a sociedad POR ACCIONES
 * is not among them, and Ley 19.820 art. 43 reaches only the administrador. So this figure must
 * NOT move with `sociosCount`.
 */
function sasBps(input: WizardInput): number | null {
  if (cjppuEnJuego(input)) return null
  return sasAdminFamilyColumn(input) * (input.administradoresSas ?? 1)
}

/** The FONASA rate a servicios-personales provider pays, by family situation. */
function spFonasaRate(input: WizardInput): number {
  switch (input.family ?? 'solo') {
    case 'con-hijos':
      return FIGURES.spFonasaTasaHijos.value
    case 'con-conyuge':
      return FIGURES.spFonasaTasaConyuge.value
    case 'con-conyuge-e-hijos':
      return FIGURES.spFonasaTasaConyugeHijos.value
    default:
      return FIGURES.spFonasaTasaSolo.value
  }
}

/**
 * BPS for a servicios-personales provider. Two components on two DIFFERENT bases —
 * this is the single most misreported figure on the Uruguayan internet:
 *   - jubilatorio + FRL: a FLAT ficto (11 BFC) → $4.594, no matter what you bill;
 *   - FONASA: on your REAL billing (facturado sin IVA × 70%), with a monthly floor.
 * Returns `null` when the person's jubilatorio goes to a Caja profesional (CJPPU),
 * whose scale is not published — we refuse to show a number we cannot source.
 */
function serviciosPersonalesBps(input: WizardInput): number | null {
  if (cjppuEnJuego(input)) return null
  const monthlyBilling = input.annualRevenueUyu / 12
  const fonasaBase = monthlyBilling * FIGURES.spFonasaCoefIrpf.value
  const fonasa = Math.max(FIGURES.spFonasaMinimo.value, fonasaBase * spFonasaRate(input))
  return FIGURES.spJubilatorioFicto.value + fonasa
}

/** IVA mínimo: the flat quota, or — with e-factura — the LESSER of the quota and 3,3% of billing. */
function ivaMinimoMonthly(input: WizardInput): { amount: number; notes: string[] } {
  const quota = rampPick(
    [FIGURES.ivaMinimoAnio1.value, FIGURES.ivaMinimoAnio2.value],
    FIGURES.ivaMinimo.value,
    input.yearsOperating
  )
  const notes: string[] = []
  if (!input.eFactura) {
    notes.push(
      'Sin e-factura pagás la cuota fija completa. Con e-factura pagarías el menor entre la cuota y el 3,3% de lo que factures cada mes — y si un mes no facturás, no pagás nada.'
    )
    return { amount: quota, notes }
  }

  const monthly = input.annualRevenueUyu / 12
  const capped = monthly * FIGURES.ivaMinimoTopeEfactura.value
  const amount = Math.min(quota, capped)
  notes.push(
    amount < quota
      ? 'Con e-factura pagás el 3,3% de lo facturado en el mes, porque es menor que la cuota fija. Si un mes no facturás, no pagás nada.'
      : 'Con e-factura pagás el menor entre la cuota y el 3,3% del mes; a tu nivel de facturación, la cuota es lo menor.'
  )

  // The finding nobody else publishes: in the FULL regime (cuota plena), with even billing,
  // the 3,3% cap ALWAYS wins inside the Literal E ceiling — the two can't even meet. Billing
  // evenly at the very ceiling is $163.269/mes, and 3,3% of that is $5.388, still under the
  // $5.910 quota. So an e-invoicing Literal E in the full regime effectively never pays the
  // flat quota on even billing; only a LUMPY month (above ~$179.091) reaches it. During the
  // gradual years the quota is lower, so it does bind at ordinary revenues — which is why
  // this note is scoped to the pleno case rather than stated as a universal.
  const quotaBindsAt = quota / FIGURES.ivaMinimoTopeEfactura.value
  if (quota === FIGURES.ivaMinimo.value) {
    const atCeiling = FIGURES.topeLiteralEUyu.value / 12
    notes.push(
      `Dato poco conocido: en el régimen pleno, con facturación pareja, el 3,3% SIEMPRE le gana a la cuota. Incluso facturando justo en el tope del Literal E (${uyu(atCeiling)} al mes), el 3,3% son ${uyu(atCeiling * FIGURES.ivaMinimoTopeEfactura.value)} — menos que la cuota de ${uyu(quota)}. Solo pagarías la cuota en un mes con un pico por encima de ${uyu(quotaBindsAt)}.`
    )
  } else {
    notes.push(
      `Estás en la cuota gradual (${uyu(quota)}): a diferencia de la cuota plena, esta SÍ te puede tocar, porque el 3,3% la supera desde ${uyu(quotaBindsAt)} de facturación mensual.`
    )
  }
  return { amount, notes }
}

/**
 * Monthly IRAE under the ficto of Dec. 150/007 art. 64, or `null` when the ficto is not
 * legally available (contabilidad suficiente preceptiva → IRAE real).
 *
 * `alwaysContabilidadSuficiente` is for the SA: Dec. 150/007 art. 168 lit. a) obliges "los
 * sujetos pasivos comprendidos en los numerales 1 y 4 a 7 del literal A del artículo 3°",
 * and numeral 1 of that literal is, verbatim, "las sociedades anónimas y las sociedades en
 * comandita por acciones". An SA is therefore obligated at ANY revenue, so the ficto is
 * never available to it and the flat 12% we used to print for an SA was wrong at every
 * level, not just above the tope.
 */
function iraeFictoMonthly(
  input: WizardInput,
  alwaysContabilidadSuficiente = false
): { amount: number | null; notes: string[] } {
  const notes: string[] = []
  const contador =
    'El IRAE real es el 25% de (ingresos − gastos reales) y depende de tu estructura de gastos, que no conocemos: para esto necesitás un contador.'

  if (alwaysContabilidadSuficiente) {
    notes.push(
      `No podemos estimarte el IRAE. Las sociedades anónimas están OBLIGADAS a liquidar por contabilidad suficiente sin importar cuánto facturen (Dto. 150/007 art. 168 lit. A, que remite al numeral 1 del literal A: "las sociedades anónimas y las sociedades en comandita por acciones"), así que el IRAE ficto no está disponible para una SA en ningún nivel de facturación. ${contador}`
    )
    return { amount: null, notes }
  }

  if (!iraeFictoDisponible(input.annualRevenueUyu)) {
    notes.push(
      `No podemos estimarte el IRAE: por encima de ${FIGURES.topeIraePreceptivoUi.value.toLocaleString('es-UY')} UI de ingresos (≈ ${uyu(uiToUyuCierre(FIGURES.topeIraePreceptivoUi.value))} al año) la contabilidad suficiente es PRECEPTIVA (Dto. 150/007 art. 168) y el ficto del art. 64 deja de estar disponible. ${contador} No extrapolamos el ficto fuera de su rango legal.`
    )
    // MINOR 5 — this caveat used to be pushed ONLY on the branch where the ficto is available.
    // It belongs here more, not less: this is the branch where the regime stops having a price
    // at all. A reader must never watch a regime flip from a printed total to "we can't cost
    // this" without being told the boundary is soft and which year it is measured in.
    notes.push(
      `Ese tope está en UI y lo convertimos con la UI de cierre de ejercicio (${FIGURES.uiCierre2025.value.toLocaleString('es-UY')}), que es la que manda el art. 168 ("a valores de cierre de ejercicio"). Además la norma mira los ingresos del EJERCICIO ANTERIOR y vos nos diste una estimación del actual: si estás cerca del límite, tomá la frontera como aproximada — un poco más abajo, este régimen sí tiene un costo estimable.`
    )
    return { amount: null, notes }
  }

  const tramos = IRAE_FICTO.brackets
    .map(b => {
      const pct = b.rate.toLocaleString('es-UY', {
        style: 'percent',
        maximumFractionDigits: 0,
      })
      return b.upToUi === null
        ? `${pct} en adelante`
        : `${pct} hasta UI ${b.upToUi.toLocaleString('es-UY')}`
    })
    .join(', ')

  notes.push(
    `IRAE ficto (Dto. 150/007 art. 64): la renta neta NO es un 12% plano. Es una escala por TRAMOS de facturación anual en UI (${tramos}), y cada tramo se aplica solo a la parte de la facturación que cae dentro de él. Sobre esa renta ficta se paga el 25%.`
  )
  notes.push(
    `Los tramos están en UI y los convertimos con la UI de hoy (${FIGURES.uiHoy.value.toLocaleString('es-UY')}), que se mueve todos los días: si estás cerca del borde de un tramo, tomá la cifra como aproximada. (A diferencia del tope del art. 168, el art. 64 no dice a qué fecha valuar sus tramos, así que esta conversión es nuestra aproximación, no la de la norma.)`
  )
  // MINOR 8 — this note used to claim art. 64 admits deducting "hasta 11 BFC por dueño o socio
  // que preste servicios efectivos". It does not. The empresarial ficto says only: "la renta
  // neta se determinará DEDUCIENDO LOS SUELDOS DE DUEÑOS O SOCIOS ADMITIDOS POR LA
  // REGLAMENTACIÓN" — no cap, no number. The 11 BFC was lifted from a DIFFERENT inciso of the
  // same article, the AGROPECUARIO one ("b) Por cada dueño o socio, once Bases Fictas de
  // Contribución mensuales ... a condición de que se presten efectivos servicios"), which does
  // not govern the empresarial ficto this model applies. So did "servicios efectivos".
  //
  // Worth naming the mechanism: the AST guard walks NumericLiterals and cannot see a number
  // living inside a string. Every quantity asserted in prose here is outside its reach and can
  // only be held true by a human reading the norm. We removed the number rather than sourcing
  // it, because it is not there to source.
  notes.push(
    'No descontamos los sueldos de dueños o socios que el art. 64 admite restar de la renta ficta ("los sueldos de dueños o socios admitidos por la reglamentación"): si los cobrás, tu IRAE real será menor que el que mostramos.'
  )

  return {
    amount: (iraeFictoRentaNetaAnual(input.annualRevenueUyu) * FIGURES.irae.value) / 12,
    notes,
  }
}

/**
 * The regime-specific half of the CJPPU note. Each states the OPEN QUESTION for that shape of
 * taxpayer, rather than resolving it — because neither Ley 17.738 nor Ley 19.820 resolves it,
 * and a guess in either direction is a wrong number on a legal-information page.
 */
const unipersonalCjppuCaveat =
  'Una empresa unipersonal no es una persona jurídica distinta de vos, así que seguís facturando EN NOMBRE PROPIO, que es exactamente el supuesto del art. 43 de la Ley 17.738, el que te ampara en la CJPPU.\n' +
  'Sobre BPS, la norma deja un punto abierto:\n' +
  '- Lo que NO resuelve: si además te corresponde el ficto de 11 BFC de BPS por la actividad de la empresa.\n' +
  '- Lo que dice el mismo artículo: el amparo rige "sin perjuicio de las afiliaciones a otros institutos de seguridad social que pudieran corresponder", sin decir cuándo corresponden.\n' +
  'No lo inventamos en ninguna de las dos direcciones.'

/**
 * The two answers that cannot both be true. See `nadieEnLaEmpresa`. Shown as a NOTE by
 * `estimateCost` and as a `cannotCost` reason by `cannotCostReasons` — the same fact, told once
 * in each layer, and derived in both from the FLAGS and the input, never from this string.
 */
const nadieEnLaEmpresaCaveat =
  'Hay una contradicción en lo que nos dijiste, y preferimos señalarla antes que ponerle un precio: que NINGÚN socio trabaja en la empresa y, a la vez, que NO hay dependientes. Entonces no queda nadie que haga la actividad.\n' +
  'Si en los hechos la maneja un gerente contratado, ese gerente ES un dependiente, y esta figura se cotiza sin dependientes:\n' +
  '- Tablas de BPS: las que se usan para cotizar esta figura son justamente las de "SIN DEPENDIENTES".\n' +
  '- En el monotributo: no es un encabezado de tabla sino la ley; los lits. B y C del art. 70 de la Ley 18.083 exigen que no haya ninguno.\n' +
  'Corregí uno de los dos datos (cuántos dependientes tiene, o cuántos socios trabajan) y te damos el número.'

const sociedadCjppuCaveat =
  'El aporte de socio/administrador a BPS que mostraríamos acá podría deberse ADEMÁS del aporte a la CJPPU, no en su lugar, con lo cual el costo real sería MAYOR, no menor.\n' +
  'Esto sale de lo que dice el art. 43 de la Ley 17.738:\n' +
  '- Ampara expresamente el ejercicio de la profesión "en sociedad con otros profesionales o no profesionales".\n' +
  '- Aclara que eso rige "sin perjuicio de las afiliaciones a otros institutos de seguridad social que pudieran corresponder".\n' +
  'Ninguna de las dos normas dice cuál es el caso.'

/**
 * Cost of running under `regime`, in UYU.
 *
 * ALWAYS returns a `CostBreakdown` — never `null`. It used to declare `| null` and never
 * return it: an unreachable branch in the signature is a lie the type system enforces on
 * every caller (they all wrote `estimateCost(...)!`). Incompleteness is now expressed
 * INSIDE the breakdown, where it belongs and where it can be acted on: see the contract on
 * `CostBreakdown`. A regime we cannot fully cost comes back with `bpsUnknown`/`taxUnknown`
 * set and `totalMonthly`/`totalAnnual` null — not with a zero that reads as "free".
 *
 * The accountant fee is a MARKET estimate (`MARKET_ESTIMATES.contadorMensual`), never an
 * official figure: no repartición publishes an arancel de contadores, so it cannot honestly
 * be a `Figure`. It carries its own label and rationale instead, which the page renders.
 */
export function estimateCost(
  regime: RegimeId,
  input: WizardInput,
  accountantMonthly = MARKET_ESTIMATES.contadorMensual.value
): CostBreakdown {
  const monthlyRevenue = input.annualRevenueUyu / 12
  const notes: string[] = []
  /** Deduped by URL in the return, so a norm cited by two blocks is listed once. */
  const noteSources: Source[] = []
  /** Push a `NoteBlock`'s prose and its citations together — they are never separated. */
  const block = (b: NoteBlock) => {
    notes.push(...b.notes)
    noteSources.push(...b.sources)
  }
  let bpsMonthly: number | null = 0
  let taxMonthly: number | null = 0
  let otherTaxesMonthly = 0
  let accountant = 0
  let setupCost = 0

  /** Notes every regime whose BPS comes from `unipersonalBps` owes the reader. */
  const unipersonalBpsNotes = (gradual: boolean) => {
    if (!input.fonasaFromJob) return
    notes.push(
      gradual
        ? 'Ya tenés FONASA por un empleo, así que te cobramos la columna del titular con cobertura por otra actividad — y sí, esa columna también tiene la rebaja de la Ley 19.889: BPS la publica para los tres primeros años.'
        : 'Ya tenés FONASA por un empleo, así que te cobramos la columna del titular con cobertura por otra actividad.'
    )
  }

  /**
   * The note a CJPPU-amparado professional is owed, in whatever regime they are looking at.
   *
   * Its job is to be USEFUL WITHOUT BEING FALSE. We do not know whether their jubilatorio goes
   * to the CJPPU instead of BPS, or to the CJPPU on top of BPS — Ley 17.738 art. 43 expressly
   * leaves both open ("sin perjuicio de las afiliaciones a otros institutos de seguridad social
   * que pudieran corresponder") — and the CJPPU does not publish its scale either way. So we
   * refuse to total, and we say exactly why, per regime.
   */
  const cjppuNote = (extra: string) => {
    notes.push(
      'NO INCLUYE TU APORTE JUBILATORIO. Por eso NO te mostramos un total: sería menor que el real, y no un poco.\n' +
        'Tenés un título amparado por la Caja de Profesionales Universitarios (CJPPU) y ejercés la profesión. Eso cambia tu aporte jubilatorio:\n' +
        '- Tabla de BPS: tu aporte no se rige por la que usamos para todo el mundo.\n' +
        `- ${extra}\n` +
        '- Lo que pagás a la CJPPU: depende de tu categoría, que depende de tus años de aporte. Consultala con tu usuario de la Caja.'
    )
  }

  switch (regime) {
    case 'monotributo': {
      bpsMonthly = monoBps(input)
      setupCost = FIGURES.setupUnipersonal.value
      notes.push('El pago único sustituye IVA, IRAE y los aportes por tu propia actividad.')
      notes.push(
        `Tu jubilación se construye sobre un ficto de ${uyu(FIGURES.monoBfcFicto.value * FIGURES.bfc.value)} al mes, no sobre lo que realmente ganás.`
      )
      if (cjppuEnJuego(input)) cjppuNote(sociedadCjppuCaveat)
      if (input.people === 'socios' && !cjppuEnJuego(input)) {
        if (nadieEnLaEmpresa(input)) {
          notes.push(nadieEnLaEmpresaCaveat)
        } else if (bpsMonthly === null) {
          notes.push(
            'No podemos calcular el BPS: no sabemos cuántos socios son. En una sociedad de hecho, BPS cobra el aporte POR SOCIO, así que el número depende de ese dato.'
          )
        } else {
          notes.push(
            `Este es el costo de LA SOCIEDAD, no tu parte: BPS cobra ${uyu(FIGURES.monoSocioSociedadHecho.value)} por socio en el régimen pleno, y lo multiplicamos por los ${String(input.sociosCount)} socios que nos dijiste. Ojo: acá NO manda el art. 172 de la Ley 16.713 (el del "socio con actividad") — el monotributo es el pago único sustitutivo de la Ley 18.083 art. 70, y la tabla que BPS publica para él se indexa por la CANTIDAD DE SOCIOS, trabajen o no.`
          )
          notes.push(
            'La tabla de monotributo de sociedades de hecho de BPS NO publica columna de FONASA: la cifra es jubilatorio + FRL. Si los socios optan por la cobertura del SNIS, el aporte real es mayor y BPS no publica cuánto — preguntá en BPS.'
          )
        }
      }
      if (rampPick([true, true], false, input.yearsOperating)) {
        notes.push('Estás en la gradualidad de la Ley 19.942 (25% el primer año, 50% el segundo).')
      }
      // Exporting changes NOTHING here, and saying so is the point: the pago único sustituye
      // "todos los impuestos nacionales" (Dto. 199/007 art. 1), así que no hay IVA que llevar a
      // cero ni crédito que recuperar. A visitor who just learned exports are IVA-free elsewhere
      // must not carry that conclusion into this card.
      if (exporta(input)) {
        block({
          sources: [src(L.dto199)],
          notes: [
            'Exportar no te cambia nada en este régimen, ni para bien ni para mal: el pago único sustituye todos los impuestos nacionales, así que no hay IVA que se te vaya a cero ni crédito de IVA de compras que puedas recuperar. Lo que sí importa es si un comprador del exterior cuenta como consumidor final — mirá los motivos de arriba.',
          ],
        })
      }
      break
    }

    case 'monotributo-social': {
      // Unlike the common monotributo, this regime DOES admit servicios (Ley 18.874 art. 1
      // expressly covers "prestan servicios"), so a CJPPU professional can actually reach it —
      // and the same unknown applies. Treating it uniformly is what keeps the leak closed.
      bpsMonthly = cjppuEnJuego(input)
        ? null
        : rampPick(
            [
              FIGURES.monoSocialAnio1SinFonasa.value,
              FIGURES.monoSocialAnio2SinFonasa.value,
              FIGURES.monoSocialAnio3SinFonasa.value,
            ],
            FIGURES.monoPlenoSinFonasa.value,
            input.yearsOperating
          )
      setupCost = 0
      if (bpsMonthly === null) cjppuNote(unipersonalCjppuCaveat)
      notes.push('Sin cobertura FONASA. Con FONASA el aporte es bastante mayor.')
      notes.push('MIDES revisa cada año que tu hogar siga calificando.')
      break
    }

    case 'unipersonal-literal-e': {
      // Literal E IS the regime the Ley 19.889 ramp applies to (art. 228 → art. 30).
      bpsMonthly = unipersonalBps(input, true)
      const iva = ivaMinimoMonthly(input)
      taxMonthly = iva.amount
      setupCost = FIGURES.setupUnipersonal.value
      notes.push(...iva.notes)
      if (bpsMonthly === null) cjppuNote(unipersonalCjppuCaveat)
      notes.push('Exonerada de IRAE mientras estés por debajo del tope.')
      // MINOR 10 — the one regime the Ley 19.889 ramp genuinely applies to never explained
      // it, while monotributo (which has a different ramp, Ley 19.942) did.
      notes.push(
        `Este es el único régimen con la rebaja de aportes patronales de la Ley 19.889 para empresas nuevas: pagás 25% menos el primer año, 50% menos el segundo y 75% menos el tercero, y desde el CUARTO año pagás el aporte completo (${uyu(FIGURES.bpsUnipersonalPleno.value)}). La rebaja cesa antes si entrás al régimen general de IVA.`
      )
      unipersonalBpsNotes(true)
      // D8 of the audit — the Literal E is the one regime where exporting makes things WORSE than
      // the page implies, so the note has to run in the opposite direction to all the others. The
      // IVA mínimo is owed regardless (Título 10 art. 21 attaches no condition about there being
      // gravadas operations and carves out no exception for exports), and the input VAT is not
      // recoverable: Dto. 220/998 art. 106 inc. 2 says these taxpayers "no deberán facturar ni
      // liquidar" IVA, and art. 21 closes it — "De surgir un excedente... no dará derecho a
      // crédito". The exporter who picks Literal E pays the cuota and eats the IVA of their
      // purchases.
      if (exporta(input)) {
        block({
          sources: [
            src(L.dto220_106),
            src(L.titulo10_21),
            {
              label: 'Dto. 150/007 art. 122',
              url: 'https://www.impo.com.uy/bases/decretos/150-2007/122',
            },
          ],
          notes: [
            'Para un exportador, este régimen es peor de lo que parece: la cuota de IVA mínimo la pagás igual (no hay excepción por exportar) y, a diferencia de cualquier otro régimen, acá NO recuperás el IVA de tus compras.\n' +
              'El Dto. 220/998 art. 106 dice que no liquidás IVA, y el Título 10 art. 21 remata que si surge un excedente "no dará derecho a crédito".\n' +
              'Si comprás equipos, servicios o software con IVA, ese IVA es costo tuyo y no vuelve.',
            `Y exportar tampoco te da aire con el tope: el Dto. 150/007 art. 122 compara contra las ventas brutas del ejercicio sin excluir las exportaciones, y el ${pct(FIGURES.ivaMinimoTopeEfactura.value)} con e-factura se calcula sobre los ingresos del mes, no sobre los ingresos gravados.`,
          ],
        })
      }
      notes.push('Respondés con tu patrimonio personal: la unipersonal no es una persona jurídica.')
      break
    }

    case 'unipersonal-irae': {
      // NO ramp here: art. 229 cesa al entrar al régimen general de IVA.
      bpsMonthly = unipersonalBps(input, false)
      const irae = iraeFictoMonthly(input)
      taxMonthly = irae.amount
      accountant = accountantMonthly
      setupCost = FIGURES.setupUnipersonal.value
      notes.push(...irae.notes)
      if (bpsMonthly === null) cjppuNote(unipersonalCjppuCaveat)
      unipersonalBpsNotes(false)
      // B1 — this used to be one unconditional sentence: "Además liquidás IVA en régimen general
      // (22%), que cobrás a tus clientes." Told to an exporter, it is simply false — and it was
      // told to every exporter, because `estimateCost` never read `input.clients` at all.
      notes.push(
        exporta(input)
          ? `Liquidás IVA en régimen general (${pct(FIGURES.ivaTasaBasica.value)}, o la tasa mínima del ${pct(FIGURES.ivaTasaMinima.value)} según el bien o servicio) sobre lo que vendas EN PLAZA — no sobre lo que exportes.`
          : `Además liquidás IVA en régimen general (${pct(FIGURES.ivaTasaBasica.value)}, o la tasa mínima del ${pct(FIGURES.ivaTasaMinima.value)} según el bien o servicio), que cobrás a tus clientes.`
      )
      block(ivaExportacionNotes(input))
      block(softwareIraeNotes(input, 'unipersonal-irae'))
      notes.push(
        'La rebaja de aportes patronales para empresas nuevas NO aplica acá: es un beneficio del Literal E y cesa al entrar al régimen general de IVA.'
      )
      break
    }

    case 'irpf-servicios': {
      // CRITICAL 1 — `sp ?? 0` used to launder "we cannot know this" into "this is free".
      bpsMonthly = serviciosPersonalesBps(input)
      setupCost = FIGURES.setupUnipersonal.value

      // ROUND-3 CRITICAL 2 — above the límite of Dto. 150/007 art. 7 there is no honest monthly
      // number for this path. The IRPF of the CURRENT ejercicio is still computable, and that is
      // precisely the trap: printing it as "el costo de este régimen" would be a 12-month answer
      // to a multi-year question, on a page whose entire job is choosing a régimen to OPEN. From
      // the first month of the next ejercicio this person is in the IRAE — and there, above the
      // tope, the ficto del art. 64 is gone too (Dto. 150/007 art. 168: contabilidad suficiente
      // preceptiva), so the tax becomes IRAE REAL, which depends on an expense structure we do
      // not have. `unipersonal-irae` and `sas` already refuse at this exact revenue. So does this.
      if (irpfIraePreceptivo(input.annualRevenueUyu)) {
        const tope = FIGURES.topeIrpfIraePreceptivoUi.value
        taxMonthly = null
        notes.push(
          'No podemos ponerle un costo mensual a este camino: el IRPF de ESTE ejercicio todavía se calcula, pero el del que viene no existe, y no conocemos tu estructura de gastos. Para esto necesitás un contador.\n' +
            'El cambio de impuesto funciona así:\n' +
            `- Tope: ${tope.toLocaleString('es-UY')} UI de rentas por servicios personales (≈ ${uyu(uiToUyuCierre(tope))} al año, a la cotización de cierre).\n` +
            '- Por encima del tope: el Dto. 150/007 art. 7 obliga a liquidar IRAE "a partir del primer mes del ejercicio siguiente".\n' +
            '- IRAE que reemplaza al IRPF: es el REAL, 25% de (ingresos − gastos reales).\n' +
            '- Por qué es el REAL: arriba del tope la contabilidad suficiente es preceptiva y el ficto del art. 64 deja de estar disponible.'
        )
        notes.push(
          `Ese límite lo mira la norma sobre las rentas del EJERCICIO (no del anterior, a diferencia del tope del art. 168) y lo convierte con la UI de CIERRE de ejercicio (${FIGURES.uiCierre2025.value.toLocaleString('es-UY')}), no con la de hoy. Si estás cerca del límite, tomá la frontera como aproximada: un poco más abajo, este régimen sí tiene un costo estimable.`
        )
      } else if (exoneracionIrpfSoftwareEnJuego(input)) {
        // B4 — the exoneration of Título 7 art. 38 lit. K. `null`, not a discount and not a zero:
        // see `softwareIrpfNotes` for why the module refuses to price this branch rather than
        // guessing which way it resolves. The effect is the one the norm deserves — the regime
        // stops being `comparable`, so the page neither overcharges a possibly-exempt taxpayer
        // nor recommends by a price it cannot stand behind.
        taxMonthly = null
        block(softwareIrpfNotes(input))
      } else {
        const taxable = monthlyRevenue * (1 - FIGURES.irpfFictoGastos.value)
        taxMonthly = irpfCat2Monthly(taxable)
        // MINOR 11 — IRPF Cat. II lets you subtract a CRÉDITO por deducciones (aportes
        // jubilatorios, FONASA, FRL, hijos a cargo) computed at 14% u 8% según el nivel de
        // ingresos. We do not collect the inputs it needs, so we do not compute it — but the
        // omission runs against the taxpayer, and an undisclosed conservatism is still wrong.
        // (Scoped to the branch that actually SHOWS an IRPF: above the tope there is no number
        // for it to be a techo of.)
        notes.push(
          'El IRPF que mostramos es MAYOR al que realmente pagarías: no le restamos el crédito por DEDUCCIONES (aportes jubilatorios, FONASA, FRL, hijos a cargo), que se descuenta del impuesto a una tasa del 14% o del 8% según tu nivel de ingresos. Nos faltan datos para calcularlo; tomá el IRPF como un techo.'
        )
      }

      if (bpsMonthly === null) {
        cjppuNote(
          'Acá el punto es el más claro de todos: ejercés en forma libre y en nombre propio, así que el jubilatorio lo aportás a la CJPPU y no a BPS (Ley 17.738 art. 43). Tu FONASA sí lo pagás a BPS.'
        )
      } else {
        notes.push(
          `El BPS son dos cosas sobre bases distintas: ${uyu(FIGURES.spJubilatorioFicto.value)} de jubilatorio sobre un ficto FIJO (no importa cuánto factures), más FONASA sobre lo que realmente facturás (70% de lo facturado × ${spFonasaRate(input).toLocaleString('es-UY', { style: 'percent', maximumFractionDigits: 1 })}), con un piso de ${uyu(FIGURES.spFonasaMinimo.value)}.`
        )
      }
      notes.push(
        `Se deduce un ficto de gastos del 30% y hay un mínimo no imponible de ${uyu(FIGURES.irpfMinimoNoImponibleMensual.value)} al mes: por eso al principio suele ganarle al IRAE.`
      )
      notes.push(
        'La rebaja de aportes para empresas nuevas NO existe en este camino: es un beneficio del Literal E; el monotributo tiene la suya propia (Ley 19.942). Pagás el total desde el primer mes.'
      )
      // B3 — the old note lived HERE and only here, fired unconditionally (a "Consumidor final"
      // visitor read about their exports), and called it a "tasa 0%". Now it is conditional, it
      // is in every regime that liquidates IVA, and it says what the norm says.
      block(ivaExportacionNotes(input))
      if (exporta(input) && vendeServicios(input)) {
        block({
          sources: [src(L.titulo10_14)],
          notes: [
            'Un detalle propio de este camino: como tributás IRPF y no IRAE, del crédito de IVA que recuperás quedan afuera el de vehículos y el de mobiliario y gastos de naturaleza personal (Título 10 art. 14, inciso final). El resto lo recuperás igual.',
          ],
        })
      }
      block(capitalTrabajoNotes(input))
      notes.push(
        `Si facturás menos de ${FIGURES.spFacturacionMinimaAnualBpc.value} BPC al año (${uyu(FIGURES.spFacturacionMinimaAnualBpc.value * FIGURES.bpc.value)}), perdés la cobertura FONASA para el año siguiente.`
      )
      break
    }

    case 'sociedad-hecho': {
      // IMPORTANT 5 — this used to charge `bpsUnipersonalPleno` (8.833: the UNIPERSONAL
      // TITULAR's 11 BFC *plus* FONASA) to a regime that legally requires ≥2 socios, while
      // taxing the WHOLE company's revenue. The total mixed a one-person BPS base with a
      // whole-company tax base: it was neither "your cost" nor "the company's cost".
      //
      // BPS "Industria y comercio", tabla "Sociedad de hecho sin dependientes": el socio
      // aporta 11 BFC → $4.594, POR SOCIO y SIN FONASA (igual que el socio de SRL). El
      // titular de una unipersonal es otra cosa.
      const socios = sociosQueAportan(input, true)
      bpsMonthly = sociedadHechoBps(input)
      const irae = iraeFictoMonthly(input)
      taxMonthly = irae.amount
      accountant = accountantMonthly
      setupCost = 0
      if (cjppuEnJuego(input)) {
        cjppuNote(sociedadCjppuCaveat)
      } else if (nadieEnLaEmpresa(input)) {
        notes.push(nadieEnLaEmpresaCaveat)
      } else if (bpsMonthly === null) {
        notes.push(
          'No podemos calcular el BPS: no sabemos cuántos socios son, y en una sociedad de hecho cada socio aporta por separado.'
        )
      } else {
        notes.push(
          `Este número es el costo de LA SOCIEDAD, no tu parte: cada socio aporta ${uyu(FIGURES.bpsSocioSociedadHecho.value)} de BPS (11 BFC), y son ${String(socios)} socios con actividad. El IRAE también es el de toda la sociedad, sobre la facturación total.`
        )
        if (input.sociosActivos === undefined) {
          notes.push(
            'Contamos que TODOS los socios trabajan en la sociedad. No es una suposición nuestra: la tabla que publica BPS para esta figura es la de la sociedad de hecho SIN DEPENDIENTES, y si no hay empleados el trabajo lo hacen los socios. Si alguno es puramente capitalista y no desarrolla actividad, queda fuera del art. 172 de la Ley 16.713 y no aporta — decínoslo y el número baja.'
          )
        }
        notes.push(
          'La tabla de BPS para la sociedad de hecho publica un único importe por socio, SIN columna de FONASA: la cifra es jubilatorio + FRL. Si te corresponde cobertura de salud por esta actividad, el aporte real es mayor y BPS no publica cuánto — preguntá en BPS.'
        )
      }
      notes.push(...irae.notes)
      block(ivaExportacionNotes(input))
      block(softwareIraeNotes(input, 'sociedad-hecho'))
      notes.push(
        'Responsabilidad SOLIDARIA e ILIMITADA: un acreedor puede ir por el 100% de la deuda contra el socio que tenga bienes, sin importar el % pactado.'
      )
      notes.push('Cualquier socio puede exigir la disolución en cualquier momento.')
      break
    }

    case 'srl': {
      // ROUND-2 CRITICAL 1 — this used to be a flat `FIGURES.bpsSocioSrl.value`: ONE socio,
      // always, no matter how many people the visitor said they were going into business with.
      // With two working socios the SRL costs $12.530/mes, not $6.265, and the page RANKED IT
      // FIRST as the cheapest option when it was in fact the most expensive of the three.
      bpsMonthly = srlBps(input)
      const irae = iraeFictoMonthly(input)
      taxMonthly = irae.amount
      accountant = accountantMonthly
      setupCost = FIGURES.setupSrl.value
      notes.push(...irae.notes)
      if (cjppuEnJuego(input)) {
        cjppuNote(sociedadCjppuCaveat)
      } else if (bpsMonthly === null) {
        notes.push(
          'No podemos calcular el BPS de la SRL: no sabemos cuántos socios DESARROLLAN ACTIVIDAD en la empresa, y ese es justo el dato del que depende.\n' +
            `La Ley 16.713 art. 172 cobra ${uyu(FIGURES.bpsSocioSrl.value)} (15 BFC) por CADA socio "que desarrolle actividad de cualquier naturaleza dentro de la empresa", tenga o no la calidad de administrador.\n` +
            'No asumimos que sea uno solo: si son dos, el aporte se duplica, y eso puede dar vuelta la comparación con la SAS y la sociedad de hecho.'
        )
      } else {
        notes.push(
          `El BPS es el de LA SOCIEDAD: ${uyu(FIGURES.bpsSocioSrl.value)} (15 BFC) por cada uno de los ${String(input.sociosActivos)} socios que trabajan en la empresa. La Ley 16.713 art. 172 lo cobra por socio "que desarrolle actividad de cualquier naturaleza dentro de la empresa", tenga o no la calidad de administrador.`
        )
        notes.push(
          'El socio que NO trabaja en la empresa (puramente capitalista) queda fuera del art. 172 y no aporta por esta vía: tiene que quedar declarado así ante BPS.'
        )
      }
      notes.push(
        'Los socios de SRL no están comprendidos en el FONASA por esta actividad: no tenés cobertura de salud por acá.'
      )
      notes.push(
        'Ceder cuotas a un tercero exige unanimidad si son 5 socios o menos, más escribano y publicación.'
      )
      notes.push(
        'No incluye las publicaciones en el Diario Oficial y en otro diario (a cotización).'
      )
      block(ivaExportacionNotes(input))
      block(softwareIraeNotes(input, 'srl'))
      break
    }

    case 'sas': {
      bpsMonthly = sasBps(input)
      const irae = iraeFictoMonthly(input)
      taxMonthly = irae.amount
      accountant = accountantMonthly
      setupCost = FIGURES.setupSas.value
      notes.push(...irae.notes)
      if (cjppuEnJuego(input)) {
        cjppuNote(sociedadCjppuCaveat)
      } else {
        const admins = input.administradoresSas ?? 1
        // La coletilla decía "y no puede declararse inactivo", y mezclaba dos puertas distintas.
        // La que la Ley 19.820 art. 43 cierra es la EXONERACIÓN del art. 171 de la Ley 16.713 (el
        // director de SA que no cobra remuneración y lo prueba). La otra —inactivar la SOCIEDAD
        // ante BPS— sí existe para la SAS: BPS publica el trámite "Inactividad de sociedad por
        // acciones simplificadas (SAS)" junto con los de las demás figuras. Decir que no puede
        // declararse inactiva le negaba al lector la única salida que sí tiene sin cerrar.
        block({
          sources: [src(L.ley19820_43), src(L.ley16713_171), src(L.bpsInactividadSas)],
          notes: [
            `Cada administrador paga ${uyu(sasAdminFamilyColumn(input))} de BPS al mes AUNQUE NO COBRE SUELDO NI FACTURE UN PESO: la Ley 19.820 art. 43 le cierra expresamente la exoneración del director de SA que no cobra ("en ningún caso regirá la exoneración prevista por el artículo 171 de la Ley N° 16.713"). Es el costo real de la SAS.`,
            // ROUND-4 MEDIO — el art. 43 tiene TRES supuestos y la frase de arriba los aplanaba,
            // justo citando como autoridad el artículo que la desmiente en uno de ellos. Inciso 1:
            // administrador/representante que NO adopta forma de Directorio → art. 172, y ahí sí
            // aporta cada uno. Inciso 2, primera oración: Directorio CON remuneración → art. 170.
            // Inciso 2, segunda oración, textual: "Cuando dichos miembros no perciban
            // remuneración, efectuarán su aportación ficta patronal POR AL MENOS UNO DE SUS
            // INTEGRANTES". El wizard no pregunta la forma del órgano, así que el número que
            // cotizamos es el techo y hay que decirlo, no multiplicar por N en silencio.
            'Ese "cada uno" es del órgano de administración que NO adopta forma de Directorio, que es el que el art. 43 manda al régimen general del art. 172. No te preguntamos la forma del órgano, así que este número es el TECHO: si la SAS se administra por un Directorio sin remuneración, el mismo art. 43 pide la aportación ficta "por al menos uno de sus integrantes", y entonces se paga un ficto, no uno por cabeza.',
            'Lo que sí existe es inactivar la SOCIEDAD ante BPS —hay un trámite propio para la SAS, con plazo y con prueba—, pero es un trámite: no pasa solo por dejar de facturar.',
          ],
        })
        // ROUND-3 IMPORTANT 3 — the `undefined` branch was DEAD CODE: the page initialised the
        // field to `1` and clamped it with `Math.max(1, …)`, so the engine was never handed
        // `undefined` and always took the second branch — which told every visitor "Nombraste 1
        // administradores": a false claim about what they had said (they had said nothing), an
        // ungrammatical one, and it threw away the art. 29 citation that JUSTIFIES the 1. The one
        // input where the law supplies its own default was the one the page turned into a fake
        // measurement. The page now passes `undefined`; this branch is live again.
        notes.push(
          input.administradoresSas === undefined
            ? 'Contamos UN solo administrador, que es lo que la propia Ley 19.820 (art. 29) supone si el estatuto no dice otra cosa: "la totalidad de las funciones de administración y representación legal le corresponderán al representante legal". Si nombrás más de uno, y salvo que se organicen como Directorio, cada uno aporta lo suyo y el costo se multiplica — no hay tope legal de administradores (art. 30: "una o más personas").'
            : `Nos dijiste que la SAS tiene ${String(admins)} ${admins === 1 ? 'administrador' : 'administradores'}, y la Ley 19.820 (art. 43) manda al mismo art. 172 de la Ley 16.713 que al socio de SRL a los que no adoptan forma de Directorio: en ese supuesto aporta cada uno, y es el que cotizamos.`
        )
      }
      notes.push('A cambio, sí tenés cobertura FONASA.')
      notes.push(
        'Un accionista que no administra ni representa NO aporta a BPS por ser accionista: el art. 172 de la Ley 16.713 no alcanza a las sociedades por acciones, y la Ley 19.820 solo llama al administrador.'
      )
      // B7 — this used to read `FIGURES.topeIraePreceptivoUi`, a Figure labelled and sourced to
      // Dto. 150/007 art. 168 (contabilidad suficiente preceptiva). The exemption on DIVIDENDS is
      // a different norm on a different tax (Título 7 / Dto. 148/007 art. 34). Same digits, third
      // use — and the file had already split this constant once for exactly this reason.
      // B11 — and the "25%"/"30,25%" were typed into the string, invisible to the AST guard.
      // The combined load used to be printed as a single derived percentage ("30,25%"). Stating
      // the two taxes instead says the same thing, is easier to check against the norms, and
      // needs no two-decimal formatter — which would have meant widening the AST guard's
      // allowlist by an integer, for prose. The guard is worth more than the sentence.
      notes.push(
        `Por debajo de ${FIGURES.topeDividendosExentosUi.value.toLocaleString('es-UY')} UI de ingresos, los dividendos que retirás están EXENTOS de IRPF: pagás el ${pct(FIGURES.irae.value)} de IRAE y nada más. Por encima de ese límite, a ese ${pct(FIGURES.irae.value)} se le suma el ${pct(FIGURES.irpfDividendos.value)} de IRPF sobre lo que distribuyas.`
      )
      block(ivaExportacionNotes(input))
      block(softwareIraeNotes(input, 'sas'))
      break
    }

    case 'sa': {
      // A director who draws no sueldo genuinely contributes nothing — this 0 is a measured
      // zero, not an unknown one, and `bpsUnknown` stays false. (It stays a measured zero even
      // for a CJPPU professional: BPS really does get nothing from an unsalaried director. What
      // they DO owe the Caja is unknowable, and the note below says so. The total is null
      // regardless, because the IRAE of an SA never is.)
      bpsMonthly = 0
      // MINOR 7 — this cite used to read "Título 4 art. 12 lit. A num. 1". Wrong article, and
      // it disagreed with the one `iraeFictoMonthly` gets right a few lines away. Dto. 150/007
      // art. 168 lit. a), verbatim: "Los sujetos pasivos comprendidos en los numerales 1 y 4 a 7
      // del literal A del ARTÍCULO 3º del Título que se reglamenta" — art. 3, whose lit. A
      // num. 1 is "las sociedades anónimas y las sociedades en comandita por acciones". ICOSA,
      // on the other hand, is perfectly knowable — so it lives in `otherTaxesMonthly` and
      // survives the IRAE being null.
      const irae = iraeFictoMonthly(input, true)
      taxMonthly = irae.amount
      otherTaxesMonthly = FIGURES.icosaAnual.value / 12
      accountant = accountantMonthly
      setupCost = FIGURES.icosaConstitucion.value
      notes.push(...irae.notes)
      if (cjppuEnJuego(input)) cjppuNote(sociedadCjppuCaveat)
      notes.push(
        `Pagás ICOSA: ${uyu(FIGURES.icosaConstitucion.value)} al constituirla y ${uyu(FIGURES.icosaAnual.value)} todos los años, para siempre. La SAS y la SRL no lo pagan.`
      )
      // B8 — "es la única figura donde eso pasa" was contradicted twice inside this same file: the
      // purely capitalist SRL socio (art. 172 charges only those "que desarrollen actividad") and
      // the SAS accionista who does not administer both contribute nothing either. What IS
      // distinctive about the SA is structural: art. 172 does not reach sociedades por acciones,
      // and unlike the SAS there is no Ley 19.820 art. 43 sending its administrators back to it.
      notes.push(
        'Un director que no cobra sueldo NO aporta a BPS: el art. 172 de la Ley 16.713 no alcanza a las sociedades por acciones, y a diferencia de la SAS no hay ninguna norma que mande al director a ese artículo (a los administradores de SAS los manda la Ley 19.820 art. 43).'
      )
      notes.push(
        `Los dividendos pagan ${pct(FIGURES.irpfDividendos.value)} de IRPF siempre, sin importar el tamaño. La SAS y la SRL chicas no.`
      )
      notes.push('No incluye escribano ni publicaciones (a cotización).')
      block(ivaExportacionNotes(input))
      block(softwareIraeNotes(input, 'sa'))
      break
    }
  }

  const bpsUnknown = bpsMonthly === null
  const taxUnknown = taxMonthly === null
  const knownPartialMonthly = (bpsMonthly ?? 0) + (taxMonthly ?? 0) + otherTaxesMonthly + accountant
  // The invariant every consumer relies on: a total exists ONLY when every component does.
  const complete = !bpsUnknown && !taxUnknown
  const totalMonthly = complete ? knownPartialMonthly : null

  return {
    bpsMonthly,
    bpsUnknown,
    taxMonthly,
    taxUnknown,
    otherTaxesMonthly,
    accountantMonthly: accountant,
    totalMonthly,
    totalAnnual: totalMonthly === null ? null : totalMonthly * 12,
    knownPartialMonthly,
    setupCost,
    notes,
    // Deduped by URL, first citation wins — a norm named by two different notes is one link, not
    // two, and the order is the order the reader met it in.
    noteSources: Object.freeze(
      noteSources.filter((s, i) => noteSources.findIndex(o => o.url === s.url) === i)
    ),
  }
}

// =======================================================================================
// THE VERDICT
// =======================================================================================

/**
 * Something that changes the decision but never shows up in the monthly number. These are the
 * point of the page, not decoration: the cheapest regime and the right regime are different
 * questions, and the gap between them is made of exactly these three things.
 */
export interface Warning {
  /**
   * `'exoneracion'` is the fourth kind, added with the export work: the recommendation is legal,
   * completely costed and genuinely the cheapest — and taking it would still throw away a tax
   * exemption worth more than the difference. None of the other three kinds says that. A
   * `lockout` is about leaving a regime, a `liability` about what you risk, a `grey-zone` about a
   * regime we declined to recommend. This one is about the one we DID recommend being a trap.
   */
  kind: 'lockout' | 'liability' | 'grey-zone' | 'exoneracion'
  text: string
  /** NIT — required, like `GateReason.norm`/`Lockout.norm`: every construction site below
   * already supplies one, and nothing renders a warning without citing what it is about. */
  norm: string
  /** NIT — required, like `GateReason.url`/`Lockout.url`, for the same reason. */
  url: string
  /**
   * Which regime this warning is about. Set on a `grey-zone` warning that names a CHEAPER,
   * un-recommended `dudoso` regime — never `recommended` itself, since `recommended` is never
   * `dudoso` (see `evaluate`, rule 3). Absent on `lockout`/`liability`, which are implicitly
   * about the recommendation.
   */
  regime?: RegimeId
  /**
   * Only on a `grey-zone` warning about a cheaper un-recommended alternative: how much LESS
   * it would cost per month than `recommended`. A structured number, not a string baked into
   * `text`, so the page can render it (bold it, format it, translate it) independently of the
   * prose. Absent otherwise.
   */
  cheaperByMonthly?: number
}

/** One regime, judged: legally, then (only then) on price. */
export interface RankedRegime {
  regime: RegimeId
  status: Eligibility
  reasons: GateReason[]
  /**
   * `null` for an `excluido` regime — deliberately, and not as a shortcut. A regime you may
   * not legally use does not have a price: it is not "more expensive", it is illegal, and
   * handing it a number invites precisely the comparison the gates exist to forbid.
   */
  cost: CostBreakdown | null
  /**
   * The cost exists but could not be COMPLETED (`bpsUnknown || taxUnknown`, i.e. a null
   * total). Not cheap. Not zero. Not comparable. See the contract on `CostBreakdown`.
   */
  costIncomplete: boolean
  /**
   * The only flag the ranker reads: legally open AND completely costed. Only a `comparable`
   * regime may be compared by price, and only a `comparable` regime may be recommended.
   */
  comparable: boolean
  /**
   * The honest "no podemos calcularlo, y por qué", for the reader.
   *
   * Derived from the cost's FLAGS and the visitor's own answers — NEVER by sniffing the text
   * of `notes` (the `CostBreakdown` contract forbids that for good reason: a substring is not
   * a signal). Empty iff the regime is excluded (where `reasons` already says why) or its cost
   * is complete (where there is nothing to excuse).
   */
  cannotCost: string[]
  lockout?: Lockout
}

export interface Verdict {
  /**
   * The cheapest regime the visitor may legally use AND whose cost we can actually compute.
   *
   * `null` is a REAL ANSWER, not a failure mode: for a CJPPU professional, or for anyone
   * above UI 4.000.000, every regime open to them has a component we cannot source, and the
   * honest verdict is "we cannot tell you which is cheapest, and here is exactly why". The
   * alternative — recommending the one whose unknown parts happen to sum to the smallest
   * number — is how `totalMonthly: 0` nearly shipped as "the freelance path is free".
   */
  recommended: RegimeId | null
  /** Why we declined to recommend anything. `null` iff `recommended` is non-null. */
  noRecommendation: string | null
  /** Every regime, always: comparable ones first (cheapest first), then un-costable, then illegal. */
  ranked: RankedRegime[]
  /**
   * Mostly about the RECOMMENDED regime (`lockout`, `liability`) — plus, when a cheaper
   * `dudoso` regime exists, a `grey-zone` warning that names IT instead (see `evaluate`,
   * rule 3): the visitor deserves to know the cheaper contested path exists and exactly why
   * we declined to recommend it, not just what we picked. No recommendation ⇒ no warnings:
   * rule 4 forbids falling back to a `dudoso` price, so there is nothing to compare against.
   */
  warnings: Warning[]
}

/** The revenue ceiling of a regime, when it has one. `null` = nothing to be close to. */
function ceilingOf(regime: RegimeId, input: WizardInput): number | null {
  switch (regime) {
    // Same rule `applyGates` uses for these two regimes — see `monotributoTope`.
    case 'monotributo':
    case 'monotributo-social':
      return monotributoTope(input)
    case 'unipersonal-literal-e':
      return FIGURES.topeLiteralEUyu.value
    default:
      return null
  }
}

/**
 * Why a cost could not be completed, in words the visitor can act on.
 *
 * Built from the FLAGS (`bpsUnknown` / `taxUnknown`) plus the same predicates `estimateCost`
 * itself used (`cjppuEnJuego`) — never from the text of `notes`. That is the whole discipline:
 * an unknown is a structured fact, and every layer that touches it must read it as one.
 */
function cannotCostReasons(regime: RegimeId, input: WizardInput, cost: CostBreakdown): string[] {
  const out: string[] = []

  if (cost.bpsUnknown) {
    // IMPORTANT 1 — this used to emit ONE non-CJPPU message for every regime with
    // `bpsUnknown`, citing Ley 16.713 art. 172. Art. 172 governs the aportación ficta
    // patronal of a socio "de las sociedades colectivas, de responsabilidad limitada, en
    // comandita y de capital e industria ... que desarrolle actividad de cualquier
    // naturaleza dentro de la empresa" (verified verbatim against
    // impo.com.uy/bases/leyes/16713-1995/172) — which is exactly right for the SRL and
    // defensible for the sociedad de hecho, and says NOTHING about the monotributo. The
    // monotributo's aporte is a different thing entirely: the substitutive, unified pago
    // único of Ley 18.083 art. 70, whose BPS table fixes the per-socio figure directly
    // (`monoSocioSociedadHecho`). Citing art. 172 there was a citation that did not support
    // its use — the exact defect this file exists to catch, one regime over.
    if (cjppuEnJuego(input)) {
      out.push(
        'No podemos calcular tu aporte jubilatorio: tenés un título amparado por la Caja de Profesionales Universitarios (CJPPU) y ejercés la profesión, así que no se rige por la tabla de BPS que usamos para todo el mundo.\n' +
          'Hay otros dos motivos:\n' +
          '- Tu categoría: de ella depende lo que pagás a la CJPPU.\n' +
          '- Posible aporte a BPS: la Ley 17.738 art. 43 deja expresamente abierto que ADEMÁS te corresponda ("sin perjuicio de las afiliaciones a otros institutos de seguridad social que pudieran corresponder"), sin decir cuándo.\n' +
          'Consultá a la Caja: no lo inventamos en ninguna de las dos direcciones.'
      )
    } else if (nadieEnLaEmpresa(input)) {
      // ROUND-3 CRITICAL 1(b). Not "we don't know how many socios" — we know exactly what you
      // told us, and the two answers cannot both be true. See `nadieEnLaEmpresa`.
      out.push(nadieEnLaEmpresaCaveat)
    } else if (regime === 'monotributo') {
      out.push(
        `No podemos calcular el aporte a BPS: el monotributo es un pago único sustitutivo que la propia tabla de BPS fija (Ley 18.083 art. 70), y en una sociedad de hecho monotributista ese pago se cobra POR SOCIO — ${uyu(FIGURES.monoSocioSociedadHecho.value)} en el régimen pleno. No sabemos cuántos socios trabajan acá: si son dos, el aporte se duplica, y eso puede dar vuelta la comparación entre los regímenes de sociedad.`
      )
    } else if (regime === 'monotributo-social') {
      out.push(
        `No podemos calcular el aporte a BPS: el monotributo social es el pago único sustitutivo que fija la propia tabla de BPS (Ley 18.874), y no sabemos cuántos socios trabajan en el emprendimiento asociativo. No asumimos un número: eso puede dar vuelta la comparación entre los regímenes de sociedad.`
      )
    } else {
      out.push(
        `No podemos calcular el aporte a BPS: se cobra POR CADA SOCIO que desarrolla actividad dentro de la empresa (Ley 16.713 art. 172), y no sabemos cuántos socios trabajan acá. No asumimos que sea uno solo: si son dos, el aporte se duplica, y eso puede dar vuelta la comparación entre los regímenes de sociedad.`
      )
    }
  }

  if (cost.taxUnknown) {
    if (regime === 'sa') {
      out.push(
        'No podemos estimarte el IRAE, y en el caso de la SA no vamos a poder NUNCA: está obligada a liquidar por contabilidad suficiente sin importar cuánto facture (Dto. 150/007 art. 168 lit. A), así que el IRAE ficto no le está disponible en ningún nivel de facturación. Su IRAE depende de su estructura real de gastos, que no conocemos.'
      )
    } else if (regime === 'irpf-servicios') {
      // ROUND-3 CRITICAL 2 — the ONE regime here whose tax is not an IRAE, and whose unknown has
      // a different shape: the number for THIS ejercicio exists, and the régimen does not survive
      // it. Citing the art. 168 tope (as the generic branch below does) would be citing the right
      // number from the wrong norm — art. 7 is the article that closes this door.
      const tope = FIGURES.topeIrpfIraePreceptivoUi.value
      out.push(
        'No le ponemos un costo mensual, aunque el IRPF de este año sí se pueda calcular: por encima del tope de rentas, este régimen se te termina dentro del año.\n' +
          'El cambio de régimen funciona así:\n' +
          `- Tope: ${tope.toLocaleString('es-UY')} UI de rentas por servicios personales (≈ ${uyu(uiToUyuCierre(tope))} al año, a la cotización de cierre de ejercicio).\n` +
          '- Por encima del tope: el Dto. 150/007 art. 7 obliga a liquidar IRAE "a partir del primer mes del ejercicio siguiente".\n' +
          '- IRAE que lo reemplaza: es el REAL, que depende de tus gastos reales, y no los conocemos.\n' +
          '- Por qué es el REAL: arriba de ese tope la contabilidad suficiente es preceptiva y el ficto del art. 64 no está disponible.\n' +
          'Darte un total mensual de un camino que la ley cierra en menos de un año sería el error más caro de la página.'
      )
    } else {
      out.push(
        `No podemos estimarte el IRAE: por encima de ${FIGURES.topeIraePreceptivoUi.value.toLocaleString('es-UY')} UI de ingresos (≈ ${uyu(uiToUyuCierre(FIGURES.topeIraePreceptivoUi.value))} al año) la contabilidad suficiente es PRECEPTIVA (Dto. 150/007 art. 168) y el ficto del art. 64 deja de estar disponible. El IRAE real es el 25% de (ingresos − gastos reales) y depende de tu estructura de gastos, que no conocemos. No extrapolamos el ficto fuera de su rango legal.`
      )
    }
  }

  if (out.length > 0) {
    // ROUND-3 IMPORTANT 4 — "Lo que SÍ sabemos suma $0 al mes" is the forbidden sentence, and it
    // was reachable one click off the normal path (people: 'socios', nothing else touched: bps
    // null, tax 0, contador 0). A floor of zero is not a floor — it is the same "$0 as a price"
    // this round exists to kill, wearing a caveat.
    //
    // The condition is on HOW MANY components we actually know, not on their sum: a sum can be
    // zero for two very different reasons, and only one of them ("we know these components and
    // they are genuinely free") is a floor worth printing. The rounded sum is checked too, so a
    // sub-peso floor can never round its way back to "$0".
    const conocidos = [
      cost.bpsUnknown ? null : cost.bpsMonthly,
      cost.taxUnknown ? null : cost.taxMonthly,
      cost.otherTaxesMonthly,
      cost.accountantMonthly,
    ].filter((n): n is number => n !== null && n > 0)

    out.push(
      conocidos.length === 0 || Math.round(cost.knownPartialMonthly) <= 0
        ? 'Por eso no le ponemos precio ni lo comparamos con los demás. No conocemos NINGÚN componente de este costo: no tenemos ni un piso que mostrarte. Un número incompleto que se ordena junto a números completos deja de ser incompleto y pasa a ser falso — y un piso de cero sería lo mismo, con una nota al pie.'
        : `Por eso no le ponemos precio ni lo comparamos con los demás. Lo que SÍ sabemos suma ${uyu(cost.knownPartialMonthly)} al mes — pero eso es un PISO, no un total: el costo real es mayor, y no sabemos cuánto. Un número incompleto que se ordena junto a números completos deja de ser incompleto y pasa a ser falso.`
    )
  }

  return out
}

/**
 * The verdict: which legal form should this person open?
 *
 * LEGAL GATES FIRST, COST SECOND, AND AN UNKNOWN IS NEVER A ZERO. Four rules, in order:
 *
 *   1. A regime the visitor may not legally use (`excluido`) is never recommended, and is
 *      never given a price at all. Cost is not a defence against a gate.
 *   2. A regime whose cost `estimateCost` could not COMPLETE is never recommended and never
 *      enters the price comparison. It is still SHOWN — with its status, its reasons and an
 *      honest `cannotCost` — because "we cannot know this" is information, and hiding it is
 *      what makes people trust the numbers that are left. There is no `?? 0` and no
 *      `?? Infinity` in this function: an unknown does not enter the sort wearing a number,
 *      it does not enter the sort.
 *   3. Among what remains, the cheapest `elegible` regime wins. A `dudoso` regime is NEVER
 *      recommended — not at a tie, and not even when it is strictly cheaper, and not even when
 *      it is the only priced option. For a freelancer, Literal E is both the cheapest
 *      comparable regime and a genuine legal grey zone (Consulta DGI 4761); recommending the
 *      contested path to save a few hundred pesos a month is exactly the failure this page
 *      exists to avoid, so we recommend the solid path (IRPF Cat. II) instead. The `dudoso`
 *      regime is still SHOWN, with its price and its reason — and because a visitor deserves
 *      to know a cheaper contested path exists rather than have it quietly buried, a
 *      `grey-zone` warning says so explicitly: which regime, how much cheaper per month, and
 *      the exact reason (with its norm and URL) we are declining to recommend it anyway.
 *   4. If NO `elegible` regime has a complete, comparable cost, `recommended` stays `null`.
 *      We do NOT fall back to a `dudoso` price just because it is the only one available:
 *      "we can't recommend anything" is the honest verdict, not "here's the contested one".
 *
 * `recommended: null` is therefore a real, and sometimes the only honest, verdict.
 */
export function evaluate(
  input: WizardInput,
  accountantMonthly: number = MARKET_ESTIMATES.contadorMensual.value
): Verdict {
  const byId = new Map(REGIMES.map(r => [r.id, r]))

  const ranked: RankedRegime[] = applyGates(input).map(g => {
    const cost = g.status === 'excluido' ? null : estimateCost(g.regime, input, accountantMonthly)
    const costIncomplete = cost !== null && cost.totalAnnual === null
    return {
      regime: g.regime,
      status: g.status,
      reasons: g.reasons,
      cost,
      costIncomplete,
      comparable: cost !== null && cost.totalAnnual !== null,
      cannotCost: cost !== null && costIncomplete ? cannotCostReasons(g.regime, input, cost) : [],
      lockout: byId.get(g.regime)?.lockout,
    }
  })

  // The price is read ONCE, here, and only off a regime that is both legally open and
  // completely costed. Everything downstream sorts and compares plain numbers, because
  // nothing that was not a number ever got in.
  const priced: { r: RankedRegime; price: number }[] = []
  for (const r of ranked) {
    if (!r.comparable) continue
    const price = r.cost?.totalAnnual
    if (price === undefined || price === null) continue
    priced.push({ r, price })
  }
  // B15 — the sort used to be `a.price - b.price` and nothing else, so an exact tie was broken by
  // whatever order `REGIMES` happened to be declared in: an invisible, arbitrary editorial choice
  // presented as a recommendation. When two regimes cost the same to the peso, the one that does
  // NOT put the visitor's house behind the business is the better answer, and it is the only
  // tie-break this page can defend. `Array.prototype.sort` is stable in every engine we target,
  // so equal-on-both-keys pairs still keep declaration order — which is fine, because at that
  // point the two really are interchangeable on everything we model.
  const limitada = (r: RankedRegime) => (byId.get(r.regime)?.liability === 'limitada' ? 0 : 1)
  priced.sort((a, b) => a.price - b.price || limitada(a.r) - limitada(b.r))

  // RULE 3 — the recommendation is drawn from `elegible` priced regimes ONLY. A `dudoso`
  // regime never enters this pool, however cheap: `priced` is sorted ascending, so the first
  // `elegible` entry in it is, by construction, the cheapest `elegible` one. A cheaper
  // `dudoso` regime (if any) is reported below as a warning, never promoted here.
  const eligiblePriced = priced.filter(p => p.r.status === 'elegible')
  const best = eligiblePriced[0] ?? null
  const recommended = best?.r.regime ?? null

  const noRecommendation =
    recommended === null
      ? 'No podemos recomendarte ninguno con los datos que nos diste: de los regímenes que legalmente podrías usar, ninguno tiene un costo que podamos calcular ENTERO. Abajo está cada uno, con lo que sí sabemos, lo que no, y por qué. Preferimos no darte un número antes que darte uno más bajo que el real: el que se ve más barato acá suele ser, justamente, aquel al que le falta la parte más cara.'
      : null

  // Comparables first (cheapest first), then the legally-open-but-un-costable, then the
  // illegal. Each regime lands in exactly one bucket, so `ranked.length` is preserved.
  const ordered: RankedRegime[] = [
    ...priced.map(p => p.r),
    ...ranked.filter(r => r.status !== 'excluido' && !r.comparable),
    ...ranked.filter(r => r.status === 'excluido'),
  ]

  const warnings: Warning[] = []
  // MINOR 5 — `rec` used to be computed here (`ranked.find(r => r.regime === recommended)`),
  // an O(n) scan whose ONLY use was the guard below. `best.r` is that same object: `best` is
  // drawn from `priced`, whose entries are pushed straight from `ranked` (see the loop above),
  // and `recommended` is defined as `best?.r.regime` — so whenever `best` is non-null, `best.r`
  // IS the ranked entry for `recommended`. Nothing was gained by finding it a second time.
  const regime = recommended === null ? undefined : byId.get(recommended)

  if (regime !== undefined && best !== null) {
    // THE LOCKOUT. It only matters if you are near the ceiling of the regime we are
    // recommending — and "near" is a product judgement, so it is declared as one
    // (PRODUCT_THRESHOLDS, not FIGURES: no norm defines it).
    const ceiling = ceilingOf(regime.id, input)
    const ratio = PRODUCT_THRESHOLDS.lockoutAlertRatio.value
    if (
      ceiling !== null &&
      regime.lockout !== undefined &&
      input.annualRevenueUyu >= ceiling * ratio
    ) {
      const margen = (1 - ratio).toLocaleString('es-UY', {
        style: 'percent',
        maximumFractionDigits: 0,
      })
      // NIT — at revenue EXACTLY `ceiling * ratio` (the boundary the `>=` above fires on),
      // the remaining gap to the ceiling is EXACTLY `margen`, not less than it. "estás a MENOS
      // DEL 15%" was false right at the boundary; "estás DENTRO DEL 15%" is true there and
      // everywhere past it, matching the `>=` comparison exactly.
      warnings.push({
        kind: 'lockout',
        text: `Cuidado: estás dentro del ${margen} del tope de este régimen (${uyu(ceiling)} al año). ${regime.lockout.text} El cerrojo es de ${regime.lockout.years} años, y se dispara aunque te vayas por tu propia voluntad. Si esperás crecer, entrar acá para salir en un año puede costarte más caro que arrancar directamente en el régimen siguiente.`,
        norm: regime.lockout.norm,
        url: regime.lockout.url,
      })
    }

    // THE EXONERATION TRAP — B2, and the substantive half of the reader's report.
    //
    // For a solo software exporter the ranker lands on `unipersonal-irae` from roughly USD
    // 40k/año upward, because it is genuinely the cheapest fully-costed regime the visitor may
    // legally use. It is also the ONE path that loses the IRPF exoneration of Título 7 art. 38
    // lit. K WITHOUT gaining the IRAE one of art. 66 lit. S — DGI, Consulta 6.614, on this exact
    // question: "En caso de optar por el IRAE, el contribuyente no estará incluido en la
    // exoneración establecida en el literal S) ... debido a que el beneficio excluye a las
    // entidades unipersonales". And it is not a cheap mistake to undo: Dto. 150/007 art. 6 —
    // "Una vez ejercida la opción, deberá continuarse liquidando este impuesto por al menos tres
    // ejercicios".
    //
    // A `Warning`, not an `out()`: the regime is perfectly legal and someone may still want it.
    // What is not acceptable is recommending it silently.
    if (regime.id === 'unipersonal-irae' && exoneracionIrpfSoftwareEnJuego(input)) {
      warnings.push({
        kind: 'exoneracion',
        text:
          'Este es el régimen más barato de los que podemos costear, y para tu caso es probablemente el peor de todos.\n' +
          'Exportás software siendo persona física: tu renta puede estar exonerada de IRPF (Título 7 art. 38 lit. K). Si en cambio te inscribís como unipersonal en el IRAE:\n' +
          '- Exoneración de IRPF: la perdés.\n' +
          '- Exoneración de IRAE por software: NO la ganás, porque el art. 66 lit. S incluye "exclusivamente las entidades comprendidas en el literal A) del artículo 12º" y una unipersonal no es una de ellas.\n' +
          '- Qué resolvió DGI: en el caso exacto (Consulta 6.614), "En caso de optar por el IRAE, el contribuyente no estará incluido en la exoneración establecida en el literal S)".\n' +
          '- Permanencia: la opción no se deshace al año, porque el Dto. 150/007 art. 6 obliga a "continuar liquidando este impuesto por al menos tres ejercicios".\n' +
          'Antes de elegir esto, mirá la ficha del IRPF y la de la SAS, y consultá a un contador.',
        norm: L.consulta6614.norm,
        url: L.consulta6614.url,
        regime: 'unipersonal-irae',
      })
    }

    // UNLIMITED LIABILITY. The norm depends on WHAT THE TAXPAYER IS: a sociedad de hecho's
    // socios answer under Ley 16.060 art. 39 (solidaria, sin beneficio de excusión); a
    // monotributista / unipersonal / IRPF taxpayer is a PERSONA FÍSICA, and art. 39 has
    // nothing to say about them — their exposure is the prenda general del Código Civil
    // art. 2372. Citing art. 39 at a persona física is the wrong norm, confidently.
    if (regime.liability === 'ilimitada') {
      const esSociedad = regime.id === 'sociedad-hecho'
      const l = esSociedad ? L.ley16060_39 : L.codigoCivil2372
      warnings.push({
        kind: 'liability',
        text: esSociedad
          ? 'Respondés con tu patrimonio personal —tu casa, tu auto, tu cuenta— y además en forma SOLIDARIA: un acreedor puede ir por el 100% de la deuda contra el socio que tenga bienes, sin importar el porcentaje que hayan pactado entre ustedes, y sin beneficio de excusión. Si vas a tomar deuda, contratar empleados o firmar contratos con penalidades, mirá la SRL o la SAS.'
          : 'En esta figura respondés con tu patrimonio personal: tu casa, tu auto, tu cuenta. No hay persona jurídica separada — la empresa sos vos. Si vas a tomar deuda, contratar empleados, comprar mercadería a crédito o firmar contratos con penalidades, considerá una SAS, que sí separa tu patrimonio del de la empresa.',
        norm: l.norm,
        url: l.url,
      })
    }

    // THE CHEAPER GREY ZONE. `recommended` is, by construction (rule 3), never `dudoso` — but
    // a `dudoso` regime can still be cheaper, and quietly recommending the dearer-but-certain
    // path without admitting that is a milder version of the exact dishonesty we just fixed.
    // So: every comparable `dudoso` regime cheaper than the recommendation gets named, with
    // how much less it would cost per month and the precise reason (norm + URL) we are
    // declining to recommend it anyway — one warning per `dudoso` reason, never summarised.
    for (const p of priced) {
      if (p.r.status !== 'dudoso' || p.price >= best.price) continue
      const cheaperRegime = byId.get(p.r.regime)
      if (cheaperRegime === undefined) continue
      const cheaperByMonthly = Math.round((best.price - p.price) / 12)
      // MINOR 4 — `p.price < best.price` (checked above) already proved this regime is
      // genuinely, strictly cheaper — but a strictly-smaller ANNUAL gap of under ~6 UYU can
      // still round to $0/month. Saying "te saldría $0 menos por mes" is not a smaller truth
      // than the real number, it is a wrong one: it reads as "there's no saving", when there
      // is one, just not one worth quantifying to the peso. So the PRICE CLAUSE is dropped
      // when it would round to $0 — the WARNING is not: the legal tension is the point, the
      // money is not.
      for (const r of p.r.reasons) {
        if (r.status !== 'dudoso') continue
        warnings.push({
          kind: 'grey-zone',
          text:
            cheaperByMonthly > 0
              ? `${cheaperRegime.name} te saldría ${uyu(cheaperByMonthly)} menos por mes, pero no te lo recomendamos: ${r.text}`
              : `${cheaperRegime.name} te saldría un poco menos, pero no te lo recomendamos: ${r.text}`,
          norm: r.norm,
          url: r.url,
          regime: p.r.regime,
          cheaperByMonthly,
        })
      }
    }
  }

  return { recommended, noRecommendation, ranked: ordered, warnings }
}
