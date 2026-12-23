import { describe, expect, it } from "vitest";
import { drainLegacyUsage, type DrainSource, type DrainTarget } from "../../classes/apikeys/drain";
import { survivesFlush } from "../../classes/redis_cache";

const NOW = new Date("2026-12-23T15:07:00Z");
const TODAY = "usage:2026-12-23";
const OLD = "usage:2026-12-01";
const DAY_S = 86_400;

/** Dos Redis en memoria que comparten un corte: la operación número `cutAt` falla, aplicada o no. */
class Cut {
  calls = 0;
  constructor(public at = Infinity, public applied = false) {}
  run<T>(work: () => T): T {
    if (++this.calls !== this.at) return work();
    if (this.applied) work();
    throw new Error("corte");
  }
}

class MemoryRedis {
  hashes = new Map<string, Map<string, string>>();
  strings = new Map<string, string>();
  ttl = new Map<string, number>();
  constructor(public cut: Cut) {}

  count(key: string, field: string, n: number) {
    const hash = this.hashes.get(key) ?? new Map<string, string>();
    hash.set(field, String(Number(hash.get(field) ?? 0) + n));
    this.hashes.set(key, hash);
  }
  read(key: string) {
    return Object.fromEntries(this.hashes.get(key) ?? []);
  }

  exists = async (key: string) => this.cut.run(() => Number(this.hashes.has(key)));
  hgetall = async (key: string) => this.cut.run(() => this.read(key));
  get = async (key: string) => this.cut.run(() => this.strings.get(key) ?? null);
  del = async (key: string) => this.cut.run(() => Number(this.hashes.delete(key)));
  renamenx = async (from: string, to: string) =>
    this.cut.run(() => {
      const hash = this.hashes.get(from);
      if (!hash) throw new Error("ERR no such key");
      if (this.hashes.has(to)) return 0;
      this.hashes.set(to, hash);
      this.hashes.delete(from);
      return 1;
    });
  hsetnx = async (key: string, field: string, value: string) =>
    this.cut.run(() => {
      const hash = this.hashes.get(key)!;
      if (hash.has(field)) return 0;
      hash.set(field, value);
      return 1;
    });
  multi = () => {
    const ops: Array<() => void> = [];
    const tx = {
      hincrby: (key: string, field: string, n: number) => (ops.push(() => this.count(key, field, n)), tx),
      expire: (key: string, seconds: number) => (ops.push(() => this.ttl.set(key, seconds)), tx),
      set: (key: string, value: string) => (ops.push(() => this.strings.set(key, value)), tx),
      exec: async () => this.cut.run(() => ops.map((op) => (op(), [null, 1]))),
    };
    return tx;
  };
}

function scenario(cut = new Cut()) {
  const legacy = new MemoryRedis(cut);
  const target = new MemoryRedis(cut);
  legacy.count(TODAY, "key:a|/regional", 100);
  legacy.count(TODAY, "site|/", 5);
  legacy.count(OLD, "site|/", 40);
  target.count(TODAY, "key:a|/regional", 3);
  const drain = () =>
    drainLegacyUsage({ legacy: legacy as unknown as DrainSource, target: target as unknown as DrainTarget, now: NOW });
  return { legacy, target, drain };
}

describe("juntar el medidor del Redis anterior", () => {
  it("suma a lo ya contado, conserva cada día y no deja nada en el anterior", async () => {
    const { legacy, target, drain } = scenario();
    expect(await drain()).toEqual({ days: ["2026-12-01", "2026-12-23"], requests: 145 });
    expect(target.read(TODAY)).toEqual({ "key:a|/regional": "103", "site|/": "5" });
    expect(target.read(OLD)).toEqual({ "site|/": "40" });
    expect(legacy.hashes.size).toBe(0);
  });

  it("un día viejo vence cuando le tocaba, no 40 días después", async () => {
    const { target, drain } = scenario();
    await drain();
    expect(target.ttl.get(TODAY)).toBe(40 * DAY_S);
    expect(target.ttl.get(OLD)).toBe(18 * DAY_S);
  });

  it("correrla de nuevo no suma dos veces, y junta lo que haya llegado después", async () => {
    const { legacy, target, drain } = scenario();
    await drain();
    expect((await drain()).requests).toBe(0);
    legacy.count(TODAY, "site|/", 5);
    expect((await drain()).requests).toBe(5);
    expect(target.read(TODAY)["site|/"]).toBe("10");
  });

  it("cortada en cualquier punto, la corrida siguiente deja el total exacto", async () => {
    const probe = scenario();
    await probe.drain();
    const total = probe.legacy.cut.calls;
    expect(total).toBeGreaterThan(80);
    for (const applied of [false, true]) {
      for (let at = 1; at <= total; at++) {
        const { legacy, target, drain } = scenario(new Cut(at, applied));
        await expect(drain()).rejects.toThrow("corte");
        legacy.count(TODAY, "site|/", 1);
        await drain();
        await drain();
        const where = `operación ${at}, ${applied ? "aplicada" : "sin aplicar"}`;
        expect(target.read(TODAY), where).toEqual({ "key:a|/regional": "103", "site|/": "6" });
        expect(target.read(OLD), where).toEqual({ "site|/": "40" });
        expect(legacy.hashes.size, where).toBe(0);
      }
    }
  });

  it("vaciar la caché no borra la marca de lo ya sumado", async () => {
    const { target, drain } = scenario();
    await drain();
    expect([...target.strings.keys()]).toHaveLength(2);
    for (const key of target.strings.keys()) expect(survivesFlush(`cambio:${key}`)).toBe(true);
  });
});
