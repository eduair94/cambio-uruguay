// Which business of Google Maps is an agency, and with what proof.
//
// Pure. A name is not enough: «Meikle» is two agencies with their own website and their own reviews, and
// giving one the stars of the other is worse than giving none. A place is the agency's when it has its
// phone or its website, or when it has the same name, is an agency too, is in a department where the
// agency publishes and no other business there could be it. docs/app/PROPERTY_PANEL.md, «Google Maps».
import { flatten } from "../rentals/normalize";
import { agencyCore, businessCore } from "./agencies";

/** One place of Google Maps, as its details give it. */
export interface GooglePlace {
  placeId: string;
  name: string;
  address: string;
  /** ISO code of its country, and its department without «Departamento de». */
  country: string;
  department: string;
  types: string[];
  status: string | null;
  phone: string | null;
  website: string | null;
  mapsUrl: string | null;
  rating: number | null;
  reviews: number;
  hours: string[];
  point: { lat: number; lng: number } | null;
}

/** What the portals say of an agency. */
export interface AgencyProfile {
  id: string;
  name: string;
  /** Its other names on the portals, `name` included. */
  names: string[];
  /** Its adverts by department, most first. */
  departments: { name: string; adverts: number }[];
  /** Digits, and only the ones no other agency uses. */
  phones: ReadonlySet<string>;
  domains: ReadonlySet<string>;
}

export type BusinessProof = "phone" | "website" | "name";

export interface AgencyBusiness {
  /** The office with most reviews among the proven ones. */
  main: GooglePlace;
  /** Its other offices: same name and same website or phone. */
  offices: GooglePlace[];
  proof: BusinessProof;
}

/**
 * A department counts as the agency's with this share of its adverts. Only a share: with a number of
 * adverts too, two names joined because Google takes them for one business could reach a department that
 * neither reached alone, lose the link that joined them, and be split and joined again every other day.
 */
const DEPARTMENT_SHARE = 0.1;

/** Brands of many agencies, each with its own business: the name says nothing about which one. */
export const FRANCHISE = /^(?:remax|century21|coldwellbanker|kellerwilliams|kw|engelvolkers)$/;

/** Pages many businesses hang from: sharing one proves nothing. */
const SHARED_HOSTS = /(?:^|\.)(?:facebook|instagram|linktr|wa|whatsapp|google|goo|wixsite|blogspot|wordpress|infocasas|casasweb|mercadolibre|gallito|elpais|linkedin|twitter|x|youtube|tiktok|gmail|hotmail|outlook|yahoo|live|icloud|adinet|vera|montevideo|remax|century21|tokkobroker|2clics)\.(?:com|net|org|ee|me|gl|page|uy|com\.uy|com\.ar|es)(?:\.|$)/;

export const digitsOf = (phone: string | null | undefined): string => {
  const digits = String(phone ?? "").replace(/\D/g, "").replace(/^00/, "");
  // 099123456 and +598 99 123 456 are one number.
  if (/^0\d{8}$/.test(digits)) return `598${digits.slice(1)}`;
  return /^(?:9\d{7}|[24]\d{7})$/.test(digits) ? `598${digits}` : digits;
};

/** The site of a website or an email, when it is of one business only. */
export function ownDomain(value: string | null | undefined): string | null {
  const text = String(value ?? "").trim().toLowerCase();
  if (!text) return null;
  const host = text.includes("@") ? text.split("@").pop()! : (() => { try { return new URL(/^https?:/.test(text) ? text : `http://${text}`).hostname; } catch { return ""; } })();
  const domain = host.replace(/^www\d?\./, "");
  return domain.includes(".") && !SHARED_HOSTS.test(domain) ? domain : null;
}

/** What to search on Google, narrowest first. */
export function businessQueries(agency: Pick<AgencyProfile, "names" | "departments">): string[] {
  const place = agency.departments[0]?.name;
  const queries = agency.names.flatMap(name => {
    const trade = /inmob|propiedad|real estate|bienes ra/i.test(name) ? name : `${name} inmobiliaria`;
    return [...(place ? [`${trade} ${place} Uruguay`] : []), `${trade} Uruguay`];
  });
  return [...new Set(queries)];
}

const TRADE_TYPE = "real_estate_agency";
const TRADE_NAME = /inmob|propiedad|real estate|bienes ra|negocios inmob/i;

const inTrade = (place: Pick<GooglePlace, "types" | "name">): boolean => place.types.includes(TRADE_TYPE) || TRADE_NAME.test(place.name);
const isOpenHere = (place: Pick<GooglePlace, "country" | "status">): boolean => place.country === "UY" && place.status !== "CLOSED_PERMANENTLY";

function sameName(agency: Pick<AgencyProfile, "names">, place: Pick<GooglePlace, "name">): "same" | "part" | null {
  // «ScrolliniPropiedades» is two words.
  const written = place.name.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2"), other = agencyCore(written), words = new Set(other.split(" ").filter(Boolean));
  let part = false;
  for (const name of agency.names) {
    const core = agencyCore(name);
    if (!core || !other) continue;
    if (businessCore(name) === businessCore(written)) return "same";
    const own = core.split(" ");
    const [few, many] = own.length <= words.size ? [own, words] : [[...words], new Set(own)];
    part ||= few.some(word => word.length >= 3) && few.every(word => many.has(word));
  }
  return part ? "part" : null;
}

/** The open businesses of its trade with its same name. Read again every day: one that a search leaves out is still a rival. */
export const namesakes = (agency: Pick<AgencyProfile, "names">, places: readonly GooglePlace[]): string[] =>
  places.filter(place => isOpenHere(place) && inTrade(place) && sameName(agency, place) === "same").map(place => place.placeId);

/** The business of an agency among what Google found; `ambiguous` when it could be more than one. */
export function linkBusiness(agency: AgencyProfile, places: readonly GooglePlace[]): AgencyBusiness | "ambiguous" | null {
  // The brand alone, as a portal joins all its offices: no office is that agency, not even one with a phone of it.
  if (agency.names.some(name => FRANCHISE.test(agencyCore(name).replace(/ /g, "")))) return null;
  const franchise = agency.names.some(name => FRANCHISE.test(businessCore(name)));
  const adverts = agency.departments.reduce((sum, row) => sum + row.adverts, 0);
  const around = new Set(agency.departments.filter(row => row.adverts >= DEPARTMENT_SHARE * adverts).map(row => flatten(row.name)));
  const candidates = [...new Map(places.map(place => [place.placeId, place])).values()].flatMap(place => {
    const name = sameName(agency, place), trade = inTrade(place);
    if (!isOpenHere(place) || !name) return [];
    const phone = digitsOf(place.phone), domain = ownDomain(place.website);
    const proof: BusinessProof | null = phone && agency.phones.has(phone) ? "phone" : domain && agency.domains.has(domain) ? "website" : null;
    // A site of its own that is not the one on its adverts is somebody else's.
    const otherSite = !!domain && agency.domains.size > 0 && !agency.domains.has(domain);
    return [{ place, name, trade, phone, domain, proof, otherSite, near: around.has(flatten(place.department)) }];
  });
  type Candidate = (typeof candidates)[number];
  const together = (a: Candidate, b: Candidate): boolean => (!!a.domain && a.domain === b.domain) || (!!a.phone && a.phone === b.phone);
  const most = (list: Candidate[]): Candidate => [...list].sort((a, b) => b.place.reviews - a.place.reviews || a.place.placeId.localeCompare(b.place.placeId))[0]!;

  const proven = candidates.filter(item => item.proof);
  const named = franchise ? [] : candidates.filter(item => item.name === "same" && item.trade && item.near && !item.otherSite);
  const core = proven.length ? proven : named;
  if (!core.length) return null;
  const main = most(core);
  // Two of the same name that share neither website nor phone are two businesses until proven otherwise.
  if (!proven.length && core.some(item => item !== main && !together(item, main))) return "ambiguous";
  const offices = candidates.filter(item => item !== main && (item.proof || together(item, main)));
  return { main: main.place, offices: offices.map(item => item.place).sort((a, b) => b.reviews - a.reviews), proof: main.proof ?? "name" };
}

export type ContactUsers = Record<"phone" | "site", Map<string, Set<string>>>;
type ProfileAdvert = { agencyId: string | null; agencyBasis: string | null; department: string; listingId: string };
type ProfileContact = { listingId: string; phone?: string | null; site?: string | null };

/** Which agencies use each phone and each website, and where each one publishes. */
export function contactUsers(adverts: readonly ProfileAdvert[], contacts: readonly ProfileContact[]): { users: ContactUsers; departments: Map<string, Map<string, number>> } {
  const owner = new Map<string, string>(), departments = new Map<string, Map<string, number>>();
  for (const { agencyId, agencyBasis, department, listingId } of adverts) {
    // What was deduced from a copy proves nothing about the agency it was given to.
    if (!agencyId || agencyBasis !== "named") continue;
    owner.set(listingId, agencyId);
    const counts = departments.get(agencyId) ?? new Map<string, number>();
    if (department) counts.set(department, (counts.get(department) ?? 0) + 1);
    departments.set(agencyId, counts);
  }
  const users: ContactUsers = { phone: new Map(), site: new Map() };
  const use = (kind: "phone" | "site", value: string | null, agencyId: string): void => {
    if (value) users[kind].set(value, (users[kind].get(value) ?? new Set()).add(agencyId));
  };
  for (const { listingId, phone, site } of contacts) {
    const agencyId = owner.get(listingId);
    if (!agencyId) continue;
    if (phone && digitsOf(phone).length >= 8) use("phone", digitsOf(phone), agencyId);
    use("site", ownDomain(site), agencyId);
  }
  return { users, departments };
}

/** Profiles from the rows of the panel. A phone or a website used by two agencies is nobody's proof. */
export function agencyProfiles(
  agencies: readonly { id: string; name: string; names: readonly { name: string }[] }[], adverts: readonly ProfileAdvert[], contacts: readonly ProfileContact[],
): AgencyProfile[] {
  const { users, departments } = contactUsers(adverts, contacts);
  const only = (kind: "phone" | "site", id: string): Set<string> => new Set([...users[kind]].flatMap(([value, ids]) => (ids.size === 1 && ids.has(id) ? [value] : [])));
  return agencies.map(({ id, name, names }) => ({
    id, name, names: [...new Set([name, ...names.map(row => row.name)])],
    departments: [...(departments.get(id) ?? [])].map(([place, count]) => ({ name: place, adverts: count })).sort((a, b) => b.adverts - a.adverts),
    phones: only("phone", id), domains: only("site", id),
  }));
}
