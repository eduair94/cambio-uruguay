// Asks each portal whether an advert our readings stopped seeing is really down.
//
// A harvest is a bounded sample: "unseen for 21 days" is not "withdrawn". Measured on 2026-12-25, 12
// of 24 InfoCasas homes for sale we had not seen since then were still published. What counts as an
// answer is each portal's own (./portals.ts).
import { appConnection } from "../appdb";
import { CLOSED_PORTALS, portalAnswer, type ClosedAnswer, type ClosedPortal } from "./portals";

export const CLOSED_CHECKS_COLLECTION = "closedlistingchecks";
/** An advert that was not down is asked about again after this many days. */
export const RECHECK_DAYS = 7;
const KEEP_DAYS = 90;
const DAY = 86_400_000;

export interface ClosedCheck {
  /** `checkId` of the advert: the portal and its number there. */
  id: string;
  answer: ClosedAnswer;
  at: string;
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

async function ask(portal: ClosedPortal, number: string): Promise<ClosedAnswer | null> {
  try {
    const response = await fetch(portal.url(number), { redirect: "manual", headers: portal.headers, signal: AbortSignal.timeout(20_000) });
    const body = response.status === 200 ? await response.text() : "";
    if (response.status !== 200) await response.body?.cancel();
    return portalAnswer(portal, number, { status: response.status, location: response.headers.get("location"), body });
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
  /** Five refusals in a row (the portal is blocking us or down), or no live advert answered "up". */
  stopped: boolean;
}

/** Whether a portal answered about the adverts, or had none to answer about: all unclear is a changed address. */
export const answeredAsUsual = ({ asked, down, up, stopped }: CheckResult): boolean => !stopped && (asked === 0 || down + up > 0);

const pause = (portal: ClosedPortal) => new Promise(resolve => setTimeout(resolve, portal.gapMs));

/** Whether one of a few adverts seen these days still answers "up": if none does, "down" means nothing. */
async function answersAsUsual(portal: ClosedPortal, live: readonly string[]): Promise<boolean> {
  for (const id of live) {
    const up = (await ask(portal, portal.number(id)!)) === "up";
    await pause(portal);
    if (up) return true;
  }
  return false;
}

export async function askPortal(portal: ClosedPortal, ids: readonly string[], checks: Map<string, ClosedCheck>, live: readonly string[]): Promise<CheckResult> {
  const result: CheckResult = { asked: 0, down: 0, up: 0, unclear: 0, refused: 0, stopped: false };
  if (!ids.length) return result;
  if (portal.needsControl && !(await answersAsUsual(portal, live))) return { ...result, stopped: true };
  let refusals = 0;
  for (const id of ids) {
    const answer = await ask(portal, portal.number(id)!);
    result.asked += 1;
    if (answer === null) {
      result.refused += 1;
      refusals += 1;
      if (refusals >= 5) return { ...result, stopped: true };
    } else {
      refusals = 0;
      result[answer] += 1;
      const check = { id, answer, at: new Date().toISOString() };
      await collection().updateOne({ id }, { $set: check }, { upsert: true });
      checks.set(id, check);
    }
    await pause(portal);
  }
  return result;
}

/**
 * Every portal at the same time, each up to its own `max`, one question after another; each answer is
 * stored as it arrives and added to `checks`. `queue` holds `checkId`s, and `live` the adverts seen these days.
 */
export async function confirmClosed(queue: readonly string[], checks: Map<string, ClosedCheck>, live: readonly string[]): Promise<Record<string, CheckResult>> {
  if (queue.length) await collection().createIndex({ id: 1 }, { unique: true });
  const of = (portal: ClosedPortal, ids: readonly string[]) => ids.filter(id => portal.number(id));
  const results = await Promise.all(CLOSED_PORTALS.map(portal => askPortal(portal, of(portal, queue).slice(0, portal.max), checks, of(portal, live).slice(0, 3))));
  return Object.fromEntries(CLOSED_PORTALS.map((portal, index) => [portal.key, results[index]!]));
}

export const pruneChecks = (now: Date) => collection().deleteMany({ at: { $lt: new Date(now.getTime() - KEEP_DAYS * DAY).toISOString() } });
