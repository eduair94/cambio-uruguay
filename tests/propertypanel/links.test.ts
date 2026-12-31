import { describe, expect, it } from "vitest";
import { buildAgencies, type PanelAdvert } from "../../classes/propertypanel/agencies";
import type { GooglePlace } from "../../classes/propertypanel/business";
import { linkCandidates, linkPrompt, pendingPairs, provenBy, type AgencyLink, type LinkAnswer, type LinkSide } from "../../classes/propertypanel/links";
import { judgeLink, latestLinks, linkQuestions, REVIEWED_LINKS } from "../../classes/propertypanel/linkStore";

const agency = (id: string, name: string, adverts = 10, more: string[] = []) => ({ id, name, adverts, matched: 0, place: null, names: [name, ...more].map((one, i) => ({ node: i ? `${id}/${i}` : id, source: id.split(":")[0]!, name: one })) });
const nobody = { phone: new Map<string, Set<string>>(), site: new Map<string, Set<string>>() };
const pairsOf = (agencies: ReturnType<typeof agency>[], users = nobody, homes = new Map<string, Set<string>>()) => linkCandidates(agencies, users, homes).map(({ a, b, reasons }) => [a.id, b.id, reasons.join("+")].join(" "));

describe("which names are worth a question", () => {
  it("asks about names that say the same, or one inside the other", () => {
    expect(pairsOf([agency("in:1", "LOOP INMOBILIARIA"), agency("el:1", "LOOP INMOBILIARIA S.A.S")])).toEqual(["el:1 in:1 name"]);
    expect(pairsOf([agency("in:1", "Alejandra Meikle Negocios Inmobiliarios"), agency("me:1", "Meikle")])).toEqual(["in:1 me:1 name"]);
    expect(pairsOf([agency("in:1", "Brickell Inmobiliarios"), agency("el:1", "BRICKELLPROP")])).toEqual(["el:1 in:1 name"]);
    expect(pairsOf([agency("in:1", "S&G Negocios Inmobiliarios"), agency("ca:1", "Syg Negocios Inmobiliarios")])).toEqual(["ca:1 in:1 name"]);
  });

  it("does not ask about a surname many have, a word of the trade nor two offices of a brand", () => {
    expect(pairsOf(["Pereira Uno", "Pereira Dos", "Pereira Tres", "Pereira"].map((name, i) => agency(`in:${i}`, name)))).toEqual([]);
    expect(pairsOf([agency("in:1", "Broker Bienes Raices"), agency("in:2", "Zona Brokers")])).toEqual([]);
    expect(pairsOf([agency("in:1", "RE/MAX"), agency("el:1", "REMAX FOCUS"), agency("in:2", "Focus")])).toEqual([]);
    expect(pairsOf([agency("in:1", "ACSA"), agency("in:2", "Imperium")])).toEqual([]);
  });

  it("asks about different names with a phone in common, unless half the market has it", () => {
    const list = ["GRUPO CASEGO SAS", "Antonini Sánchez", "Uno", "Dos"].map((name, i) => agency(`in:${i}`, name));
    const phone = (...ids: string[]) => ({ ...nobody, phone: new Map([["59899111222", new Set(ids)]]) });
    expect(pairsOf(list, phone("in:0", "in:1"))).toEqual(["in:0 in:1 contact"]);
    expect(pairsOf(list, phone("in:0", "in:1", "in:2", "in:3"))).toEqual([]);
  });

  it("asks about different names only when nearly all the homes are the same", () => {
    const list = [agency("in:1", "Belvedere", 6), agency("el:1", "Chadarevian Alejandro", 40)];
    const homes = (n: number) => new Map(Array.from({ length: n }, (_, i) => [`h${i}`, new Set(["in:1", "el:1"])]));
    expect(pairsOf(list, nobody, homes(5))).toEqual(["el:1 in:1 homes"]);
    expect(pairsOf(list, nobody, homes(4))).toEqual([]);
  });

  it("asks once, and a doubt again after some months", () => {
    const pairs = linkCandidates([agency("in:1", "Loop", 9, ["Loop SAS"]), agency("el:1", "LOOP")], nobody, new Map());
    const link = (verdict: AgencyLink["verdict"], on: string): AgencyLink => ({ a: "el:1", b: "in:1/1", verdict, url: null, on });
    expect(pendingPairs(pairs, [], "2027-01-01")).toHaveLength(1);
    // Any name of each side answers for the agency.
    expect(pendingPairs(pairs, [link("different", "2026-12-31")], "2027-06-01")).toEqual([]);
    expect(pendingPairs(pairs, [link("unknown", "2026-12-31")], "2027-02-01")).toEqual([]);
    expect(pendingPairs(pairs, [link("unknown", "2026-12-31")], "2027-06-01")).toHaveLength(1);
  });
});

const place = (placeId: string, phone: string | null, website: string | null) => ({ placeId, name: placeId, address: "", phone, website }) as GooglePlace;
const side = (over: Partial<LinkSide> = {}): LinkSide => ({ names: ["Loop Inmobiliaria"], portals: ["infocasas"], adverts: 9, places: [], phones: [], domains: [], google: null, ...over });
const URL_ = "https://loop.com.uy/contacto";
const same = (over: Partial<LinkAnswer> = {}): LinkAnswer => ({ verdict: "same", reason: "", evidence: [{ url: URL_, quote: "Loop Inmobiliaria, Tel. 2600 0001" }], ...over });
const page = (text: string) => async () => text;

describe("what makes «the same agency» stand", () => {
  const own = side({ domains: ["loop.com.uy"] }), other = side({ names: ["LOOP INMOBILIARIA S.A.S"], phones: ["59826000001"] });
  const text = "Contacto. Loop Inmobiliaria, Tel. 2600 0001. Montevideo";

  it("the page is open, has the sentence and speaks of both", async () => {
    expect(await provenBy(same(), own, other, [URL_], page(text))).toBe(URL_);
  });

  it("falls with a page nobody opened, a sentence that is not there or a page that does not answer", async () => {
    expect(await provenBy(same(), own, other, [], page(text))).toBeNull();
    expect(await provenBy(same(), own, other, [URL_], page("Otra cosa de Loop, 2600 0001"))).toBeNull();
    expect(await provenBy(same(), own, other, [URL_], async () => null)).toBeNull();
    expect(await provenBy(same({ verdict: "different" }), own, other, [URL_], page(text))).toBeNull();
  });

  it("the name alone proves nothing: any namesake is on the page", async () => {
    expect(await provenBy(same(), side(), side({ names: ["LOOP S.A.S"] }), [URL_], page(text))).toBeNull();
  });

  it("does not join Meikle with Alejandra Meikle, whose website has both words", async () => {
    const meikle = side({ names: ["Meikle"], google: place("carrasco", "+598 2600 0001", "https://meiklebienesraices.com") });
    const alejandra = side({ names: ["Alejandra Meikle Negocios Inmobiliarios"], google: place("pinar", "+598 2600 0002", "https://meikle.com.uy") });
    const answer = same({ evidence: [{ url: "https://meikle.com.uy/", quote: "Alejandra Meikle Negocios Inmobiliarios" }] });
    expect(await provenBy(answer, meikle, alejandra, ["https://meikle.com.uy"], page("Alejandra Meikle Negocios Inmobiliarios, 2600 0002"))).toBeNull();
    expect(await provenBy(answer, meikle, alejandra, ["https://meikle.com.uy"], page("Alejandra Meikle Negocios Inmobiliarios, 2600 0002 y 2600 0001"))).not.toBeNull();
  });

  it("keeps as a doubt a «same» without proof, and nothing when nobody answered", async () => {
    const [pair] = linkCandidates([agency("in:1", "Loop"), agency("el:1", "LOOP")], nobody, new Map());
    const judge = (reply: { value: LinkAnswer; pages: string[] } | null) => judgeLink(pair!, own, other, 3, "2026-12-31", async () => reply, page(text));
    expect(await judge({ value: same(), pages: [URL_] })).toEqual({ a: "el:1", b: "in:1", verdict: "same", url: URL_, on: "2026-12-31" });
    expect(await judge({ value: same(), pages: [] })).toMatchObject({ verdict: "unknown", url: null });
    expect(await judge({ value: same({ verdict: "different" }), pages: [] })).toMatchObject({ verdict: "different" });
    expect(await judge(null)).toBeNull();
  });
});

it("gives each side what its adverts show, without the phones that asked out nor what was deduced", () => {
  const row = (agencyId: string, listingId: string, home: string, agencyBasis = "named") => ({ agencyId, agencyBasis, listingId, home, department: "Montevideo", neighborhood: "Pocitos" });
  const { pairs, sideOf, sharedHomes } = linkQuestions({
    agencies: [agency("in:1", "Loop"), agency("el:1", "LOOP")], businesses: [], optedOut: new Set(),
    adverts: [row("in:1", "a", "h1"), row("in:1", "b", "h2"), row("el:1", "c", "h1"), row("el:1", "d", "h2", "matched")],
    contacts: [{ listingId: "a", phone: "099 123 456" }, { listingId: "c", site: "info@loop.com.uy" }, { listingId: "d", phone: "099 999 999" }],
  });
  expect(pairs).toHaveLength(1);
  expect(sharedHomes("in:1", "el:1")).toBe(1);
  expect(sideOf("in:1")).toMatchObject({ phones: ["59899123456"], places: ["Pocitos, Montevideo (2)"] });
  expect(sideOf("el:1")).toMatchObject({ phones: [], domains: ["loop.com.uy"] });
  expect(linkPrompt(sideOf("in:1"), sideOf("el:1"), 1)).toContain("Viviendas que publican las dos: 1.");
});

describe("agencies with the names somebody looked into", () => {
  let next = 0;
  const advert = (source: string, sellerName: string): PanelAdvert => ({
    id: `${source}:${++next}`, source, operation: "rent", sellerName, agencyKey: null, owner: false, title: `Casa ${next}`,
    department: "Montevideo", neighborhood: "Pocitos", propertyType: "casa", bedrooms: 2, price: 30_000 + next, currency: "UYU",
  });
  const rows = [advert("elpais", "Loop"), advert("elpais", "Loop SAS"), advert("casasweb", "Loop Uruguay"), advert("elpais", "Otra")];
  const nodes = ["elpais:loop", "elpais:loop-sas", "casasweb:loop-uruguay"] as const;
  const names = (links: Parameters<typeof buildAgencies>[2]) => buildAgencies(rows, new Map(), links).agencies.map(({ names: own }) => own.length).sort();

  it("joins them, also two accounts of one portal", () => {
    expect(names([])).toEqual([1, 1, 1, 1]);
    expect(names([{ a: nodes[0], b: nodes[1], verdict: "same" }, { a: nodes[1], b: nodes[2], verdict: "same" }])).toEqual([1, 3]);
  });

  it("joins nothing by a doubt, a name that left, or through a third one", () => {
    expect(names([{ a: nodes[0], b: nodes[1], verdict: "unknown" }, { a: nodes[0], b: "elpais:no-esta", verdict: "same" }])).toEqual([1, 1, 1, 1]);
    const chain = [{ a: nodes[0], b: nodes[1], verdict: "same" as const }, { a: nodes[1], b: nodes[2], verdict: "same" as const }, { a: nodes[2], b: nodes[0], verdict: "different" as const }];
    expect(names(chain)).toEqual([1, 1, 2]);
  });
});

describe("the batch that was read before publishing", () => {
  it("has one answer per pair, and a page behind every «same»", () => {
    expect(latestLinks(REVIEWED_LINKS)).toHaveLength(REVIEWED_LINKS.length);
    for (const { a, b, verdict, url, on } of REVIEWED_LINKS) {
      expect(a < b).toBe(true);
      expect(verdict === "same", `${a} ~ ${b}`).toBe(url !== null);
      expect(on).toMatch(/^\d{4}-\d\d-\d\d$/);
    }
  });
});
