// Two names of one real-estate agency that neither its adverts nor Google Maps join: which pairs are
// worth a question, what the question says and what makes an answer stand.
//
// Pure. «LOOP INMOBILIARIA» and «LOOP INMOBILIARIA S.A.S» are one agency; «Meikle» (Meikle Bienes
// Raíces, Carrasco) and «Alejandra Meikle Negocios Inmobiliarios» (El Pinar) are two, each with its own
// website and phone. The names look the same from here, so Claude searches the web and answers with the
// page and the sentence that prove it. The code opens the page and looks for the sentence: without it
// there is no answer. A pair in doubt stays apart, because two agencies in one profile is worse than one
// agency in two. docs/app/PROPERTY_PANEL.md, «Una inmobiliaria con varios nombres».
import { plainWords } from "../incubadoras/verify";
import { agencyCore, businessCore, type Agency } from "./agencies";
import { digitsOf, FRANCHISE, ownDomain, type ContactUsers, type GooglePlace } from "./business";

export type LinkVerdict = "same" | "different" | "unknown";

export interface AgencyLink {
  /** A name of each agency on its portal (`AgencyName.node`), in alphabetical order. */
  a: string;
  b: string;
  verdict: LinkVerdict;
  /** The page that proves it, when it is the same one. */
  url: string | null;
  /** Without a page: the homes both publish, that prove it together with a name alike. */
  homes?: number;
  /** The day it was asked. */
  on: string;
}

export const LINK_POLICY = Object.freeze({
  /** A word that this many agencies or fewer have in their names tells one from another. */
  rareWord: 3,
  /** A phone or website of more agencies than this belongs to a portal or an office block. */
  contactUsers: 3,
  /** Homes in common that make a question of two names that do not look alike. */
  sharedHomes: 5,
  sharedHomesShare: 0.8,
  /** Homes in common that prove a «same» of Claude without a page, if the names are alike. */
  provenHomes: 3,
  /** Days an answer is checked again without asking, while the page it cites does not load. */
  recheckDays: 14,
  /** Days before asking again. A search that found nothing may find something later. */
  askAgainDays: { same: 365, different: 365, unknown: 120 },
});

type Names = Pick<Agency, "id" | "name" | "names" | "adverts">;
export interface LinkPair { a: Names; b: Names; reasons: ("name" | "contact" | "homes")[] }

export const linkKey = (a: string, b: string): string => [a, b].sort().join("\n");

const brandOf = (name: string): string | null => agencyCore(name).replace(/\bcentury 21\b/, "century21").split(" ").find(word => FRANCHISE.test(word)) ?? null;
/** Words of the trade that agencyCore keeps, because in a full name they do tell. Alone they say nothing: «Broker Bienes Raíces». */
const COMMON = /^(?:brokers?|desarrollos?|proyectos?|gestion|asociad[oa]s|soluciones|inmuebles|inmobiliari[ao]|inversiones|division|ltda|realtors?|sas|srl|casa|montevideo|mvd|del|los|las|uruguay)$/;
const wordsOf = (name: string): string[] => agencyCore(name).split(" ").filter(word => word.length >= 3 && !COMMON.test(word));
/** «S&G» and «SyG» are written the same way. */
const coresOf = (name: string): string[] => [...new Set([businessCore(name), businessCore(name.replace(/\s*&\s*/g, "y"))])];

/** Every pair of agencies that could be one, the ones with more adverts first. */
export function linkCandidates(agencies: readonly Names[], users: ContactUsers, homes: ReadonlyMap<string, ReadonlySet<string>>): LinkPair[] {
  const byId = new Map(agencies.map(agency => [agency.id, agency])), pairs = new Map<string, LinkPair>();
  const add = (a: string, b: string, reason: LinkPair["reasons"][number]): void => {
    const one = byId.get(a), other = byId.get(b);
    if (!one || !other || a === b) return;
    const key = linkKey(a, b), known = pairs.get(key);
    if (!known) pairs.set(key, { a: a < b ? one : other, b: a < b ? other : one, reasons: [reason] });
    else if (!known.reasons.includes(reason)) known.reasons.push(reason);
  };
  const group = <T>(entries: Iterable<readonly [T, string]>): Map<T, Set<string>> => {
    const found = new Map<T, Set<string>>();
    for (const [key, id] of entries) found.set(key, (found.get(key) ?? new Set()).add(id));
    return found;
  };
  const each = (ids: ReadonlySet<string>, reason: LinkPair["reasons"][number]): void => {
    const list = [...ids];
    list.forEach((id, i) => { for (const other of list.slice(i + 1)) add(id, other, reason); });
  };

  const named = agencies.flatMap(({ id, names }) => names.flatMap(({ name }) => coresOf(name).map(core => ({ id, core, words: wordsOf(name) }))));
  for (const [core, ids] of group(named.map(({ id, core }) => [core, id] as const))) if (core.length >= 3) each(ids, "name");
  // «Tu Dupla» in «Tu Dupla SAS»: all the words of one, one of them rare. «Brickell» in «Brickellprop»: written together.
  const writtenBy = group(named.flatMap(({ id, words }) => words.map(word => [word, id] as const)));
  for (const { id, core, words } of named) {
    const rare = words.filter(word => writtenBy.get(word)!.size <= LINK_POLICY.rareWord);
    for (const other of new Set(rare.flatMap(word => [...writtenBy.get(word)!]))) {
      if (named.some(row => row.id === other && words.every(word => row.words.includes(word)))) add(id, other, "name");
    }
    if (core.length >= 6 && words.length) for (const row of named) if (row.id !== id && row.words.some(word => word.length > core.length && word.includes(core))) add(id, row.id, "name");
  }
  for (const kind of [users.phone, users.site]) for (const ids of kind.values()) if (ids.size > 1 && ids.size <= LINK_POLICY.contactUsers) each(ids, "contact");
  const shared = new Map<string, number>();
  for (const ids of homes.values()) {
    const list = [...ids].sort();
    list.forEach((id, i) => { for (const other of list.slice(i + 1)) shared.set(`${id}\n${other}`, (shared.get(`${id}\n${other}`) ?? 0) + 1); });
  }
  for (const [pair, count] of shared) {
    const [a, b] = pair.split("\n") as [string, string];
    if (count >= LINK_POLICY.sharedHomes && count >= LINK_POLICY.sharedHomesShare * Math.min(byId.get(a)?.adverts ?? Infinity, byId.get(b)?.adverts ?? Infinity)) add(a, b, "homes");
  }

  // The offices of a brand are different agencies with the same name.
  const branded = ({ names }: Names): boolean => names.some(({ name }) => brandOf(name));
  return [...pairs.values()].filter(({ a, b }) => !(branded(a) || branded(b)))
    .sort((x, y) => Math.min(y.a.adverts, y.b.adverts) - Math.min(x.a.adverts, x.b.adverts) || linkKey(x.a.id, x.b.id).localeCompare(linkKey(y.a.id, y.b.id)));
}

/** The pairs nobody answered yet, or answered too long ago. */
export function pendingPairs(pairs: readonly LinkPair[], links: readonly AgencyLink[], today: string): LinkPair[] {
  const until = new Map<string, string>();
  for (const { a, b, verdict, on } of links) {
    const end = new Date(Date.parse(on) + LINK_POLICY.askAgainDays[verdict] * 86_400_000).toISOString().slice(0, 10), key = linkKey(a, b);
    if (end > (until.get(key) ?? "")) until.set(key, end);
  }
  return pairs.filter(({ a, b }) => !a.names.some(one => b.names.some(other => (until.get(linkKey(one.node, other.node)) ?? "") > today)));
}

/** What is known of each side, for the question and for reading the pages of the answer. */
export interface LinkSide {
  names: string[];
  portals: string[];
  adverts: number;
  /** «Pocitos, Montevideo (12)», most first. */
  places: string[];
  phones: string[];
  domains: string[];
  google: GooglePlace | null;
}

export interface LinkAnswer {
  verdict: LinkVerdict;
  reason: string;
  evidence: { url: string; quote: string }[];
}

export const LINK_SCHEMA = {
  type: "object", additionalProperties: false, required: ["verdict", "reason", "evidence"],
  properties: {
    verdict: { type: "string", enum: ["same", "different", "unknown"] },
    reason: { type: "string" },
    evidence: { type: "array", maxItems: 4, items: { type: "object", additionalProperties: false, required: ["url", "quote"], properties: { url: { type: "string" }, quote: { type: "string" } } } },
  },
} as const;

export const LINK_SYSTEM = `Decidís si dos nombres que publican viviendas en portales de Uruguay son la misma inmobiliaria. Buscás en internet y abrís las páginas antes de contestar.

Contestá "same" sólo si una página pública lo prueba: el sitio propio, su ficha en un portal o en una cámara, o sus redes, con el nombre de los dos o con el teléfono, la dirección o el sitio de los dos.
Contestá "different" si cada uno tiene su propio sitio, teléfono o dirección, o si son personas o empresas distintas que comparten un apellido.
Contestá "unknown" si no lo podés probar. Unir dos inmobiliarias distintas es peor que dejar una repetida: ante la duda, "unknown".
Compartir viviendas no prueba nada: las inmobiliarias publican las mismas propiedades. Dos oficinas de una franquicia son distintas.

En "evidence" va cada página que abriste y prueba la respuesta: la dirección exacta y una frase copiada tal cual de esa página, de 20 a 200 caracteres. En "reason", una frase.`;

const sideText = (side: LinkSide): string => [
  `Nombres: ${side.names.join(" · ")}`, `Portales: ${side.portals.join(", ")}. Avisos: ${side.adverts}. Zonas: ${side.places.join("; ") || "sin dato"}`,
  ...(side.phones.length ? [`Teléfonos en sus avisos: ${side.phones.slice(0, 6).map(phone => `+${phone}`).join(", ")}`] : []),
  ...(side.domains.length ? [`Sitio o correo en sus avisos: ${side.domains.join(", ")}`] : []),
  ...(side.google ? [`Google Maps: ${side.google.name}, ${side.google.address}. Tel. ${side.google.phone ?? "sin dato"}. ${side.google.website ?? "Sin sitio"}`] : []),
].join("\n");

export const linkPrompt = (a: LinkSide, b: LinkSide, sharedHomes: number): string =>
  `INMOBILIARIA A\n${sideText(a)}\n\nINMOBILIARIA B\n${sideText(b)}\n\nViviendas que publican las dos: ${sharedHomes}.\n\n¿Son la misma inmobiliaria?`;

const phonesIn = (text: string): Set<string> =>
  new Set((text.match(/\+?\d[\d\s().-]{6,16}\d/g) ?? []).map(digitsOf).filter(digits => /^598\d{8}$/.test(digits)));

/** Whether whole words of the page say the name, however they are split: «Tu Dupla», not «mas info titulos» for Foti. */
function writes(text: string, core: string): boolean {
  if (core.length < 4) return false;
  const words = text.split(" ");
  return words.some((_, from) => {
    let said = "";
    for (let i = from; i < words.length && said.length < core.length; i++) said += words[i];
    return said === core;
  });
}

/** What a page says of a side: something only that agency has, or just its name. */
function mentions(side: LinkSide, page: { url: string; words: string; phones: ReadonlySet<string> }): "own" | "name" | null {
  const phones = [...side.phones, digitsOf(side.google?.phone)].filter(Boolean), domains = [...side.domains, ownDomain(side.google?.website)].filter(Boolean);
  if (phones.some(phone => page.phones.has(phone)) || domains.includes(ownDomain(page.url))) return "own";
  return side.names.some(name => writes(page.words, businessCore(name))) ? "name" : null;
}

const hasOwn = (side: LinkSide): boolean => side.phones.length + side.domains.length > 0 || side.google !== null;

/** Whether a name of one is only a part of a name of the other, and none is the same. */
function isPartOf(one: LinkSide, other: LinkSide): boolean {
  const cores = one.names.map(businessCore), others = other.names.map(businessCore);
  return !cores.some(core => others.includes(core)) && cores.some(core => others.some(name => name.includes(core)));
}

export type ReadLinkPage = (url: string) => Promise<string | null>;
const MIN_QUOTE = 15;
const plainUrl = (url: string): string => url.replace(/[#?].*$/, "").replace(/\/$/, "");

/** `unread`: a cited page did not answer, so the lack of proof may be only today's. */
export interface LinkProof {
  url: string | null;
  unread: boolean;
}

/**
 * The page that proves the answer «same». The sentence has to be on the page and the page has to speak of
 * both: of each side that has a phone or a site of its own, by that, and of one of them at least. A name
 * proves nothing: «Meikle» is written on the website of Alejandra Meikle, and there are two «Nieto». So a
 * side without contacts whose name is a part of the other's («Haus», «Maro Haus») needs a home in common too.
 */
export async function provenBy(answer: LinkAnswer, a: LinkSide, b: LinkSide, seen: readonly string[], read: ReadLinkPage, sharedHomes = 0): Promise<LinkProof> {
  let unread = false;
  if (answer.verdict !== "same") return { url: null, unread };
  const opened = new Set(seen.map(plainUrl)), needsBoth = hasOwn(a) && hasOwn(b);
  if (!needsBoth && !sharedHomes && (hasOwn(a) ? isPartOf(b, a) : isPartOf(a, b))) return { url: null, unread };
  for (const { url, quote } of answer.evidence) {
    const sentence = plainWords(quote);
    if (sentence.length < MIN_QUOTE || !opened.has(plainUrl(url))) continue;
    const text = await read(url);
    if (!text) { unread = true; continue; }
    const page = { url, words: plainWords(text), phones: phonesIn(text) };
    if (!` ${page.words} `.includes(` ${sentence} `)) continue;
    const said = [mentions(a, page), mentions(b, page)];
    if (needsBoth ? said.every(kind => kind === "own") : said.every(Boolean) && said.includes("own")) return { url, unread: false };
  }
  return { url: null, unread };
}
