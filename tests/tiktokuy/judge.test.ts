import { describe, expect, it } from "vitest";
import { mentionsIn, nextRead, saysUruguay } from "../../classes/tiktokuy/accounts";
import { judgePrompt, saysSomething, toVerdicts, type ClipToJudge } from "../../classes/tiktokuy/judge";
import { TIKTOK_UY_QUERIES, queriesForHour } from "../../classes/tiktokuy/queries";
import { TIKTOK_UY_SEEDS } from "../../classes/tiktokuy/seeds";

const clip = (n: number, caption = "Cómo llegar a Cabo Polonio en 2 horas"): ClipToJudge => ({ videoId: `v${n}`, handle: "rocha.uy", name: "Rocha", bio: "", caption });
const row = (n: number, more: object = {}) => ({ n, ok: true, section: "lugares", about: "Cómo llegar a Cabo Polonio en 2 horas.", reason: "", ...more });

describe("el veredicto de un clip", () => {
  it("acepta con sección y oración propia, y rechaza con motivo", () => {
    const verdicts = toVerdicts({ videos: [row(1), row(2, { ok: false, section: "", about: "", reason: "politica" })] }, [clip(1), clip(2)])!;
    expect(verdicts[0]).toMatchObject({ videoId: "v1", ok: true, section: "lugares", reason: null });
    expect(verdicts[1]).toMatchObject({ videoId: "v2", ok: false, section: null, about: "", reason: "politica" });
  });
  it("publica sin la oración cuando trae un número que la leyenda no dice", () => {
    expect(toVerdicts({ videos: [row(1, { about: "Cómo llegar a Cabo Polonio por $ 900 en camión." })] }, [clip(1)])![0]).toMatchObject({ ok: true, about: "" });
  });
  it("no acepta una sección inventada", () => {
    expect(toVerdicts({ videos: [row(1, { section: "farándula" })] }, [clip(1)])![0]).toMatchObject({ ok: false, section: null });
  });
  it("descarta la tanda que volvió sin la mitad, y la que no es una lista", () => {
    const batch = [1, 2, 3, 4, 5].map(n => clip(n));
    expect(toVerdicts({ videos: [row(1), row(2), row(99)] }, batch)).toBeNull();
    expect(toVerdicts("no", batch)).toBeNull();
  });
  it("una leyenda de etiquetas no dice nada", () => {
    expect(saysSomething("#uruguay #montevideo #fyp 🔥🔥 @alguien")).toBe(false);
    expect(saysSomething("Dónde comer la mejor pamplona #uruguay")).toBe(true);
    expect(judgePrompt([clip(1)])).toContain("### 1\nCuenta: Rocha (@rocha.uy)");
  });
});

describe("las cuentas", () => {
  const now = new Date("2027-01-10T12:00:00Z");
  const hours = (account: Partial<Parameters<typeof nextRead>[0]>): number =>
    (nextRead({ judged: 0, accepted: 0, failures: 0, lastVideoAt: new Date("2027-01-09T00:00:00Z"), ...account }, now).getTime() - now.getTime()) / 3_600_000;
  it("lee seguido a la que sirve y de tarde en tarde a la que no", () => {
    expect(hours({ judged: 10, accepted: 3 })).toBe(5);
    expect(hours({ judged: 10, accepted: 1 })).toBe(5);
    expect(hours({ judged: 11, accepted: 1 })).toBe(60 * 24);
    expect(hours({ judged: 5, accepted: 0 })).toBe(5);
    expect(hours({ lastVideoAt: new Date("2026-09-01T00:00:00Z") })).toBe(14 * 24);
    expect(hours({ failures: 3 })).toBe(3 * 24);
  });
  it("reconoce lo que nombra a Uruguay y a quién menciona una leyenda", () => {
    expect(saysUruguay("recetas.uy")).toBe(true);
    expect(saysUruguay("Vivo en Montevideo")).toBe(true);
    expect(saysUruguay("Recetas de Buenos Aires, muy ricas")).toBe(false);
    expect(mentionsIn("Con @Maria.Uy y @maria.uy en Rocha, escribí a hola@rocha.com")).toEqual(["maria.uy"]);
  });
  it("arranca con cuentas distintas y bien escritas", () => {
    expect(TIKTOK_UY_SEEDS.length).toBeGreaterThan(90);
    expect(new Set(TIKTOK_UY_SEEDS).size).toBe(TIKTOK_UY_SEEDS.length);
    for (const handle of TIKTOK_UY_SEEDS) expect(handle).toMatch(/^[a-z0-9_.]{2,24}$/);
  });
  it("las búsquedas de cada hora recorren la lista entera", () => {
    const seen = new Set<string>();
    for (let hour = 0; hour < Math.ceil(TIKTOK_UY_QUERIES.length / 4); hour++) for (const query of queriesForHour(hour, 4)) seen.add(query);
    expect(seen.size).toBe(new Set(TIKTOK_UY_QUERIES).size);
  });
});
