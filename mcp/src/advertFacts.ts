// What the text of an advert says and its portal does not publish as data: how it is paid and what
// else its seller promises. The site reads it (classes/advertfacts) and serves it in `advert`; this
// file names what each directory can be asked for and writes it as one short line.

import { compact, fmt, money } from "./format.js";

const CREDIT = ["financia", "financia_banco", "financia_casa", "sin_entrega", "clearing", "solo_cedula", "permuta"] as const;
export const CAR_CLAIMS = [
  ...CREDIT,
  "unico_dueno",
  "service_oficial",
  "service_al_dia",
  "garantia_fabrica",
  "garantia",
  "listo_transferir",
  "descuenta_iva",
  "negociable",
] as const;
export const MOTO_CLAIMS = [...CREDIT, "service_oficial", "service_al_dia", "garantia", "listo_transferir", "negociable"] as const;
export const SALE_CLAIMS = [
  "financia",
  "financia_banco",
  "financia_casa",
  "pagos_en_obra",
  "permuta",
  "con_renta",
  "vivienda_promovida",
  "a_estrenar",
  "a_reciclar",
  "al_frente",
  "planta_baja",
  "vista_mar",
  "negociable",
] as const;
export const RENTAL_CLAIMS = ["servicios_incluidos", "contrato_1_ano", "estudiantes", "a_estrenar", "al_frente", "planta_baja", "vista_mar"] as const;

/** Only what the id does not say by itself. */
export const CLAIMS_HINT =
  "Lo que dice el texto del aviso, todo a la vez (financia_casa = crédito de quien vende; clearing = aunque esté en el Clearing).";

/** The site's words for a claim (app/utils/advertFacts.ts), lower case: they go inside a line. */
const LABEL: Record<string, string> = {
  pagos_en_obra: "pagos durante la obra",
  no_financia: "sólo al contado",
  no_banco: "no acepta crédito de banco",
  permuta: "acepta permuta",
  no_permuta: "no acepta permuta",
  negociable: "precio conversable",
  unico_dueno: "único dueño",
  service_oficial: "services en el oficial",
  service_al_dia: "services hechos",
  garantia_fabrica: "garantía de fábrica",
  garantia: "con garantía",
  descuenta_iva: "descuenta IVA",
  listo_transferir: "listo para transferir",
  con_renta: "se vende con inquilino",
  vivienda_promovida: "vivienda promovida",
  a_estrenar: "a estrenar",
  a_reciclar: "para reciclar",
  al_frente: "al frente",
  planta_baja: "en una sola planta o planta baja",
  por_escalera: "se sube por escalera",
  vista_mar: "con vista al mar",
  estudiantes: "para estudiantes",
  servicios_incluidos: "incluye agua, luz o internet",
  contrato_1_ano: "contrato de un año o menos",
};

interface RawAmount {
  amount?: number;
  currency?: string;
}
interface RawPlan {
  fundedPct?: number | null;
  downPct?: number | null;
  down?: RawAmount | null;
  months?: number | null;
  instalment?: RawAmount | null;
  clearing?: boolean | null;
  onlyId?: true | null;
  entryUsd?: number | null;
}
export interface RawAdvert {
  says?: string[];
  financing?: { bank?: RawPlan | null; house?: RawPlan | null; other?: RawPlan | null; entryUsd?: number | null } | null;
  terms?: { contractMonths?: number | null; depositMonths?: number | null } | null;
}

const WHO = { house: "quien vende", bank: "un banco", other: "en cuotas" } as const;

function planWords(who: keyof typeof WHO, plan: RawPlan): string {
  const entry = plan.down?.amount
    ? `entrega ${money(plan.down.amount, plan.down.currency)}`
    : plan.fundedPct === 100
      ? "sin entrega"
      : plan.entryUsd
        ? `entrega ≈ ${money(plan.entryUsd, "USD")}`
        : "";
  const bits = [
    entry,
    plan.fundedPct && plan.fundedPct < 100 ? `hasta el ${plan.fundedPct} %` : "",
    plan.months ? `hasta ${plan.months} cuotas` : "",
    plan.instalment?.amount ? `cuota desde ${money(plan.instalment.amount, plan.instalment.currency)}` : "",
    plan.clearing === true ? "aunque esté en el Clearing" : plan.clearing === false ? "pide no estar en el Clearing" : "",
    plan.onlyId ? "sólo con la cédula" : "",
  ].filter(Boolean);
  return bits.length ? `${WHO[who]} (${bits.join(", ")})` : WHO[who];
}

/** The advert's own words on payment and the rest, or nothing when it says nothing. */
export function advertSaid(advert: RawAdvert | null | undefined) {
  if (!advert) return undefined;
  const says = advert.says ?? [];
  const plans = (["house", "bank", "other"] as const).flatMap((who) => {
    const plan = advert.financing?.[who];
    return plan ? [planWords(who, plan)] : [];
  });
  const named = [says.includes("financia_casa") ? WHO.house : "", says.includes("financia_banco") ? WHO.bank : ""].filter(Boolean);
  const financing = plans.length ? plans.join("; ") : says.includes("financia") ? named.join(" y ") || WHO.other : undefined;
  const rest = says.flatMap((claim) => LABEL[claim] ?? []);
  const said = compact({
    financing,
    downPaymentUsd: advert.financing?.entryUsd ?? undefined,
    contractMonths: advert.terms?.contractMonths ?? undefined,
    depositMonths: advert.terms?.depositMonths ?? undefined,
    says: rest.length ? rest : undefined,
  });
  return Object.keys(said).length ? said : undefined;
}

export type AdvertSaid = ReturnType<typeof advertSaid>;

/** "según su texto: financia quien vende (sin entrega, hasta 24 cuotas), acepta permuta" */
export function advertSaidLine(said: AdvertSaid): string {
  if (!said) return "";
  const bits = [
    said.financing ? `financia ${said.financing}` : "",
    said.contractMonths ? `contrato de ${fmt(said.contractMonths)} meses` : "",
    said.depositMonths ? `depósito de ${fmt(said.depositMonths)} ${said.depositMonths === 1 ? "mes" : "meses"}` : "",
    ...(said.says ?? []),
  ].filter(Boolean);
  return `según su texto: ${bits.join(", ")}`;
}

export const advertLine = (advert: RawAdvert | null | undefined): string => advertSaidLine(advertSaid(advert));
