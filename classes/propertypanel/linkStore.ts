// Reads what tells two agencies apart, asks Claude about the pairs in doubt and keeps each answer.
//
// The first batch was read by a person before it was published (reviewedLinks.json, written by
// `npm run panel_agency_links`). Later the job asks about the new pairs only, a few a day, and keeps them
// in the APP DB. No phone of an advert is stored here: the question carries them, the answer does not.
import { appConnection } from "../appdb";
import { phoneHash } from "../negocios/whatsapp";
import type { Agency } from "./agencies";
import { contactUsers } from "./business";
import type { StoredBusiness } from "./businessStore";
import { LINK_POLICY, linkCandidates, linkKey, linkPrompt, provenBy, type AgencyLink, type LinkAnswer, type LinkPair, type LinkSide, type ReadLinkPage } from "./links";
import reviewed from "./reviewedLinks.json";

export const PANEL_AGENCY_LINKS = "propertypanelagencylinks";
export const REVIEWED_LINKS = reviewed as AgencyLink[];

/** PURE. One answer per pair, the latest. */
export function latestLinks(links: readonly AgencyLink[]): AgencyLink[] {
  const byPair = new Map<string, AgencyLink>();
  for (const link of [...links].sort((x, y) => x.on.localeCompare(y.on))) byPair.set(linkKey(link.a, link.b), link);
  return [...byPair.values()];
}

export async function loadAgencyLinks(): Promise<AgencyLink[]> {
  const stored = await appConnection().db!.collection(PANEL_AGENCY_LINKS).find({}, { projection: { _id: 0 }, maxTimeMS: 30_000 }).toArray();
  return latestLinks([...REVIEWED_LINKS, ...(stored as unknown as AgencyLink[])]);
}

export async function saveAgencyLink(link: AgencyLink): Promise<void> {
  const collection = appConnection().db!.collection(PANEL_AGENCY_LINKS);
  await collection.createIndex({ a: 1, b: 1 }, { unique: true });
  await collection.replaceOne({ a: link.a, b: link.b }, { ...link }, { upsert: true });
}

export interface LinkMarket {
  agencies: readonly Agency[];
  adverts: readonly { agencyId: string | null; agencyBasis: string | null; department: string; neighborhood: string; listingId: string; home: string }[];
  contacts: readonly { listingId: string; phone?: string | null; site?: string | null }[];
  businesses: readonly StoredBusiness[];
  /** Hashes of the phones that asked not to be used. */
  optedOut: ReadonlySet<string>;
}

/** PURE. The pairs worth a question, and all that is known of each side. */
export function linkQuestions({ agencies, adverts, contacts, businesses, optedOut }: LinkMarket): { pairs: LinkPair[]; sideOf: (id: string) => LinkSide; sharedHomes: (a: string, b: string) => number } {
  const { users } = contactUsers(adverts, contacts.filter(({ phone }) => !phone || !optedOut.has(phoneHash(phone))));
  const homes = new Map<string, Set<string>>(), homesOf = new Map<string, Set<string>>(), places = new Map<string, Map<string, number>>();
  const put = (map: Map<string, Set<string>>, key: string, value: string): void => { map.set(key, (map.get(key) ?? new Set()).add(value)); };
  for (const { agencyId, agencyBasis, department, neighborhood, home } of adverts) {
    if (!agencyId || agencyBasis !== "named") continue;
    put(homes, home, agencyId);
    put(homesOf, agencyId, home);
    const place = [neighborhood, department].filter(Boolean).join(", "), counts = places.get(agencyId) ?? new Map<string, number>();
    counts.set(place, (counts.get(place) ?? 0) + 1);
    places.set(agencyId, counts);
  }
  const google = new Map(businesses.flatMap(({ nodes, business }) => (business ? nodes.map(node => [node, business.main] as const) : [])));
  const byId = new Map(agencies.map(agency => [agency.id, agency]));
  const used = (kind: "phone" | "site", id: string): string[] => [...users[kind]].flatMap(([value, ids]) => (ids.has(id) && ids.size <= LINK_POLICY.contactUsers ? [value] : []));
  const sides = new Map<string, LinkSide>();
  const sideOf = (id: string): LinkSide => {
    const known = sides.get(id);
    if (known) return known;
    const { names, adverts: count } = byId.get(id)!;
    const side: LinkSide = {
      names: [...new Set(names.map(({ name }) => name))], portals: [...new Set(names.map(({ source }) => source))], adverts: count,
      places: [...(places.get(id) ?? [])].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([place, n]) => `${place} (${n})`),
      phones: used("phone", id), domains: used("site", id), google: names.map(({ node }) => google.get(node)).find(Boolean) ?? null,
    };
    sides.set(id, side);
    return side;
  };
  return {
    pairs: linkCandidates(agencies, users, homes), sideOf,
    sharedHomes: (a, b) => [...(homesOf.get(a) ?? [])].filter(home => homesOf.get(b)?.has(home)).length,
  };
}

export type AskLink = (prompt: string) => Promise<{ value: LinkAnswer; pages: string[] } | null>;

/** The verdict on one pair. Null when nobody answered: nothing is known and it is asked again. */
export async function judgeLink(pair: LinkPair, a: LinkSide, b: LinkSide, sharedHomes: number, today: string, ask: AskLink, read: ReadLinkPage): Promise<AgencyLink | null> {
  const reply = await ask(linkPrompt(a, b, sharedHomes));
  if (!reply) return null;
  const url = await provenBy(reply.value, a, b, reply.pages, read);
  // «Same» without a page that proves it is a doubt, and a doubt joins nobody.
  const verdict = reply.value.verdict === "same" && !url ? "unknown" : reply.value.verdict;
  const [first, second] = [pair.a.id, pair.b.id].sort() as [string, string];
  return { a: first, b: second, verdict, url, on: today };
}
