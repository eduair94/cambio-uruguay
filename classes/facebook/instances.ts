// More than one logged-in Chrome for the Marketplace readers.
//
// Until 2026-11-30 every reader shared ONE profile browser (pm2 `facebook_profile_browser`, CDP
// :9224) behind one lock. Measured that day on the 104 box: the lock itself worked as designed,
// and that was the problem — a daily run holds the profile for one to three hours (rentals 150
// minutes, autos 115, equipar 75), every hourly reader waits ten minutes and gives up («el
// navegador de Facebook estaba ocupado por otra lectura», 3–4 of autos' 24 hourly runs a day), and
// all that scrolling lands on a single session, which Facebook throttles: the autos daily run has
// stopped at list 16 of 59 since 2026-11-26.
//
// The box already runs a second profile browser (pm2 `facebook_profile_browser_backup_1`, CDP
// :9226, health :9247, its own profile directory). This module makes the readers use it:
//
//   - each instance has its OWN lock directory, so two jobs read at the same time, one per session;
//   - a reader takes whichever usable instance is free, starting with the one its owner prefers
//     (autos and computadoras start on the backup, so the long scrolls are split across sessions);
//   - an instance without a session is never picked.
//
// NOTHING CHANGES UNTIL THE BACKUP HAS A SESSION, and only the site owner can give it one: it is a
// manual login in that profile (see docs/app/FACEBOOK_INSTANCIAS.md). While its health report says
// `invalid`, every reader behaves exactly as before. The day it says `valid`, the readers start
// using it on their next run, with no deploy and no pm2 change. `FB_PROFILE_BACKUPS=0` turns the
// whole thing off.
import fs from "fs";
import os from "os";
import path from "path";
import { facebookSessionUsable, sleep } from "./browser";
import { acquireFacebookProfile, type ReleaseFacebookProfile } from "./lock";

export interface FacebookInstance {
  /** `primary`, `backup-1`, … — what the logs say. */
  id: string;
  cdpUrl: string;
  healthUrl: string;
  lockDir: string;
  primary: boolean;
}

/** A profile browser taken for one reader. `instance` is null only when a test injects its lock. */
export interface FacebookSeat {
  instance: FacebookInstance | null;
  release: ReleaseFacebookProfile;
}

const PRIMARY_CDP = "http://127.0.0.1:9224";
const PRIMARY_HEALTH = "http://127.0.0.1:9246/health";
/**
 * `cdp|health|id` of each backup, comma separated (without an id: `backup-<position>`). The default
 * is the accounts of the trustpilot pool that Facebook has cleared (`utils/fbAccountPool.ts` there,
 * same ids). Until 2026-12-31 only backup-1 was here: that day the primary fell on a checkpoint and
 * backup-1 lost Marketplace, and every directory stopped although backup-6 could read.
 */
const DEFAULT_BACKUPS = [
  "http://127.0.0.1:9226|http://127.0.0.1:9247/health|backup-1",
  "http://127.0.0.1:9227|http://127.0.0.1:9248/health|backup-2",
  "http://127.0.0.1:9229|http://127.0.0.1:9251/health|backup-4",
  "http://127.0.0.1:9231|http://127.0.0.1:9253/health|backup-6",
].join(",");
/**
 * Lock owners (by prefix) that read on a backup first. The two heaviest scrollers that are not
 * rentals: with them on the second session, neither session carries more than half of the load.
 */
const DEFAULT_PREFER_BACKUP = "autos,currency-computadoras";

type Env = Readonly<Record<string, string | undefined>>;

export function facebookInstances(env: Env = process.env): FacebookInstance[] {
  const lockDir = env.FB_PROFILE_LOCK_DIR || path.join(os.tmpdir(), "cambio-facebook-profile.lock");
  const primary: FacebookInstance = {
    id: "primary",
    cdpUrl: env.FB_PROFILE_CDP_URL || env.AUTOS_FB_CDP_URL || PRIMARY_CDP,
    healthUrl: env.FB_PROFILE_HEALTH_URL || env.AUTOS_FB_HEALTH_URL || PRIMARY_HEALTH,
    lockDir,
    primary: true,
  };
  const configured = env.FB_PROFILE_BACKUPS ?? DEFAULT_BACKUPS;
  if (configured.trim() === "" || configured.trim() === "0") return [primary];
  const seen = new Set([primary.cdpUrl]);
  const backups: FacebookInstance[] = [];
  for (const entry of configured.split(",")) {
    const [cdpUrl, healthUrl, name] = entry.split("|").map(part => part.trim());
    // The same Chrome under two names would be two readers scrolling one session again.
    if (!cdpUrl || !healthUrl || seen.has(cdpUrl)) continue;
    seen.add(cdpUrl);
    const id = name || `backup-${backups.length + 1}`;
    backups.push({ id, cdpUrl, healthUrl, lockDir: `${lockDir}-${id}`, primary: false });
  }
  return [primary, ...backups];
}

/**
 * Whether an instance's health report lets a reader take it. The primary keeps the lenient rule of
 * `facebookSessionUsable` (an `error` or `unknown` report still reads; see classes/facebook/browser.ts).
 * A backup has to say `valid`: it exists to add capacity, and a reader sent to a backup whose
 * session is only "not known to be gone" loses its whole Facebook read on the login page.
 */
export function facebookInstanceUsable(instance: Pick<FacebookInstance, "primary">, health: unknown): boolean {
  if (!facebookSessionUsable(health)) return false;
  return instance.primary || (health as { sessionStatus?: unknown }).sessionStatus === "valid";
}

async function readHealth(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    // The endpoint answers 503 whenever it is not `valid`: the body is read whatever the status.
    return await (await fetch(url, { signal: controller.signal })).json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface FacebookInstanceOptions {
  env?: Env;
  /** Injected by the tests: the health report of one instance. */
  health?: (instance: FacebookInstance) => Promise<unknown>;
}

// --- The shared pause of a session -------------------------------------------------------------
//
// A login page, a checkpoint or a «temporarily blocked» notice seen by ANY reader on a session
// stops every reader of that session for a while, not only the one that saw it: reading on
// through a soft block is what turns it into a checkpoint (2026-12-11, docs/app/FB_GRUPOS.md).
// The mark is a file BESIDE the session's lock directory, because the lock directory itself is
// removed when the seat is released.

/** How long a lost session (login or checkpoint page) stops every reader of that session. */
export const FACEBOOK_SESSION_PAUSE_HOURS = 6;

export const facebookPauseFile = (instance: Pick<FacebookInstance, "lockDir">): string => `${instance.lockDir}.paused-until`;

/**
 * Whether the account signed in again after the login page or checkpoint that paused it: its health
 * says `valid` with a check later than the pause. Only for those two reasons. A block notice or an
 * account without Marketplace keeps a `valid` session all along, so `valid` says nothing about them.
 */
export function facebookPauseOutlived(instance: Pick<FacebookInstance, "lockDir">, health: unknown): boolean {
  const { sessionStatus, lastValidAt } = (health ?? {}) as { sessionStatus?: unknown; lastValidAt?: unknown };
  if (sessionStatus !== "valid" || typeof lastValidAt !== "string") return false;
  try {
    const { reason, at } = JSON.parse(fs.readFileSync(facebookPauseFile(instance), "utf8")) as { reason?: unknown; at?: unknown };
    return (reason === "login" || reason === "checkpoint") && typeof at === "string" && Date.parse(lastValidAt) > Date.parse(at);
  } catch {
    return false;
  }
}

/** The ISO instant the instance's pause ends, or null when it is not paused (or the file is unreadable). */
export function facebookInstancePausedUntil(instance: Pick<FacebookInstance, "lockDir">, now: Date = new Date()): string | null {
  try {
    const until = (JSON.parse(fs.readFileSync(facebookPauseFile(instance), "utf8")) as { until?: unknown }).until;
    return typeof until === "string" && Date.parse(until) > now.getTime() ? new Date(Date.parse(until)).toISOString() : null;
  } catch {
    return null;
  }
}

/**
 * Pauses every reader of `instance` for `hours`. A shorter pause never replaces a longer one that is
 * still running. Never throws: a reader that cannot write the mark still stops its own run.
 */
export function pauseFacebookInstance(instance: Pick<FacebookInstance, "lockDir"> | null, hours: number, reason: string, now: Date = new Date()): void {
  if (!instance) return;
  try {
    const until = new Date(now.getTime() + hours * 3_600_000);
    const current = facebookInstancePausedUntil(instance, now);
    if (current && Date.parse(current) >= until.getTime()) return;
    // Whole or nothing: a reader that opens it mid-write must not take half a file for no pause.
    const file = facebookPauseFile(instance);
    const temporary = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify({ until: until.toISOString(), reason: reason.slice(0, 80), at: now.toISOString() }));
    fs.renameSync(temporary, file);
  } catch {
    // The run that saw the wall stops anyway.
  }
}

/**
 * The instances a reader may take right now, primary first. A pause sends the readers to the other
 * sessions; it does not stop them all: when every usable session is paused, the ones whose health
 * says `valid` are offered anyway, the one whose pause ends first at the front (owner, 2026-12-31:
 * keep reading and take the risk of a block). A session that signed in again is not paused any more.
 */
export async function usableFacebookInstances(options: FacebookInstanceOptions = {}): Promise<FacebookInstance[]> {
  const usable = await reportedInstances(options);
  const free = usable.filter(item => !item.pausedUntil);
  if (free.length) return free.map(item => item.instance);
  return usable
    .filter(({ report }) => (report as { sessionStatus?: unknown }).sessionStatus === "valid")
    .sort((a, b) => a.pausedUntil!.localeCompare(b.pausedUntil!))
    .map(item => item.instance);
}

/** Whether some account can read and is not paused: losing one session is then no reason to stop a job. */
export async function facebookFreeSessionLeft(options: FacebookInstanceOptions = {}): Promise<boolean> {
  return (await reportedInstances(options)).some(item => !item.pausedUntil);
}

/** The instances whose health lets a reader in, each with the end of its pause (null when not paused). */
async function reportedInstances(options: FacebookInstanceOptions): Promise<Array<{ instance: FacebookInstance; report: unknown; pausedUntil: string | null }>> {
  const instances = facebookInstances(options.env);
  const health = options.health ?? (instance => readHealth(instance.healthUrl));
  const reports = await Promise.all(instances.map(instance => health(instance).catch(() => null)));
  return instances
    .map((instance, index) => ({ instance, report: reports[index], pausedUntil: facebookPauseOutlived(instance, reports[index]) ? null : facebookInstancePausedUntil(instance) }))
    .filter(({ instance, report }) => facebookInstanceUsable(instance, report));
}

/** The gate the jobs check before queueing any Facebook work: some session exists. */
export async function facebookAnySessionOk(options: FacebookInstanceOptions = {}): Promise<boolean> {
  return (await usableFacebookInstances(options)).length > 0;
}

/** The order in which `owner` tries the instances: its preferred kind first, never dropping one. */
export function facebookInstanceOrder(owner: string, instances: readonly FacebookInstance[], env: Env = process.env): FacebookInstance[] {
  const prefixes = (env.FB_PROFILE_PREFER_BACKUP ?? DEFAULT_PREFER_BACKUP).split(",").map(item => item.trim()).filter(Boolean);
  const backupFirst = prefixes.some(prefix => owner === prefix || owner.startsWith(`${prefix}-`));
  const primaries = instances.filter(instance => instance.primary);
  const backups = instances.filter(instance => !instance.primary);
  return backupFirst ? [...backups, ...primaries] : [...primaries, ...backups];
}

/**
 * Takes one profile browser for `owner`, waiting up to `waitMs` for any of them to be free. Returns
 * null when every usable instance stayed busy: the caller skips Facebook for this run.
 *
 * With no instance reporting a usable session the primary is tried anyway, as before this module
 * existed: the health monitor has been wrong for hours while every read worked (2026-10-05), and a
 * reader that does try ends on the first login page, so trying costs one page.
 */
export async function acquireFacebookSeat(
  owner: string,
  waitMs: number,
  options: FacebookInstanceOptions & {
    pollMs?: number;
    lock?: typeof acquireFacebookProfile;
    log?: (line: string) => void;
    /**
     * Only this instance (`backup-1`, …), with no fallback: a reader whose work only one session can
     * do (the Facebook groups that session joined) reads nothing rather than read on another one.
     */
    only?: string;
  } = {},
): Promise<FacebookSeat | null> {
  const usable = await usableFacebookInstances(options);
  const candidates = options.only
    // The groups readers write as this account: a pause always stops them.
    ? usable.filter(instance => instance.id === options.only && !facebookInstancePausedUntil(instance))
    : usable.length
      ? usable
      : facebookInstances(options.env).filter(instance => instance.primary && !facebookInstancePausedUntil(instance));
  if (!candidates.length) return null;
  const order = facebookInstanceOrder(owner, candidates, options.env);
  const lock = options.lock ?? acquireFacebookProfile;
  const deadline = Date.now() + waitMs;
  for (;;) {
    for (const instance of order) {
      // No wait per instance: the wait is for whichever frees first.
      const release = await lock(owner, 0, { dir: instance.lockDir });
      if (!release) continue;
      if (!instance.primary) (options.log ?? console.log)(`[facebook] ${owner}: leyendo con la sesión ${instance.id}`);
      return { instance, release };
    }
    if (Date.now() >= deadline) return null;
    await sleep(Math.min(options.pollMs ?? 5_000, Math.max(0, deadline - Date.now())));
  }
}

/** For the readers that open item pages without the list lock: the first instance with a session. */
export async function firstUsableFacebookInstance(options: FacebookInstanceOptions = {}): Promise<FacebookInstance | null> {
  return (await usableFacebookInstances(options))[0] ?? null;
}
