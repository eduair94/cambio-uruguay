// Lo que se averigua de cada residencial fuera de las listas oficiales: su ficha de Google Maps, el punto
// de su dirección y su sitio web. Vive en `residencialprofiles`, un documento por ficha que se guarda
// apenas llega cada respuesta, y de ahí se arma la entrada publicada.
//
// Una fuente caída conserva lo anterior con su fecha; nada de esto frena la publicación de las listas.
import reviewed from "./reviewed.json";
import { insideDepartment } from "../kingui/official/departments";
import { askEach } from "./askEach";
import { findPlace, type PlacesGateway } from "./places";
import { fold } from "./text";
import type { GoogleFacts, PublishedEntry, ResidencialEntry, ResidencialProfile, SiteSurvey } from "./types";
import { isTheirs, socialProfile } from "./website";

export const GEOCODER = "el geocodificador";
const GOOGLE_DAYS = 30;
/** Quien no estaba en Google rara vez aparece: volver a buscarlo todas las semanas es pagar por lo mismo. */
const SEARCH_DAYS = 180;
const SITE_DAYS = 30;
/** Lo que una lectura a medias o vacía tarda en reemplazar a la buena que había. */
const BELIEVE_DAYS = 120;

/**
 * Las 757 fichas de la primera corrida se buscaron en Google el 26/12/2026 y los cruces dudosos se miraron a
 * mano: el `placeId`, `null` si no estaba y `false` si la ficha que devuelve Google es de otro. `sites`:
 * sitios propios que Google no conoce, aceptados porque publican el teléfono o la puerta del residencial.
 *
 * `photos`: las únicas fotos que se publican, miradas una por una y con la mejor de cada casa primero. La
 * mitad de lo que hay en estos sitios son modelos de un banco de imágenes o la cara de un residente, y ninguna
 * de las dos va en un directorio. Tampoco las de una red con varias casas: no se sabe de cuál es cada una.
 * `notServices` y `notTheirs` los usa website.ts: frases que no ofrecen el servicio que nombran, y sitios de una
 * red o de una mutualista, que hablan de todas sus casas o de otra cosa.
 */
const REVIEWED = reviewed as { day: string; places: Record<string, string | null | false>; sites: Record<string, string>; photos: string[] };

const daysSince = (day: string | null, today: string): number => (day ? (Date.parse(today) - Date.parse(day)) / 86_400_000 : Infinity);
const blank = (homeId: string): ResidencialProfile => ({ homeId, google: null, googleDay: null, point: null, pointDay: null, site: null, siteDay: null });

/** Guías, avisos y redes: dicen algo del residencial pero no son su sitio. */
const NOT_OWN = /(^|\.)(1122\.com\.uy|inforesidenciales\.com\.uy|residencialesuruguay\.uy|redresidenciales\.(uy|com\.uy)|integraresidenciales\.com\.uy|mercadolibre\.com\.uy|guiadeo\.com|guiacomercial\.uy|aquiuy\.com|bio\.site|linktr\.ee|wa\.me|whatsapp\.com|instagram\.com|facebook\.com|google\.com|goo\.gl|gub\.uy)$/;

/** El sitio propio, sin las marcas de campaña; null si el enlace es de una guía o de una red. */
export function ownSite(website: string | null | undefined): string | null {
  if (!website) return null;
  try {
    const url = new URL(website);
    if (!/^https?:$/.test(url.protocol) || NOT_OWN.test(url.hostname)) return null;
    for (const name of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/.test(name)) url.searchParams.delete(name);
    return url.toString();
  } catch {
    return null;
  }
}
/** La lectura que queda. «Sitio en mantenimiento» también contesta bien, y no dice que la casa dejó de tener médico. */
function bestSurvey(read: SiteSurvey | null, before: SiteSurvey | null, today: string): SiteSurvey | null {
  if (!read || !before) return read ?? before;
  const says = (site: SiteSurvey): number => site.photos.length + site.services.length + (site.instagram ? 1 : 0) + (site.facebook ? 1 : 0);
  const doubtful = (read.partial || !says(read)) && !isTheirs(read.url);
  return doubtful && says(before) > says(read) && daysSince(before.readAt, today) < BELIEVE_DAYS ? before : read;
}
/** La lectura de ese mismo sitio, aunque Google ahora lo escriba con https o sin www. */
function surveyOf(website: string, site: SiteSurvey | null): SiteSurvey | null {
  const bare = (url: string): string => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return site && bare(site.url) === bare(website) ? { ...site, url: website } : null;
}
const websiteOf = (profile: ResidencialProfile): string | null => ownSite(REVIEWED.sites[profile.homeId] ?? profile.google?.website);

export interface ProfileSources {
  google: PlacesGateway;
  /** null si la dirección no se encuentra; un error si el servicio no contestó. */
  locate: (entry: ResidencialEntry) => Promise<{ lat: number; lng: number } | null>;
  survey: (website: string) => Promise<SiteSurvey | null>;
  save: (profile: ResidencialProfile) => Promise<void>;
}
export interface ProfileLimits {
  /** Fichas que se le preguntan a Google por corrida (cada una, de uno a tres pedidos). */
  google: number;
  /** Hora límite para empezar a leer otro sitio. */
  sitesUntil: number;
}

/** Pone al día los perfiles vencidos y devuelve todos, lo que se hizo y los servicios que no contestaron. */
export async function refreshProfiles(
  entries: readonly ResidencialEntry[], stored: readonly ResidencialProfile[], today: string, sources: ProfileSources, limits: ProfileLimits
): Promise<{ profiles: Map<string, ResidencialProfile>; done: { google: number; points: number; sites: number }; down: string[] }> {
  const profiles = new Map(stored.map(profile => [profile.homeId, profile]));
  const of = (entry: ResidencialEntry): ResidencialProfile => profiles.get(entry.id) ?? blank(entry.id);
  const keep = async (profile: ResidencialProfile): Promise<void> => {
    profiles.set(profile.homeId, profile);
    await sources.save(profile);
  };
  const done = { google: 0, points: 0, sites: 0 };

  const known = (entry: ResidencialEntry): string | null => of(entry).google?.placeId ?? (REVIEWED.places[entry.id] || null);
  const dueInGoogle = entries.filter(entry => {
    if (REVIEWED.places[entry.id] === false) return false;
    const { googleDay } = of(entry);
    if (known(entry)) return daysSince(googleDay, today) >= GOOGLE_DAYS;
    return daysSince(googleDay ?? (entry.id in REVIEWED.places ? REVIEWED.day : null), today) >= SEARCH_DAYS;
  });
  const askGoogle = async (entry: ResidencialEntry): Promise<GoogleFacts | null> => {
    const placeId = known(entry);
    return (placeId && (await sources.google.details(placeId))) || (await findPlace(entry, sources.google));
  };
  const googleWorks = await askEach(dueInGoogle.slice(0, limits.google), askGoogle, async (entry, google) => {
    done.google++;
    await keep({ ...of(entry), google, googleDay: today });
  });

  const unplaced = entries.filter(entry => {
    const { google, point, pointDay } = of(entry);
    return !google && !point && entry.address && daysSince(pointDay, today) >= SEARCH_DAYS;
  });
  const located = await askEach(unplaced, sources.locate, async (entry, found) => {
    // «Canelones 2324» de Canelones también es una calle de Montevideo.
    const point = found && insideDepartment(found.lat, found.lng, entry.department) ? found : null;
    if (point) done.points++;
    await keep({ ...of(entry), point, pointDay: today });
  });

  // Las casas de una cadena comparten sitio: se lee una vez.
  const byWebsite = new Map<string, ResidencialEntry[]>();
  for (const entry of entries) {
    const website = websiteOf(of(entry));
    const { site, siteDay } = of(entry);
    if (website && (daysSince(siteDay, today) >= SITE_DAYS || (site && site.url !== website))) byWebsite.set(website, [...(byWebsite.get(website) ?? []), entry]);
  }
  const websites = [...byWebsite];
  const reader = async (): Promise<void> => {
    while (websites.length && Date.now() < limits.sitesUntil) {
      const [website, homes] = websites.shift()!;
      const site = await sources.survey(website).catch(() => null);
      if (site) done.sites++;
      for (const home of homes) {
        await keep({ ...of(home), site: bestSurvey(site, surveyOf(website, of(home).site), today), siteDay: today });
      }
    }
  };
  await Promise.all(Array.from({ length: 5 }, reader));
  const down = [...(googleWorks ? [] : ["Google Maps"]), ...(located ? [] : [GEOCODER])];
  return { profiles, done, down };
}

const slugOf = (text: string): string => fold(text).replace(/ /g, "-");

/** «dos-soles-union»; si ya es de otro, con la calle, y si no alcanza, con el identificador. */
function newSlug(entry: ResidencialEntry, taken: ReadonlySet<string>): string {
  const place = slugOf(entry.area?.split(",")[0] ?? entry.locality ?? entry.department);
  const name = slugOf(entry.name).slice(0, 60).replace(/-$/, "");
  const base = name.endsWith(place) ? name : `${name}-${place}`;
  const street = entry.address ? `${base}-${slugOf(entry.address).slice(0, 40).replace(/-$/, "")}` : base;
  return [base, street].find(slug => !taken.has(slug)) ?? `${base}-${entry.id.slice(0, 6)}`;
}

/**
 * Las entradas de las listas con lo averiguado de cada una. `published` conserva las direcciones ya dadas; la de
 * una ficha que ya no está no se le da a otra, que recibiría a quien buscaba a la primera.
 */
export function publishEntries(
  entries: readonly ResidencialEntry[], profiles: ReadonlyMap<string, ResidencialProfile>, published: ReadonlyArray<{ id: string; slug?: string }>
): PublishedEntry[] {
  const slugs = new Map(published.filter(entry => entry.slug).map(entry => [entry.id, entry.slug!]));
  const taken = new Set(slugs.values());
  const places = new Set<string>();

  return entries.map(entry => {
    const profile = profiles.get(entry.id) ?? blank(entry.id);
    const slug = slugs.get(entry.id) ?? newSlug(entry, taken);
    taken.add(slug);
    // Una ficha de Google es de un solo residencial: si dos filas la reclaman, queda en la primera.
    const google = profile.google && !places.has(profile.google.placeId) ? profile.google : null;
    if (google) places.add(google.placeId);
    const website = websiteOf({ ...profile, google });
    const own = website && !isTheirs(website);
    const site = profile.site?.url === website ? profile.site : null;
    const point = google ?? profile.point;
    return {
      ...entry,
      slug,
      lat: point?.lat ?? null,
      lng: point?.lng ?? null,
      google: google && { placeId: google.placeId, rating: google.rating, count: google.count, closed: google.closed, day: profile.googleDay! },
      website,
      instagram: socialProfile("instagram", google?.website) ?? (own ? site?.instagram : null) ?? null,
      facebook: socialProfile("facebook", google?.website) ?? (own ? site?.facebook : null) ?? null,
      photos: site ? REVIEWED.photos.filter(photo => site.photos.includes(photo)) : [],
      services: own ? (site?.services.map(service => service.key) ?? []) : [],
    };
  });
}

/** Sin poder leer los perfiles, lo ya publicado de cada una con lo que hoy dicen las listas. */
export function republishEntries(
  entries: readonly ResidencialEntry[], published: readonly PublishedEntry[], retired: ReadonlyArray<{ id: string; slug: string }> = []
): PublishedEntry[] {
  const before = new Map(published.map(entry => [entry.id, entry]));
  const listed = new Map(entries.map(entry => [entry.id, entry]));
  return publishEntries(entries, new Map(), [...published, ...retired]).map(entry => ({ ...entry, ...before.get(entry.id), ...listed.get(entry.id)!, slug: entry.slug }));
}
