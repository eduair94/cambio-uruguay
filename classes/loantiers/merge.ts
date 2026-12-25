// Guardrails between "what the researcher came back with" and "what the public page serves".
//
// Two failure modes this exists to prevent, both seen elsewhere in this repo:
//
//  1. THE THIN PULL. A run where the endpoint saturated after three lenders, or where most sites
//     were down. Its three lenders are news and the rest keep last week's facts (`carryForward`), but
//     it does not make the whole board «reverificado hoy»: the date moves with half of it (`verifiedOn`).
//
//  2. THE SILENT REWRITE. A model having a bad day can flip a dozen booleans at once. A run where
//     most of the catalogue "changed" is not a week of news, it is a malfunction, so it is refused
//     too. The threshold is deliberately generous: real weeks change one or two lenders.
//
// A refusal keeps the previous snapshot, which the page keeps serving with its own "verificado
// el …" date visible. Stale and honest beats fresh and wrong.
import { areLegalCaps, type CapTables } from "../loans/reading";
import type { LenderFactPatch, LoanTierChange, LoanTierSnapshot } from "./types";
import type { LoanLenderSeed } from "./catalog";

/** The board is as recent as this share of the catalogue. */
export const VERIFIED_SHARE = 0.5;
/** A run where more than this share of re-verified lenders "changed" is treated as a malfunction. */
export const MAX_CHANGE_RATIO = 0.6;
/**
 * Past this age that guard stands down. Each refusal keeps the old snapshot, the distance to it grows and the
 * next run is refused too: the board was frozen from 2026-11-08 to 2026-12-25 that way.
 */
export const STALE_DAYS = 21;

export interface MergeDecision {
  accept: boolean;
  reason: string;
  changes: LoanTierChange[];
}

const FIELD_LABELS: Record<string, string> = {
  teaPct: "la TEA publicada",
  teaMaxPct: "el techo del rango de tasa",
  ivaOnInterest: "si el IVA va aparte",
  publishesCft: "si publica el CFT",
  clearing: "a quién le presta estando en el clearing",
  minIncomeUyu: "el ingreso mínimo exigido",
  maxAmountUyu: "el monto máximo",
  maxTermMonths: "el plazo máximo",
  onlineEndToEnd: "si el trámite es 100% online",
  disbursementHours: "cuánto tarda en desembolsar",
  payrollDeductionRequired: "si exige retención de haberes",
  earlyRepaymentFree: "si se puede cancelar antes sin multa",
  originationFee: "los gastos de otorgamiento",
  insuranceMandatory: "si el seguro es obligatorio",
  bcu: "su situación ante el BCU",
  membershipRequired: "si hay que asociarse",
};

/** Fields whose change is worth telling the reader about, in the order they read best. */
const WATCHED = Object.keys(FIELD_LABELS) as (keyof LenderFactPatch)[];

function describe(field: string, before: unknown, after: unknown): string {
  const label = FIELD_LABELS[field] ?? field;
  if (field === "teaPct" || field === "teaMaxPct") {
    if (before == null) return `${label}: ahora publica ${after}%`;
    if (after == null) return `${label}: dejó de publicarla (antes ${before}%)`;
    return `${label}: ${before}% → ${after}%`;
  }
  if (typeof before === "boolean" || typeof after === "boolean") {
    return `${label}: ${before ? "sí" : "no"} → ${after ? "sí" : "no"}`;
  }
  return `${label}: ${before ?? "sin dato"} → ${after ?? "sin dato"}`;
}

/**
 * Week-over-week diff against the previous snapshot's patch for the same lender.
 *
 * Compared against the previous SNAPSHOT rather than against the app's seed catalogue on purpose:
 * the root and the app are separate TS programs and cannot import across (see the repo's global
 * constraints), and week-over-week is the diff a reader actually wants — "qué cambió esta semana",
 * not "qué cambió desde que escribimos la página".
 */
export function diffPatches(
  previous: readonly LenderFactPatch[],
  next: readonly LenderFactPatch[],
  lenders: readonly LoanLenderSeed[]
): LoanTierChange[] {
  const prevById = new Map(previous.map((p) => [p.id, p]));
  const nameById = new Map(lenders.map((l) => [l.id, l.name]));
  const changes: LoanTierChange[] = [];

  for (const patch of next) {
    const before = prevById.get(patch.id);
    if (!before) continue; // first time we verified this lender — nothing to compare against
    const bits: string[] = [];
    for (const field of WATCHED) {
      const a = before[field];
      const b = patch[field];
      if (b === undefined) continue; // the pass said nothing about this field
      if (a === undefined) continue; // we had nothing to compare
      if (JSON.stringify(a) !== JSON.stringify(b)) bits.push(describe(field, a, b));
    }
    const noteOnly = !bits.length;
    if (patch.changeNote && noteOnly) bits.push(patch.changeNote);
    if (bits.length) {
      changes.push({
        id: patch.id,
        name: nameById.get(patch.id) ?? patch.id,
        text: bits.join(" · "),
        ...(noteOnly && { noteOnly }),
      });
    }
  }
  return changes;
}

/** Should this run replace the stored snapshot? */
export function evaluateRun(
  previous: LoanTierSnapshot | null,
  patches: readonly LenderFactPatch[],
  lenders: readonly LoanLenderSeed[],
  now: Date = new Date()
): MergeDecision {
  const changes = diffPatches(previous?.patches ?? [], patches, lenders);

  if (!patches.length) {
    return { accept: false, reason: "la corrida no verificó ningún prestamista", changes: [] };
  }

  const recent = !!previous && now.getTime() - Date.parse(previous.asOf) < STALE_DAYS * 86_400_000;

  // A note is prose the researcher adds almost every week, not a fact that moved: counting it refused
  // every run from 2026-11-22 to 2026-12-13 («cambiaron 20 de 21 fichas») and froze the board for weeks.
  const moved = changes.filter(({ noteOnly }) => !noteOnly).length;
  const changeRatio = moved / Math.max(1, patches.length);
  if (recent && changeRatio > MAX_CHANGE_RATIO) {
    return {
      accept: false,
      reason: `cambiaron ${moved} de ${patches.length} fichas en una semana: eso no es novedad, es un error — se conserva lo anterior`,
      changes,
    };
  }

  return { accept: true, reason: `${patches.length}/${lenders.length} verificados`, changes };
}

/**
 * Carry forward the previous week's patch for any lender this run could not verify.
 *
 * Without this, a lender whose site was down for one run would lose its verified facts and fall
 * back to the seed values from whenever the page was written — a silent regression that looks
 * exactly like a successful refresh.
 */
export function carryForward(
  previous: readonly LenderFactPatch[],
  fresh: readonly LenderFactPatch[]
): LenderFactPatch[] {
  const freshIds = new Set(fresh.map((p) => p.id));
  return [...fresh, ...previous.filter((p) => !freshIds.has(p.id))];
}

/**
 * The day by which half of the catalogue had been verified: the date of the board. With the date of the
 * run, one lender read today would present 27 cards of last month as checked today.
 */
export function verifiedOn(patches: readonly LenderFactPatch[], total: number): string | null {
  const days = patches.flatMap((p) => p.verifiedAt ?? []).sort().reverse();
  const day = days[Math.ceil(total * VERIFIED_SHARE) - 1] ?? days.at(-1);
  return day ? `${day}T12:00:00.000Z` : null;
}

/** Without the rates that are the BCU's caps: a lender shows them on its page and the researcher took them for its own. */
export function withoutLegalCaps(patches: readonly LenderFactPatch[], caps: CapTables): LenderFactPatch[] {
  return patches.map((p) =>
    p.teaPct && p.teaMaxPct && areLegalCaps({ teaPct: p.teaPct, teaMaxPct: p.teaMaxPct }, caps) ? { ...p, teaPct: null, teaMaxPct: null } : p
  );
}
