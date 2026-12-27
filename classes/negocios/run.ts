// Una corrida del directorio de negocios: a lo sumo un barrido, después las fichas, los sitios web y las
// lecturas de Claude que falten, y al final se publica. Cada respuesta se guarda antes de usarla: una corrida
// cortada sigue donde quedó sin volver a pagar.
import { buildSnapshot, daysBetween, sweepIsThin } from "./build";
import { nearbyAsker, readDetails, type PlaceDetails, type TakeCall } from "./google";
import { hoursOf, placeFacts, slugFor, type LocateBarrio } from "./place";
import { askReading, readingHash } from "./reading";
import { RUBROS, rubroOf, type Rubro } from "./rubros";
import { ownWebsite, readSite, siteKey } from "./site";
import type { Store } from "./store";
import { newSweep, runSweep, type AskNearby } from "./sweep";
import type { BusinessPlace, SiteReading } from "./types";

/** Por mes calendario. El cupo gratis de Google (5.000 de cada uno) lo comparten otros directorios. */
const NEARBY_PER_MONTH = 3_600;
const DETAILS_PER_MONTH = 3_000;
const DETAILS_PER_RUN = 300;
const READINGS_PER_DAY = 300;
const READINGS_PER_RUN = 150;
const SWEEP_EVERY_DAYS = 26;
/** Un barrido flaco o a medias con fallas se reintenta, pero no todos los días. */
const RETRY_SWEEP_DAYS = 3;
const DETAILS_EVERY_DAYS = 180;
const SITE_EVERY_DAYS = 60;
const SITE_RETRY_DAYS = [3, 14, 60];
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
  details?: (placeId: string) => Promise<PlaceDetails | "gone" | null>;
  survey?: typeof readSite;
  read?: typeof askReading;
  wait?: (ms: number) => Promise<void>;
  log?: (line: string) => void;
}

const addDays = (day: string, days: number): string => new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);

/** Lo que se sabe del negocio, con lo que Google dice hoy. */
export const refreshed = (before: BusinessPlace | undefined, facts: Omit<BusinessPlace, "slug" | "firstSeen" | "details" | "site" | "siteRetry" | "reading">, taken: Set<string>): BusinessPlace => {
  const slug = before?.slug ?? slugFor(facts, taken);
  taken.add(slug);
  return { details: null, site: null, siteRetry: null, reading: null, ...before, ...facts, slug, firstSeen: before?.firstSeen ?? facts.seenAt };
};

/** El rubro que hoy se barre: el que quedó a medias, si no el más atrasado. */
async function dueRubro(store: Store, day: string, only?: string): Promise<Rubro | null> {
  if (only) return rubroOf(only);
  const states = await Promise.all(RUBROS.map(async rubro => ({ rubro, state: await store.state(rubro.key) })));
  const halfway = states.find(({ state }) => state.state?.pending.length);
  if (halfway) return halfway.rubro;
  const due = states.filter(({ state }) =>
    (!state.sweptAt || daysBetween(state.sweptAt, day) >= SWEEP_EVERY_DAYS) && (!state.startedAt || daysBetween(state.startedAt, day) >= RETRY_SWEEP_DAYS)
  );
  // `sort` es estable: entre los nunca barridos manda el orden de RUBROS.
  return due.sort((a, b) => (a.state.sweptAt ?? "").localeCompare(b.state.sweptAt ?? ""))[0]?.rubro ?? null;
}

async function sweep(rubro: Rubro, options: RunOptions, take: TakeCall, log: (line: string) => void): Promise<boolean> {
  const { store, day } = options;
  const saved = await store.state(rubro.key);
  const resuming = !!saved.state?.pending.length;
  const startedAt = resuming ? saved.startedAt ?? day : day;
  const known = new Map((await store.places(rubro.key)).map(place => [place.placeId, place]));
  const taken = new Set([...known.values()].map(place => place.slug));
  const google = (options.ask ?? ((which, permit) => nearbyAsker(options.googleBase, which, permit)))(rubro, take);

  const end = await runSweep(resuming ? saved.state! : newSweep(saved.plan), {
    ask: google.ask,
    mayAsk: () => !google.spent(),
    wait: options.wait,
    async onCell(raws, state) {
      const fresh = raws.flatMap(raw => {
        const facts = placeFacts(raw, rubro, options.locate, day);
        if (!facts) return [];
        const place = refreshed(known.get(facts.placeId), facts, taken);
        known.set(place.placeId, place);
        return [place];
      });
      await store.savePlaces(fresh);
      await store.saveState(rubro.key, { ...saved, startedAt, state });
    },
  });
  const found = [...known.values()].filter(place => place.seenAt >= startedAt).length;
  if (end.pending.length) {
    log(`${rubro.key}: el barrido sigue en la próxima corrida (${found} negocios, faltan ${end.pending.length} cuadrados)`);
    return true;
  }
  const down = end.failed * 10 > end.leaves.length;
  if (down || sweepIsThin(found, saved.found)) {
    // Sin plan: la próxima vez empieza de cero, por si el plan viejo era el problema.
    await store.saveState(rubro.key, { ...saved, startedAt, state: null, plan: [] });
    log(`${rubro.key}: barrido descartado, ${found} negocios contra ${saved.found} de la vez anterior y ${end.failed} cuadrados sin respuesta`);
    return false;
  }
  await store.saveState(rubro.key, { sweptAt: day, startedAt, state: null, plan: end.leaves, found });
  log(`${rubro.key}: ${found} negocios en ${end.leaves.length} cuadrados (${end.failed} sin respuesta)`);
  return true;
}

/** Los que faltaron en el último barrido primero, después los que nunca se miraron, de más a menos opiniones. */
function detailsQueue(places: readonly BusinessPlace[], sweptSince: ReadonlyMap<string, string>, day: string): BusinessPlace[] {
  const missing = (place: BusinessPlace): boolean => place.seenAt < (sweptSince.get(place.rubro) ?? "");
  const rank = (place: BusinessPlace): number => (missing(place) ? 0 : place.details ? 2 : 1);
  return places
    .filter(place => place.status !== "cerrado" && (missing(place) || !place.details || daysBetween(place.details.readAt, day) >= DETAILS_EVERY_DAYS))
    .sort((a, b) => rank(a) - rank(b) || b.reviews - a.reviews);
}

async function lookUpDetails(queue: readonly BusinessPlace[], options: RunOptions, take: TakeCall): Promise<{ read: number; down: boolean }> {
  const ask = options.details ?? (placeId => readDetails(options.googleBase, placeId));
  let read = 0;
  let inARow = 0;
  for (const place of queue.slice(0, DETAILS_PER_RUN)) {
    if (inARow >= OUTAGE || !(await take("details"))) break;
    const details = await ask(place.placeId);
    if (!details) {
      inARow++;
      continue;
    }
    inARow = 0;
    read++;
    if (details === "gone" || details.status === "CLOSED_PERMANENTLY") place.status = "cerrado";
    else {
      place.status = details.status === "CLOSED_TEMPORARILY" ? "cerrado-por-ahora" : "abierto";
      place.details = { readAt: options.day, website: details.website, hours: hoursOf(details.hours, options.day) };
      place.seenAt = options.day;
    }
    await options.store.savePlaces([place]);
  }
  return { read, down: inARow >= OUTAGE };
}

/** Los negocios que comparten sitio web, juntos: una cadena se lee una vez. */
function bySite(places: readonly BusinessPlace[]): { website: string; places: BusinessPlace[] }[] {
  const groups = new Map<string, { website: string; places: BusinessPlace[] }>();
  for (const place of places) {
    const website = place.status === "cerrado" ? null : ownWebsite(place.details?.website ?? null);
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
  const due = groups.filter(({ places }) => {
    const site = places.find(place => place.site)?.site;
    const wait = places.find(place => place.siteRetry)?.siteRetry;
    return (!site || daysBetween(site.readAt, day) >= SITE_EVERY_DAYS || places.some(place => !place.site)) && (!wait || wait.after <= day);
  });
  let read = 0;
  const lane = async (): Promise<void> => {
    while (due.length && Date.now() < options.until) {
      const { website, places } = due.shift()!;
      const known = places.find(place => place.site && daysBetween(place.site.readAt, day) < SITE_EVERY_DAYS);
      // Un local nuevo de una cadena ya leída toma lo que ya se sabe.
      const site = known?.site ?? (await survey(website, day).catch(() => null));
      for (const place of places) {
        if (site) Object.assign(place, { site, siteRetry: null, ...(known && { reading: known.reading }) });
        else {
          const tries = (place.siteRetry?.tries ?? 0) + 1;
          place.siteRetry = { tries, after: addDays(day, SITE_RETRY_DAYS[Math.min(tries, SITE_RETRY_DAYS.length) - 1]) };
        }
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
  const stale = groups.filter(({ places }) => {
    const [{ site, reading, rubro }] = places;
    return !!site?.pages.length && reading?.hash !== readingHash(rubro, site.pages);
  });
  let asked = 0;
  let done = 0;
  let silent = 0;
  // De a uno: el plan se comparte con las sesiones del dueño. Dos sin respuesta y se deja para mañana.
  for (const { places } of stale) {
    if (asked >= READINGS_PER_RUN || silent >= 2 || Date.now() >= options.until) break;
    if (!(await options.store.take(`readings.${options.day}`, READINGS_PER_DAY))) break;
    asked++;
    const [{ rubro, name, site }] = places;
    const reading: SiteReading | null = await read(rubroOf(rubro)!, name, site!.pages, options.day);
    if (!reading) {
      silent++;
      continue;
    }
    silent = 0;
    done++;
    for (const place of places) place.reading = reading;
    await options.store.savePlaces(places);
  }
  return { asked, read: done };
}

/** Devuelve false si algo falló y hay que mirarlo (la corrida sale con 1). */
export async function runNegocios(options: RunOptions): Promise<boolean> {
  const { store, day, now } = options;
  const log = options.log ?? ((line: string) => console.log(`[negocios] ${line}`));
  const month = day.slice(0, 7);
  const take: TakeCall = kind => store.take(`calls.${month}.${kind}`, kind === "nearby" ? NEARBY_PER_MONTH : DETAILS_PER_MONTH);
  let ok = true;

  const due = options.noGoogle ? null : await dueRubro(store, day, options.only);
  if (due) ok = await sweep(due, options, take, log);

  const rubros = options.only ? RUBROS.filter(rubro => rubro.key === options.only) : RUBROS;
  const states = new Map(await Promise.all(rubros.map(async rubro => [rubro.key, await store.state(rubro.key)] as const)));
  const places = (await Promise.all(rubros.map(rubro => store.places(rubro.key)))).flat();
  if (!options.noGoogle) {
    const since = new Map([...states].filter(([, state]) => state.sweptAt).map(([key, state]) => [key, state.startedAt ?? state.sweptAt!]));
    const queue = detailsQueue(places, since, day);
    const { read, down } = await lookUpDetails(queue, options, take);
    log(`${read} fichas de Google leídas, ${queue.length - read} en cola`);
    if (down) log("Google no contesta las fichas: se sigue en la próxima corrida");
    ok &&= !down;
  }
  const groups = bySite(places);
  const sites = await readSites(groups, options);
  const claude = await readWithClaude(groups, options);
  log(`${sites} sitios web leídos; Claude leyó ${claude.read} de ${claude.asked}`);

  for (const rubro of rubros) {
    const { sweptAt } = states.get(rubro.key)!;
    if (!sweptAt) continue;
    const snapshot = buildSnapshot(places.filter(place => place.rubro === rubro.key), rubro, sweptAt, now, day);
    if (!snapshot.entries.length) continue;
    await store.publish(snapshot);
    const having = (what: (entry: (typeof snapshot.entries)[number]) => unknown): number => snapshot.entries.filter(what).length;
    log(`${rubro.key}: ${snapshot.entries.length} publicados, ${having(entry => entry.website)} con sitio, ${having(entry => entry.services.length)} con servicios, ${having(entry => entry.prices.length)} con precios`);
  }
  return ok;
}
