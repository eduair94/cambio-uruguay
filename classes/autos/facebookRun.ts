// One Facebook pass of the used-car job: read cards (and a capped number of item pages), store
// them privately, then turn every card of the last 4 days that names a dated car into a listing.
import type { CarDictionary } from "./catalog/dictionary";
import { fbCardToCar, fbDetailQueue, type FbCard, type FbItem, type FbStoredCard } from "./sources/facebook";
import { facebookAnySessionOk } from "../facebook/instances";
import { FB_INTERIOR_LISTS, FB_MODEL_LISTS, FB_MOTO_QUERIES, FB_VEHICLE_LISTS, readFacebookVehicles } from "./sources/facebookBrowser";
import { loadFbCards, loadFbWanted, saveFbItemMisses, saveFbItems, upsertFbCards } from "./store";
import type { CarSourceResult } from "./types";
import { facebookItemState } from "../facebook/item";
import { recordFacebookDates } from "../fbphotos/dates";
import { loadItemTexts, type ItemText } from "../fbphotos/store";
import { availabilityFromCard, recordFacebookAvailability } from "../fbphotos/unavailable";

const DAY = 86_400_000;
// The daily run reads the newest-first feed to its end (or 150 rounds) and every brand search to
// 20 pages; the hourly one reads the feed until it reaches 6 h back — measured 2026-10-08, 15
// fixed scrolls reached ~1.5 h and missed cars that Facebook surfaces late. The feed loads in
// small pages (~9 cards) and its first one takes 4–5 rounds to follow (measured 2026-10-09), so
// it gets 10 quiet rounds before it counts as ended. The lock wait is for another job's
// Marketplace read (rentals, retail).
// The deep lists (FB_VEHICLE_LISTS, since 2026-10-11) get 40 rounds each and the run 90 minutes
// instead of 45: nineteen lists at ~1.5 minutes. A deep list or a brand search whose last 10
// rounds added fewer than 3 vehicles the run had not seen stops there (`runNovelty`): on 2026-10-11
// the Facebook pass took 72 of its 75 minutes. Eleven model searches since 2026-10-14
// (FB_MODEL_LISTS, ~95 s each) and 115 minutes: on 2026-10-14 the pass took 81 of its 90, the 120
// item pages included, and those are read last, against the same clock.
export const FB_BUDGET = {
  full: {
    feed: { maxScrolls: 150, stagnantRounds: 10 },
    list: { maxScrolls: 40, stagnantRounds: 6 },
    query: { maxScrolls: 20, stagnantRounds: 5 },
    items: 120, minutes: 115, lockWaitMinutes: 30,
    runNovelty: { rounds: 10, minNew: 3 },
  },
  fast: {
    feed: { maxScrolls: 40, stagnantRounds: 10, reachBackHours: 6 },
    query: { maxScrolls: 0, stagnantRounds: 0 },
    items: 15, minutes: 8, lockWaitMinutes: 10,
  },
  itemGapMs: 6_000,
} as const;

/** Cards read now, merged over what was stored (dry runs keep everything in memory). */
export function mergeFbCards(stored: readonly FbStoredCard[], cards: readonly FbCard[], items: readonly FbItem[], observedAt: string): FbStoredCard[] {
  const merged = new Map<string, FbStoredCard>(stored.map(card => [card.id, card]));
  for (const card of cards) {
    const before = merged.get(card.id);
    merged.set(card.id, { ...card, lastSeen: observedAt, item: before?.item ?? null, itemMissedAt: before?.itemMissedAt ?? null });
  }
  for (const item of items) {
    const card = merged.get(item.id);
    if (card) merged.set(item.id, { ...card, item, itemMissedAt: null });
  }
  return [...merged.values()];
}

/**
 * The seller's text from the photo job (`fbitemphotos`), for the cards whose page this directory has
 * not opened. Without it the listed number is published as it is, and that is often the down payment.
 * Measured 2026-12-31: of 4.451 published Facebook cars, 1.431 had no text here and the photo job had
 * already read 782 of them; 38 stated another cash price or a down payment.
 * It only fills a gap. That text is sanitized, and until 2027-01-01 its phone filter also took a price
 * or a year written next to another number (rows read before keep that text), so an own page always
 * wins, however old, and the card stays in the queue of pages to open. Never saved into `carfbcards`.
 */
export function withPhotoTexts(cards: readonly FbStoredCard[], texts: ReadonlyMap<string, ItemText>): FbStoredCard[] {
  return cards.map(card => {
    const text = card.item ? undefined : texts.get(card.id);
    if (!text) return card;
    return { ...card, item: { id: card.id, title: text.title, description: text.description, amount: null, isLive: true, isSold: false, readAt: text.readAt, sanitized: true } };
  });
}

/** A failed read of those texts only leaves the cards as they were. */
async function addPhotoTexts(cards: readonly FbStoredCard[]): Promise<FbStoredCard[]> {
  try {
    return withPhotoTexts(cards, await loadItemTexts(cards.filter(card => !card.item).map(card => card.id)));
  } catch (error) {
    console.log(`[autos] facebook: sin los textos del job de fotos: ${String((error as Error)?.name || "Error")}`);
    return [...cards];
  }
}

const later = (a: string, b: string | null): string => (b && b > a ? b : a);

export async function runFacebook(options: {
  fast: boolean;
  dryRun: boolean;
  now: Date;
  dictionary: CarDictionary;
  maxYear: number;
  usdUyu: number;
  brandQueries: readonly string[];
  referenceUsd: (brandId: string, modelId: string, year: number) => number | null;
}): Promise<{ result: CarSourceResult; retireKeys: string[]; cardsRead: number; itemsRead: number }> {
  const startedAt = new Date().toISOString();
  const result: CarSourceResult = {
    source: "facebook", ok: true, complete: false, listings: [], details: new Map(), requests: 0, note: null, startedAt, finishedAt: startedAt,
  };
  const retireKeys: string[] = [];
  if (!(await facebookAnySessionOk())) {
    result.ok = false;
    result.note = "sesión de Facebook no disponible";
    result.finishedAt = new Date().toISOString();
    return { result, retireKeys, cardsRead: 0, itemsRead: 0 };
  }
  const budget = options.fast ? FB_BUDGET.fast : FB_BUDGET.full;
  const since = new Date(options.now.getTime() - 4 * DAY).toISOString();
  const stored = options.dryRun ? [] : await loadFbCards(since);
  const wanted = options.dryRun ? new Set<string>() : await loadFbWanted();
  const read = await readFacebookVehicles({
    feed: budget.feed,
    lists: options.fast ? [] : [...FB_VEHICLE_LISTS, ...FB_MODEL_LISTS, ...FB_INTERIOR_LISTS],
    list: options.fast ? undefined : FB_BUDGET.full.list,
    runNovelty: options.fast ? undefined : FB_BUDGET.full.runNovelty,
    // Las de motos van al final: sólo usan lo que las marcas de autos dejaron (FB_MOTO_QUERIES).
    queries: options.fast ? [] : [...options.brandQueries, ...FB_MOTO_QUERIES],
    query: budget.query,
    itemGapMs: FB_BUDGET.itemGapMs,
    maxDurationMs: budget.minutes * 60_000,
    lockWaitMs: budget.lockWaitMinutes * 60_000,
    itemIds: async cards => fbDetailQueue(mergeFbCards(stored, cards, [], startedAt), options.dictionary, {
      now: options.now, max: budget.items, wanted, maxYear: options.maxYear,
    }),
  });
  result.requests = read.pages;
  result.note = [
    `${read.lists} listas (${read.exhausted} leídas hasta el final, ${read.stalled} frenadas)`,
    read.note,
  ].filter(Boolean).join("; ");
  result.ok = !read.busy && !read.sessionLost && !(read.note ?? "").startsWith("falla");
  if (!options.dryRun) {
    await upsertFbCards(read.cards, startedAt);
    await saveFbItems(read.items);
    await saveFbItemMisses(read.missed, startedAt);
    // What this pass saw of each item's state, for every directory that publishes Facebook rows
    // (classes/fbphotos/unavailable.ts). Cards first: an item page read later in the same pass is
    // the fuller word, and recording it last lets it stand.
    for (const card of read.cards) {
      const verdict = availabilityFromCard(card);
      if (verdict) await recordFacebookAvailability(card.id, verdict, "card", startedAt);
    }
    for (const item of read.items) {
      const state = facebookItemState({ found: true, isSold: item.isSold, isPending: item.isPending === true, isLive: item.isLive, isHidden: item.isHidden === true });
      if (state) await recordFacebookAvailability(item.id, state, "page", item.readAt);
    }
  }
  const cards = options.dryRun ? mergeFbCards([], read.cards, read.items, startedAt) : await addPhotoTexts(await loadFbCards(since));
  // Every vehicle card of the last four days, not only today's: only the missing dates are written.
  if (!options.dryRun) await recordFacebookDates(cards);
  for (const card of cards) {
    const live = card.item && card.item.isLive && !card.item.isSold ? card.item.readAt : null;
    const car = fbCardToCar(card, card.item, {
      observedAt: later(card.lastSeen, live), maxYear: options.maxYear, dictionary: options.dictionary,
      usdUyu: options.usdUyu, referenceUsd: options.referenceUsd,
    });
    if (!car) {
      if (card.isSold || (card.item && (!card.item.isLive || card.item.isSold))) retireKeys.push(`fb-${card.id}`);
      continue;
    }
    result.listings.push(car.listing);
    if (car.detail) result.details.set(`fb-${card.id}`, car.detail);
  }
  result.finishedAt = new Date().toISOString();
  return { result, retireKeys, cardsRead: read.cards.length, itemsRead: read.items.length };
}
