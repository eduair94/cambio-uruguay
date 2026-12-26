// Asks InfoCasas whether an advert our readings stopped seeing is really down.
//
// Its harvest is a bounded sample: "unseen for 21 days" is not "withdrawn". Measured on 2026-12-25, 12
// of 24 homes for sale we had not seen since then were still published. The portal does answer about
// one advert, and cheaply: a deleted one redirects to its search page with `?addeletedid=<id>`, and that
// is the only answer taken as proof.
import { appConnection } from "../appdb";

export const CLOSED_CHECKS_COLLECTION = "closedlistingchecks";
/** An advert that was not down is asked about again after this many days. */
export const RECHECK_DAYS = 7;
const KEEP_DAYS = 90;
const DAY = 86_400_000;
const USER_AGENT = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com; closed adverts; contact via site)";

/** `unclear`: it answered, but not about the advert. Some deleted ones redirect to a bare list. */
export type ClosedAnswer = "down" | "up" | "unclear";

export interface ClosedCheck {
  /** `infocasas:<number>`: the portal numbers rentals and sales in one series. */
  id: string;
  answer: ClosedAnswer;
  at: string;
}

export const infocasasNumber = (id: string): string | null => /(?:^|:)infocasas:(\d{4,12})$/.exec(id)?.[1] ?? null;

/**
 * PURE. What the portal says of advert `number`; `null` when it refused to answer (blocked or failing).
 * A 404 is unclear: it is also what every advert would say the day the portal drops this address.
 */
export function infocasasVerdict(number: string, status: number, location: string | null): ClosedAnswer | null {
  if (status === 401 || status === 403 || status === 429 || status >= 500) return null;
  if (status < 300 || status >= 400 || !location) return "unclear";
  let target: URL;
  try {
    target = new URL(location, "https://www.infocasas.com.uy");
  } catch {
    return "unclear";
  }
  if (!/(^|\.)infocasas\.com\.uy$/.test(target.hostname)) return "unclear";
  if (target.searchParams.get("addeletedid") === number) return "down";
  return target.pathname.split("/").includes(number) ? "up" : "unclear";
}

/** PURE. The answer that counts for an advert: one from before we last saw it published says nothing. */
export function checkOf(checks: ReadonlyMap<string, ClosedCheck>, id: string, lastSeen: string): ClosedCheck | undefined {
  const check = checks.get(id);
  return check && check.at.slice(0, 10) >= lastSeen.slice(0, 10) ? check : undefined;
}

/** PURE. Who to ask: never asked first, then the ones not down a week ago; latest seen first. */
export function checkQueue(candidates: ReadonlyArray<{ id: string; lastSeen: string }>, checks: ReadonlyMap<string, ClosedCheck>, now: Date): string[] {
  const again = new Date(now.getTime() - RECHECK_DAYS * DAY).toISOString();
  const due = candidates
    .map(({ id, lastSeen }) => ({ id, lastSeen, check: checkOf(checks, id, lastSeen) }))
    .filter(({ check }) => !check || (check.answer !== "down" && check.at < again));
  due.sort((a, b) => Number(!!a.check) - Number(!!b.check) || b.lastSeen.localeCompare(a.lastSeen));
  return [...new Set(due.map(row => row.id))];
}

/** PURE. One of each queue in turn, so a long one does not keep the other waiting for days. */
export function takeTurns(first: readonly string[], second: readonly string[]): string[] {
  const turns: string[] = [];
  for (let i = 0; i < Math.max(first.length, second.length); i++) turns.push(...first.slice(i, i + 1), ...second.slice(i, i + 1));
  return turns;
}

const collection = () => appConnection().db!.collection<ClosedCheck>(CLOSED_CHECKS_COLLECTION);

export async function readChecks(): Promise<Map<string, ClosedCheck>> {
  const rows = await collection().find({}, { projection: { _id: 0 }, maxTimeMS: 30_000 }).toArray();
  return new Map(rows.map(row => [row.id, row as ClosedCheck]));
}

async function ask(id: string): Promise<ClosedAnswer | null> {
  const number = infocasasNumber(id);
  if (!number) return "unclear";
  try {
    // Any slug works: the number decides, and a live advert redirects to its own address.
    const response = await fetch(`https://www.infocasas.com.uy/aviso/${number}`, { redirect: "manual", headers: { "user-agent": USER_AGENT }, signal: AbortSignal.timeout(20_000) });
    await response.body?.cancel();
    return infocasasVerdict(number, response.status, response.headers.get("location"));
  } catch {
    return null;
  }
}

export interface CheckResult {
  asked: number;
  down: number;
  up: number;
  unclear: number;
  refused: number;
  /** Five refusals in a row: the portal is blocking us or down. */
  stopped: boolean;
}

/** One question a second, each answer stored as it arrives and added to `checks`. */
export async function confirmClosed(ids: readonly string[], checks: Map<string, ClosedCheck>): Promise<CheckResult> {
  const result: CheckResult = { asked: 0, down: 0, up: 0, unclear: 0, refused: 0, stopped: false };
  if (ids.length) await collection().createIndex({ id: 1 }, { unique: true });
  let refusals = 0;
  for (const id of ids) {
    const answer = await ask(id);
    result.asked += 1;
    if (answer === null) {
      result.refused += 1;
      refusals += 1;
      if (refusals >= 5) {
        result.stopped = true;
        break;
      }
    } else {
      refusals = 0;
      result[answer] += 1;
      const check = { id, answer, at: new Date().toISOString() };
      await collection().updateOne({ id }, { $set: check }, { upsert: true });
      checks.set(id, check);
    }
    await new Promise(resolve => setTimeout(resolve, 1_000));
  }
  return result;
}

export const pruneChecks = (now: Date) => collection().deleteMany({ at: { $lt: new Date(now.getTime() - KEEP_DAYS * DAY).toISOString() } });
