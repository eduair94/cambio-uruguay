// ¿Se le puede escribir por WhatsApp a este negocio? El teléfono viene de su ficha de Google Maps, se le pregunta al
// WhatsApp Checker y se borra: queda si tiene, y lo que la cuenta muestra a cualquiera. El app vuelve a pedirle el
// número a Google cuando alguien toca «Contactar».
import { checkBatch, checkerConfig, BATCH_SIZE, fetchProfile } from "../wacheck/client";
import { pickProfile } from "../wacheck/profile";
import { checkerNumber, readVerdict, type CheckerEntry } from "../wacheck/verdict";
import { daysBetween, isOpen } from "./build";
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
/** null sin la clave. `skip`: los números que pidieron la baja no se consultan. */
export function whatsappReader(env: NodeJS.ProcessEnv, skip: (phone: string) => boolean): WhatsappReader | null {
  const config = checkerConfig(env);
  return (
    config && {
      check: numbers =>
        checkBatch(
          config,
          numbers.filter(number => !skip(`+${number}`))
        ),
      profile: number => fetchProfile(config, number),
    }
  );
}

interface Run {
  store: Store;
  day: string;
  until: number;
  wait?: (ms: number) => Promise<void>;
}

const numberOf = (place: BusinessPlace): string | null => checkerNumber(`+${place.phone?.number.replace(/\D/g, "")}`);
/** El teléfono guardado es de una lectura posterior al último veredicto, o es el primero. */
const unchecked = ({ phone, whatsapp }: BusinessPlace): boolean => !!phone && (!whatsapp || whatsapp.checkedAt < phone.since || whatsapp.status !== "yes");

/** Quién tiene WhatsApp, de a 250 números. Devuelve el renglón del log. */
export async function checkPhones(places: readonly BusinessPlace[], reader: WhatsappReader, { store, day }: Run): Promise<string> {
  // El 0800, el de otro país, el de un negocio que cerró y el que venció no se consultan.
  const dropped = places.filter(place => place.phone && (!isOpen(place) || !numberOf(place) || daysBetween(place.phone.since, day) > PHONE_DAYS));
  for (const place of dropped) place.phone = null;
  if (dropped.length) await store.savePlaces(dropped);

  const pending = places.filter(unchecked);
  let having = 0;
  let checked = 0;
  for (let start = 0; start < pending.length; start += BATCH_SIZE) {
    const batch = pending.slice(start, start + BATCH_SIZE);
    const answer = await reader.check([...new Set(batch.map(place => numberOf(place)!))]).catch((error: Error) => {
      console.warn(`[negocios] WhatsApp Checker: ${error.message}`);
      return null;
    });
    if (!answer) break;
    const known = batch.filter(place => {
      const number = numberOf(place)!;
      const { status, type } = readVerdict(answer.get(number));
      if (!status) return false;
      place.whatsapp = { status, lineType: type, checkedAt: day, ends: number.slice(-4), profile: null, profileAt: null };
      if (status === "no") place.phone = null;
      else having++;
      return true;
    });
    checked += known.length;
    await store.savePlaces(known);
  }
  return `WhatsApp: ${having} de ${checked} teléfonos consultados; ${pending.length - checked} para mañana`;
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
    const raw = await reader.profile(numberOf(place)!).catch(() => null);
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
