// La lectura de las tasas: quién toca hoy, quién la hace y qué se guarda.
//
// La pregunta va a la OMEN 15 (classes/claude_work) y, si no está, al mismo plan por su servicio. Ninguna
// de las dos es la garantía: eso es classes/loans/reading.ts, que abre la página y busca las cifras.
import { askGateway, lastJson } from "../claude_gateway";
import { askWork } from "../claude_work/queue";
import { readPageOf } from "../incubadoras/pages";
import { LOAN_LENDERS, REFINANCING, type LoanLender } from "./catalog";
import { areLegalCaps, checkReading, isOfficialFor, READING_SCHEMA, readingPrompt, readingSystem, type CapTables, type RawReading } from "./reading";
import type { LoanRatesDoc } from "./store";

const DAY_MS = 86_400_000;
/** Los tarifarios cambian una vez por mes: cada tasa se relee una vez por semana. */
const FRESH_DAYS = 7;
/** Una que no se pudo comprobar se intenta otra vez a los tres días. */
const RETRY_DAYS = 3;
/** Una que hace tanto que no se puede volver a leer deja de ser la tasa de hoy. Su historia queda. */
const EXPIRED_DAYS = 45;

const daysSince = (iso: string | undefined, now: Date): number => (iso ? (now.getTime() - Date.parse(iso)) / DAY_MS : Infinity);

/** Primero las que nunca se miraron, después las que hace más que no se miran. Medio día de margen por la hora del cron. */
export function dueLenders({ rates, tried }: Pick<LoanRatesDoc, "rates" | "tried">, now: Date, lenders: readonly LoanLender[] = [...LOAN_LENDERS, ...REFINANCING]): LoanLender[] {
  return lenders
    .filter(({ id }) => daysSince(rates[id]?.scrapedAt, now) > FRESH_DAYS - 0.5 && daysSince(tried[id], now) > RETRY_DAYS - 0.5)
    .sort((a, b) => (tried[a.id] ?? "").localeCompare(tried[b.id] ?? ""));
}

export type Ask = (lender: LoanLender, today: string) => Promise<RawReading | null>;

export const askReading: Ask = async (lender, today) => {
  const [system, prompt] = [readingSystem(today), readingPrompt(lender)];
  const work = await askWork({ system, prompt, schema: READING_SCHEMA, model: "sonnet" });
  if (work) return work.value as RawReading;
  const reply = await askGateway({
    line: "sonnet",
    system: `${system} El JSON: ${JSON.stringify(READING_SCHEMA.properties)}`,
    prompt,
    maxTokens: 8_000,
    timeoutMs: 180_000,
    search: { domains: [new URL(lender.website).hostname.replace(/^www\./, "")], maxUses: 5 },
  });
  return reply && lastJson<RawReading>(reply.text);
};

export interface RefreshDeps {
  ask: Ask;
  readPage: (url: string, lender: LoanLender) => Promise<string | null>;
  save: (doc: LoanRatesDoc) => Promise<void>;
  /** Los topes de cada mes: el PDF de diciembre de un prestamista sigue colgado en enero, con la tabla del BCU ya cambiada. */
  caps: CapTables;
  now: () => Date;
  log: (line: string) => void;
}

/** Una redirección que sale del sitio del prestamista deja de ser su página. */
export const readLenderPage: RefreshDeps["readPage"] = (url, lender) => readPageOf(url, final => isOfficialFor(final, lender));

/** Saca lo que se guardó como tasa y era un tope del BCU, para volver a preguntarlo. */
function dropLegalCaps({ rates, history, tried }: LoanRatesDoc, caps: CapTables): string[] {
  const wrong = Object.keys(rates).filter(id => areLegalCaps(rates[id], caps));
  for (const id of wrong) {
    delete rates[id];
    delete tried[id];
    history[id] = (history[id] ?? []).filter(entry => !areLegalCaps(entry, caps));
  }
  return wrong;
}

function dropExpired({ rates }: LoanRatesDoc, now: Date): string[] {
  const expired = Object.keys(rates).filter(id => daysSince(rates[id].scrapedAt, now) > EXPIRED_DAYS);
  for (const id of expired) delete rates[id];
  return expired;
}

/**
 * Lee a los que toca, de a uno, y guarda después de cada uno: una corrida cortada no pierde lo leído. Una
 * lectura que no se sostiene no borra la anterior, que queda con su fecha. Devuelve cuántas se guardaron.
 */
export async function refreshLoanRates(doc: LoanRatesDoc, { ask, readPage, save, caps, now, log }: RefreshDeps): Promise<{ due: number; answered: number; updated: number }> {
  const wrong = dropLegalCaps(doc, caps);
  const expired = dropExpired(doc, now());
  if (wrong.length) log(`eran topes del BCU, se retiran: ${wrong.join(", ")}`);
  if (expired.length) log(`${EXPIRED_DAYS} días sin poder leerlas, se retiran: ${expired.join(", ")}`);
  if (wrong.length || expired.length) await save(doc);
  const due = dueLenders(doc, now());
  let [answered, updated] = [0, 0];
  for (const lender of due) {
    const at = now().toISOString();
    const raw = await ask(lender, at.slice(0, 10));
    // Sin respuesta de nadie no hubo intento: se vuelve a preguntar mañana.
    if (!raw) {
      log(`${lender.id}: sin respuesta`);
      continue;
    }
    answered++;
    const checked = await checkReading(raw, lender, url => readPage(url, lender), at.slice(0, 10), caps);
    doc.tried[lender.id] = at;
    doc.updatedAt = at;
    if ("problem" in checked) {
      log(`${lender.id}: ${checked.problem}`);
    } else {
      const { teaPct, teaMaxPct, sourceUrl: source } = checked;
      doc.rates[lender.id] = { ...checked, scrapedAt: at };
      doc.history[lender.id] = [...(doc.history[lender.id] ?? []).filter(({ date }) => date !== at.slice(0, 10)), { date: at.slice(0, 10), teaPct, teaMaxPct, source }];
      updated++;
      log(`${lender.id}: ${teaPct}${teaMaxPct ? `–${teaMaxPct}` : ""} % (${source})`);
    }
    await save(doc);
  }
  return { due: due.length, answered, updated };
}
