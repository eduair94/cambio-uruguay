// Una corrida del directorio de negocios: un barrido (todos, la primera vez), después las fichas, los sitios web y las
// lecturas de Claude que falten, y al final se publica. Cada respuesta se guarda antes de usarla: una corrida
// cortada sigue donde quedó sin volver a pagar.
import { buildSnapshot, daysBetween, isOpen, sweepIsThin } from "./build";
import { nearbyAsker, readDetails, type PlaceDetails, type TakeCall } from "./google";
import { belongsTo, hoursOf, placeFacts, slugFor, type LocateBarrio } from "./place";
import { askOpinions, OPINIONS_BATCH, OPINIONS_MIN, opinionTexts } from "./opinions";
import { askReading, readingHash } from "./reading";
import { RUBROS, rubroOf, type Rubro } from "./rubros";
import { ownWebsite, readSite, siteKey } from "./site";
import type { Store } from "./store";
import { newSweep, runSweep, type AskNearby } from "./sweep";
import type { BusinessPlace, Retry, RubroState } from "./types";
import { checkPhones, checkSiteNumbers, dropContacts, phoneHash, readProfiles, type WhatsappReader } from "./whatsapp";

/** Por mes calendario. El cupo gratis de Google (5.000 de cada uno) lo comparten otros directorios. */
const NEARBY_PER_MONTH = 4_000;
/** Para no gastar el mes en dos días: el primer llenado, unas 5.000 consultas, se reparte en una semana. */
const NEARBY_PER_DAY = 650;
const DETAILS_PER_MONTH = 3_000;
/** Medir el directorio desde afuera del job ya gastó de este cupo: lo que queda gratis ese mes. */
const LEFT_IN_MONTH: Readonly<Record<string, { nearby: number; details: number }>> = { "2026-12": { nearby: 1_400, details: 2_000 } };
const DETAILS_PER_RUN = 600;
const READINGS_PER_DAY = 300;
const READINGS_PER_RUN = 150;
/** Preguntas por corrida sobre las opiniones, de a `OPINIONS_BATCH` negocios. */
const OPINIONS_PER_RUN = 100;
/** Las opiniones no se guardan: si Claude no las leyó en este plazo, se borran hasta la próxima ficha. */
const UNREAD_DAYS = 14;
/** Con diez rubros, un mes entero de barridos no entra en el cupo: por eso no es un mes. */
const SWEEP_EVERY_DAYS = 33;
/** Un barrido flaco se reintenta a los días que dice, según cuántos van. */
const RETRY_SWEEP_DAYS = [3, 14];
/** Dos barridos flacos que traen casi lo mismo dicen la verdad: ésos son los que hay. */
const SAME_FOUND = 0.1;
const DETAILS_EVERY_DAYS = 90;
const SITE_EVERY_DAYS = 30;
const DETAILS_RETRY_DAYS = [3, 14, 60];
const SITE_RETRY_DAYS = [3, 14, 30];
/** Claude no contestó: mañana, detrás de los que nunca se preguntaron. Contestó algo que no sirve: el mes que viene. */
const SILENT_RETRY_DAYS = [1];
const UNUSABLE_RETRY_DAYS = [30, 90];
const SITE_LANES = 4;
/** Fichas seguidas sin respuesta con las que se deja de preguntar en esta corrida. */
const OUTAGE = 6;

export interface RunOptions {
  store: Store;
  googleBase: string;
  locate: LocateBarrio;
  now: Date;
  day: string;
  /** Hora límite para empezar a leer otro sitio u otra respuesta. */
  until: number;
  /** Sólo este rubro (`--rubro=`), aunque no le toque. */
  only?: string;
  /** Sin pedidos a Google: sólo sitios, lecturas y publicación. */
  noGoogle?: boolean;
  ask?: (rubro: Rubro, take: TakeCall) => { ask: AskNearby; spent: () => boolean };
  details?: (placeId: string, reviews: boolean) => Promise<PlaceDetails | "gone" | null>;
  survey?: typeof readSite;
  read?: typeof askReading;
  opinions?: typeof askOpinions;
  /** Sin él (falta la clave) nadie pregunta, y los teléfonos no se guardan. */
  whatsapp?: WhatsappReader | null;
  /** Los números que pidieron la baja, por su hash. */
  optedOut?: ReadonlySet<string>;
  wait?: (ms: number) => Promise<void>;
  log?: (line: string) => void;
}

const addDays = (day: string, days: number): string => new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);

const failedAgain = (before: Retry | null, day: string, waits: readonly number[]): Retry => {
  const tries = (before?.tries ?? 0) + 1;
  return { tries, after: addDays(day, waits[Math.min(tries, waits.length) - 1]) };
};
const waiting = (retry: Retry | null, day: string): boolean => !!retry && retry.after > day;

/** Lo que se sabe del negocio, con lo que Google dice hoy. */
export const refreshed = (
  before: BusinessPlace | undefined,
  facts: NonNullable<ReturnType<typeof placeFacts>>,
  taken: Set<string>,
  sweep: string
): BusinessPlace => {
  const slug = before?.slug ?? slugFor(facts, taken);
  taken.add(slug);
  return {
    details: null,
    phone: null,
    whatsapp: null,
    site: null,
    reading: null,
    opinions: null,
    unread: null,
    detailsRetry: null,
    siteRetry: null,
    readingRetry: null,
    ...before,
    ...facts,
    slug,
    sweep,
    firstSeen: before?.firstSeen ?? facts.seenAt,
  };
};

/**
 * El rubro que hoy se barre. Primero los publicados, el que quedó sin cerrar y después el más atrasado: el cupo del mes
 * es uno solo, y llenar un rubro nuevo antes de releerlos los deja sin fecha y los saca del sitio.
 */
async function dueRubro(store: Store, day: string, only?: string): Promise<Rubro | null> {
  if (only) return rubroOf(only);
  const states = await Promise.all(RUBROS.map(async rubro => ({ rubro, state: await store.state(rubro.key) })));
  const due = states.filter(({ state }) => {
    if (state.state) return true;
    if (state.sweptAt && daysBetween(state.sweptAt, day) < SWEEP_EVERY_DAYS) return false;
    return !state.thin || daysBetween(state.startedAt ?? day, day) >= RETRY_SWEEP_DAYS[Math.min(state.thin.times, RETRY_SWEEP_DAYS.length) - 1];
  });
  const turn = ({ state }: (typeof due)[number]): number => (state.sweptAt ? 0 : 2) + (state.state ? 0 : 1);
  // `sort` es estable: entre los nunca barridos manda el orden de RUBROS.
  return due.sort((a, b) => turn(a) - turn(b) || (a.state.sweptAt ?? "").localeCompare(b.state.sweptAt ?? ""))[0]?.rubro ?? null;
}

async function sweep(rubro: Rubro, options: RunOptions, take: TakeCall, log: (line: string) => void): Promise<boolean> {
  const { store, day } = options;
  const saved = await store.state(rubro.key);
  const startedAt = saved.state ? (saved.startedAt ?? day) : day;
  const known = new Map((await store.places(rubro.key)).map(place => [place.placeId, place]));
  const taken = new Set([...known.values()].map(place => place.slug));
  const google = (options.ask ?? ((which, permit) => nearbyAsker(options.googleBase, which, permit)))(rubro, take);

  const end = await runSweep(saved.state ?? newSweep(saved.plan, rubro.searches.length), {
    ask: google.ask,
    mayAsk: () => !google.spent(),
    wait: options.wait,
    async onCell(raws, state) {
      const fresh = raws.flatMap(raw => {
        const facts = placeFacts(raw, rubro, options.locate, day);
        const before = known.get((raw as { place_id?: string })?.place_id ?? "");
        // Google lo sigue mostrando, pero cambió de nombre o la regla del rubro ya no lo toma.
        if (!facts) return before ? [Object.assign(before, { status: "ajeno" as const, sweep: startedAt })] : [];
        const place = refreshed(before, facts, taken, startedAt);
        known.set(place.placeId, place);
        return [place];
      });
      await store.savePlaces(fresh);
      await store.saveState(rubro.key, { ...saved, startedAt, state });
    },
  });
  const found = [...known.values()].filter(place => place.sweep === startedAt && place.status !== "ajeno").length;
  if (end.pending.length) {
    log(
      `${rubro.key}: el barrido sigue en la próxima corrida (${found} negocios, faltan ${end.pending.length} cuadrados${end.outage ? "; Google no contesta" : ""})`
    );
    return !end.outage;
  }
  const down = end.failed * 10 > end.leaves.length;
  const agreed = !end.failed && !!saved.thin && Math.abs(found - saved.thin.found) <= saved.thin.found * SAME_FOUND;
  if (down || (sweepIsThin(found, saved.found) && !agreed)) {
    // Sin plan: la próxima vez empieza de cero, por si el plan viejo era el problema.
    await store.saveState(rubro.key, { ...saved, startedAt, state: null, plan: [], thin: { times: (saved.thin?.times ?? 0) + 1, found } });
    log(`${rubro.key}: barrido descartado, ${found} negocios contra ${saved.found} de la vez anterior y ${end.failed} cuadrados sin respuesta`);
    return false;
  }
  await store.saveState(rubro.key, { sweptAt: day, sweptFrom: startedAt, found, startedAt, state: null, plan: end.leaves, thin: null });
  log(`${rubro.key}: ${found} negocios en ${end.leaves.length} cuadrados (${end.failed} sin respuesta)`);
  return true;
}

/** Los que faltaron en el último barrido bueno, después los que nunca se miraron en el orden de RUBROS, de más a menos opiniones. */
function detailsQueue(places: readonly BusinessPlace[], states: ReadonlyMap<string, RubroState>, day: string): BusinessPlace[] {
  const missing = (place: BusinessPlace): boolean => {
    const from = states.get(place.rubro)?.sweptFrom ?? "";
    return place.sweep < from && place.seenAt < from;
  };
  const rank = (place: BusinessPlace): number => (missing(place) ? 0 : place.details ? 2 : 1);
  const turn = (place: BusinessPlace): number => RUBROS.findIndex(rubro => rubro.key === place.rubro);
  return places
    .filter(
      place =>
        isOpen(place) &&
        !waiting(place.detailsRetry, day) &&
        (missing(place) || !place.details || place.details.photo === undefined || daysBetween(place.details.readAt, day) >= DETAILS_EVERY_DAYS)
    )
    .sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? turn(a) - turn(b) : 0) || b.reviews - a.reviews);
}

/** ¿Esa ficha ya no va en este rubro? Cambió de nombre o de tipo, o Google la juntó con otra que ya está. */
const moved = (place: BusinessPlace, { placeId, name, types }: PlaceDetails, known: ReadonlySet<string>): boolean => {
  const rubro = rubroOf(place.rubro)!;
  return (!!name && !belongsTo(rubro, name, types)) || (placeId !== place.placeId && known.has(`${place.rubro} ${placeId}`));
};

async function lookUpDetails(
  queue: readonly BusinessPlace[],
  known: ReadonlySet<string>,
  options: RunOptions,
  take: TakeCall
): Promise<{ read: number; down: boolean }> {
  const { day } = options;
  const ask = options.details ?? ((placeId, reviews) => readDetails(options.googleBase, placeId, reviews));
  let read = 0;
  let inARow = 0;
  for (const place of queue.slice(0, DETAILS_PER_RUN)) {
    if (inARow >= OUTAGE || !(await take("details"))) break;
    const details = await ask(place.placeId, place.reviews >= OPINIONS_MIN);
    if (details) {
      inARow = 0;
      read++;
      place.detailsRetry = null;
    } else {
      inARow++;
      place.detailsRetry = failedAgain(place.detailsRetry, day, DETAILS_RETRY_DAYS);
    }
    if (details === "gone" || details?.status === "CLOSED_PERMANENTLY") place.status = "cerrado";
    else if (details && moved(place, details, known)) place.status = "ajeno";
    else if (details) {
      const siteOf = (website: string | null | undefined): string => siteKey(ownWebsite(website ?? null) ?? "");
      // Lo que decía el sitio anterior no es de éste.
      if (siteOf(place.details?.website) !== siteOf(details.website)) Object.assign(place, { site: null, reading: null, siteRetry: null, readingRetry: null });
      place.status = details.status === "CLOSED_TEMPORARILY" ? "cerrado-por-ahora" : "abierto";
      place.details = { readAt: day, website: details.website, hours: hoursOf(details.hours, day), photo: details.photo };
      place.phone = options.whatsapp && details.phone ? { since: day, number: details.phone } : null;
      // Lo averiguado era de otro número.
      if (place.whatsapp && place.whatsapp.hash !== phoneHash(details.phone)) place.whatsapp = null;
      const texts = opinionTexts(details.reviews);
      place.unread = texts && { since: day, texts };
      // Quedaron muy pocas escritas: lo contado antes ya no las describe.
      if (!texts) place.opinions = null;
      place.seenAt = day;
    }
    await options.store.savePlaces([place]);
  }
  return { read, down: inARow >= OUTAGE };
}

/** Los negocios que comparten sitio web, juntos: una cadena se lee una vez. */
function bySite(places: readonly BusinessPlace[]): { website: string; places: BusinessPlace[] }[] {
  const groups = new Map<string, { website: string; places: BusinessPlace[] }>();
  for (const place of places) {
    const website = !isOpen(place) ? null : ownWebsite(place.details?.website ?? null);
    if (!website) continue;
    const key = `${place.rubro} ${siteKey(website)}`;
    const group = groups.get(key) ?? { website, places: [] };
    group.places.push(place);
    groups.set(key, group);
  }
  return [...groups.values()];
}

async function readSites(groups: ReturnType<typeof bySite>, options: RunOptions): Promise<number> {
  const { day, store } = options;
  const survey = options.survey ?? readSite;
  // Sin `whatsapp` es una lectura de antes de que se buscara.
  const fresh = (site: BusinessPlace["site"] | undefined): boolean => site?.whatsapp !== undefined && daysBetween(site.readAt, day) < SITE_EVERY_DAYS;
  const due = groups.filter(({ places }) => {
    const site = places.find(place => place.site)?.site;
    return (
      (!fresh(site) || places.some(place => !place.site)) && !places.some(place => waiting(place.siteRetry, day))
    );
  });
  let read = 0;
  const lane = async (): Promise<void> => {
    while (due.length && Date.now() < options.until) {
      const { website, places } = due.shift()!;
      const known = places.find(place => fresh(place.site));
      // Un local nuevo de una cadena ya leída toma lo que ya se sabe.
      const site = known?.site ?? (await survey(website, day).catch(() => null));
      for (const place of places) {
        if (site) Object.assign(place, { site, siteRetry: null, readingRetry: known?.readingRetry ?? null, ...(known && { reading: known.reading }) });
        else place.siteRetry = failedAgain(place.siteRetry, day, SITE_RETRY_DAYS);
      }
      if (site) read++;
      await store.savePlaces(places);
    }
  };
  await Promise.all(Array.from({ length: SITE_LANES }, lane));
  return read;
}

async function readWithClaude(groups: ReturnType<typeof bySite>, options: RunOptions): Promise<{ asked: number; read: number }> {
  const read = options.read ?? askReading;
  const stale = groups
    .filter(
      ({ places: [{ site, reading, readingRetry, rubro }] }) =>
        !!site?.pages.length && !waiting(readingRetry, options.day) && reading?.hash !== readingHash(rubro, site.pages)
    )
    // Los que ya fallaron, al final: dos que nunca contestan no pueden tapar a los demás.
    .sort((a, b) => (a.places[0].readingRetry?.tries ?? 0) - (b.places[0].readingRetry?.tries ?? 0));
  let asked = 0;
  let done = 0;
  let silent = 0;
  // De a uno: el plan se comparte con las sesiones del dueño. Dos sin respuesta y se deja para mañana.
  for (const { places } of stale) {
    if (asked >= READINGS_PER_RUN || silent >= 2 || Date.now() >= options.until) break;
    if (!(await options.store.take(`readings.${options.day}`, READINGS_PER_DAY))) break;
    asked++;
    const [{ rubro, name, site }] = places;
    const reading = await read(rubroOf(rubro)!, name, site!.pages, options.day);
    silent = reading ? 0 : silent + 1;
    for (const place of places) {
      if (reading && reading !== "unusable") Object.assign(place, { reading, readingRetry: null });
      else place.readingRetry = failedAgain(place.readingRetry, options.day, reading ? UNUSABLE_RETRY_DAYS : SILENT_RETRY_DAYS);
    }
    if (reading && reading !== "unusable") done++;
    await options.store.savePlaces(places);
  }
  return { asked, read: done };
}

/** Lo que dicen las opiniones recién traídas, contado. El texto se borra al leerlo o al vencer. */
async function readOpinions(places: readonly BusinessPlace[], options: RunOptions): Promise<number> {
  const { day, store } = options;
  const ask = options.opinions ?? askOpinions;
  const pending = places.filter(place => place.unread && isOpen(place));
  const expired = places.filter(place => place.unread && (!isOpen(place) || daysBetween(place.unread.since, day) > UNREAD_DAYS));
  for (const place of expired) place.unread = null;
  if (expired.length) await store.savePlaces(expired);
  const batches = RUBROS.flatMap(rubro => {
    const own = pending.filter(place => place.rubro === rubro.key && place.unread).sort((a, b) => b.reviews - a.reviews);
    return Array.from({ length: Math.ceil(own.length / OPINIONS_BATCH) }, (_, index) => own.slice(index * OPINIONS_BATCH, (index + 1) * OPINIONS_BATCH));
  });
  let read = 0;
  let silent = 0;
  for (let asked = 0; batches.length && asked < OPINIONS_PER_RUN && silent < 2 && Date.now() < options.until; asked++) {
    if (!(await store.take(`readings.${day}`, READINGS_PER_DAY))) break;
    const batch = batches.shift()!;
    const counted = await ask(
      batch[0].rubro,
      batch.map(place => place.unread!.texts),
      day
    );
    silent = counted ? 0 : silent + 1;
    if (!counted) continue;
    // Una tanda que contestó cualquier cosa se pregunta de a uno; el que solo tampoco se entiende queda sin contar.
    if (counted === "unusable" && batch.length > 1) {
      batches.push(...batch.map(place => [place]));
      continue;
    }
    batch.forEach((place, index) => Object.assign(place, { unread: null, opinions: counted === "unusable" ? null : counted[index] }));
    if (counted !== "unusable") read += batch.length;
    await store.savePlaces(batch);
  }
  return read;
}

/** Cada guardado espera al anterior y escribe lo que el negocio tenga en ese momento. */
function savingInOrder(store: Store): Store {
  let last: Promise<unknown> = Promise.resolve();
  return {
    ...store,
    savePlaces: places => {
      const saved = last.catch(() => undefined).then(() => store.savePlaces(places));
      last = saved;
      return saved;
    },
  };
}

/** Devuelve false si algo falló y hay que mirarlo (la corrida sale con 1). */
export async function runNegocios(options: RunOptions): Promise<boolean> {
  const { store, day, now } = options;
  const log = options.log ?? ((line: string) => console.log(`[negocios] ${line}`));
  const month = day.slice(0, 7);
  const cap = LEFT_IN_MONTH[month] ?? { nearby: NEARBY_PER_MONTH, details: DETAILS_PER_MONTH };
  const take: TakeCall = async kind =>
    kind === "nearby"
      ? (await store.take(`calls.${day}.nearby`, NEARBY_PER_DAY)) && store.take(`calls.${month}.nearby`, cap.nearby)
      : store.take(`calls.${month}.details`, cap.details);
  let ok = true;

  const swept = new Set<string>();
  let due = options.noGoogle ? null : await dueRubro(store, day, options.only);
  while (due) {
    ok = await sweep(due, options, take, log);
    swept.add(due.key);
    // Uno por día alcanza para releerlos a todos. Los que nunca se publicaron van seguidos, para no esperar una semana.
    const next = options.only || !ok || Date.now() >= options.until ? null : await dueRubro(store, day);
    due = next && !swept.has(next.key) && !(await store.state(next.key)).sweptAt ? next : null;
  }

  const rubros = options.only ? RUBROS.filter(rubro => rubro.key === options.only) : RUBROS;
  const states = new Map(await Promise.all(rubros.map(async rubro => [rubro.key, await store.state(rubro.key)] as const)));
  const places = (await Promise.all(rubros.map(rubro => store.places(rubro.key)))).flat();
  const publish = async (report: (line: string) => void): Promise<void> => {
    for (const rubro of rubros) {
      const state = states.get(rubro.key)!;
      // El primer barrido lleva días: lo encontrado sale mientras se completa.
      const sweptAt = state.sweptAt ?? (state.state ? day : null);
      if (!sweptAt) continue;
      const snapshot = buildSnapshot(
        places.filter(place => place.rubro === rubro.key),
        rubro,
        sweptAt,
        now,
        day
      );
      if (!snapshot.entries.length) continue;
      await store.publish(snapshot);
      const having = (what: (entry: (typeof snapshot.entries)[number]) => unknown): number => snapshot.entries.filter(what).length;
      report(
        `${rubro.key}: ${snapshot.entries.length} publicados, ${having(entry => entry.website)} con sitio, ${having(entry => entry.services.length)} con servicios, ${having(entry => entry.prices.length)} con precios, ${having(entry => entry.opinions)} con opiniones leídas`
      );
    }
  };
  // Lo recién barrido sale ya: los sitios web pueden llevar otra media hora.
  if (swept.size) await publish(() => undefined);
  if (!options.noGoogle) {
    const queue = detailsQueue(places, states, day);
    const known = new Set(places.map(place => `${place.rubro} ${place.placeId}`));
    const { read, down } = await lookUpDetails(queue, known, options, take);
    log(`${read} fichas de Google leídas, ${queue.length - read} en cola`);
    if (down) log("Google no contesta las fichas: se sigue en la próxima corrida");
    ok &&= !down;
  }
  await dropContacts(places, options);
  if (options.whatsapp) {
    log(await checkPhones(places, options.whatsapp, options));
    // Quién tiene WhatsApp ya se sabe: que salga antes de leer los sitios.
    await publish(() => undefined);
  }
  // Los perfiles van de a uno y con pausa: no esperan a los sitios ni a Claude, ni ellos a los perfiles.
  // Guardan los mismos documentos: en fila, para que uno no pise lo que acaba de guardar el otro.
  const lined = { ...options, store: savingInOrder(store) };
  const profiles =
    options.whatsapp &&
    readProfiles(places, options.whatsapp, lined).catch((error: Error) => {
      ok = false;
      return `los perfiles de WhatsApp se cortaron: ${error.message}`;
    });
  const groups = bySite(places);
  const sites = await readSites(groups, lined);
  await dropContacts(places, lined);
  if (options.whatsapp) log(await checkSiteNumbers(places, options.whatsapp, lined));
  const claude = await readWithClaude(groups, lined);
  const opinions = await readOpinions(places, lined);
  log(`${sites} sitios web leídos; opiniones de ${opinions} negocios; Claude leyó ${claude.read} de ${claude.asked}`);
  if (profiles) log(await profiles);

  await publish(log);
  return ok;
}
