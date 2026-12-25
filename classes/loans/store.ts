// Un solo documento de Mongo (`loan_rates_data`) con la última tasa comprobada de cada prestamista y su
// historia. Sólo una lectura comprobada escribe una tasa: la que falla deja la anterior con su fecha.
import { MongooseServer, Schema } from "../database";
import type { LenderRate } from "./reading";

const KEY = "loan_rates_data";
/**
 * Desde la 2, toda tasa se comprobó en su página (classes/loans/reading.ts). Se sube cuando cambia lo que se
 * pregunta o lo que se acepta: los que quedaron sin tasa se vuelven a mirar enseguida.
 */
const VERSION = 3;
const FIRST_CHECKED = 2;
const schema = new Schema({ key: String, doc: Schema.Types.Mixed }, { strict: false });
const server = () => MongooseServer.getInstance("loan_rates_data", schema);

export interface StoredRate extends LenderRate {
  scrapedAt: string;
}

export interface HistoryEntry {
  date: string;
  teaPct: number;
  teaMaxPct: number | null;
  source: string;
}

export interface LoanRatesDoc {
  version: number;
  rates: Record<string, StoredRate>;
  history: Record<string, HistoryEntry[]>;
  /** La última vez que alguien contestó por cada prestamista, haya tasa o no. */
  tried: Record<string, string>;
  /** Los topes de usura del BCU por fecha de vigencia, para reconocer el cuadro de cualquier mes. */
  caps: Record<string, number[]>;
  updatedAt: string;
  /** Lo guardado antes de comprobar cada cifra. No se publica: mezclaba hipotecas y autos. */
  unchecked?: unknown;
}

const triedWithRate = ({ rates, tried }: LoanRatesDoc) => Object.fromEntries(Object.entries(tried).filter(([id]) => rates[id]));

/** Lo guardado, o un documento nuevo que aparta lo que nunca se comprobó. */
export function currentDoc(stored: Partial<LoanRatesDoc> | undefined): LoanRatesDoc {
  if (stored?.version === VERSION) return stored as LoanRatesDoc;
  if ((stored?.version ?? 0) >= FIRST_CHECKED) return { ...(stored as LoanRatesDoc), version: VERSION, tried: triedWithRate(stored as LoanRatesDoc), caps: {} };
  return { version: VERSION, rates: {}, history: {}, tried: {}, caps: {}, updatedAt: "", ...(stored && { unchecked: stored }) };
}

export async function loadLoanRates(): Promise<LoanRatesDoc> {
  const rows = await server().aggregate([{ $match: { key: KEY } }, { $limit: 1 }]);
  return currentDoc(rows[0]?.doc);
}

/** Lo que sirve la API. */
export async function publicLoanRates(): Promise<Pick<LoanRatesDoc, "rates" | "history" | "updatedAt">> {
  const { rates, history, updatedAt } = await loadLoanRates();
  return { rates, history, updatedAt };
}

export async function saveLoanRates(doc: LoanRatesDoc): Promise<void> {
  // `updateOne` upserts and strips the filter's keys from the update before sending it —
  // Mongoose then implicitly wraps the remaining fields in `$set` (see classes/database.ts).
  // `updateOneRaw` does not exist — do not call it.
  await server().updateOne({ key: KEY }, { key: KEY, doc });
}
