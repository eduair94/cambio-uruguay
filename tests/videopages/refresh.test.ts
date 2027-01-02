import { describe, expect, it } from "vitest";
import { refreshVideoPages, VIDEO_PAGES_LIMITS, type VideoPagesDeps } from "../../classes/videopages/refresh";
import type { VideoPage, VideoSource, VideoWeekly } from "../../classes/videopages/types";
import { acceptWeekly, closedWeeks, weekLabel, weekOf, weekSlug } from "../../classes/videopages/weekly";

const NOW = new Date("2027-01-05T15:00:00Z");
const source = (id: string, more: Partial<VideoSource> = {}): VideoSource => ({
  ref: `yt-${id}`, platform: "youtube", videoId: id, title: `El dólar en diciembre ${id}`, description: "", url: `https://y/${id}`, embedUrl: "", thumbnail: "t", publishedAt: "2026-12-30T12:00:00Z", views: 100,
  channel: { key: "c", name: "Canal Uno", handle: "@uno", country: "UY" }, topics: ["dolar"], section: null, relatedPage: null, ...more,
});
const TEXT = `[0:00] ${"el dólar cerró el año en baja y los importadores pagan menos por lo que traen de afuera ".repeat(6)}`;
const POINTS = ["El dólar terminó el año en baja, según el canal.", "Los importadores pagan menos por sus compras de afuera.", "La baja alcanza a lo que se trae del exterior."].map(text => ({ text, at: "0:00" }));
const summaries = (prompt: string) => ({ videos: Array.from({ length: prompt.split("### ").length - 1 }, (_, index) => ({ n: index + 1, title: "El dólar terminó el año en baja", search: "por qué baja el dólar en uruguay", kind: "noticia", lead: "El dólar terminó el año en baja y traer cosas de afuera cuesta menos.", points: POINTS, figures: [] })) });
const WEEK_REPLY = {
  title: "El dólar en baja y lo que se importa", lead: "El dólar terminó el año en baja. Varios videos cuentan qué pasa con lo que se trae de afuera.",
  themes: [{ heading: "El dólar terminó en baja", text: "El canal cuenta que el dólar terminó el año en baja y que los importadores pagan menos.", videos: [1, 2] }, { heading: "Lo importado cuesta menos", text: "La baja alcanza a lo que se trae del exterior, según el mismo canal uruguayo.", videos: [3] }],
};

function setup(sources: VideoSource[], more: Partial<VideoPagesDeps> = {}, texts = new Map(sources.map(row => [row.ref, TEXT]))) {
  const pages: VideoPage[] = [], weeks: VideoWeekly[] = [], failures: string[] = [], questions: string[] = [];
  const tries = new Map<string, { tries: number; lastAt: Date }>();
  const deps: VideoPagesDeps = {
    store: {
      sources: async () => sources,
      pages: async () => pages.map(page => ({ ...page })),
      transcripts: async refs => new Map(refs.flatMap(ref => (texts.has(ref) ? [[ref, { text: texts.get(ref)!, durationSec: 90 }] as const] : []))),
      failedTries: async () => failures.reduce((count, ref) => count.set(ref, (count.get(ref) ?? 0) + 1), new Map<string, number>()),
      countFailure: async ref => void failures.push(ref),
      addPage: async page => void pages.push(page),
      updatePage: async (ref, fields) => void Object.assign(pages.find(page => page.ref === ref)!, fields),
      weeks: async () => weeks.map(week => week.week),
      addWeek: async week => void weeks.push(week),
      weekTries: async () => new Map(tries),
      countWeekFailure: async (week, at) => void tries.set(week, { tries: (tries.get(week)?.tries ?? 0) + 1, lastAt: at }),
    },
    ask: async ({ system, prompt }) => {
      questions.push(prompt);
      return system.includes("resumen semanal") ? WEEK_REPLY : summaries(prompt);
    },
    stillThere: async () => true,
    now: () => NOW,
    log: () => undefined,
    ...more,
  };
  return { deps, pages, weeks, failures, questions };
}

describe("currency-video-pages", () => {
  it("arma una página por video, con direcciones distintas, y la semana cerrada", async () => {
    const { deps, pages, weeks, questions } = setup(["a", "b", "c", "d", "e"].map(id => source(id)));
    const summary = await refreshVideoPages(deps);
    expect(summary).toMatchObject({ added: 5, questions: 1, weeks: ["2026-12-28"] });
    expect(pages.map(page => page.slug)).toEqual(["por-que-baja-el-dolar-en-uruguay", ...[2, 3, 4, 5].map(n => `por-que-baja-el-dolar-en-uruguay-${n}`)]);
    expect(pages[0]).toMatchObject({ videoTitle: "El dólar en diciembre a", indexable: true, goneAt: null, durationSec: 90 });
    expect(weeks[0]).toMatchObject({ slug: "del-28-de-diciembre-al-3-de-enero-de-2027", videos: pages.map(page => page.slug) });
    await refreshVideoPages(deps);
    expect(questions).toHaveLength(2);
  });
  it("rehace el resumen que le ponía género a quien habla, sin cambiar la dirección", async () => {
    const { deps, pages } = setup([source("a")]);
    await refreshVideoPages(deps);
    Object.assign(pages[0]!, { slug: "la-de-antes", lead: "La autora cuenta que el dólar bajó.", summaryVersion: 1 });
    expect(await refreshVideoPages(deps)).toMatchObject({ rewritten: 1, added: 0, waiting: 0 });
    expect(pages).toHaveLength(1);
    expect(pages[0]).toMatchObject({ slug: "la-de-antes", lead: "El dólar terminó el año en baja y traer cosas de afuera cuesta menos.", summaryVersion: 2 });
    expect(await refreshVideoPages(deps)).toMatchObject({ rewritten: 0, questions: 0 });
  });
  it("sin texto no pregunta, y sin respuesta no cuenta una falla del video", async () => {
    const { deps, questions } = setup([source("a")], {}, new Map());
    await refreshVideoPages(deps);
    expect(questions).toHaveLength(0);
    const silent = setup([source("a")], { ask: async () => null });
    expect(await refreshVideoPages(silent.deps)).toMatchObject({ unanswered: 1, added: 0, waiting: 1 });
    expect(silent.failures).toEqual([]);
  });
  it("deja de preguntar por un video que tres veces no dio un resumen", async () => {
    const { deps, failures } = setup([source("a")], { ask: async () => ({ videos: [] }) });
    for (let run = 0; run < 5; run++) await refreshVideoPages(deps);
    expect(failures).toHaveLength(3);
  });
  it("respeta el tope de preguntas y atiende primero lo uruguayo", async () => {
    const foreign = Array.from({ length: 30 }, (_, index) => source(`f${index}`, { channel: { key: "x", name: "X", handle: "@x", country: "AR" }, publishedAt: "2027-01-04T12:00:00Z" }));
    const { deps, pages, questions } = setup([...foreign, source("uy")]);
    await refreshVideoPages(deps);
    expect(questions).toHaveLength(VIDEO_PAGES_LIMITS.questions);
    expect(pages[0]!.videoId).toBe("uy");
    expect(pages[1]!.indexable).toBe(false);
  });
  it("esconde el video borrado a la segunda respuesta de otro día, y una plataforma que no contesta no borra nada", async () => {
    for (const [answer, gone] of [[false, true], [null, false]] as const) {
      let now = NOW;
      const { deps, pages } = setup([source("a")], { stillThere: async () => answer, now: () => now });
      await refreshVideoPages(deps);
      pages[0]!.checkedAt = new Date("2026-12-01T00:00:00Z");
      await refreshVideoPages(deps);
      await refreshVideoPages(deps);
      expect(pages[0]!.goneAt).toBeNull();
      now = new Date(NOW.getTime() + 86_400_000);
      await refreshVideoPages(deps);
      expect(pages[0]!.goneAt !== null).toBe(gone);
    }
  });
  it("si de golpe casi ninguno está, no saca ninguno", async () => {
    let now = NOW;
    const { deps, pages } = setup(Array.from({ length: 8 }, (_, index) => source(`v${index}`)), { stillThere: async () => false, now: () => now });
    await refreshVideoPages(deps);
    for (let day = 8; day < 12; day++) {
      now = new Date(NOW.getTime() + day * 86_400_000);
      await refreshVideoPages(deps);
    }
    expect(pages.filter(page => page.goneAt)).toHaveLength(0);
  });
  it("recién arrancado espera los textos que faltan antes de escribir una semana vieja", async () => {
    let now = new Date("2027-01-12T15:00:00Z");
    const sources = Array.from({ length: 20 }, (_, index) => source(`v${index}`));
    const texts = new Map(sources.slice(0, 5).map(row => [row.ref, TEXT]));
    const { deps, weeks } = setup(sources, { now: () => now }, texts);
    await refreshVideoPages(deps);
    expect(weeks).toHaveLength(0);
    for (const row of sources) texts.set(row.ref, TEXT);
    for (let run = 0; run < 3; run++) await refreshVideoPages(deps);
    expect(weeks[0]!.videos).toHaveLength(20);
    const partial = setup(sources, { now: () => now }, new Map(sources.slice(0, 5).map(row => [row.ref, TEXT])));
    await refreshVideoPages(partial.deps);
    now = new Date(now.getTime() + 8 * 86_400_000);
    await refreshVideoPages(partial.deps);
    expect(partial.weeks[0]!.videos).toHaveLength(5);
  });
  it("una semana rechazada se pregunta una vez por día, tres veces", async () => {
    let now = NOW;
    const weekly: string[] = [];
    const { deps } = setup(["a", "b", "c", "d", "e"].map(id => source(id)), { now: () => now, ask: async ({ system, prompt }) => (system.includes("resumen semanal") ? (weekly.push(prompt), { title: "" }) : summaries(prompt)) });
    for (let run = 0; run < 48; run++) {
      await refreshVideoPages(deps);
      now = new Date(now.getTime() + 3 * 3_600_000);
    }
    expect(weekly).toHaveLength(3);
  });
  it("actualiza las vistas sin tocar el resumen ni la dirección", async () => {
    const row = source("a");
    const { deps, pages } = setup([row]);
    await refreshVideoPages(deps);
    row.views = 900;
    await refreshVideoPages(deps);
    expect(pages[0]).toMatchObject({ views: 900, slug: "por-que-baja-el-dolar-en-uruguay" });
  });
});

describe("la semana", () => {
  it("va de lunes a domingo en hora de Montevideo", () => {
    expect(weekOf(new Date("2027-01-04T02:59:00Z"))).toBe("2026-12-28");
    expect(weekOf(new Date("2027-01-04T03:00:00Z"))).toBe("2027-01-04");
    expect(closedWeeks(NOW, 2)).toEqual(["2026-12-28", "2026-12-21"]);
    expect(weekLabel("2026-12-21")).toBe("21 al 27 de diciembre de 2026");
    expect(weekSlug("2026-12-21")).toBe("del-21-al-27-de-diciembre-de-2026");
  });
  it("saca el tema que dice algo que sus videos no dicen, y con uno solo no hay semana", async () => {
    const { deps, pages } = setup(["a", "b", "c", "d", "e"].map(id => source(id)));
    await refreshVideoPages(deps);
    const broken = { ...WEEK_REPLY, themes: [WEEK_REPLY.themes[0], { ...WEEK_REPLY.themes[1], text: "La baja llega a 45 % en lo que se trae del exterior, según el mismo canal." }] };
    expect(acceptWeekly(broken, pages, "2026-12-28", NOW)).toBeNull();
    expect(acceptWeekly(WEEK_REPLY, pages, "2026-12-28", NOW)!.themes).toHaveLength(2);
  });
});
