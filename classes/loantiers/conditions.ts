// What changed in each lender's conditions, and when, for /historial-tasas-prestamos-uruguay.
//
// A weekly reading is a model reading a page: it can say «hasta 36 meses» one week and «hasta 60» the next
// without anything having moved. So a value only counts when the next reading repeats it, the first one too.
// The rates are not here: classes/loans checks each figure on the page and keeps its own history.
import type { LoanLenderSeed } from "./catalog";
import type { LenderFactPatch } from "./types";

export const CONDITIONS = [
  "minIncomeUyu",
  "maxAmountUyu",
  "maxTermMonths",
  "disbursementHours",
  "clearing",
  "onlineEndToEnd",
  "payrollDeductionRequired",
  "membershipRequired",
  "earlyRepaymentFree",
  "originationFee",
  "insuranceMandatory",
] as const;

export type Condition = (typeof CONDITIONS)[number];
type Value = string | number | boolean;

interface Known {
  /** Absent until two readings in a row agree. */
  value?: Value;
  /** A different value read once, waiting for a second reading. */
  next?: { value: Value; date: string };
}

export interface ConditionChange {
  /** The day the new value was first read. */
  date: string;
  id: string;
  name: string;
  condition: Condition;
  before: Value;
  after: Value;
  sourceUrl: string | null;
}

export interface ConditionsBook {
  known: Record<string, Partial<Record<Condition, Known>>>;
  log: ConditionChange[];
}

export const emptyBook = (): ConditionsBook => ({ known: {}, log: [] });

/** The book after one weekly run. What a reading leaves out says nothing. */
export function noteConditions(book: ConditionsBook, patches: readonly LenderFactPatch[], lenders: readonly LoanLenderSeed[], date: string): ConditionsBook {
  const { known, log } = structuredClone(book);
  const names = new Map(lenders.map(({ id, name }) => [id, name]));
  for (const patch of patches) {
    const { id, sourceUrl = null } = patch;
    const own = (known[id] ??= {});
    for (const condition of CONDITIONS) {
      const value = patch[condition];
      if (value === undefined || value === null || value === "desconocido") continue;
      const last = own[condition] ?? {};
      if (last.value !== value && last.next?.value !== value) {
        own[condition] = { ...last, next: { value, date } };
        continue;
      }
      if (last.value !== undefined && last.value !== value) {
        log.push({ date: last.next!.date, id, name: names.get(id) ?? id, condition, before: last.value, after: value, sourceUrl });
      }
      own[condition] = { value };
    }
  }
  return { known, log };
}
