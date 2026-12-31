// One real-estate agency under the names it uses on each portal, and which adverts are the same one.
//
// Pure. Only InfoCasas gives an agency a key; the other portals give a name, and Mercado Libre only the
// name of an official store. Two names are one agency when they say the same without the words of the
// trade AND publish the same homes: a name alone joins strangers ("Foti", "Foti Carrasco"), and homes
// alone join partners who share a portfolio. Google Maps joins them too, when it takes both for the same
// business (business.ts), and so does a public page that names both (links.ts).
//
// What a Mercado Libre advert without a name inherits from its copy on another portal is a deduction.
// Measured 2026-12-30 with 2.811 adverts whose store is known: 991 of 1.092 answers right. It is
// labelled `matched` and never written as the advert's publisher. docs/app/PROPERTY_PANEL.md.
import { ML_SELLER_PLACEHOLDER } from "../rentals/mlDetail";
import { flatten } from "../rentals/normalize";

export interface PanelAdvert {
  id: string;
  source: string;
  operation: "rent" | "sale";
  sellerName: string;
  /** The portal's own key of the agency (only InfoCasas). */
  agencyKey: string | null;
  /** Published by its owner or a private person: of no agency. */
  owner: boolean;
  title: string;
  department: string;
  neighborhood: string;
  propertyType: string;
  bedrooms: number | null;
  price: number;
  currency: string;
}

export interface AgencyName {
  /** Stable while the portal keeps the name: what a follower stores. */
  node: string;
  source: string;
  name: string;
}

export interface Agency {
  /** The node of its first portal, in the order of `PORTALS`. It can change: look an agency up by any node. */
  id: string;
  name: string;
  names: AgencyName[];
  adverts: number;
  /** Of `adverts`, the ones deduced from a copy. */
  matched: number;
  /** Where most of its named adverts are: what tells two agencies of one name apart. */
  place: { department: string; neighborhood: string } | null;
}

export interface AgencyIndex {
  agencies: Agency[];
  of(advertId: string): { agencyId: string; basis: "named" | "matched" } | null;
  /** The same advert on the other portals. */
  copies(advertId: string): string[];
  /** Different names with many homes in common: partners, or one agency a person has to confirm. */
  review: { a: string; b: string; shared: number }[];
}

export const AGENCY_POLICY = Object.freeze({
  /** Homes two equal names must share: one can be a coincidence of a generic title. */
  sharedHomes: 2,
  reviewShared: 5,
  reviewShare: 0.3,
});

/** The portals where a name is a business's, best source of the name first. */
const PORTALS = ["infocasas", "elpais", "casasweb", "alquileresuy", "mercadolibre"];
const NOBODY = /^(?:|mercado ?libre|particular|infocasas|casasweb|sin dato|dueno directo|inmuebles el pais|el pais|test|prueba)$/;
const TRADE = /\b(?:inmobiliari[ao]s?|inm|propiedades|negocios|servicios|real estate|bienes raices|estudio|desarrolladora|group|grupo|uruguay|uy|s ?a|s ?r ?l|y)\b/g;

const plain = (text: string): string => flatten(text || "").replace(/[^a-z0-9]+/g, " ").trim();

export const agencyCore = (name: string): string =>
  plain(name).replace(/\bre max\b/g, "remax").replace(TRADE, " ").replace(/\s+/g, " ").trim();

/** What a name adds on Google or on a portal: more trade, its legal form, its city. Not a neighbourhood: «Foti Carrasco» is not «Foti». */
const ADDED = /\b(?:inmobiliari[ao]s?|inmuebles|inversiones|investments?|asoc|asociad[oa]s|administracion(?:es)?|ltda|sas|srl|sa|realty|properties|agencia|plataforma|oficina|sucursal|casa central|en|montevideo|punta del este|maldonado|piriapolis|canelones|ciudad de la costa|atlantida|colonia|salto|paysandu)\b/g;

/** A name without all that, in one word; the plain core when too little is left («La Casa»). */
export function businessCore(name: string): string {
  const core = agencyCore(name), short = core.replace(ADDED, "").replace(/ /g, "");
  return short.length >= 4 ? short : core.replace(/ /g, "");
}

/** The same advert on two portals: same home as far as a card tells, same price and same words. */
export function copyKey(advert: PanelAdvert): string | null {
  const zone = plain(advert.neighborhood), title = plain(advert.title);
  if (!zone || !title || advert.bedrooms === null || !(advert.price > 0)) return null;
  return [advert.operation, plain(advert.department), zone, advert.propertyType, advert.bedrooms, advert.currency, advert.price, title].join("|");
}

function nodeOf(advert: PanelAdvert): string | null {
  if (advert.owner || !PORTALS.includes(advert.source) || NOBODY.test(plain(advert.sellerName))) return null;
  if (advert.source === "infocasas") return advert.agencyKey;
  return `${advert.source}:${plain(advert.sellerName).replace(/ /g, "-")}`;
}

function push<T>(map: Map<string, T[]>, key: string, value: T): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

/** Two names somebody looked into: the same agency, or two (links.ts). */
export interface JudgedNames { a: string; b: string; verdict: "same" | "different" | "unknown" }

/** `places`: the business of Google Maps each name was linked to on the last run (businessStore.ts). */
export function buildAgencies(adverts: readonly PanelAdvert[], places: ReadonlyMap<string, string> = new Map(), links: readonly JudgedNames[] = []): AgencyIndex {
  const names = new Map<string, AgencyName & { adverts: number }>(), whereabouts = new Map<string, Map<string, number>>();
  const nodes = new Map<string, string>(), groups = new Map<string, PanelAdvert[]>(), keys = new Map<string, string>();
  for (const advert of adverts) {
    const node = nodeOf(advert), key = copyKey(advert);
    if (node) {
      nodes.set(advert.id, node);
      const known = names.get(node);
      if (known) known.adverts++;
      else names.set(node, { node, source: advert.source, name: advert.sellerName, adverts: 1 });
      const at = `${advert.department}\n${advert.neighborhood}`, seen = whereabouts.get(node) ?? new Map<string, number>();
      if (advert.department) whereabouts.set(node, seen.set(at, (seen.get(at) ?? 0) + 1));
    }
    if (key) {
      keys.set(advert.id, key);
      push(groups, key, advert);
    }
  }

  // How many homes each pair of names of two portals has in common.
  const shared = new Map<string, number>();
  for (const group of groups.values()) {
    const here = [...new Set(group.flatMap(advert => nodes.get(advert.id) ?? []))].sort();
    for (let i = 0; i < here.length; i++) {
      for (let j = i + 1; j < here.length; j++) {
        if (names.get(here[i]!)!.source === names.get(here[j]!)!.source) continue;
        const pair = `${here[i]}\n${here[j]}`;
        shared.set(pair, (shared.get(pair) ?? 0) + 1);
      }
    }
  }

  const members = new Map([...names.keys()].map(node => [node, [node]]));
  const join = (a: string, b: string): void => {
    const first = members.get(a)!, second = members.get(b)!;
    if (first === second) return;
    first.push(...second);
    for (const node of second) members.set(node, first);
  };
  const review: AgencyIndex["review"] = [];
  for (const [pair, count] of [...shared].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    const [a, b] = pair.split("\n") as [string, string];
    const one = names.get(a)!, other = names.get(b)!, core = agencyCore(one.name);
    if (core && core === agencyCore(other.name)) {
      const first = members.get(a)!, second = members.get(b)!;
      if (count < AGENCY_POLICY.sharedHomes || first === second) continue;
      // One name per portal: two accounts of a portal are two agencies until somebody says otherwise.
      const portals = [...first, ...second].map(node => names.get(node)!.source);
      if (new Set(portals).size < portals.length) continue;
      join(a, b);
    } else if (count >= AGENCY_POLICY.reviewShared && count >= AGENCY_POLICY.reviewShare * Math.min(one.adverts, other.adverts)) {
      review.push({ a, b, shared: count });
    }
  }
  // One business of Google Maps under the same name twice: also two accounts of one portal, or two
  // portals whose adverts are written differently.
  const byPlace = new Map<string, string>();
  for (const node of names.keys()) {
    const place = places.get(node), core = businessCore(names.get(node)!.name);
    if (!place || !core) continue;
    const key = `${place}|${core}`, known = byPlace.get(key);
    if (!known) byPlace.set(key, node);
    else join(known, node);
  }
  // Last, a public page that proves it. A chain of pairs never joins two that somebody told apart.
  const apart = new Set(links.flatMap(({ a, b, verdict }) => (verdict === "different" ? [`${a}\n${b}`, `${b}\n${a}`] : [])));
  for (const { a, b, verdict } of links) {
    const first = members.get(a), second = members.get(b);
    if (verdict !== "same" || !first || !second) continue;
    if (!first.some(one => second.some(other => apart.has(`${one}\n${other}`)))) join(a, b);
  }

  const placeOf = (group: readonly string[]): Agency["place"] => {
    const total = new Map<string, number>();
    for (const node of group) for (const [at, count] of whereabouts.get(node) ?? []) total.set(at, (total.get(at) ?? 0) + count);
    const [most] = [...total].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (!most) return null;
    const [department, neighborhood] = most[0].split("\n") as [string, string];
    return { department, neighborhood };
  };
  const agencies: Agency[] = [], byNode = new Map<string, Agency>();
  for (const group of new Set(members.values())) {
    const own = group.map(node => names.get(node)!).sort((a, b) => PORTALS.indexOf(a.source) - PORTALS.indexOf(b.source));
    const agency: Agency = {
      id: own[0]!.node, name: own[0]!.name, names: own.map(({ node, source, name }) => ({ node, source, name })),
      adverts: own.reduce((sum, name) => sum + name.adverts, 0), matched: 0, place: placeOf(group),
    };
    agencies.push(agency);
    for (const node of group) byNode.set(node, agency);
  }

  const matched = new Map<string, Agency>();
  for (const advert of adverts) {
    if (advert.source !== "mercadolibre" || advert.owner || advert.sellerName !== ML_SELLER_PLACEHOLDER) continue;
    const group = groups.get(keys.get(advert.id) ?? "") ?? [];
    // A store of Mercado Libre with the same advert counts against another name, but gives none by
    // itself: its own adverts all carry the badge, so this one is somebody else's.
    const candidates = group.flatMap(copy => { const own = byNode.get(nodes.get(copy.id) ?? ""); return own ? [{ own, store: copy.source === "mercadolibre" }] : []; });
    if (new Set(candidates.map(({ own }) => own)).size !== 1 || candidates.every(({ store }) => store)) continue;
    const agency = candidates[0]!.own;
    matched.set(advert.id, agency);
    agency.adverts++;
    agency.matched++;
  }

  agencies.sort((a, b) => b.adverts - a.adverts || a.id.localeCompare(b.id));
  return {
    agencies,
    of: id => {
      const named = byNode.get(nodes.get(id) ?? "");
      if (named) return { agencyId: named.id, basis: "named" };
      const deduced = matched.get(id);
      return deduced ? { agencyId: deduced.id, basis: "matched" } : null;
    },
    copies: id => {
      const group = groups.get(keys.get(id) ?? "") ?? [];
      const source = group.find(advert => advert.id === id)?.source;
      return group.filter(advert => advert.source !== source).map(advert => advert.id);
    },
    review,
  };
}
