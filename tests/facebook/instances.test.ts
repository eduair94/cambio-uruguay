import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  acquireFacebookSeat, facebookAnySessionOk, facebookInstanceOrder, facebookInstancePausedUntil, facebookInstanceUsable, facebookInstances,
  facebookPauseFile, facebookFreeSessionLeft, firstUsableFacebookInstance, pauseFacebookInstance, usableFacebookInstances, type FacebookInstance,
} from "../../classes/facebook/instances";

const VALID = { sessionStatus: "valid", sessionPresent: true, browserConnected: true };
const MISSING = { sessionStatus: "invalid", sessionPresent: false, browserConnected: true };

let root: string;
let env: Record<string, string>;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "fb-instances-"));
  env = { FB_PROFILE_LOCK_DIR: path.join(root, "profile.lock") };
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

/** The health of each instance by id; anything not listed does not answer. */
const health = (reports: Record<string, unknown>) => async (instance: FacebookInstance) => reports[instance.id] ?? null;
const quiet = { log: () => undefined };

describe("facebookInstances", () => {
  it("knows the primary and every cleared backup of the pool, each with its own lock", () => {
    const [primary, backup, ...rest] = facebookInstances(env);
    expect(rest.map(item => [item.id, item.cdpUrl, item.healthUrl])).toEqual([
      ["backup-2", "http://127.0.0.1:9227", "http://127.0.0.1:9248/health"],
      ["backup-4", "http://127.0.0.1:9229", "http://127.0.0.1:9251/health"],
      ["backup-6", "http://127.0.0.1:9231", "http://127.0.0.1:9253/health"],
    ]);
    expect(new Set(facebookInstances(env).map(item => item.lockDir)).size).toBe(5);
    expect(primary).toMatchObject({ id: "primary", primary: true, cdpUrl: "http://127.0.0.1:9224", healthUrl: "http://127.0.0.1:9246/health" });
    expect(backup).toMatchObject({ id: "backup-1", primary: false, cdpUrl: "http://127.0.0.1:9226", healthUrl: "http://127.0.0.1:9247/health" });
    // Two readers can only read at once if they do not fight over one lock.
    expect(backup!.lockDir).not.toBe(primary!.lockDir);
    expect(backup!.lockDir.startsWith(primary!.lockDir)).toBe(true);
  });

  it("keeps the existing environment switches for the primary", () => {
    const [primary] = facebookInstances({ ...env, FB_PROFILE_CDP_URL: "http://10.0.0.1:1", AUTOS_FB_HEALTH_URL: "http://10.0.0.1:2/health" });
    expect(primary).toMatchObject({ cdpUrl: "http://10.0.0.1:1", healthUrl: "http://10.0.0.1:2/health" });
  });

  it("can be switched off, and never lists the same browser twice", () => {
    expect(facebookInstances({ ...env, FB_PROFILE_BACKUPS: "0" }).map(item => item.id)).toEqual(["primary"]);
    expect(facebookInstances({ ...env, FB_PROFILE_BACKUPS: "" }).map(item => item.id)).toEqual(["primary"]);
    const listed = facebookInstances({
      ...env,
      FB_PROFILE_BACKUPS: "http://127.0.0.1:9224|http://127.0.0.1:9246/health, http://b:1|http://b:2/health, http://b:1|http://b:3/health, sin-salud, http://c:1|http://c:2/health",
    });
    // The primary's own Chrome, a repeated one and an entry without a health URL are dropped.
    expect(listed.map(item => [item.id, item.cdpUrl])).toEqual([
      ["primary", "http://127.0.0.1:9224"], ["backup-1", "http://b:1"], ["backup-2", "http://c:1"],
    ]);
  });
});

describe("which instance a reader may take", () => {
  const primary = { primary: true };
  const backup = { primary: false };

  it("keeps the primary's lenient rule and asks a backup for a session that is known to be valid", () => {
    for (const status of ["valid", "error", "unknown"]) {
      expect(facebookInstanceUsable(primary, { ...VALID, sessionStatus: status }), status).toBe(true);
    }
    expect(facebookInstanceUsable(backup, VALID)).toBe(true);
    // A backup that is only "not known to be gone" would cost the reader its whole run on the login page.
    expect(facebookInstanceUsable(backup, { ...VALID, sessionStatus: "unknown" })).toBe(false);
    expect(facebookInstanceUsable(backup, { ...VALID, sessionStatus: "error" })).toBe(false);
    for (const instance of [primary, backup]) {
      expect(facebookInstanceUsable(instance, MISSING)).toBe(false);
      expect(facebookInstanceUsable(instance, { ...VALID, browserConnected: false })).toBe(false);
      expect(facebookInstanceUsable(instance, null)).toBe(false);
    }
  });

  it("is exactly today's behaviour while the backup has no session", async () => {
    const options = { env, health: health({ primary: VALID, "backup-1": MISSING }) };
    expect((await usableFacebookInstances(options)).map(item => item.id)).toEqual(["primary"]);
    expect(await facebookAnySessionOk(options)).toBe(true);
    expect((await firstUsableFacebookInstance(options))?.id).toBe("primary");
    // Autos prefers the backup, and still reads on the primary because there is nothing else.
    const seat = await acquireFacebookSeat("autos", 0, { ...options, ...quiet });
    expect(seat?.instance?.id).toBe("primary");
    seat!.release();
  });

  it("says there is no session only when no instance has one", async () => {
    expect(await facebookAnySessionOk({ env, health: health({ primary: MISSING, "backup-1": MISSING }) })).toBe(false);
    expect(await facebookAnySessionOk({ env, health: health({}) })).toBe(false);
    // The primary lost its session and the backup has one: the readers keep working.
    const failover = { env, health: health({ primary: MISSING, "backup-1": VALID }) };
    expect(await facebookAnySessionOk(failover)).toBe(true);
    expect((await firstUsableFacebookInstance(failover))?.id).toBe("backup-1");
  });

  it("starts autos and computadoras on the backup and everything else on the primary", () => {
    const instances = facebookInstances(env);
    const first = (owner: string, extra: Record<string, string> = {}) => facebookInstanceOrder(owner, instances, { ...env, ...extra })[0]!.id;
    expect(first("autos")).toBe("backup-1");
    expect(first("currency-computadoras")).toBe("backup-1");
    expect(first("currency-computadoras-hourly-fichas")).toBe("backup-1");
    expect(first("alquileres")).toBe("primary");
    expect(first("retail")).toBe("primary");
    expect(first("currency-armadores")).toBe("primary");
    // A prefix is a whole word of the owner, not any string that starts like it.
    expect(first("autosalgo")).toBe("primary");
    expect(first("alquileres", { FB_PROFILE_PREFER_BACKUP: "alquileres" })).toBe("backup-1");
    expect(first("autos", { FB_PROFILE_PREFER_BACKUP: "" })).toBe("primary");
    // Whatever the order, no instance is dropped: the other one is the fallback.
    expect(facebookInstanceOrder("autos", instances, env).map(item => item.id)).toEqual(["backup-1", "backup-2", "backup-4", "backup-6", "primary"]);
  });
});

describe("acquireFacebookSeat with two sessions", () => {
  const both = () => ({ env, health: health({ primary: VALID, "backup-1": VALID }), ...quiet });

  it("lets two jobs read at the same time, one per session", async () => {
    const rentals = await acquireFacebookSeat("alquileres", 0, both());
    const autos = await acquireFacebookSeat("autos", 0, both());
    expect(rentals?.instance?.id).toBe("primary");
    expect(autos?.instance?.id).toBe("backup-1");
    // The case that used to end in «el navegador de Facebook estaba ocupado por otra lectura».
    const retail = await acquireFacebookSeat("retail", 0, both());
    expect(retail).toBeNull();
    rentals!.release();
    autos!.release();
  });

  it("takes the other session when the preferred one is busy", async () => {
    const daily = await acquireFacebookSeat("alquileres", 0, both());
    const hourly = await acquireFacebookSeat("retail", 0, both());
    expect(daily?.instance?.id).toBe("primary");
    expect(hourly?.instance?.id).toBe("backup-1");
    daily!.release();
    hourly!.release();
  });

  it("waits for whichever session frees first", async () => {
    const one = await acquireFacebookSeat("alquileres", 0, both());
    const two = await acquireFacebookSeat("autos", 0, both());
    setTimeout(() => two!.release(), 40);
    const third = await acquireFacebookSeat("retail", 2_000, { ...both(), pollMs: 10 });
    expect(third?.instance?.id).toBe("backup-1");
    one!.release();
    third!.release();
  });

  it("gives up after the wait when both stay busy", async () => {
    const one = await acquireFacebookSeat("alquileres", 0, both());
    const two = await acquireFacebookSeat("autos", 0, both());
    const started = Date.now();
    expect(await acquireFacebookSeat("retail", 60, { ...both(), pollMs: 10 })).toBeNull();
    expect(Date.now() - started).toBeLessThan(1_500);
    one!.release();
    two!.release();
  });

  it("says in the log when a reader goes to the backup, and only then", async () => {
    const lines: string[] = [];
    const options = { env, health: health({ primary: VALID, "backup-1": VALID }), log: (line: string) => lines.push(line) };
    const primary = await acquireFacebookSeat("alquileres", 0, options);
    expect(lines).toEqual([]);
    const backup = await acquireFacebookSeat("autos", 0, options);
    expect(lines).toEqual(["[facebook] autos: leyendo con la sesión backup-1"]);
    primary!.release();
    backup!.release();
  });
});

describe("acquireFacebookSeat when the health reports cannot be trusted", () => {
  it("still tries the primary, as before, when no instance reports a session", async () => {
    // The monitor has said `invalid` for hours while every read worked: the login page decides.
    const seat = await acquireFacebookSeat("retail", 0, { env, health: health({}), ...quiet });
    expect(seat?.instance?.id).toBe("primary");
    seat!.release();
  });

  it("never sends a reader to a backup whose session is not valid, even with the primary busy", async () => {
    const options = { env, health: health({ primary: VALID, "backup-1": MISSING }), ...quiet };
    const holder = await acquireFacebookSeat("alquileres", 0, options);
    expect(await acquireFacebookSeat("autos", 0, options)).toBeNull();
    holder!.release();
  });

  it("is the single-browser behaviour when backups are switched off", async () => {
    const options = { env: { ...env, FB_PROFILE_BACKUPS: "0" }, health: health({ primary: VALID, "backup-1": VALID }), ...quiet };
    const holder = await acquireFacebookSeat("autos", 0, options);
    expect(holder?.instance?.id).toBe("primary");
    expect(await acquireFacebookSeat("alquileres", 0, options)).toBeNull();
    holder!.release();
  });
});

describe("acquireFacebookSeat with `only`", () => {
  it("only takes the named instance and never falls back to the primary", async () => {
    const missing = { env, health: health({ primary: VALID, "backup-1": MISSING }), only: "backup-1", ...quiet };
    expect(await acquireFacebookSeat("fb-groups", 0, missing)).toBeNull();
    const valid = { env, health: health({ primary: VALID, "backup-1": VALID }), only: "backup-1", ...quiet };
    const seat = await acquireFacebookSeat("fb-groups", 0, valid);
    expect(seat?.instance?.id).toBe("backup-1");
    seat!.release();
  });

  it("does not read a primary that nobody reports when only a backup was asked for", async () => {
    expect(await acquireFacebookSeat("fb-groups", 0, { env, health: health({}), only: "backup-1", ...quiet })).toBeNull();
  });
});

describe("the shared pause of a session", () => {
  const instance = (id: string) => facebookInstances(env).find(candidate => candidate.id === id)!;

  it("a paused instance is not usable and is not the fallback", async () => {
    pauseFacebookInstance(instance("backup-1"), 24, "checkpoint");
    const usable = await usableFacebookInstances({ env, health: health({ primary: VALID, "backup-1": VALID }) });
    expect(usable.map(candidate => candidate.id)).toEqual(["primary"]);
    pauseFacebookInstance(instance("primary"), 24, "login");
    // Nobody reports a session: the fallback to the primary must not take a paused one either.
    expect(await acquireFacebookSeat("retail", 0, { env, health: health({}), ...quiet })).toBeNull();
  });

  it("sends the readers to a session that is not paused (2026-12-31: only backup-6 could read)", async () => {
    pauseFacebookInstance(instance("primary"), 6, "checkpoint");
    pauseFacebookInstance(instance("backup-1"), 6, "ineligible");
    const options = { env, health: health({ primary: MISSING, "backup-1": VALID, "backup-6": VALID }), ...quiet };
    expect((await usableFacebookInstances(options)).map(item => item.id)).toEqual(["backup-6"]);
    const seat = await acquireFacebookSeat("alquileres", 0, options);
    expect(seat?.instance?.id).toBe("backup-6");
    seat!.release();
  });

  it("with every valid session paused, reads on the one whose pause ends first", async () => {
    pauseFacebookInstance(instance("backup-1"), 6, "ineligible");
    pauseFacebookInstance(instance("backup-6"), 2, "block-text");
    const options = { env, health: health({ primary: MISSING, "backup-1": VALID, "backup-6": VALID }), ...quiet };
    expect((await usableFacebookInstances(options)).map(item => item.id)).toEqual(["backup-6", "backup-1"]);
    expect(await facebookAnySessionOk(options)).toBe(true);
    // A paused session that is not known to be valid is not worth a run.
    expect(await usableFacebookInstances({ env, health: health({}) })).toEqual([]);
    pauseFacebookInstance(instance("primary"), 6, "login");
    expect(await usableFacebookInstances({ env, health: health({ primary: { ...VALID, sessionStatus: "error" } }) })).toEqual([]);
    // The groups readers write as backup-1: its pause stops them even when nothing else is free.
    expect(await acquireFacebookSeat("fb-groups", 0, { ...options, only: "backup-1" })).toBeNull();
  });

  it("says whether losing one session leaves another free (2026-12-31: one account stopped the photo job)", async () => {
    const options = { env, health: health({ primary: MISSING, "backup-1": VALID, "backup-6": VALID }) };
    pauseFacebookInstance(instance("backup-1"), 6, "ineligible");
    expect(await facebookFreeSessionLeft(options)).toBe(true);
    pauseFacebookInstance(instance("backup-6"), 6, "ineligible");
    expect(await facebookFreeSessionLeft(options)).toBe(false);
  });

  it("ends the pause of a session that signed in again, and only that one", async () => {
    const at = new Date();
    const checked = (minutes: number) => ({ ...VALID, lastValidAt: new Date(at.getTime() + minutes * 60_000).toISOString() });
    const usable = async (report: unknown) =>
      (await usableFacebookInstances({ env, health: health({ "backup-2": report, "backup-6": VALID }) })).map(item => item.id);
    for (const reason of ["login", "checkpoint"]) {
      fs.rmSync(facebookPauseFile(instance("backup-2")), { force: true });
      pauseFacebookInstance(instance("backup-2"), 6, reason, at);
      // The last good check is older than the login page: nothing says that it came back.
      expect(await usable(checked(-2)), reason).toEqual(["backup-6"]);
      expect(await usable(checked(10)), reason).toEqual(["backup-2", "backup-6"]);
    }
    // These two happen with a valid session, so a valid check does not lift them.
    for (const reason of ["ineligible", "block-text:temporarily"]) {
      fs.rmSync(facebookPauseFile(instance("backup-2")), { force: true });
      pauseFacebookInstance(instance("backup-2"), 6, reason, at);
      expect(await usable(checked(10)), reason).toEqual(["backup-6"]);
    }
    // The groups readers write as backup-1 and keep the whole pause.
    pauseFacebookInstance(instance("backup-1"), 24, "checkpoint", at);
    expect(await acquireFacebookSeat("fb-groups", 0, { env, health: health({ "backup-1": checked(10) }), only: "backup-1", ...quiet })).toBeNull();
  });

  it("a pause never shortens a longer one and expires", () => {
    const now = new Date("2026-12-12T10:00:00Z");
    pauseFacebookInstance(instance("backup-1"), 24, "block-text", now);
    pauseFacebookInstance(instance("backup-1"), 2, "login", now);
    expect(facebookInstancePausedUntil(instance("backup-1"), now)).toBe("2026-12-13T10:00:00.000Z");
    expect(facebookInstancePausedUntil(instance("backup-1"), new Date("2026-12-13T11:00:00Z"))).toBeNull();
  });

  it("the pause file sits beside the lock, so releasing the seat keeps it", async () => {
    const seat = await acquireFacebookSeat("autos", 0, { env, health: health({ primary: VALID, "backup-1": VALID }), ...quiet });
    expect(seat?.instance?.id).toBe("backup-1");
    pauseFacebookInstance(seat!.instance, 6, "login");
    seat!.release();
    expect(facebookPauseFile(seat!.instance!)).toBe(`${seat!.instance!.lockDir}.paused-until`);
    expect(fs.existsSync(facebookPauseFile(seat!.instance!))).toBe(true);
  });

  it("writes the pause whole (a temporary file renamed), so a reader never sees half of it", () => {
    const rename = vi.spyOn(fs, "renameSync");
    pauseFacebookInstance(instance("backup-1"), 6, "login");
    expect(rename).toHaveBeenCalledWith(expect.stringContaining(".tmp"), facebookPauseFile(instance("backup-1")));
    rename.mockRestore();
    expect(facebookInstancePausedUntil(instance("backup-1"))).not.toBeNull();
  });

  it("does nothing for a seat without an instance and reads an unreadable file as no pause", () => {
    expect(() => pauseFacebookInstance(null, 6, "login")).not.toThrow();
    fs.writeFileSync(facebookPauseFile(instance("primary")), "not json");
    expect(facebookInstancePausedUntil(instance("primary"))).toBeNull();
  });
});
