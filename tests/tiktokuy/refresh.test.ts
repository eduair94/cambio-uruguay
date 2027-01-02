import { describe, expect, it } from "vitest";
import { refreshTiktokUy, TIKTOK_UY_LIMITS, type TiktokUyDeps, type TiktokUyStore } from "../../classes/tiktokuy/refresh";
import type { TiktokAccount, TiktokClip } from "../../classes/tiktokuy/types";

const NOW = new Date("2027-01-10T12:00:00Z");
const DAY = 86_400_000;

const account = (handle: string, more: Partial<TiktokAccount> = {}): TiktokAccount =>
  ({ handle, name: "", bio: "", origin: "lista", found: "", judged: 0, accepted: 0, lastVideoAt: null, readAt: null, nextReadAt: new Date(0), failures: 0, ...more });
const video = (id: string, caption: string, daysAgo = 1) => ({ id, caption, createTime: (NOW.getTime() - daysAgo * DAY) / 1000, plays: 500, cover: `https://cover/${id}`, url: `https://www.tiktok.com/video/${id}`, playAddr: null });

function setup(accounts: TiktokAccount[], feeds: Record<string, ReturnType<typeof video>[] | null>, reply?: (prompt: string) => unknown) {
  const saved = new Map(accounts.map(row => [row.handle, { ...row }]));
  const clips = new Map<string, TiktokClip>();
  const updates: unknown[] = [];
  const prompts: string[] = [];
  const store: TiktokUyStore = {
    dueAccounts: async (now, limit) => [...saved.values()].filter(row => row.nextReadAt <= now).slice(0, limit).map(row => ({ ...row })),
    addAccounts: async rows => {
      const fresh = rows.filter(row => !saved.has(row.handle));
      for (const row of fresh) saved.set(row.handle, account(row.handle, row));
      return fresh.length;
    },
    saveAccount: async (handle, fields) => void saved.set(handle, { ...saved.get(handle)!, ...fields }),
    knownClips: async ids => new Map(ids.flatMap(id => (clips.has(id) ? [[id, { ok: clips.get(id)!.ok, thumbnail: clips.get(id)!.thumbnail }] as const] : []))),
    saveClips: async rows => rows.forEach(row => clips.set(row.videoId, row)),
    updateClips: async rows => void updates.push(...rows),
  };
  const deps: TiktokUyDeps = {
    store,
    read: async handle => {
      const videos = feeds[handle];
      return videos ? { videos, nickname: `${handle} Uruguay`, bio: "Montevideo", failure: null } : { videos: [], nickname: "", failure: "HTTP 500" };
    },
    ask: async ({ prompt }) => {
      prompts.push(prompt);
      if (reply) return reply(prompt);
      const count = prompt.split("### ").length - 1;
      return { videos: Array.from({ length: count }, (_, index) => ({ n: index + 1, ok: true, section: "lugares", about: "Qué hacer en la costa de Rocha en verano.", reason: "" })) };
    },
    mirrorCover: async id => `https://fotos/${id}.jpg`,
    relate: async () => null,
    sleep: async () => undefined,
    now: () => NOW,
    log: () => undefined,
  };
  return { deps, saved, clips, updates, prompts };
}

describe("currency-tiktok-uy", () => {
  it("juzga lo nuevo, guarda la portada propia y no vuelve a preguntar por lo mismo", async () => {
    const { deps, saved, clips, updates, prompts } = setup([account("rocha", { judged: 9, accepted: 5 })], { rocha: [video("1", "Qué hacer en Rocha este verano"), video("2", "Un clip muy viejo de la costa", 90)] });
    const first = await refreshTiktokUy(deps);
    expect(first).toMatchObject({ judged: 1, accepted: 1, questions: 1 });
    expect(clips.get("1")).toMatchObject({ ok: true, section: "lugares", thumbnail: "https://fotos/1.jpg", name: "rocha Uruguay" });
    expect(saved.get("rocha")).toMatchObject({ judged: 10, accepted: 6, name: "rocha Uruguay" });
    expect(saved.get("rocha")!.nextReadAt.getTime()).toBe(NOW.getTime() + 5 * 3_600_000);

    saved.get("rocha")!.nextReadAt = new Date(0);
    await refreshTiktokUy(deps);
    expect(prompts).toHaveLength(1);
    expect(updates).toEqual([{ videoId: "1", views: 500 }]);
  });

  it("de una cuenta nueva mira seis clips, y de la que no nombra a Uruguay ninguno", async () => {
    const many = Array.from({ length: 10 }, (_, index) => video(`a${index}`, `Paseo número ${index} por las sierras`));
    const { deps, saved, clips, prompts } = setup([account("sierras"), account("lejos")], { sierras: many, lejos: [video("z", "Receta de pasta con salsa de tomate")] });
    const read = deps.read;
    deps.read = async handle => (handle === "lejos" ? { ...(await read(handle)), nickname: "Lejos", bio: "Lima" } : read(handle));
    await refreshTiktokUy(deps);
    expect(clips.size).toBe(6);
    expect(prompts[0]).not.toContain("pasta");
    expect(saved.get("lejos")!.nextReadAt.getTime()).toBe(NOW.getTime() + 60 * DAY);
  });

  it("sin respuesta de Claude no marca nada como leído: la cuenta vuelve en la próxima corrida", async () => {
    const accounts = ["a", "b", "c"].map(handle => account(handle, { judged: 9, accepted: 9 }));
    const feed = (handle: string) => Array.from({ length: 30 }, (_, index) => video(`${handle}${index}`, "Cómo sacar la cédula en Montevideo"));
    const { deps, saved, clips, prompts } = setup(accounts, { a: feed("a"), b: feed("b"), c: feed("c") }, () => null);
    const summary = await refreshTiktokUy(deps);
    expect(prompts).toHaveLength(2);
    expect(summary).toMatchObject({ unanswered: 2, judged: 0 });
    expect(clips.size).toBe(0);
    for (const handle of ["a", "b", "c"]) expect(saved.get(handle)!.nextReadAt.getTime()).toBe(0);
  });

  it("respeta el tope de preguntas", async () => {
    const feed = Array.from({ length: 200 }, (_, index) => video(`a${index}`, "Cómo sacar la cédula en Montevideo"));
    const { deps, prompts, saved } = setup([account("a", { judged: 9, accepted: 9 })], { a: feed });
    await refreshTiktokUy(deps);
    expect(prompts).toHaveLength(TIKTOK_UY_LIMITS.questions);
    expect(saved.get("a")!.nextReadAt.getTime()).toBe(0);
  });

  it("si TikTok no contesta a nadie corta y no castiga a las cuentas", async () => {
    const accounts = Array.from({ length: 12 }, (_, index) => account(`c${index}`));
    const { deps, saved } = setup(accounts, {});
    const summary = await refreshTiktokUy(deps);
    expect(summary).toMatchObject({ tiktokDown: true, accounts: 10 });
    expect([...saved.values()].every(row => row.failures === 0)).toBe(true);
  });

  it("diez cuentas que no existen no son TikTok caído: se anotan y se sigue", async () => {
    const accounts = [...Array.from({ length: 10 }, (_, index) => account(`c${index}`)), account("rocha", { judged: 9, accepted: 9 })];
    const { deps, saved, clips } = setup(accounts, { rocha: [video("1", "Qué hacer en Rocha este verano")] });
    const read = deps.read;
    deps.read = async handle => (handle === "rocha" ? read(handle) : { videos: [], nickname: "", failure: "la cuenta no existe" });
    expect(await refreshTiktokUy(deps)).toMatchObject({ tiktokDown: false, unread: 10, judged: 1 });
    expect(clips.size).toBe(1);
    expect(saved.get("c0")!.failures).toBe(1);
  });

  it("una lectura sin reproducciones no borra las guardadas", async () => {
    const clip = video("1", "Qué hacer en Rocha este verano");
    const { deps, saved, updates } = setup([account("rocha", { judged: 9, accepted: 9 })], { rocha: [clip] });
    await refreshTiktokUy(deps);
    Object.assign(clip, { plays: null });
    saved.get("rocha")!.nextReadAt = new Date(0);
    await refreshTiktokUy(deps);
    expect(updates).toEqual([]);
  });

  it("suma como candidata a la cuenta que nombra un clip aceptado", async () => {
    const { deps, saved } = setup([account("rocha")], { rocha: [video("1", "Con @polonio.uy en el faro de Cabo Polonio")] });
    expect((await refreshTiktokUy(deps)).discovered).toBe(1);
    expect(saved.get("polonio.uy")).toMatchObject({ origin: "mencion", found: "rocha" });
  });
});
