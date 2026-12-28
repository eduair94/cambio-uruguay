// ¿Se le puede escribir por WhatsApp a este negocio? El teléfono viene de su ficha de Google Maps, se le pregunta al
// WhatsApp Checker y se borra: queda si tiene, y lo que la cuenta muestra a cualquiera. El app vuelve a pedirle el
// número a Google cuando alguien toca «Contactar». También se pregunta por el número que enlaza su sitio web: nada se
// da por hecho sin veredicto.
import { carContactHash } from "../autos/contacts/optout";
import { checkBatch, checkerConfig, BATCH_SIZE, fetchProfile } from "../wacheck/client";
import { pickProfile } from "../wacheck/profile";
import { checkerNumber, readVerdict, type CheckerEntry, type Verdict } from "../wacheck/verdict";
import { daysBetween, isOpen, READING_DAYS } from "./build";
import type { Store } from "./store";
import type { BusinessPlace } from "./types";

/** Un teléfono que nadie pudo consultar en este plazo se borra hasta la próxima ficha. */
const PHONE_DAYS = 14;
/** Perfiles seguidos sin respuesta con los que se deja para mañana. */
const OUTAGE = 3;
const PROFILE_GAP_MS = 1_500;

export interface WhatsappReader {
  /** Por número del checker (`598…`). El que no se pudo consultar no está. */
  check: (numbers: readonly string[]) => Promise<ReadonlyMap<string, CheckerEntry>>;
  profile: (number: string) => Promise<unknown>;
}
/** null sin la clave. */
export function whatsappReader(env: NodeJS.ProcessEnv): WhatsappReader | null {
  const config = checkerConfig(env);
  return config && { check: numbers => checkBatch(config, [...numbers]), profile: number => fetchProfile(config, number) };
}

interface Run {
  store: Store;
  day: string;
  until: number;
  wait?: (ms: number) => Promise<void>;
  /** Los números que pidieron la baja, por su hash. */
  optedOut?: ReadonlySet<string>;
}

const plain = (phone: string): string => `+${phone.replace(/\D/g, "")}`;
/** El mismo hash con el que se guardan las bajas (app/server/utils/negocioContact.ts lo compara). */
export const phoneHash = (phone: string | null | undefined): string => carContactHash(plain(phone ?? ""));
const numberOf = (phone: string | null | undefined): string | null => checkerNumber(plain(phone ?? ""));
/** El teléfono guardado es de una lectura posterior al último veredicto, o es el primero. */
const unchecked = ({ phone, whatsapp }: BusinessPlace): boolean => !!phone && (!whatsapp || whatsapp.checkedAt < phone.since || whatsapp.status !== "yes");

/** Borra lo que ya no corresponde tener. Corre siempre, también sin la clave del checker. */
export async function dropContacts(places: readonly BusinessPlace[], { store, day, optedOut }: Run): Promise<void> {
  const gone = (hash: string): boolean => !!optedOut?.has(hash);
  const changed = places.filter(place => {
    const { phone, whatsapp, siteWhatsapp, site } = place;
    // El 0800, el de otro país, el de un negocio que cerró y el que venció no se consultan.
    const phoneOut = !!phone && (!isOpen(place) || !numberOf(phone.number) || daysBetween(phone.since, day) > PHONE_DAYS || gone(phoneHash(phone.number)));
    const verdictOut = !!whatsapp && gone(whatsapp.hash);
    const siteOut =
      !!siteWhatsapp &&
      (siteWhatsapp.number !== site?.whatsapp ||
        daysBetween(site.readAt, day) > READING_DAYS ||
        gone(phoneHash(siteWhatsapp.number)) ||
        // Es el mismo que el de Google: manda lo que se averiguó de ése.
        whatsapp?.hash === phoneHash(siteWhatsapp.number));
    if (phoneOut) place.phone = null;
    if (verdictOut) place.whatsapp = null;
    if (siteOut) place.siteWhatsapp = null;
    return phoneOut || verdictOut || siteOut;
  });
  if (changed.length) await store.savePlaces(changed);
}

/** Le pregunta al checker de a 250 y guarda cada tanda. Devuelve cuántos tienen WhatsApp y cuántos contestó. */
async function ask(
  pending: readonly { place: BusinessPlace; number: string }[],
  reader: WhatsappReader,
  store: Store,
  keep: (place: BusinessPlace, verdict: Verdict & { status: "yes" | "no" }) => void
): Promise<{ having: number; checked: number }> {
  let having = 0;
  let checked = 0;
  for (let start = 0; start < pending.length; start += BATCH_SIZE) {
    const batch = pending.slice(start, start + BATCH_SIZE);
    const answer = await reader.check([...new Set(batch.map(({ number }) => number))]).catch((error: Error) => {
      console.warn(`[negocios] WhatsApp Checker: ${error.message}`);
      return null;
    });
    if (!answer) break;
    const known: BusinessPlace[] = [];
    for (const { place, number } of batch) {
      const { status, ...verdict } = readVerdict(answer.get(number));
      if (!status) continue;
      keep(place, { status, ...verdict });
      if (status === "yes") having++;
      known.push(place);
    }
    checked += known.length;
    await store.savePlaces(known);
  }
  return { having, checked };
}

/** Quién tiene WhatsApp en el teléfono de Google. Devuelve el renglón del log. */
export async function checkPhones(places: readonly BusinessPlace[], reader: WhatsappReader, { store, day }: Run): Promise<string> {
  const pending = places.filter(unchecked).map(place => ({ place, number: numberOf(place.phone!.number)! }));
  const { having, checked } = await ask(pending, reader, store, (place, { status, type }) => {
    const hash = phoneHash(place.phone!.number);
    // El perfil que ya se leyó de este número queda hasta que haya uno más nuevo.
    const before = status === "yes" && place.whatsapp?.hash === hash ? place.whatsapp : null;
    place.whatsapp = { status, lineType: type, checkedAt: day, hash, profile: before?.profile ?? null, profileAt: before?.profileAt ?? null };
    if (status === "no") place.phone = null;
  });
  return `WhatsApp: ${having} de ${checked} teléfonos consultados; ${pending.length - checked} para mañana`;
}

/** Lo mismo con el número que enlaza su sitio, una vez por lectura del sitio. */
export async function checkSiteNumbers(places: readonly BusinessPlace[], reader: WhatsappReader, { store, day, optedOut }: Run): Promise<string> {
  const pending = places.flatMap(place => {
    const { site, siteWhatsapp, whatsapp } = place;
    const number = numberOf(site?.whatsapp);
    if (!number || !isOpen(place) || daysBetween(site!.readAt, day) > READING_DAYS) return [];
    const hash = phoneHash(number);
    if (optedOut?.has(hash) || whatsapp?.hash === hash) return [];
    return siteWhatsapp && siteWhatsapp.checkedAt >= site!.readAt.slice(0, 10) ? [] : [{ place, number }];
  });
  const { having, checked } = await ask(pending, reader, store, (place, { status }) => {
    place.siteWhatsapp = { number: place.site!.whatsapp!, status, checkedAt: day };
  });
  return `WhatsApp de sitios web: ${having} de ${checked} consultados; ${pending.length - checked} para mañana`;
}

/** Lo que muestra cada cuenta (nombre, foto, rubro, horario), y el teléfono se borra. */
export async function readProfiles(places: readonly BusinessPlace[], reader: WhatsappReader, { store, day, until, wait }: Run): Promise<string> {
  const pause = wait ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)));
  // El que ayer no contestó, al final: tres que nunca contestan no pueden tapar a los demás.
  const pending = places.filter(place => place.phone && !unchecked(place)).sort((a, b) => (a.phone!.tries ?? 0) - (b.phone!.tries ?? 0));
  let read = 0;
  let silent = 0;
  for (const place of pending) {
    if (silent >= OUTAGE || Date.now() >= until) break;
    const raw = await reader.profile(numberOf(place.phone!.number)!).catch(() => null);
    silent = raw ? 0 : silent + 1;
    if (raw) {
      Object.assign(place.whatsapp!, { profile: pickProfile(raw), profileAt: day });
      place.phone = null;
      read++;
    } else place.phone!.tries = (place.phone!.tries ?? 0) + 1;
    await store.savePlaces([place]);
    await pause(PROFILE_GAP_MS);
  }
  return `${read} perfiles de WhatsApp leídos, ${pending.length - read} en cola`;
}
