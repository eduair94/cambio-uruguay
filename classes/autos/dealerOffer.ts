// «¿Cuánto pagaría una automotora?»: lo que una automotora podría ofrecer por un auto para comprarlo y
// revenderlo, y qué tan cerca está de eso lo que pide el aviso.
//
// Ese dato nadie lo publica: una automotora ofrece por teléfono, no en un aviso. Por eso esto NO es una
// tasación ni una cifra observada, es una CUENTA, y la ficha la muestra entera. Cada paso dice si sale
// de lo medido en los avisos o de un supuesto, y los supuestos son tres y están en `DEALER_OFFER_POLICY`:
//
//   valor     = mediana pedida de su cohorte limpia (versión → año), corregida por SUS km     (medido)
//   publica   = valor × (1 + lo que pide de más una automotora por el mismo modelo y año)      (medido)
//   vende     = publica × (1 − lo que se rebaja un aviso cuando se rebaja)                     (medido)
//   daño      = vende × lo que se pide de menos por los avisos que DECLARAN un daño así,
//               contra los mismos autos limpios; el daño sale de las fotos del aviso           (medido)
//   espera    = vende × costo de capital × días que tarda en irse un aviso                     (días medidos, tasa supuesta)
//   preparar  = base × índice de repuestos del modelo                                           (índice medido, base supuesta)
//   ofrece    = vende × (1 − margen) − espera − preparar − daño                                 (margen supuesto: rango)
//
// Un aviso con un riesgo declarado (deuda, papeles, choque, recupero…) no lleva número: lo que vale
// depende de cuánto es la deuda o qué tan grave el choque, y eso no está en el aviso. Tampoco uno cuyas
// fotos muestran un daño grave sin una cohorte declarada con qué valuarlo. Uno cuya moneda se dedujo
// (Facebook dice pesos aunque sean dólares) sí lleva número: la deducción ya lo comparó contra autos
// iguales, y la ficha avisa que si la moneda era otra la cuenta no vale. Sin eso, 8 de cada 10 avisos
// de Facebook se quedaban sin estimación (11/12/2026).
// Sólo módulos puros: el test de paridad del app corre este archivo sin las dependencias de la raíz.
import { EXCLUDING_FLAGS } from "./normalize";
import { declaredRisks } from "./risk";
import type {
  PublicCarDealerFit,
  PublicCarDealerOffer,
  PublicCarMarketRow,
  PublicCarMarketSnapshot,
  PublicCarReportNegotiation,
  PublicCarReportRotation,
  PublicCarReportSellerGap,
  PublicCarRiskCategoryStat,
  PublicCarValuation,
} from "./publicTypes";
import type { CarListing } from "./types";

export const DEALER_OFFER_POLICY = {
  /**
   * SUPUESTO. Margen bruto que una automotora busca en un usado que compra para revender. No está en
   * ningún aviso: se ajusta cuando se hable con automotoras. Va como rango y el rango es lo que se
   * publica; el punto medio sólo ordena.
   */
  margin: { low: 0.08, high: 0.15 },
  /** SUPUESTO. Costo de tener la plata parada en el auto: 1 % por mes (≈ 12 % anual en dólares). */
  monthlyCapitalRate: 0.01,
  /**
   * SUPUESTO. La base no mide cuánto tiene una automotora un auto parado: la vida de un aviso de
   * Mercado Libre termina en su vencimiento (30 días), y desde el 12/12/2026 el informe ya no la
   * publica (`rotation.medianDays` en null, classes/autos/report.ts), así que esto rige siempre.
   */
  fallbackHoldingDays: 45,
  /** SUPUESTO. Lavado, service y detalles de un auto promedio; se escala por el índice de repuestos. */
  preparationBaseUsd: 250,
  /** El índice de repuestos se acota: un modelo con tres piezas raras no multiplica por cinco. */
  partsIndexBounds: [0.6, 2.5] as const,
  /** Avisos mínimos en la cohorte del valor (el mismo umbral del tasador). */
  minimumCohort: 5,
  /** El ajuste por km no se estira más que esto (el mismo del tasador). */
  maximumKmAdjustment: 0.25,
  /** Cambios de precio mínimos para creerle al recorte medido. */
  minimumNegotiationChanges: 50,
  /** El premio de la automotora se acota a algo creíble. */
  dealerPremiumBounds: [0, 0.3] as const,
  /** Avisos que declaran un daño, medidos contra la cohorte limpia, para usar su descuento. */
  minimumDamageAdverts: 10,
  /** Sin cohorte declarada para un daño leve: esto por cada daño visto, escalado por el índice. */
  leveItemFallbackUsd: 300,
  /** Qué tan cerca está lo pedido de lo que pagaría una automotora. */
  fit: { cerca: 0.1, negociable: 0.25 },
} as const;

export interface DealerOfferContext {
  markets: readonly PublicCarMarketSnapshot[];
  valuation: Pick<PublicCarValuation, "km"> | null;
  negotiation: Pick<PublicCarReportNegotiation, "changed" | "medianCut"> | null;
  rotation: Pick<PublicCarReportRotation, "measurable" | "medianDays"> | null;
  sellerGaps: { median: number | null; models: readonly Pick<PublicCarReportSellerGap, "marketSlug" | "gap" | "cohorts">[] } | null;
  /** El índice de repuestos de cada modelo (classes/autos/advisor.ts). */
  partsIndex: ReadonlyMap<string, number>;
  /** Lo que se pide de menos por cada riesgo declarado, contra la cohorte limpia (classes/autos/riskAnalyze.ts). */
  riskCategories: readonly PublicCarRiskCategoryStat[];
}

/** Lo que el vendedor escribe cuando el precio se habla. Lo negado no cuenta. */
const NEGOTIABLE =
  /\b(?:negociables?|escucho ofertas|se escuchan ofertas|acepto ofertas|recibo ofertas|tomo ofertas|charlables?|conversables?|precio a conversar|precio a tratar|a tratar)\b/i;
const NOT_NEGOTIABLE = /\b(?:no (?:es |se )?negociables?|innegociables?|no (?:se )?escuch(?:o|an) ofertas|no acepto ofertas|precio firme|no charlable)\b/gi;
export const saysNegotiable = (text: string): boolean => NEGOTIABLE.test(text.replace(NOT_NEGOTIABLE, " "));

const round100 = (value: number): number => Math.round(value / 100) * 100;
const round3 = (value: number): number => Math.round(value * 1000) / 1000;
const clamp = (value: number, [low, high]: readonly [number, number]): number => Math.min(high, Math.max(low, value));

export function dealerFitOf(gap: number): PublicCarDealerFit {
  if (gap <= 0) return "debajo";
  if (gap <= DEALER_OFFER_POLICY.fit.cerca) return "cerca";
  if (gap <= DEALER_OFFER_POLICY.fit.negociable) return "negociable";
  return "lejos";
}

/** La fila de la cohorte: la versión exacta si junta avisos; si no, el año. */
function cohortOf(listing: CarListing, market: PublicCarMarketSnapshot): { row: PublicCarMarketRow; basis: "version" | "year" } | null {
  const min = DEALER_OFFER_POLICY.minimumCohort;
  const version = market.rows.find(row =>
    row.year === listing.year && row.n >= min && row.trim === listing.trim && row.engine === listing.engine && row.transmission === listing.transmission);
  if (version) return { row: version, basis: "version" };
  const year = market.years.find(row => row.year === listing.year && row.n >= min);
  return year ? { row: year, basis: "year" } : null;
}

/** Qué daño se ve en las fotos; `null` = no hay veredicto con daños ubicados (esquema 3). */
function damageLevelOf(listing: CarListing): "ninguno" | "leve" | "grave" | null {
  const check = listing.photoCheck;
  if (!check || !Array.isArray(check.damages) || check.catalogPhotos || check.matchesAdvert === false) return null;
  if (check.damages.some(item => item.severity === "grave")) return "grave";
  if (check.damages.length) return "leve";
  return check.damage === "no_se_ve" ? null : "ninguno";
}

export function createDealerOffer(context: DealerOfferContext): (listing: CarListing) => PublicCarDealerOffer | null {
  const policy = DEALER_OFFER_POLICY;
  const markets = new Map(context.markets.map(market => [market.slug, market]));
  const gaps = new Map((context.sellerGaps?.models ?? []).map(entry => [entry.marketSlug, entry]));
  const kmEffect = context.valuation?.km.value ?? null;
  const cut = context.negotiation && context.negotiation.changed >= policy.minimumNegotiationChanges && context.negotiation.medianCut !== null
    ? context.negotiation.medianCut
    : 0;
  const holdingMeasured = !!context.rotation?.measurable && typeof context.rotation.medianDays === "number" && context.rotation.medianDays > 0;
  const holdingDays = holdingMeasured ? Math.round(context.rotation!.medianDays!) : policy.fallbackHoldingDays;
  const damageStat = (category: "siniestro" | "reparaciones") => {
    const stat = context.riskCategories.find(entry => entry.category === category);
    return stat && stat.medianGap !== null && stat.medianGap < 0 && stat.measured >= policy.minimumDamageAdverts ? stat : null;
  };
  const severe = damageStat("siniestro");
  const minor = damageStat("reparaciones");

  return listing => {
    if (!(listing.priceUsd > 0)) return null;
    if (listing.flags.some(flag => EXCLUDING_FLAGS.has(flag)) || declaredRisks(listing.title, listing.detail?.description ?? "").length) return null;
    const market = markets.get(listing.marketSlug);
    const cohort = market ? cohortOf(listing, market) : null;
    if (!cohort || !(cohort.row.median >= 1_000)) return null;

    let kmFactor: number | null = null;
    if (kmEffect !== null && listing.kmQuality === "ok" && listing.km !== null && cohort.row.kmMedian > 0) {
      const raw = (1 - kmEffect) ** ((listing.km - cohort.row.kmMedian) / 10_000);
      kmFactor = round3(clamp(raw, [1 - policy.maximumKmAdjustment, 1 + policy.maximumKmAdjustment]));
    }
    const value = cohort.row.median * (kmFactor ?? 1);

    const own = gaps.get(listing.marketSlug);
    const premiumRaw = own ? own.gap : context.sellerGaps?.median ?? 0;
    const premium = round3(clamp(premiumRaw, policy.dealerPremiumBounds));
    const list = value * (1 + premium);
    const resale = list * (1 - cut);

    const level = damageLevelOf(listing);
    const partsRaw = context.partsIndex.get(listing.marketSlug) ?? null;
    const parts = partsRaw === null ? 1 : clamp(partsRaw, policy.partsIndexBounds);
    let damageShare = 0;
    let damageAdverts = 0;
    let damageUsd = 0;
    if (level === "grave") {
      if (!severe) return null;
      damageShare = round3(-severe.medianGap!);
      damageAdverts = severe.measured;
      damageUsd = resale * damageShare;
    } else if (level === "leve") {
      if (minor) {
        damageShare = round3(-minor.medianGap!);
        damageAdverts = minor.measured;
        damageUsd = resale * damageShare;
      } else {
        damageUsd = (listing.photoCheck?.damages?.length ?? 1) * policy.leveItemFallbackUsd * parts;
      }
    }

    const holdingUsd = resale * policy.monthlyCapitalRate * (holdingDays / 30);
    const preparationUsd = policy.preparationBaseUsd * parts;
    const offerAt = (margin: number): number => resale * (1 - margin) - holdingUsd - preparationUsd - damageUsd;
    const low = round100(offerAt(policy.margin.high));
    const high = round100(offerAt(policy.margin.low));
    const mid = round100(offerAt((policy.margin.low + policy.margin.high) / 2));
    if (!(low > 0) || !(mid > 0)) return null;
    const gap = round3(listing.priceUsd / mid - 1);
    const text = `${listing.title} ${listing.detail?.description ?? ""}`;

    return {
      version: 1,
      low,
      mid,
      high,
      gap,
      fit: dealerFitOf(gap),
      value: { usd: Math.round(value), basis: cohort.basis, n: cohort.row.n, kmFactor },
      dealerPremium: { share: premium, basis: own ? "model" : "market", cohorts: own ? own.cohorts : null },
      listUsd: Math.round(list),
      negotiationCut: round3(cut),
      resaleUsd: Math.round(resale),
      holding: { days: holdingDays, measured: holdingMeasured, monthlyRate: policy.monthlyCapitalRate, usd: Math.round(holdingUsd) },
      preparation: { usd: Math.round(preparationUsd), baseUsd: policy.preparationBaseUsd, partsIndex: partsRaw === null ? null : round3(partsRaw) },
      damage: { level: level ?? "sin_revisar", share: damageShare, adverts: damageAdverts, usd: Math.round(damageUsd) },
      margin: { ...policy.margin },
      saysNegotiable: saysNegotiable(text),
    };
  };
}
