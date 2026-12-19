// The browser half of the Facebook reader. It ATTACHES to the logged-in Chrome that pm2
// `facebook_profile_browser` keeps alive on the 104 box (the same contract as the trustpilot bridge
// on :9657, which only offers text search and drops the GraphQL fields): it opens its own tabs,
// closes them, and disconnects without ever closing the browser. A login or checkpoint page ends
// Facebook for the run — never retried, never "fixed" from here.
//
// Lists are read with the shared scroller (classes/facebook/browser.ts): to the bottom, or to a
// cap, with the cards taken from the GraphQL stream. Until 2026-10-09 this file scrolled a fixed
// number of screens and never knew whether the list had ended; measured on `carfbcards` over the
// previous 72 h, the daily run found 188 cars that no hourly run had seen, and 35 % of new cards
// were first read more than 2 h after they were published.
import type { Browser } from "puppeteer-core";
import { FacebookSessionError, connectFacebookBrowser, readFacebookPageTexts, scrollFacebookList, sleep } from "../../facebook/browser";
import { FACEBOOK_SESSION_PAUSE_HOURS, acquireFacebookSeat, pauseFacebookInstance, type FacebookSeat } from "../../facebook/instances";
import type { ReleaseFacebookProfile } from "../../facebook/lock";
import { UY_INTERIOR_ANCHORS, UY_INTERIOR_ANCHOR_RADIUS_KM } from "../../facebook/anchors";
import { FACEBOOK_BUSY_NOTE, marketplaceListUrl, type MarketplaceSearch } from "../../facebook/search";
import { FB_VEHICLES_CATEGORY, fbCardsFromText, fbItemFromTexts, type FbCard, type FbItem } from "./facebook";

// One class for every Marketplace reader: the shared scroller throws this one on a login page.
export { FacebookSessionError };
// One gate for every Marketplace reader: see classes/facebook/browser.ts for why `error` passes.
export { facebookSessionOk } from "../../facebook/browser";

const FEED_URL = "https://www.facebook.com/marketplace/montevideo/vehicles?sortBy=creation_time_descend";
const searchUrl = (query: string): string => `https://www.facebook.com/marketplace/montevideo/search?query=${encodeURIComponent(query)}`;
const itemUrl = (id: string): string => `https://www.facebook.com/marketplace/item/${id}/`;

/**
 * The vehicles the newest-first feed never reaches: it is read until it ends or reaches 6 h back,
 * so a car published last month only shows up if Facebook ranks it into a search. Measured
 * 2026-10-11, 30 scrolls each, against the 30.309 cards ever stored (the feed itself: 89 % stored):
 * the category in Facebook's own order 37 % stored (141 new); split by Facebook's price filter,
 * 1–8.000 41 % (209), 8.000–15.000 31 % (182), 15.000–30.000 40 % (221), 30.000 and up 32 % (207);
 * from other anchors, Rivera 13 % (150), Salto 40 % (185), Maldonado 53 % (119), Colonia 52 % (118),
 * most of them cars of the interior; and two words no brand search says, "camioneta" 33 % (228) and
 * "auto" 38 % (130). Measured again the next day, with those already stored: Facebook's year filter
 * splits the category as well as the price does (up to 2005 70 % stored, 109 new; 2006–2012 68 %,
 * 133; 2013–2018 67 %, 137; 2019 on 49 %, 139), "pick up" 67 % (67), "utilitario" 73 % (72), "vendo
 * auto" 63 % (63) and "furgon" 80 % (57). A
 * radius did not make a town of the vehicles category (Tacuarembó, Paysandú, Durazno and Rocha within
 * 60 km were mostly Montevideo), so the interior stays four anchors without one. Read by the daily
 * run only, after the feed and before the brand searches.
 */
export const FB_VEHICLE_LISTS: readonly MarketplaceSearch[] = [
  { location: "montevideo", query: "vehículos", category: "vehicles" },
  ...[[1, 8_000], [8_000, 15_000], [15_000, 30_000]].map(([minPrice, maxPrice]) => ({
    location: "montevideo", query: `vehículos ${minPrice}–${maxPrice}`, category: "vehicles", params: { minPrice: minPrice!, maxPrice: maxPrice! },
  })),
  { location: "montevideo", query: "vehículos 30.000+", category: "vehicles", params: { minPrice: 30_000 } },
  ...["rivera", "salto", "maldonado", "colonia-del-sacramento"].map(location => ({ location, query: "vehículos", category: "vehicles" })),
  ...[[0, 2005], [2006, 2012], [2013, 2018], [2019, 0]].map(([minYear, maxYear]) => ({
    location: "montevideo", query: `vehículos ${minYear || ""}–${maxYear || ""}`, category: "vehicles",
    params: { ...(minYear ? { minYear } : {}), ...(maxYear ? { maxYear } : {}) },
  })),
  { location: "montevideo", query: "camioneta" },
  { location: "montevideo", query: "auto" },
  { location: "montevideo", query: "pick up" },
  { location: "montevideo", query: "utilitario" },
  { location: "montevideo", query: "vendo auto" },
  { location: "montevideo", query: "furgon" },
];

/**
 * Model names, the way sellers title a car without its brand ("Gol g5 2011", "Onix 2021", "Kwid
 * 2019"): a brand search never ranks those, and the category lists cut before reaching them.
 * Measured 2026-10-14, 30 scrolls each, identified with the production dictionary: cars that were
 * not published (no card of the last 4 days) — kwid 146, onix 137, sandero 105, gol 84, hb20 75,
 * saveiro 72, celerio 63, "peugeot 208" 63, strada 48, corsa 40, clio 37; together about 880, with
 * Facebook publishing 3.529. "fiesta" found 26, and 160 vehicles among 841 party dresses: out. A bare
 * number names nothing, so 208 goes with its brand. Read after the deep lists, before the brands.
 */
export const FB_MODEL_LISTS: readonly MarketplaceSearch[] = [
  "kwid", "onix", "sandero", "gol", "hb20", "saveiro", "celerio", "peugeot 208", "corsa", "strada", "clio",
].map(query => ({ location: "montevideo", query }));

/**
 * The interior's own towns (2026-12-19). The four anchors above are read WITHOUT a radius, so each is
 * a national slice in Facebook's order, not the town; the department capitals left out of them had
 * no list of their own, and on 2026-12-19 72 % of the cards of the last three days were Montevideo
 * or Canelones, where 55 % of the people live. These read the capital itself, within the radius the
 * rentals measured (classes/facebook/anchors.ts). A text search, not the vehicles category: the
 * category within a radius was measured on 2026-10-11 to answer mostly Montevideo (see above), while
 * a search within it answers the town (the lawn mowers, 2026-12-19: Paysandú, Tacuarembó, Rocha,
 * Durazno and Artigas from their own anchors, none before). Canelones is left out: within 40 km it
 * is Montevideo's edge, which the feed already reads. A small town's list can end on its first page,
 * so they are `narrow` and never count toward the throttle. Read after the model lists, before the
 * brands.
 */
const READ_NATIONALLY = new Set(FB_VEHICLE_LISTS.map(list => list.location));
export const FB_INTERIOR_LISTS: readonly MarketplaceSearch[] = UY_INTERIOR_ANCHORS
  .filter(location => location !== "canelones" && !READ_NATIONALLY.has(location))
  .map(location => ({ location, query: "auto", params: { radius: UY_INTERIOR_ANCHOR_RADIUS_KM }, narrow: true }));

/**
 * Las búsquedas de MOTOS (2026-11-23). Este lector no publica motos: guarda toda tarjeta que ve en
 * `carfbcards`, y de ahí las lee el directorio de motos (classes/motos/sources/facebook.ts), que ese
 * día sacaba sus 34 motos de Marketplace sólo de lo que el feed y las búsquedas de AUTOS traían de
 * rebote. Van al FINAL de la corrida diaria, después de las marcas de autos (facebookRun.ts): sólo
 * gastan el presupuesto que los autos dejaron, y la regla de novedad las corta si no suman.
 * Palabras que un vendedor de moto escribe y uno de auto no: "moto"/"motos" y las marcas que sólo
 * hacen motos y concentran la oferta usada (Yumbo, Baccio, Winner, Zanella, Keeway).
 */
export const FB_MOTO_QUERIES: readonly string[] = ["moto", "motos", "yumbo", "baccio", "winner", "zanella", "keeway", "scooter"];

/**
 * A first page this full (cards of any category) that never grows is Facebook's throttle, not a
 * short list. The vehicles feed's first page holds ~20 cards, 17 of them vehicles (2026-10-09).
 */
const STALL_FLOOR = 15;
/**
 * Cards older than the reach-back a newest-first feed must show before it counts as read far
 * enough. More than one: the feed slips a few older "suggested" cards in near the top.
 */
const OLD_CARDS_TO_STOP = 10;

export interface FacebookListBudget {
  maxScrolls: number;
  stagnantRounds: number;
  /** Newest-first lists only: stop once the list reaches this far back. */
  reachBackHours?: number;
}

export interface FacebookRead {
  cards: FbCard[];
  items: FbItem[];
  /** Item pages opened that did not carry the listing: stored, so the queue waits (see fbDetailQueue). */
  missed: string[];
  pages: number;
  lists: number;
  /** Lists that ran out of listings (or reached back far enough). */
  exhausted: number;
  /** Lists whose full first page never grew: the throttle. */
  stalled: number;
  /** Category lists not read because Facebook had stopped loading category feeds (see below). */
  skipped: number;
  note: string | null;
  sessionLost: boolean;
  busy: boolean;
}

export async function readFacebookVehicles(options: {
  feed: FacebookListBudget;
  /** Deep lists read after the feed and before the searches (FB_VEHICLE_LISTS). */
  lists?: readonly MarketplaceSearch[];
  list?: FacebookListBudget;
  queries: readonly string[];
  query: FacebookListBudget;
  /**
   * Stop a deep list or a search once its last `rounds` scrolls added fewer than `minNew` vehicles the
   * run had not seen (see classes/facebook/search.ts). Never the feed: it is the newest cars.
   */
  runNovelty?: { rounds: number; minNew: number };
  /** Given the cards read so far, which item pages to open (see fbDetailQueue). */
  itemIds: (cards: readonly FbCard[]) => Promise<string[]>;
  itemGapMs: number;
  maxDurationMs: number;
  lockWaitMs: number;
  connect?: () => Promise<Browser>;
  lock?: (owner: string, waitMs: number) => Promise<ReleaseFacebookProfile | null>;
}): Promise<FacebookRead> {
  const cards = new Map<string, FbCard>();
  const items: FbItem[] = [];
  const result: FacebookRead = { cards: [], items, missed: [], pages: 0, lists: 0, exhausted: 0, stalled: 0, skipped: 0, note: null, sessionLost: false, busy: false };
  // Whichever profile browser is free; autos starts on the backup session when it has one
  // (classes/facebook/instances.ts). A test that injects its lock names no instance.
  const injected = options.lock ? await options.lock("autos", options.lockWaitMs) : null;
  const seat: FacebookSeat | null = options.lock
    ? injected && { instance: null, release: injected }
    : await acquireFacebookSeat("autos", options.lockWaitMs);
  if (!seat) {
    result.busy = true;
    result.note = FACEBOOK_BUSY_NOTE;
    return result;
  }
  const release = seat.release;
  const deadline = Date.now() + options.maxDurationMs;
  let browser: Browser | null = null;
  // Facebook throttles category feeds and text searches apart (classes/facebook/search.ts,
  // `stopOnStalls`): on 2026-10-15 the feed and the first category list stopped at their first page
  // and the run ended there, 22 cards, without the eleven model and twenty brand searches that would
  // have loaded. Two stalled lists of a kind in a row stop that kind; the text searches carry on.
  type Kind = "category" | "search";
  const stalledInARow: Record<Kind, number> = { category: 0, search: 0 };
  const throttled: Record<Kind, boolean> = { category: false, search: false };

  /** Reads one list and records whether its kind is being throttled. */
  const readList = async (
    url: string, kind: Kind, budget: FacebookListBudget, novelty?: { rounds: number; minNew: number }, narrow = false,
  ): Promise<void> => {
    // Every card the list delivered, of any category: whether Facebook is still sending is the stop
    // signal and the throttle signal; only the vehicles are kept.
    const seenHere = new Set<string>();
    const cutoff = budget.reachBackHours ? Date.now() - budget.reachBackHours * 3_600_000 : null;
    let old = 0;
    const runSizes: number[] = [];
    const spent = novelty
      ? () => {
        runSizes.push(cards.size);
        const back = runSizes.length - 1 - novelty.rounds;
        return back >= 0 && cards.size - runSizes[back]! < novelty.minNew;
      }
      : null;
    const run = await scrollFacebookList(browser!, url, {
      onText: text => {
        for (const card of fbCardsFromText(text)) {
          if (seenHere.has(card.id)) continue;
          seenHere.add(card.id);
          // Searches mix every category; the vehicles feed may carry "suggested" items too.
          if (card.categoryId && card.categoryId !== FB_VEHICLES_CATEGORY) continue;
          if (cutoff !== null && card.createdAt && Date.parse(card.createdAt) < cutoff) old++;
          if (!cards.has(card.id)) cards.set(card.id, card);
        }
      },
      count: () => seenHere.size,
      enough: cutoff !== null ? () => old >= OLD_CARDS_TO_STOP : spent ?? undefined,
      maxScrolls: budget.maxScrolls,
      stagnantRounds: budget.stagnantRounds,
      deadline,
    });
    result.pages++;
    result.lists++;
    if (run.exhausted || run.satisfied) result.exhausted++;
    // A narrow list (a small town within its radius) can honestly end on its first page.
    if (!narrow && !run.satisfied && run.initial >= STALL_FLOOR && seenHere.size <= run.initial) {
      result.stalled++;
      stalledInARow[kind]++;
    } else {
      stalledInARow[kind] = 0;
    }
    // Two full first pages of a kind in a row that never grew: Facebook throttles a session that
    // scrolled a lot (see classes/facebook/search.ts). Insisting only spends the account.
    if (stalledInARow[kind] >= 2) throttled[kind] = true;
  };

  try {
    browser = await (options.connect ?? (() => connectFacebookBrowser(seat.instance?.cdpUrl)))();
    await readList(FEED_URL, "category", options.feed);
    const lists = [
      ...(options.lists ?? []).map(list => ({
        url: marketplaceListUrl(list), kind: (list.category ? "category" : "search") as Kind, budget: options.list ?? options.query,
        narrow: !!list.narrow,
      })),
      ...options.queries.map(query => ({ url: searchUrl(query), kind: "search" as Kind, budget: options.query, narrow: false })),
    ];
    for (const list of lists) {
      if (throttled.search) {
        result.note = "Facebook dejó de cargar más resultados en dos listas seguidas; se corta para no forzar la sesión";
        break;
      }
      if (Date.now() >= deadline) {
        result.note = "presupuesto agotado";
        break;
      }
      if (throttled[list.kind]) {
        result.skipped++;
        continue;
      }
      await sleep(options.itemGapMs);
      await readList(list.url, list.kind, list.budget, options.runNovelty, list.narrow);
    }
    if (result.skipped) {
      const skipped = `Facebook dejó de cargar las listas de categoría; ${result.skipped} salteadas`;
      result.note = result.note ? `${skipped}; ${result.note}` : skipped;
    }
    // Item pages do not scroll: the throttle above does not stop them.
    const ids = await options.itemIds([...cards.values()]);
    for (const id of ids) {
      if (Date.now() >= deadline) {
        result.note = result.note ?? "presupuesto agotado";
        break;
      }
      await sleep(options.itemGapMs);
      const readAt = new Date().toISOString();
      const texts = await readFacebookPageTexts(browser, itemUrl(id));
      result.pages++;
      const item = fbItemFromTexts(id, texts, readAt);
      if (item) items.push(item);
      else result.missed.push(id);
    }
  } catch (error) {
    if (error instanceof FacebookSessionError) {
      // Every reader of this session stops, not only this one.
      pauseFacebookInstance(seat.instance, FACEBOOK_SESSION_PAUSE_HOURS, error.reason);
      result.sessionLost = true;
      result.note = error.message;
    } else {
      // Only the error class and its first words: messages can name URLs.
      result.note = `falla del navegador: ${String((error as Error)?.name || "Error")}`;
    }
  } finally {
    if (browser) browser.disconnect();
    release();
  }
  result.cards = [...cards.values()];
  return result;
}
