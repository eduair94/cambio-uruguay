import { describe, expect, it } from "vitest";
import { buildCarDictionary } from "../../classes/autos/catalog/dictionary";
import type { RedditCommentRaw, RedditPostRaw } from "../../classes/reddit";
import { namedModel, REVIEW_BATCH, reviewPrompt, toOpinions } from "../../classes/carreviews/classify";
import { capCandidates, HARVEST_POLICY, ownerCandidates, personKey, pickThreads, type ReviewCandidate } from "../../classes/carreviews/harvest";
import { REVIEW_LIMITS, refreshCarReviews, reviewModels, type ReviewDeps } from "../../classes/carreviews/refresh";
import { buildReviewReports, countedVotes, reviewGrades, type CountedOpinion } from "../../classes/carreviews/score";
import type { ReviewStore } from "../../classes/carreviews/store";

const car = (brand: string, model: string, times: number) =>
  Array.from({ length: times }, () => ({ source: "mercadolibre" as const, brandId: brand, brand, modelId: `${brand}-${model}`, model }));
const dictionary = buildCarDictionary(
  [...car("Renault", "Kwid", 40), ...car("Chevrolet", "Onix", 60), ...car("Chevrolet", "Onix plus", 30), ...car("Peugeot", "208", 50), ...car("Fiat", "Uno", 30)],
  [],
);
const listed = [
  { slug: "peugeot-208", brand: "Peugeot", model: "208", listings: 50 },
  { slug: "renault-kwid", brand: "Renault", model: "Kwid", listings: 40 },
  { slug: "fiat-uno", brand: "Fiat", model: "Uno", listings: 30 },
  { slug: "renault-zoe", brand: "Renault", model: "Zoe", listings: 2 },
];
const model = (slug: string) => reviewModels(listed, dictionary).find(item => item.marketSlug === slug)!;

const post = (over: Partial<RedditPostRaw> = {}): RedditPostRaw => ({
  id: "p1", sub: "ArAutos", title: "¿Qué opinan del Kwid?", selftext: "", author: "quien-pregunta", score: 1, numComments: 10,
  permalink: "", createdUtc: 1_780_000_000, url: "", ...over,
});
const comment = (id: string, body: string, author = `persona-${id}`): RedditCommentRaw => ({ id, author, body, score: 1, createdUtc: 1_780_000_000, permalink: "" });
const candidates = (comments: RedditCommentRaw[], over: Partial<RedditPostRaw> = {}) =>
  ownerCandidates(post(over), comments, model("renault-kwid"), { country: "ar", secret: "s", known: new Set(), foundAt: "2026-12-26" });

describe("qué hilos y comentarios se leen", () => {
  it("sólo los hilos que nombran al modelo en el título", () => {
    const threads = pickThreads(
      [post(), post({ id: "p2", title: "Primer auto" }), post({ id: "p3", title: "Kwid o Mobi", numComments: 40 }), post({ id: "p4", title: "Kwid usado", numComments: 1 })],
      model("renault-kwid"), new Map(),
    );
    expect(threads.map(thread => thread.id)).toEqual(["p3", "p1"]);
  });

  it("un hilo ya leído vuelve sólo si creció", () => {
    const read = (comments: number) => pickThreads([post({ numComments: 30 })], model("renault-kwid"), new Map([["p1", comments]])).length;
    expect(read(25)).toBe(0);
    expect(read(12)).toBe(1);
  });

  it("«uno» y «208»: una palabra común pide la marca, un número no", () => {
    expect(pickThreads([post({ title: "Uno de los mejores consejos" })], model("fiat-uno"), new Map())).toHaveLength(0);
    expect(pickThreads([post({ title: "Fiat Uno 2015, ¿vale?" })], model("fiat-uno"), new Map())).toHaveLength(1);
    expect(pickThreads([post({ title: "¿Vale la pena el 208?" })], model("peugeot-208"), new Map())).toHaveLength(1);
  });

  it("pasa quien habla de su auto, en español o portugués; no el chiste, el bot ni lo borrado", () => {
    const rows = candidates([
      comment("a", "Tengo uno hace dos años y la verdad que cero problemas, gasta poco."),
      comment("b", "Tenho um 2020 e nunca me deu problema nenhum, muito econômico."),
      comment("c", "Es una lata de sardinas con ruedas, no lo compraría ni loco che."),
      comment("d", "Tengo que avisarte que tu publicación no cumple las reglas del foro.", "AutoModerator"),
      comment("e", "[deleted]"),
      comment("f", "Tengo uno"),
    ]);
    expect(rows.map(row => row.id)).toEqual(["t1_a", "t1_b"]);
  });

  it("no guarda el nombre: la misma persona da la misma huella", () => {
    const [row] = candidates([comment("a", "Tengo uno hace dos años y la verdad que cero problemas.", "Fulano")]);
    expect(JSON.stringify(row)).not.toMatch(/fulano/i);
    expect(row!.person).toBe(personKey("fulano", "s"));
    expect(personKey("fulano", "otro")).not.toBe(row!.person);
  });

  it("lo que citó de otro no cuenta como suyo", () => {
    expect(candidates([comment("a", "> Tengo uno hace dos años y cero problemas\n\nno te creo nada, andá a cantarle a Gardel ja ja")])).toHaveLength(0);
  });

  it("con muchos, primero los que nombran al modelo y los de acá", () => {
    const row = (id: string, text: string, country: ReviewCandidate["country"]): ReviewCandidate => ({
      id, postId: "p", sub: "s", country, person: id, title: "Kwid", text, marketSlug: "renault-kwid", at: "2026-01-01", foundAt: "2026-12-26",
    });
    const many = Array.from({ length: HARVEST_POLICY.maxPerModel }, (_, index) => row(`x${String(index).padStart(3, "0")}`, "tengo uno y anda", "br"));
    const kept = capCandidates([...many, row("uy", "tengo el Kwid y anda", "uy"), row("ar", "tengo el Kwid y anda bien", "ar")], model("renault-kwid"));
    expect(kept).toHaveLength(HARVEST_POLICY.maxPerModel);
    expect(kept.slice(0, 2).map(item => item.id)).toEqual(["uy", "ar"]);
  });
});

describe("de la respuesta a las opiniones", () => {
  const batch: ReviewCandidate[] = [
    { id: "t1_a", postId: "p1", sub: "ArAutos", country: "ar", person: "x", title: "¿Qué opinan del Kwid?", text: "Tengo uno y cero problemas.", marketSlug: "renault-kwid", at: "2026-01-01", foundAt: "2026-12-26" },
    { id: "t1_b", postId: "p1", sub: "ArAutos", country: "ar", person: "y", title: "¿Qué opinan del Kwid?", text: "Tuve un Onix. Lo vendí por la correa.", marketSlug: "renault-kwid", at: "2026-01-02", foundAt: "2026-12-26" },
  ];
  const opinion = (over: object) => ({ n: 1, model: "Renault Kwid", rating: 5, likes: ["confiabilidad"], dislikes: [], ...over });
  const read = (...rows: object[]) => toOpinions({ opinions: rows }, batch, dictionary);

  it("toma el modelo del título o del comentario", () => {
    expect(read(opinion({}), opinion({ n: 2, model: "Chevrolet Onix", rating: 2, likes: [], dislikes: ["motor"] }))).toMatchObject([
      { id: "t1_a|renault-kwid", rating: 5, person: "x", likes: ["confiabilidad"] },
      { id: "t1_b|chevrolet-onix", rating: 2, dislikes: ["motor"] },
    ]);
  });

  it("descarta un auto que nadie nombró, una nota imposible, un número que no existe y un tema inventado", () => {
    expect(read(opinion({ model: "Peugeot 208" }), opinion({ rating: 9 }), opinion({ n: 7 }), opinion({ model: "Tractor" }))).toEqual([]);
    expect(read(opinion({ likes: ["belleza", "motor"] }))![0]!.likes).toEqual(["motor"]);
  });

  it("un tema no puede ser elogio y queja a la vez", () => {
    expect(read(opinion({ likes: ["motor"], dislikes: ["motor", "caja"] }))![0]).toMatchObject({ likes: ["motor"], dislikes: ["caja"] });
  });

  it("una respuesta sin lista no es «sin opiniones»", () => {
    expect(toOpinions(null, batch, dictionary)).toBeNull();
    expect(toOpinions({ opinions: [] }, batch, dictionary)).toEqual([]);
  });

  it("Onix Plus no es Onix", () => {
    expect(namedModel("Chevrolet Onix Plus", dictionary)?.slug).toBe("onix-plus");
    expect(namedModel("Chevrolet Onix", dictionary)?.slug).toBe("onix");
  });

  it("la pregunta no lleva a quién escribió", () => {
    expect(reviewPrompt(batch)).not.toMatch(/person|"x"/);
  });
});

const say = (person: string, rating: number, over: Partial<CountedOpinion> = {}): CountedOpinion => ({
  marketSlug: "renault-kwid", person, rating, likes: [], dislikes: [], at: "2026-01-01T00:00:00Z", country: "ar", postId: "p1", ...over,
});
const names = new Map([["renault-kwid", { brand: "Renault", model: "Kwid" }], ["peugeot-208", { brand: "Peugeot", model: "208" }]]);
const reports = (forum: CountedOpinion[], votes: CountedOpinion[] = []) => buildReviewReports(forum, votes, names, new Map([["p1", { postId: "p1", sub: "ArAutos", title: "Kwid", url: "u" }]]), "ahora");

describe("el puntaje", () => {
  const eight = Array.from({ length: 8 }, (_, index) => say(`p${index}`, 5));

  it("con menos de ocho personas no hay puntaje, y el aviso no lleva nada", () => {
    const [report] = reports(eight.slice(1));
    expect(report).toMatchObject({ score: null, people: 7 });
    expect(reviewGrades([report!]).size).toBe(0);
  });

  it("se acerca a la media general cuando hay pocas", () => {
    const others = Array.from({ length: 24 }, (_, index) => say(`q${index}`, 3, { marketSlug: "peugeot-208" }));
    const kwid = reports([...eight, ...others]).find(report => report.marketSlug === "renault-kwid")!;
    expect(kwid.score).toBe(4.3);
    expect(kwid.histogram).toEqual([0, 0, 0, 0, 8]);
  });

  it("una persona cuenta una vez, con lo último que dijo", () => {
    const [report] = reports([...eight, say("p0", 1, { at: "2026-06-01T00:00:00Z" })]);
    expect(report).toMatchObject({ people: 8, histogram: [1, 0, 0, 0, 7] });
  });

  it("veinte votos en un día pesan como cinco", () => {
    const votes = Array.from({ length: 20 }, (_, index) => say(`v${index}`, 5, { country: undefined, postId: undefined, at: `2026-01-01T10:${10 + index}:00Z` }));
    expect(countedVotes(votes)).toHaveLength(5);
    expect(reports(eight, votes)[0]).toMatchObject({ people: 13, site: 5, countries: { ar: 8 } });
  });

  it("el día de un voto es el de Montevideo: a las 21 no empieza otro cupo", () => {
    const votes = Array.from({ length: 10 }, (_, index) => say(`v${index}`, 5, { country: undefined, at: index < 5 ? "2026-01-01T23:50:00Z" : "2026-01-02T00:10:00Z" }));
    expect(countedVotes(votes)).toHaveLength(5);
  });

  it("los votos solos no hacen una nota, y juntos pesan a lo sumo como los foros", () => {
    const votes = Array.from({ length: 40 }, (_, index) => say(`v${index}`, 5, { country: undefined, postId: undefined, at: `2026-01-${10 + Math.floor(index / 5)}T12:00:00Z` }));
    expect(reports([], votes)[0]).toMatchObject({ score: null, people: 40 });
    expect(reports(eight.slice(0, 3), votes)[0]).toMatchObject({ score: null, people: 43 });
    const critics = Array.from({ length: 8 }, (_, index) => say(`p${index}`, 1));
    // Sin el tope serían 40 cincos contra ocho unos: 4,3.
    expect(reports(critics, votes)[0]).toMatchObject({ score: 3.4, people: 48 });
  });

  it("nombra un tema si lo dijeron dos, y enlaza el hilo", () => {
    const [report] = reports([...eight, say("a", 4, { likes: ["consumo"], dislikes: ["motor"] }), say("b", 4, { likes: ["consumo"] })]);
    expect(report!.likes).toEqual([{ theme: "consumo", people: 2 }]);
    expect(report!.dislikes).toEqual([]);
    expect(report!.threads).toEqual([{ title: "Kwid", sub: "ArAutos", url: "u", people: 10 }]);
  });

  it("un modelo que ya no se publica no tiene informe", () => {
    expect(reports([say("a", 5, { marketSlug: "lada-niva" })])).toEqual([]);
  });
});

describe("una corrida", () => {
  function setup(over: Partial<ReviewDeps> = {}, stored: Partial<ReviewStore> = {}) {
    const kept: { harvests: string[]; due: string[]; pending: ReviewCandidate[]; batches: number[]; worked: boolean[] } = { harvests: [], due: [], pending: [], batches: [], worked: [] };
    const store: ReviewStore = {
      ensureIndexes: async () => undefined,
      listedModels: async () => listed,
      dueAt: async () => new Map(),
      knownThreads: async () => new Map(),
      knownCandidates: async () => new Set(),
      saveHarvest: async (one, _rank, rows, _threads, dueAt) => { kept.harvests.push(one.marketSlug); kept.due.push(dueAt.slice(0, 10)); kept.pending.push(...rows); },
      pending: async limit => kept.pending.slice(0, limit),
      saveBatch: async batch => { kept.batches.push(batch.length); kept.pending.splice(0, batch.length); },
      postpone: async batch => { kept.pending.push(...kept.pending.splice(0, batch.length)); },
      expirePending: async () => 0,
      takeQuestion: async () => true,
      loadForScore: async () => ({ forum: [], votes: [], threads: new Map() }),
      publish: async (rows, _at, worked) => { kept.worked.push(worked); return { written: rows.length, removed: 0 }; },
      ...stored,
    };
    const deps: ReviewDeps = {
      search: async sub => (sub === "ArAutos" ? [post()] : []),
      comments: async () => Array.from({ length: 60 }, (_, index) => comment(String(index), `Tengo uno hace ${index + 1} años y la verdad que cero problemas.`)),
      ask: async () => ({ opinions: [] }),
      store, now: () => new Date("2026-12-26T12:00:00Z"), log: () => undefined, ...over,
    };
    return { kept, run: (limits = {}) => refreshCarReviews(deps, dictionary, { secret: "s", limits: { ...REVIEW_LIMITS, ...limits } }) };
  }

  it("empieza por los modelos con más avisos y saltea los que casi no tienen", async () => {
    const { kept, run } = setup();
    // El hilo sólo nombra al Kwid: los otros dos se leyeron igual y no trajeron nada.
    expect(await run()).toMatchObject({ models: 3, threads: 1, candidates: 60, questions: 2, classified: 60 });
    expect(kept.harvests).toEqual(["peugeot-208", "renault-kwid", "fiat-uno"]);
    expect(kept.batches).toEqual([REVIEW_BATCH, 10]);
  });

  it("si nadie contesta, los comentarios esperan y deja de preguntar a la segunda", async () => {
    const { kept, run } = setup({ ask: async () => null });
    expect(await run()).toMatchObject({ questions: 2, classified: 0 });
    expect(kept.pending).toHaveLength(60);
    // Los puntajes se rehacen igual, pero la corrida no cuenta como trabajo hecho para el vigía.
    expect(kept.worked).toEqual([false]);
  });

  it("una tanda que falla va al final: la segunda pregunta es otra", async () => {
    const asked: string[] = [];
    const { kept, run } = setup({ ask: async ({ prompt }) => { asked.push(prompt); return asked.length === 1 ? null : { opinions: [] }; } });
    expect(await run()).toMatchObject({ questions: 3, classified: 60 });
    expect(asked[1]).not.toBe(asked[0]);
    expect(kept.worked).toEqual([true]);
  });

  it("respeta el tope del día", async () => {
    expect(await setup({}, { takeQuestion: async () => false }).run()).toMatchObject({ questions: 0 });
  });

  it("Reddit caído no marca modelos como leídos", async () => {
    const { kept, run } = setup({ search: async () => null });
    expect(await run()).toMatchObject({ redditDown: true, models: 0 });
    expect(kept.harvests).toEqual([]);
    expect(kept.worked).toEqual([false]);
  });

  it("tres modelos sin un solo hilo no son Reddit caído: quedan leídos y la cola avanza", async () => {
    const { kept, run } = setup({ search: async () => [] });
    expect(await run()).toMatchObject({ redditDown: false, models: 3, threads: 0, silentSubs: [] });
    expect(kept.due).toEqual(["2027-01-10", "2027-01-10", "2027-01-10"]);
  });

  it("si una comunidad no contesta nunca, la cola avanza igual, el modelo vuelve antes y la corrida lo dice", async () => {
    const { kept, run } = setup({ search: async sub => (sub === "ArAutos" ? [post()] : sub === "carros" ? null : []) });
    expect(await run()).toMatchObject({ models: 3, candidates: 60, redditDown: false, silentSubs: ["carros"] });
    expect(kept.due).toEqual(["2026-12-28", "2026-12-28", "2026-12-28"]);
  });

  it("borra lo que esperó más de un mes", async () => {
    const before: string[] = [];
    await setup({}, { expirePending: async at => { before.push(at); return 1; } }).run();
    expect(before).toEqual(["2026-11-26T12:00:00.000Z"]);
  });

  it("no vuelve sobre un modelo leído hace poco, y se detiene antes de pasarse de pedidos", async () => {
    const recent = new Map(listed.map(row => [row.slug, "2027-01-04T00:00:00.000Z"]));
    expect(await setup({}, { dueAt: async () => recent }).run()).toMatchObject({ models: 0, redditDown: false });
    expect(await setup().run({ redditCalls: 35 })).toMatchObject({ models: 2 });
  });
});
