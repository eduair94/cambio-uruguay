// What a «busco» post asks for, read with rules (precision over recall): a rental (department,
// barrio, bedrooms, top price) or a used car (brand, model, years, top price). The reply job
// (reply.ts) turns it into a link to the directory with those filters set, and answers only when
// the request is clear enough that the link shows what the person asked for.
//
// Nothing here guesses: a request that names no place is answered only when it says «alquiler» and
// asks for something the link can filter (bedrooms, a ceiling in pesos), and then the link covers
// the whole country (a group's name is never stored, so its town is not a hint we have); a
// short stay («alojamiento para mañana», «por la noche», «temporada») is not a rental, and a price
// without a currency in a car request stays unread unless its size says which (no car costs $ 8.000
// pesos; no rent costs US$ 25.000 a month).
import { DEPARTMENTS, flatten } from "../rentals/normalize";
import { neighborhoodFromText, neighborhoodsListedIn } from "../rentals/neighborhoods";

export interface RentalRequest {
  vertical: "alquiler";
  department: string | null;
  neighborhoods: string[];
  /** Minimum bedrooms asked (0 = monoambiente). */
  bedrooms: number | null;
  maxPrice: number | null;
  currency: "UYU" | "USD" | null;
  propertyType: "apartamento" | "casa" | null;
  /** «que acepten mascotas»: the directory's `pets` filter (only listings that say so). */
  pets: boolean;
}

export interface CarRequest {
  vertical: "auto";
  brand: string | null;
  model: string | null;
  minYear: number | null;
  maxPrice: number | null;
  currency: "UYU" | "USD" | null;
}

export type ParsedRequest = RentalRequest | CarRequest;

const fold = (value: string): string => flatten(value).replace(/[^\p{L}\p{N}$.,/\s-]/gu, " ").replace(/\s+/g, " ");

/** The words that make a placeless request a rental one: «casa» or «dormitorio» alone is not enough. */
const RENT_WORD = /\b(?:alquil\w*|arriend\w*)\b/;
const PETS = /(?<!\b(?:sin|no tengo|no tenemos) )\b(?:mascotas?|(?:acepten?|aceptan|con) (?:mi |mis |un |una |dos )?(?:perros?|perritos?|gatos?|gatitos?))\b/;
const RENT = /\b(?:alquil\w*|arriend\w*|apto|apartamento|monoambiente|casa|vivienda|habitaci[oó]n(?:es)?|dormitorios?|cuartos?|garant[ií]a|anda|luc|deposito)\b/;
const SHORT_STAY = /\b(?:alojamiento|hospedaje|por la noche|por noche|esta noche|fin de semana|finde|por dia|por dias|temporada|vacaciones|airbnb|pension|pieza para (?:una|1) persona|compartir)\b/;
const CAR = /\b(?:auto|autos|camioneta|pick ?up|coche|vehiculo|utilitario|furgon|sedan|hatch)\b/;
const NOT_A_CAR = /\b(?:repuesto|repuestos|chofer|taxi|uber|alquiler de auto|alquilar un auto|lavado|mecanico|chapista|seguro|grua|cubiertas?|llantas?)\b/;

const NUMBER_WORDS: Record<string, number> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5 };

/** Car brands sold in Uruguay, as people write them → the directory's spelling. Longer first. */
export const CAR_BRANDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bmercedes(?: ?benz)?\b/, "Mercedes-Benz"],
  [/\bland ?rover\b/, "Land Rover"],
  [/\balfa ?romeo\b/, "Alfa Romeo"],
  [/\bgreat ?wall\b/, "Great Wall"],
  [/\b(?:volkswagen|vw)\b/, "Volkswagen"],
  [/\bchevrolet\b|\bchevy\b/, "Chevrolet"],
  ...["Fiat", "Ford", "Renault", "Peugeot", "Citroen", "Toyota", "Nissan", "Hyundai", "Kia", "Suzuki", "Honda", "Chery", "Geely", "BYD", "JAC", "Dongfeng", "Haval", "Jeep", "Mitsubishi", "Mazda", "Subaru", "Audi", "BMW", "Volvo", "Dodge", "RAM", "Lifan", "DFSK", "Changan", "Baic", "Jetour", "MG", "Opel", "Seat", "Skoda", "Mini", "Porsche", "Daewoo", "Isuzu", "Foton", "JMC", "Effa", "Hafei", "Zotye", "Brilliance", "Ssangyong", "Kaiyi", "Omoda", "GWM", "Leapmotor", "Zeekr", "Lynk"].map(
    name => [new RegExp(`\\b${flatten(name)}\\b`), name] as const,
  ),
];

/**
 * The models people name without the brand, unambiguous in Uruguay → [brand, model]. Left out on
 * purpose: words of everyday Spanish («uno», «rio», «alto») and numbers that are also years or
 * prices (Peugeot 206/207/208/2008): those need the brand written.
 */
const BARE_MODELS: ReadonlyArray<readonly [RegExp, string, string]> = [
  [/\bgol\b/, "Volkswagen", "Gol"], [/\bfox\b/, "Volkswagen", "Fox"], [/\bvoyage\b/, "Volkswagen", "Voyage"], [/\bup!?\s/, "Volkswagen", "Up"],
  [/\bonix\b/, "Chevrolet", "Onix"], [/\bprisma\b/, "Chevrolet", "Prisma"], [/\bcelta\b/, "Chevrolet", "Celta"], [/\bcorsa\b/, "Chevrolet", "Corsa"], [/\bspark\b/, "Chevrolet", "Spark"], [/\bcruze\b/, "Chevrolet", "Cruze"], [/\btracker\b/, "Chevrolet", "Tracker"],
  [/\bpalio\b/, "Fiat", "Palio"], [/\bmobi\b/, "Fiat", "Mobi"], [/\bargo\b/, "Fiat", "Argo"], [/\bcronos\b/, "Fiat", "Cronos"], [/\bstrada\b/, "Fiat", "Strada"],
  [/\bfiesta\b/, "Ford", "Fiesta"], [/\bka\b/, "Ford", "Ka"], [/\bfocus\b/, "Ford", "Focus"], [/\becosport\b/, "Ford", "EcoSport"], [/\branger\b/, "Ford", "Ranger"],
  [/\bclio\b/, "Renault", "Clio"], [/\bsandero\b/, "Renault", "Sandero"], [/\blogan\b/, "Renault", "Logan"], [/\bkwid\b/, "Renault", "Kwid"], [/\bduster\b/, "Renault", "Duster"],
  [/\bcorolla\b/, "Toyota", "Corolla"], [/\byaris\b/, "Toyota", "Yaris"], [/\betios\b/, "Toyota", "Etios"], [/\bhilux\b/, "Toyota", "Hilux"],
  [/\bmarch\b/, "Nissan", "March"], [/\bversa\b/, "Nissan", "Versa"], [/\bkicks\b/, "Nissan", "Kicks"], [/\bfrontier\b/, "Nissan", "Frontier"],
  [/\bhb20\b/, "Hyundai", "HB20"], [/\bi10\b/, "Hyundai", "i10"], [/\bcreta\b/, "Hyundai", "Creta"], [/\btucson\b/, "Hyundai", "Tucson"],
  [/\bpicanto\b/, "Kia", "Picanto"], [/\bsportage\b/, "Kia", "Sportage"],
  [/\bswift\b/, "Suzuki", "Swift"], [/\bcelerio\b/, "Suzuki", "Celerio"], [/\bvitara\b/, "Suzuki", "Vitara"],
  [/\bpartner\b/, "Peugeot", "Partner"],
  [/\bqq\b/, "Chery", "QQ"], [/\btiggo\b/, "Chery", "Tiggo"],
];

/** «hasta $ 25.000», «máximo 25 mil», «U$S 8000», «presupuesto de 500 dólares». */
function priceOf(text: string): { amount: number; currency: "UYU" | "USD" | null } | null {
  const usd = /(?:u\$s|us\$|u\$d|usd|dolares|dls)/;
  const amount = String.raw`(\d{1,3}(?:[.\s]\d{3})+|\d+(?:,\d+)?)\s*(mil|k)?`;
  const patterns: Array<[RegExp, "UYU" | "USD" | null]> = [
    [new RegExp(String.raw`(?:${usd.source})\s*${amount}`), "USD"],
    [new RegExp(String.raw`${amount}\s*(?:${usd.source})`), "USD"],
    [new RegExp(String.raw`\$\s*${amount}`), "UYU"],
    [new RegExp(String.raw`${amount}\s*(?:pesos|\$)`), "UYU"],
    [new RegExp(String.raw`(?:hasta|maximo|max|tope|presupuesto(?: de)?|no mas de|menos de|que no pase(?: de)?|pagar(?:ia)?)\s*(?:los|unos|de)?\s*${amount}`), null],
  ];
  for (const [pattern, currency] of patterns) {
    const match = pattern.exec(text);
    if (!match) continue;
    let value = Number(match[1]!.replace(/[.\s]/g, "").replace(",", "."));
    if (match[2]) value *= 1000;
    if (!Number.isFinite(value) || value <= 0) continue;
    return { amount: Math.round(value), currency };
  }
  return null;
}

/** «2 dormitorios», «dos habitaciones», «monoambiente», «de 3 dorm». */
function bedroomsOf(text: string): number | null {
  if (/\bmonoambiente\b/.test(text)) return 0;
  const match = /\b(\d|un|una|uno|dos|tres|cuatro|cinco)\s*(?:o mas\s*)?(?:dormitorios?|dorm|habitaciones|habitacion|cuartos?)\b/.exec(text);
  if (!match) return null;
  const raw = match[1]!;
  const value = /^\d$/.test(raw) ? Number(raw) : NUMBER_WORDS[raw] ?? null;
  return value !== null && value >= 1 && value <= 5 ? value : null;
}

function departmentOf(text: string): string | null {
  const found = DEPARTMENTS.filter(name => new RegExp(`\\b${flatten(name)}\\b`).test(text));
  return found.length === 1 ? found[0]! : null;
}

function rentalRequest(text: string): RentalRequest | null {
  if (SHORT_STAY.test(text)) return null;
  const department = departmentOf(text);
  const listed = neighborhoodsListedIn(text);
  const single = neighborhoodFromText(text, department ?? "");
  // Barrios of one department only: «Cerro, La Teja» yes; «Pocitos o Ciudad de la Costa» is two places.
  const places = (listed.length ? listed : single ? [single] : []).filter(place => !department || flatten(place.department) === flatten(department));
  const departments = new Set(places.map(place => place.department));
  const where = departments.size === 1 ? [...departments][0]! : department;
  const neighborhoods = departments.size === 1 ? places.map(place => place.neighborhood) : [];
  const price = priceOf(text);
  // A rent is a monthly amount: in pesos 3.000–300.000, in dollars 150–10.000; outside, abstain.
  const currency = price ? price.currency ?? (price.amount >= 3_000 ? "UYU" : price.amount >= 150 ? "USD" : null) : null;
  // The directory filters rents in pesos only: a dollar ceiling is dropped, not converted.
  const plausible = price && currency === "UYU" && price.amount >= 3_000 && price.amount <= 300_000;
  const bedrooms = bedroomsOf(text);
  // No place: only «alquiler» plus a filter, so «busco casa para mi perro» never gets a link.
  if (!where && !(RENT_WORD.test(text) && (bedrooms !== null || plausible))) return null;
  return {
    vertical: "alquiler",
    department: where ?? null,
    neighborhoods: [...new Set(neighborhoods)].slice(0, 3),
    bedrooms,
    maxPrice: plausible ? price!.amount : null,
    currency: plausible ? "UYU" : null,
    propertyType: /\bcasa\b/.test(text) && !/\b(?:apto|apartamento)\b/.test(text) ? "casa" : /\b(?:apto|apartamento)\b/.test(text) && !/\bcasa\b/.test(text) ? "apartamento" : null,
    pets: PETS.test(text),
  };
}

function carRequest(text: string): CarRequest | null {
  if (NOT_A_CAR.test(text)) return null;
  const brandHit = CAR_BRANDS.find(([pattern]) => pattern.test(text));
  const bare = BARE_MODELS.find(([pattern, brand]) => pattern.test(text) && (!brandHit || brandHit[1] === brand));
  const brand = brandHit?.[1] ?? bare?.[1] ?? null;
  const model = bare && (!brandHit || brandHit[1] === bare[1]) ? bare[2] : null;
  if (!brand && !CAR.test(text)) return null;
  const year = /\b(?:del|desde(?: el)?|modelo|año|ano|de)\s*((?:19|20)\d{2})\b|\b((?:19|20)\d{2})\s*(?:en adelante|para arriba|o mas nuevo)/.exec(text);
  const minYear = year ? Number(year[1] ?? year[2]) : null;
  const price = priceOf(text);
  // A used car costs US$ 1.000–150.000, or $ 40.000–6.000.000; a bare number is read by its size.
  const currency = price ? price.currency ?? (price.amount >= 1_000 && price.amount <= 150_000 ? "USD" : null) : null;
  // The directory filters cars in dollars only: a peso ceiling is dropped, not converted.
  const plausible = price && currency === "USD" && price.amount >= 1_000 && price.amount <= 150_000;
  const request: CarRequest = {
    vertical: "auto",
    brand,
    model,
    minYear: minYear && minYear >= 1980 && minYear <= new Date().getUTCFullYear() + 1 ? minYear : null,
    maxPrice: plausible ? price!.amount : null,
    currency: plausible ? "USD" : null,
  };
  // «Busco auto» alone says nothing a link could filter by.
  return request.brand || request.maxPrice || request.minYear ? request : null;
}

/** What a request post asks for, or null when it is not a rental or car request we can answer clearly. */
export function parseRequest(text: string): ParsedRequest | null {
  const folded = fold(text);
  if (!folded) return null;
  const rent = RENT.test(folded);
  const car = CAR.test(folded) || CAR_BRANDS.some(([pattern]) => pattern.test(folded)) || BARE_MODELS.some(([pattern]) => pattern.test(folded));
  // Both or neither: not ours to guess («busco auto o casa», «busco trabajo»).
  if (rent === car) return null;
  return rent ? rentalRequest(folded) : carRequest(folded);
}

/**
 * «apartamentos de 2 dormitorios en Pocitos hasta $ 25.000»: the request in the reply's words, always
 * a noun phrase (the reply texts say «Acá tenés {what}»).
 */
export function describeRequest(request: ParsedRequest): string {
  const money = (amount: number, currency: "UYU" | "USD" | null) => `${currency === "USD" ? "US$" : "$"} ${amount.toLocaleString("es-UY")}`;
  if (request.vertical === "alquiler") {
    const parts: string[] = [];
    if (request.bedrooms === 0) parts.push("monoambientes");
    else parts.push(request.propertyType === "casa" ? "casas" : request.propertyType === "apartamento" ? "apartamentos" : "alquileres");
    if (request.bedrooms) parts.push(`de ${request.bedrooms} dormitorio${request.bedrooms === 1 ? "" : "s"}`);
    const place = request.neighborhoods.length ? request.neighborhoods.join(", ").replace(/, ([^,]*)$/, " y $1") : request.department;
    if (place) parts.push(`en ${place}`);
    if (request.maxPrice) parts.push(`hasta ${money(request.maxPrice, request.currency)}`);
    if (request.pets) parts.push("que aceptan mascotas");
    return parts.join(" ");
  }
  const parts: string[] = [[request.brand, request.model].filter(Boolean).join(" ") || "autos"];
  if (request.minYear) parts.push(`desde ${request.minYear}`);
  if (request.maxPrice) parts.push(`hasta ${money(request.maxPrice, request.currency)}`);
  return parts.join(" ");
}
