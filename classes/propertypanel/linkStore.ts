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

/** PURE. One answer per pair, the latest; of two from one day, the one that comes last. */
export function latestLinks(links: readonly AgencyLink[]): AgencyLink[] {
  const byPair = new Map<string, AgencyLink>();
  for (const link of [...links].sort((x, y) => x.on.localeCompare(y.on))) byPair.set(linkKey(link.a, link.b), link);
  return [...byPair.values()];
}

/** PURE. What a person settled the day the job left it in doubt stands. */
export const withReviewed = (stored: readonly AgencyLink[], settled: readonly AgencyLink[] = REVIEWED_LINKS): AgencyLink[] => latestLinks([...stored, ...settled]);

export async function loadAgencyLinks(): Promise<AgencyLink[]> {
  const stored = await appConnection().db!.collection(PANEL_AGENCY_LINKS).find({}, { projection: { _id: 0 }, maxTimeMS: 30_000 }).toArray();
  return withReviewed(stored as unknown as AgencyLink[]);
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

/** What Claude said, as it came. `on`: the day, when it is kept to be checked again. */
export interface LinkReply {
  value: LinkAnswer;
  pages: string[];
  on?: string;
}
export type AskLink = (prompt: string, key: { a: string; b: string }) => Promise<LinkReply | null>;

const PANEL_AGENCY_ANSWERS = "propertypanelagencyanswers";
const daysBetween = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** `ask`, keeping each answer the moment it arrives: a cut, or a cited page that is down, does not ask again. */
export const keepingAnswers = (ask: AskLink, today: string): AskLink => async (prompt, key) => {
  const collection = appConnection().db!.collection(PANEL_AGENCY_ANSWERS);
  await collection.createIndex({ a: 1, b: 1 }, { unique: true });
  const kept = await collection.findOne(key, { projection: { _id: 0, value: 1, pages: 1, on: 1 } }) as unknown as Required<LinkReply> | null;
  if (kept && daysBetween(kept.on, today) <= LINK_POLICY.recheckDays) return kept;
  const reply = await ask(prompt, key);
  if (reply) await collection.replaceOne(key, { ...key, value: reply.value, pages: reply.pages, on: today }, { upsert: true });
  return reply && { ...reply, on: today };
};

/**
 * The verdict on one pair. Null when nobody answered, or when the page that would prove it did not load
 * and the answer is kept: nothing is known yet and it is looked at again.
 */
export async function judgeLink(pair: LinkPair, a: LinkSide, b: LinkSide, sharedHomes: number, today: string, ask: AskLink, read: ReadLinkPage): Promise<AgencyLink | null> {
  const [first, second] = [pair.a.id, pair.b.id].sort() as [string, string];
  const reply = await ask(linkPrompt(a, b, sharedHomes), { a: first, b: second });
  if (!reply) return null;
  const link = { a: first, b: second, url: null, on: today }, said = reply.value.verdict;
  if (said !== "same") return { ...link, verdict: said };
  const { url, unread } = await provenBy(reply.value, a, b, reply.pages, read, sharedHomes);
  if (url) return { ...link, verdict: said, url };
  // Without a page, our own data can still prove it: a name alike and several homes that both publish.
  if (pair.reasons.includes("name") && sharedHomes >= LINK_POLICY.provenHomes) return { ...link, verdict: said, homes: sharedHomes };
  if (unread && reply.on && daysBetween(reply.on, today) < LINK_POLICY.recheckDays) return null;
  // A doubt joins nobody.
  return { ...link, verdict: "unknown" };
}
