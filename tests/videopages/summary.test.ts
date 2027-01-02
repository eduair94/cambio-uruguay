import { describe, expect, it } from "vitest";
import { cuesFromJson3, markedText, readYoutubeCaptions, spanishTrack } from "../../classes/videopages/captions";
import { acceptSummary, isIndexable, needsRewrite, pageSlug, QUESTION_MAX_CHARS, questionBatches, secondsOf, SUMMARY_VERSION, summaryPrompt, type SummaryInput } from "../../classes/videopages/summary";
import type { VideoSource } from "../../classes/videopages/types";

const source = (more: Partial<VideoSource> = {}): VideoSource => ({
  ref: "yt-abcdefghijk", platform: "youtube", videoId: "abcdefghijk", title: "Jubilaciones 2027 con María Pérez", description: "", url: "https://y", embedUrl: "https://e", thumbnail: "",
  publishedAt: "2026-12-29T12:00:00Z", views: 10, channel: { key: "c", name: "Canal Uno", handle: "@uno", country: "UY" }, topics: [], section: null, relatedPage: null, ...more,
});
const TEXT = `[0:00] hola hoy vamos a hablar de la jubilación mínima que sube a veintidós mil pesos desde enero
[0:20] la economista maría pérez explica que el ajuste es del ocho coma cinco por ciento para todos
[0:40] el pago se hace por los mismos locales de cobranza y nadie tiene que hacer un trámite nuevo
[1:00] además queda la prima por edad que se cobra aparte desde los setenta años`;
const input = (more: Partial<SummaryInput> = {}): SummaryInput => ({ source: source(), text: TEXT, durationSec: 80, ...more });
const raw = (more: object = {}) => ({
  n: 1, title: "Cuánto sube la jubilación mínima en 2026", search: "cuánto sube la jubilación mínima en uruguay", kind: "explicacion",
  lead: "La jubilación mínima pasa a $ 22.000 desde enero. Nadie tiene que hacer un trámite.",
  points: [
    { text: "La jubilación mínima llega a $ 22.000 en enero.", at: "0:00" },
    { text: "Según María Pérez, el ajuste es de 8,5 % para todos los jubilados.", at: "0:20" },
    { text: "El cobro sigue en los mismos locales y no hay trámite nuevo.", at: "0:40" },
    { text: "La prima por edad se paga aparte a partir de los 70 años.", at: "1:00" },
  ],
  figures: [{ value: "$ 22.000", label: "Jubilación mínima desde enero", at: "0:00" }], ...more,
});
const accepted = (reply: unknown, from = input()) => {
  const result = acceptSummary(reply, from);
  if ("why" in result) throw new Error(result.why);
  return result.summary;
};

describe("el resumen que se publica", () => {
  it("pasa lo que el video dice, con el segundo de cada punto", () => {
    const summary = accepted(raw());
    expect(summary.points.map(point => point.at)).toEqual([0, 20, 40, 60]);
    expect(summary.figures).toEqual([{ value: "$ 22.000", label: "Jubilación mínima desde enero", at: 0 }]);
  });
  it("saca el punto y la cifra con un número o un nombre que el video no dice", () => {
    const reply = raw();
    reply.points[1] = { text: "El ajuste es de 9,7 % para todos los jubilados del país.", at: "0:20" };
    reply.figures = [{ value: "$ 25.000", label: "Jubilación mínima desde enero", at: "0:00" }];
    const summary = accepted(reply);
    expect(summary.points).toHaveLength(3);
    expect(summary.figures).toEqual([]);
    reply.points[2] = { text: "El ministro Gabriel Oddone dijo que no hay trámite nuevo.", at: "0:40" };
    expect(acceptSummary(reply, input())).toEqual({ why: "2 puntos comprobados" });
  });
  it("una marca que no existe se pierde, no se inventa", () => {
    const reply = raw();
    reply.points[0]!.at = "0:13";
    expect(accepted(reply).points[0]!.at).toBeNull();
  });
  it("si la primera oración no pasa, abre el primer punto y no una frase colgada", () => {
    const summary = accepted(raw({ lead: "El presidente Lacalle la subió a $ 30.000. Nadie tiene que hacer un trámite nuevo para cobrarla." }));
    expect(summary.lead).toBe("La jubilación mínima llega a $ 22.000 en enero.");
    expect(summary.points).toHaveLength(3);
  });
  it("no le pone género a quien habla", () => {
    const reply = raw();
    reply.points[1] = { text: "La autora dice que el ajuste es de 8,5 % para todos.", at: "0:20" };
    expect(accepted(reply).points).toHaveLength(3);
    const page = { ...accepted(raw()), summaryVersion: 1 };
    expect(needsRewrite(page)).toBe(false);
    expect(needsRewrite({ ...page, lead: "Según el autor, sube en enero." })).toBe(true);
    expect(needsRewrite({ ...page, lead: "Según el autor, sube en enero.", summaryVersion: SUMMARY_VERSION })).toBe(false);
  });
  it("rechaza el título con un dato de más", () => {
    expect(acceptSummary(raw({ title: "La jubilación mínima sube a $ 31.000 en enero" }), input())).toHaveProperty("why");
    expect(acceptSummary({}, input())).toHaveProperty("why");
  });
});

describe("la dirección", () => {
  const slug = (search: string, taken: string[] = [], title = "Título de la página") => pageSlug({ search, title }, new Set(taken));
  it("es la frase de búsqueda, sin tildes y sin terminar en una palabra vacía", () => {
    expect(slug("¿Cuánto cobra un jubilado en Uruguay?")).toBe("cuanto-cobra-un-jubilado-en-uruguay");
    const long = slug("cómo se calcula el aguinaldo de un trabajador por hora de la construcción en uruguay");
    expect(long.length).toBeLessThanOrEqual(65);
    expect(long).not.toMatch(/-(de|la|en|un|el)$/);
  });
  it("no repite una ocupada ni pisa /videos/semana", () => {
    expect(slug("dólar hoy uruguay", ["dolar-hoy-uruguay"])).toBe("dolar-hoy-uruguay-2");
    expect(slug("", [], "Semana")).toBe("semana-2");
  });
  it("a Google va sólo lo uruguayo", () => {
    const summary = accepted(raw());
    expect(isIndexable(source(), summary)).toBe(true);
    expect(isIndexable(source({ channel: { key: "x", name: "X", handle: "@x", country: "AR" } }), summary)).toBe(false);
  });
});

describe("las preguntas", () => {
  it("junta videos cortos y deja solo al largo", () => {
    const sized = (length: number) => input({ text: "a".repeat(length) });
    expect(questionBatches([sized(1_000), sized(1_000), sized(QUESTION_MAX_CHARS), ...Array.from({ length: 6 }, () => sized(500))]).map(batch => batch.length)).toEqual([2, 1, 5, 1]);
    expect(summaryPrompt([input()])).toContain("### 1\nTítulo: Jubilaciones 2027 con María Pérez\nCanal: Canal Uno (UY)");
  });
  it("lee marcas con y sin hora", () => {
    expect([secondsOf("12:40"), secondsOf("[1:02:40]"), secondsOf("75:10"), secondsOf("hoy")]).toEqual([760, 3_760, 4_510, null]);
  });
});

describe("los subtítulos de YouTube", () => {
  const tracks = [{ baseUrl: "https://www.youtube.com/api/timedtext?v=1&fmt=srv3", languageCode: "es", kind: "asr" }, { baseUrl: "https://www.youtube.com/api/timedtext?v=2", languageCode: "es-419" }];
  const player = (captionTracks: unknown[], status = "OK") => ({ playabilityStatus: { status }, videoDetails: { lengthSeconds: "95" }, captions: { playerCaptionsTracklistRenderer: { captionTracks } } });
  const answering = (...replies: Array<[number, unknown]>): typeof fetch => (async () => { const [status, body] = replies.shift()!; return new Response(JSON.stringify(body), { status }); }) as never;
  it("prefiere los que escribió el autor y no sale de youtube.com", () => {
    expect(spanishTrack(tracks)!.baseUrl).toContain("v=2");
    expect(spanishTrack([{ baseUrl: "https://otro.com/x", languageCode: "es" }])).toBeNull();
  });
  it("pone una marca cada tantos segundos", () => {
    const cues = cuesFromJson3({ events: [{ tStartMs: 0, segs: [{ utf8: "hola " }, { utf8: "a todos" }] }, { tStartMs: 9_000, segs: [{ utf8: "\n" }] }, { tStartMs: 10_000, segs: [{ utf8: "hoy" }] }, { tStartMs: 65_000, segs: [{ utf8: "el dólar" }] }] });
    expect(markedText(cues, 20)).toBe("[0:00] hola a todos hoy\n[1:05] el dólar");
  });
  it("distingue lo que le pasa al video de lo que le pasa a esta máquina", async () => {
    const read = (...replies: Array<[number, unknown]>) => readYoutubeCaptions("abcdefghijk", answering(...replies));
    expect(await read([200, player(tracks)], [200, { events: [{ tStartMs: 0, segs: [{ utf8: "hola" }] }] }])).toMatchObject({ status: "ok", durationSec: 95 });
    expect((await read([200, player(tracks)], [429, {}])).status).toBe("blocked");
    expect((await read([200, player([], "LOGIN_REQUIRED")])).status).toBe("blocked");
    expect((await read([200, player([])])).status).toBe("none");
    expect((await read([500, {}])).status).toBe("failed");
  });
});
