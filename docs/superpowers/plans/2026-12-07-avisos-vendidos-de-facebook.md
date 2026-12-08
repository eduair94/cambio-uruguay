# Avisos de Facebook vendidos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Facebook Marketplace aviso that Facebook marks sold, reserved or paused leaves every directory list (record kept in `fbitemphotos`), saved lists label it, and whoever chose «Avisarme si se vende» gets a push/e-mail.

**Architecture:** `fbitemphotos` gains a `state` verdict written by every reader of a Facebook item page or card. A shared module (`classes/fbphotos/unavailable.ts`) turns it into a map that the six publishers apply before building rows, and the photo job marks the three listing collections at once. The app filters `unavailable: null`, serves `/api/facebook/estado` for saved lists, and a new alert kind `listing-watch` rides the existing rental-alert engine (index → events → outbox → channels).

**Tech Stack:** TypeScript (root: Node jobs, mongoose, vitest), Nuxt 4 / Vuetify 4 (app, vitest), MongoDB APP DB.

**Spec:** `docs/superpowers/specs/2026-12-07-avisos-vendidos-de-facebook-design.md`

## Global Constraints

- State values exactly: `'live' | 'sold' | 'reserved' | 'paused'`. Mapping from the item page: `isSold` → sold; else `isPending` → reserved; else `!isLive || isHidden` → paused; else live.
- A read with `found: false` never changes `state` or `stateSince`.
- `stateSince` changes only when `state` changes.
- Docs with `gone: true` and no `state` read as `paused` (hidden, no notification) until re-read.
- Reserved/paused re-read every 3 days while `stateSince` is ≤ 30 days old; sold is never re-read.
- Watched items re-read every 24 h. Lane 4 (harvest stopped seeing it: `lastSeen` ≥ 2 days old, not read in 3 days) takes at most `FB_PHOTOS_RECHECK_MAX` = 12 of the 40 reads per run.
- A doc with `state ≠ live` or an active watcher is never deleted; its B2 photos are deleted 14 days after it leaves the list and `photos` becomes `[]`.
- A search card counts as proof only for explicit `is_sold` (sold) and `is_pending` (reserved); a card `!isLive` is not recorded.
- A failed `loadFacebookUnavailable` means "no unavailable ids" for that run, logged; never an empty directory.
- Notify on sold and reserved, never paused. A watch deactivates after a delivered sold notice; reserved keeps it active.
- Watch limit 60 per account, separate from the 20 saved searches (`RENTAL_ALERT_LIMIT` becomes per-kind).
- `/api/facebook/estado`: ≤ 60 ids, each `^\d{6,20}$`, no cookies, no logging of ids, `cache-control: public, max-age=300`, `x-robots-tag: noindex`; returns only unavailable ids.
- Repo is public: no revenue figures anywhere. Never store the Facebook seller. No field named like "key" with a digit-bearing literal in tests (gitleaks): use `id`.
- Copy in es/en/pt. UI uses Vuetify primitives (VChip, VAlert, VBtn); red only for destructive actions; no underlines.

## Review Focus

1. **Item comes back live after being hidden** (reserved → live): it must reappear in the directory on the next harvest and the photo job must `$unset` `unavailable` on the listing rows. Pinned in Task 3 and Task 5.
2. **A watcher subscribes after the item was already sold**: the baseline must swallow the existing event; no notice is sent. Pinned in Task 8.
3. **The same sale seen twice** (photo job and autos card reader both record sold): one event, one notice; `stateSince` must not move. Pinned in Task 1 and Task 8.
4. **A saved mark with no Facebook id** (ML or store row in the same saved list): ignored by `/api/facebook/estado`, never labelled. Pinned in Task 7.
5. **`fbitemphotos` unreachable during a harvest**: the directory publishes as before (nothing hidden, nothing emptied). Pinned in Task 4.

---

### Task 1: The state verdict in `fbitemphotos`

**Files:**
- Modify: `classes/facebook/item.ts` (add `facebookItemState`)
- Modify: `classes/fbphotos/types.ts` (fields)
- Modify: `classes/fbphotos/store.ts` (`readUpdate`)
- Modify: `classes/models/FbItemPhoto.ts` (schema fields + index `{ state: 1 }`)
- Test: `tests/fbphotos/store.test.ts` (create if absent), `tests/facebook/item.test.ts` (extend)

**Interfaces:**
- Produces: `export type FacebookItemState = 'live' | 'sold' | 'reserved' | 'paused'`; `facebookItemState(item: Pick<FacebookItem,'found'|'isSold'|'isPending'|'isLive'|'isHidden'>): FacebookItemState | null` (null when `!found`); `FbItemPhotoDocument` gains `state: FacebookItemState | null`, `stateSince: string | null`, `title: string | null` (≤ 120 chars, for the watch notice); `readUpdate(item, photos, previous: { failures: number; state: FacebookItemState | null; stateSince: string | null }, now)` — the third parameter changes from a number to this object; `export function effectiveState(doc: { state?: FacebookItemState | null; gone?: boolean }): FacebookItemState` (legacy `gone` without state → `'paused'`).

- [ ] **Step 1: Write failing tests**

```ts
it("maps the four flags, sold first", () => {
  const base = { found: true, isSold: false, isPending: false, isLive: true, isHidden: false };
  expect(facebookItemState({ ...base, isSold: true, isPending: true })).toBe("sold");
  expect(facebookItemState({ ...base, isPending: true })).toBe("reserved");
  expect(facebookItemState({ ...base, isLive: false })).toBe("paused");
  expect(facebookItemState({ ...base, isHidden: true })).toBe("paused");
  expect(facebookItemState(base)).toBe("live");
  expect(facebookItemState({ ...base, found: false, isSold: true })).toBeNull();
});
it("keeps stateSince when the state repeats and moves it when it changes", () => {
  const prev = { failures: 0, state: "sold" as const, stateSince: "2026-12-01T00:00:00.000Z" };
  expect(readUpdate(soldItem, null, prev, now).stateSince).toBe("2026-12-01T00:00:00.000Z");
  expect(readUpdate(reservedItem, null, prev, now).stateSince).toBe(now.toISOString());
});
it("a failed read leaves state and stateSince untouched", () => {
  const update = readUpdate(notFoundItem, null, { failures: 0, state: "reserved", stateSince: "x" }, now);
  expect(update).not.toHaveProperty("state");
  expect(update).not.toHaveProperty("stateSince");
});
it("legacy gone without state reads as paused", () => {
  expect(effectiveState({ gone: true })).toBe("paused");
  expect(effectiveState({ gone: false })).toBe("live");
});
```

- [ ] **Step 2: Run** `$S/rt.sh tests/fbphotos/store.test.ts tests/facebook/item.test.ts` — Expected: FAIL (`facebookItemState` not exported).
- [ ] **Step 3: Implement** the four functions/fields. `readUpdate` also writes `title` from `item.title` (sliced to 120). `gone` stays `state !== 'live'`. Update the one caller in `sync_fb_photos.ts` to pass `{ failures, state, stateSince }` from the doc (Task 3 extends `loadQueueDocs` projection with `state`, `stateSince`; add those two fields to the projection here so it compiles).
- [ ] **Step 4: Run** the same tests — Expected: PASS. Then root tsc (`node node_modules/typescript/bin/tsc -p $S/tsc.wt.json --pretty false` from the main checkout) — Expected: only the `sync_sheet.ts` error.
- [ ] **Step 5: Commit** `feat(fb-fotos): estado del aviso (vendido, reservado, pausado) en fbitemphotos`

### Task 2: Queue lanes and the prune that keeps the record

**Files:**
- Modify: `classes/fbphotos/queue.ts`
- Modify: `classes/fbphotos/types.ts` (`ListedItem.lastSeen: string`)
- Modify: `classes/fbphotos/sources.ts` (`mergeListed` keeps the latest `lastSeen`)
- Test: `tests/fbphotos/queue.test.ts`, `tests/fbphotos/sources.test.ts`

**Interfaces:**
- Consumes: `effectiveState` (Task 1).
- Produces: constants `FB_PHOTOS_WATCH_HOURS = 24`, `FB_PHOTOS_UNAVAILABLE_RECHECK_DAYS = 3`, `FB_PHOTOS_UNAVAILABLE_WINDOW_DAYS = 30`, `FB_PHOTOS_RECHECK_MAX = 12`, `FB_PHOTOS_STALE_SEEN_DAYS = 2`; `QueueDoc` gains `state`, `stateSince`; `selectTargets(listed, docs, now, max, watched: ReadonlySet<string> = new Set())` — candidates are `listed` ∪ docs with an unavailable state inside the window ∪ `watched`, ordered: watched due (readAt ≥ 24 h ago or never) → requested (as today) → reserved/paused due (readAt ≥ 3 days, stateSince ≤ 30 days) → lane 4 (listed, `lastSeen` ≤ today−2 days, readAt ≥ 3 days ago or never; best tier then oldest `lastSeen`; at most `FB_PHOTOS_RECHECK_MAX`) → new → reread. `dueOf` no longer returns null for every `gone`: only for `sold`, and for reserved/paused outside the window. `pruneTargets(docs, listed, now, max, watched)` returns `{ deleteDoc: string[]; dropPhotos: string[] }`: docs with `effectiveState ≠ 'live'` or in `watched` go to `dropPhotos` (only if they still have photos), never to `deleteDoc`.

- [ ] **Step 1: Write failing tests** (one `it` each):
  - watched item read 25 h ago is first, before a requested one;
  - sold doc is never selected, even if watched;
  - reserved doc read 4 days ago with stateSince 10 days ago is selected; same with stateSince 31 days ago is not;
  - lane 4 takes at most 12 even when 20 qualify, and prefers tier 1 over tier 3;
  - a listed row seen today is not in lane 4;
  - a legacy `gone: true` doc without state is selected once (re-read) like paused;
  - prune: an unlisted sold doc with photos → `dropPhotos`, not `deleteDoc`; an unlisted live doc → `deleteDoc`; a watched live unlisted doc → `dropPhotos`;
  - `mergeListed` keeps the latest `lastSeen` across two directories.
- [ ] **Step 2: Run** `$S/rt.sh tests/fbphotos` — Expected: FAIL.
- [ ] **Step 3: Implement** the lanes and the new prune return shape.
- [ ] **Step 4: Run** `$S/rt.sh tests/fbphotos` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(fb-fotos): relecturas de vendidos, seguidos y avisos que la cosecha dejó de ver`

### Task 3: The photo job wires it together and marks listing rows at once

**Files:**
- Modify: `sync_fb_photos.ts`
- Modify: `classes/fbphotos/store.ts` (`loadQueueDocs` projection + `state`/`stateSince`; `loadWatchedItemIds(): Promise<Set<string>>` reads APP DB `rentalalerts` `{ kind: 'listing-watch', active: true }` → `filters.item`; `markListingRows(id: string, mark: { state; since } | null): Promise<number>`; `dropPhotos(ids)` sets `photos: []`)
- Test: `tests/fbphotos/mark.test.ts`

**Interfaces:**
- Consumes: Task 1 `readUpdate`, Task 2 `selectTargets`/`pruneTargets`.
- Produces: `LISTING_ROW_COLLECTIONS = ['equiparlistings', 'movilidadlistings', 'cortacespedlistings'] as const`; `markListingRowsUpdate(mark)` (pure: `{ $set: { unavailable: { state, since } } }` or `{ $unset: { unavailable: '' } }`), filter `{ listingId: 'fb:' + id }`.

- [ ] **Step 1: Write failing test** for `markListingRowsUpdate`: sold → `$set` with state/since; `null` → `$unset`.
- [ ] **Step 2: Run** `$S/rt.sh tests/fbphotos/mark.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** In the job: load `watched` before `selectTargets`; after `saveRead`, when the state changed (`update.state !== previous.state`), call `markListingRows(id, state === 'live' ? null : { state, since })` (non-fatal: a failure is counted in `summary.markFailures`). Prune: delete photos of `deleteDoc` + `dropPhotos`, `deleteDocs(deleteDoc)`, `dropPhotos(dropPhotos)`. Summary gains `becameUnavailable: Record<state, number>`, `cameBack`, `rowsMarked`, `watched`. Update the header comment.
- [ ] **Step 4: Run** `$S/rt.sh tests/fbphotos` — PASS; root tsc — only `sync_sheet.ts`.
- [ ] **Step 5: Commit** `feat(fb-fotos): esconde al instante la fila del directorio de un aviso vendido`

### Task 4: One shared verdict for every reader and publisher

**Files:**
- Create: `classes/fbphotos/unavailable.ts`
- Test: `tests/fbphotos/unavailable.test.ts`

**Interfaces:**
- Consumes: `facebookItemIdOfRow` (`sources.ts`), `effectiveState` (Task 1).
- Produces:
  - `loadFacebookUnavailable(): Promise<Map<string, { state: Exclude<FacebookItemState,'live'>; since: string | null }>>` — query `{ $or: [{ state: { $in: ['sold','reserved','paused'] } }, { gone: true, state: null }] }`, projection id/state/stateSince/gone, `maxTimeMS` 30 s; on any error logs `[fb-unavailable] sin estados: <error name>` and returns an empty map.
  - `dropUnavailableFacebook<T>(rows: readonly T[], unavailable: ReadonlyMap<string, unknown>, idOf: (row: T) => string | null = row => facebookItemIdOfRow(row as Record<string, unknown>)): { kept: T[]; dropped: number }` — pure.
  - `availabilityFromCard(card: { isSold?: boolean; isPending?: boolean }): 'sold' | 'reserved' | null`.
  - `recordFacebookAvailability(id: string, state: Exclude<FacebookItemState,'live'> | 'live', source: 'page' | 'card', at: string): Promise<void>` — upsert into `fbitemphotos`: sets `state`, `gone`; sets `stateSince: at` only when the stored state differs (two-step: `updateOne({ id, state: { $ne: state } }, { $set: { state, stateSince: at, gone } })`, then `updateOne({ id }, { $setOnInsert: {...defaults} }, { upsert: true })`); also calls `markListingRows` (Task 3) when the state changed. `source: 'card'` with `'live'` or `'paused'` is a no-op.

- [ ] **Step 1: Write failing tests:** `dropUnavailableFacebook` drops `fb:123456` and `fb-123456` rows and keeps ML rows; empty map keeps all; `availabilityFromCard({ isSold: true })` → `'sold'`, `({ isPending: true })` → `'reserved'`, `({})` → `null`; `loadFacebookUnavailable` with a mocked collection that throws returns an empty map (Review Focus 5).
- [ ] **Step 2: Run** `$S/rt.sh tests/fbphotos/unavailable.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(fb-fotos): un solo veredicto de disponibilidad para todos los lectores`

### Task 5: The six publishers apply the verdict; the other readers record it

**Files:**
- Modify: `sync_equipar.ts` (before `buildEquiparCatalog` at ~line 167), `sync_movilidad.ts` (~170), `sync_cortacesped.ts` (~105): `listings = dropUnavailableFacebook(listings, unavailable).kept`, logged count.
- Modify: `sync_autos.ts` (before `buildCarCatalog`, ~397), `sync_motos.ts` (before `buildMotoCatalog`, on `deduped.kept`, ~279), `sync_computadoras.ts` (`AssembleInput.unavailable`, filter `readFresh` inside `assemble`).
- Modify: `classes/autos/facebookRun.ts` (~114: where `isSold`/`!isLive` retires, also `recordFacebookAvailability` — page reads with the full mapping, card reads via `availabilityFromCard`), `classes/motos/sources/facebook.ts` (~272: card `is_sold` → record), computadoras ficha reader that sets `computerfbdetails.gone` → record with the full mapping.
- Test: `tests/fbphotos/publishers.test.ts` (static tripwire: each of the six entrypoints imports and calls `dropUnavailableFacebook`; each of the three readers calls `recordFacebookAvailability`), plus `tests/computadoras/assemble…` extension: a row whose id is in `unavailable` is absent from `rows`.

**Interfaces:**
- Consumes: Task 4.
- Produces: nothing new; `AssembleInput` gains `unavailable: ReadonlyMap<string, unknown>`.

- [ ] **Step 1: Write failing tests** (tripwire reads the six files' source text and asserts `dropUnavailableFacebook(` appears; computadoras assemble test).
- [ ] **Step 2: Run** `$S/rt.sh tests/fbphotos/publishers.test.ts tests/computadoras` — Expected: FAIL.
- [ ] **Step 3: Implement.** Each job loads the map once per run with `loadFacebookUnavailable()` after its Mongo connection. A reserved item that comes back live is re-published simply because it leaves the map (Review Focus 1). Autos/motos/computadoras keep their existing retirement rules unchanged.
- [ ] **Step 4: Run** `$S/rt.sh tests` (whole root suite; the known `sentry/job_reporting` local failures are unrelated) and root tsc — only `sync_sheet.ts`.
- [ ] **Step 5: Commit** `feat(directorios): los avisos de Facebook vendidos salen de los seis directorios`

### Task 6: The app hides marked rows and names the state

**Files:**
- Modify: `app/server/utils/equiparProductos.ts:35` (match gains `unavailable: null`), `app/server/api/cortacesped/index.get.ts`, `app/server/api/movilidad/[categoria].get.ts`, `app/server/api/sommier.get.ts`, `app/server/api/__sitemap__/urls.get.ts` (each read of the three listing collections that filters `suspect: false` also filters `unavailable: null`).
- Modify: `app/server/models/{EquiparListing,MovilidadListing,CortacespedListing}.ts` (`unavailable` Mixed, default undefined).
- Modify: `app/utils/facebookItem.ts` (`FacebookItemView.state: 'sold' | 'reserved' | 'paused' | null` when `status === 'gone'`; projection reads `state`), `app/server/api/facebook/aviso/[id].get.ts` (project `state`), `app/components/directory/QuickView.vue` (gone notice names the state).
- Test: `app/tests/unit/unavailableFilter.test.ts` (static: every file under `app/server` that names one of the three collections/models and `suspect: false` also names `unavailable: null`), `app/tests/unit/facebookItem.test.ts` (state projection; legacy gone without state → `'paused'`).

- [ ] **Step 1: Write failing tests.**
- [ ] **Step 2: Run** `$S/at.sh tests/unit/unavailableFilter.test.ts tests/unit/facebookItem.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** i18n keys `facebookGone.sold|reserved|paused` in es/en/pt (es: «Facebook dice que este aviso ya se vendió», «Facebook dice que está reservado», «El vendedor lo pausó o lo sacó de Marketplace»).
- [ ] **Step 4: Run** the tests — PASS; `$S/lint.sh` on touched files — clean.
- [ ] **Step 5: Commit** `feat(app): los directorios no sirven avisos de Facebook vendidos`

### Task 7: Saved lists know what sold

**Files:**
- Create: `app/server/api/facebook/estado.get.ts`, `app/composables/useFacebookAvailability.ts`
- Modify: `app/utils/facebookItem.ts` (`facebookItemIdOfMark(mark: Pick<ListingMark,'key'|'href'>): string | null` — from `key` `fb-<id>`/`fb:<id>` or `href` via `facebookItemIdFromUrl`), `app/components/directory/SavedPanel.vue` (VChip label per state, unavailable marks sorted last, never auto-removed), the directory pages using `useDirectoryReview` (one VAlert notice, see below).
- Test: `app/tests/unit/facebookAvailability.test.ts`

**Interfaces:**
- Produces: `GET /api/facebook/estado?ids=a,b` → `{ items: Record<string, { state: 'sold'|'reserved'|'paused'; since: string | null }> }`; `useFacebookAvailability(marks: Ref<readonly ListingMark[]>)` → `{ states: Ref<Record<string, …>>, unseen: ComputedRef<number>, markSeen(): void }`; seen set in `localStorage` key `cu_fb_sold_seen_v1` storing `id~state` strings (cap 200).

- [ ] **Step 1: Write failing tests:** `facebookItemIdOfMark({ key: 'fb-123456' })` → `'123456'`; `({ key: 'MLU123', href: 'https://www.facebook.com/marketplace/item/987654/' })` → `'987654'`; `({ key: 'MLU123' })` → `null` (Review Focus 4); the endpoint handler rejects 61 ids with 400, drops malformed ids, and returns only ids whose doc is unavailable (mock collection); `unseen` counts `id~state` pairs not in the seen set and `markSeen` clears it.
- [ ] **Step 2: Run** `$S/at.sh tests/unit/facebookAvailability.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** Copy: es «Se vendió en Facebook» / «Reservado en Facebook» / «Pausado en Facebook»; notice «{n} de tus guardados ya no están disponibles en Facebook» + button «Ver guardados» (opens the saved panel) + dismiss (markSeen). en/pt equivalents.
- [ ] **Step 4: Run** tests — PASS; lint clean.
- [ ] **Step 5: Commit** `feat(app): la lista de guardados marca lo que se vendió en Facebook`

### Task 8: `listing-watch` in the alert engine

**Files:**
- Create: `app/utils/listingWatch.ts`, `app/server/utils/listingWatchSource.ts`
- Modify: `app/utils/rentalAlerts.ts` (`RentalAlertKind` + `RENTAL_ALERT_KINDS` + `normalizeRentalAlertFilters` / `rentalAlertSearchUrl` / `rentalAlertFiltersCurrent` dispatch; `rentalAlertLimit(kind)` replaces direct uses of `RENTAL_ALERT_LIMIT` for creation), `app/utils/listingAlerts.ts` (`kindSupportsPriceDrops` false for `listing-watch`), `app/server/utils/rentalAlertCandidates.ts` (dispatch `readAlertInventory`/`matchAlertCandidates`), `app/server/utils/rentalAlertSubscriptions.ts` (DEFAULT_NAMES, per-kind count `countDocuments({ uid, kind })`, list limit `RENTAL_ALERT_LIMIT + LISTING_WATCH_LIMIT`, `frequency` forced to `'hourly'` for watches), `app/server/utils/rentalAlertDelivery.ts` (KIND_COPY + count line + candidate link for the kind), `app/server/utils/rentalAlertRunner.ts` (after a delivered outbox of a watch whose candidates include a sold one: `active: false`).
- Test: `app/tests/unit/listingWatch.test.ts`, extend `app/tests/unit/rentalAlertSubscriptions.test.ts`

**Interfaces:**
- Produces:
  - `LISTING_WATCH_LIMIT = 60`; `LISTING_WATCH_FEEDS: Record<string, string>` feed → path (`autos` `/autos-usados-uruguay`, `motos` `/motos-usadas-uruguay`, `computadoras` `/computadoras-usadas-uruguay`, `cortadoras` `/cortadoras-de-cesped-uruguay`, `equipar` `/equipar-casa-uruguay/productos`, `monopatines` `/monopatines-electricos-uruguay`, `bicicletas` `/bicicletas-electricas-uruguay`).
  - `normalizeListingWatchFilters(input): { item: string; feed: string; title: string; amount: string; currency: 'UYU' | 'USD' | ''; picture: string }` — `item` `^\d{6,20}$`, `feed` in the map, `title` ≤ 120, `amount` digits only or `''`, `currency` one of the three, `picture` https or `''`; anything else throws `RentalAlertValidationError`.
  - `readListingWatchInventory()` → `RentalAlertInventory` with `ids` = `${id}~${state}~${stateSince}` for every `fbitemphotos` doc with state sold or reserved, `algorithm: 'listing-watch-v1'`.
  - `matchListingWatchCandidates(filters, ids)` → one `RentalAlertCandidate` per id whose item equals `filters.item`: `title` from filters, `url` = feed path, `price` = `{ amount: Number(amount), currency }` (the price when the person started watching; the email's money formatter prints «—» when amount is empty), `facts: [state label]`, `image: filters.picture || null`, `propertyKey: item`.
  - `rentalAlertLimit(kind): number` (60 for watch, 20 otherwise).

- [ ] **Step 1: Write failing tests:**
  - normalize accepts a valid watch and rejects `item: '12a'`, unknown feed, `http:` picture;
  - an inventory doc sold before the subscription's baseline produces no candidate in `gather` (baseline event) — test through `refreshRentalAlertIndex` with an in-memory model double or through the existing index test pattern (Review Focus 2);
  - the same sale recorded twice (same `stateSince`) yields one event id (Review Focus 3);
  - a watch on item A never matches item B's event;
  - creating the 61st watch throws `limit_reached` while a 20th search is still allowed;
  - after delivery of a sold candidate the alert is inactive; after a reserved one it stays active;
  - email subject es «Se vendió un aviso que seguías» (sold) / «Reservaron un aviso que seguías» (reserved).
- [ ] **Step 2: Run** `$S/at.sh tests/unit/listingWatch.test.ts tests/unit/rentalAlertSubscriptions.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the whole alert suite `$S/at.sh tests/unit/rentalAlert tests/unit/listingAlert tests/unit/listingWatch` — PASS.
- [ ] **Step 5: Commit** `feat(alertas): «Avisarme si se vende» para avisos de Facebook`

### Task 9: The button and the account panel

**Files:**
- Create: `app/components/directory/WatchSaleButton.vue`
- Modify: `app/components/directory/QuickView.vue` (render it next to Guardar when `facebookId` and the directory passes a `feed`), each Facebook directory's QuickView usage (pass `feed`, title, price amount + currency, picture), `app/components/rentals/RentalAlertDialog.vue` (hide frequency and price-drop controls for `listing-watch`), `app/components/rentals/RentalAlertPanel.vue` (KIND_ICON `mdi-bell-ring-outline`), `app/components/rentals/RentalAlertSummary.vue` (watch summary: title + price + directory), `app/utils/rentalAlertMessages.ts` (kind labels es/en/pt).
- Test: `app/tests/unit/watchSaleButton.test.ts` (mount: calls `useRentalAlerts().begin('listing-watch', { item, feed, title, amount, currency, picture })`; hidden without a Facebook id), extend `app/tests/unit/rentalAlertClient.test.ts` if it enumerates kinds.

- [ ] **Step 1: Write failing tests.**
- [ ] **Step 2: Run** `$S/at.sh tests/unit/watchSaleButton.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** with `VBtn variant="text" prepend-icon="mdi-bell-outline"`, label «Avisarme si se vende» (en «Notify me if it sells», pt «Avisar se for vendido»); login, channels and resume come from the existing dialog flow (`begin` + `recover`).
- [ ] **Step 4: Run** tests + lint — PASS/clean.
- [ ] **Step 5: Commit** `feat(app): botón «Avisarme si se vende» en la vista rápida`

### Task 10: Docs, full verification, PR

**Files:**
- Modify: `docs/app/FB_FOTOS.md` (state, lanes, prune, the shared verdict), `docs/app/RENTAL_ALERTS.md` (the `listing-watch` kind), `AGENTS.md` (`currency-fb-photos` row: lanes, record kept, immediate mark), the spec (§3a: immediate mark only on the three listing collections; catalogs drop at their next hourly rebuild; private raw rows are not marked — the record is `fbitemphotos`).

- [ ] **Step 1:** Root tsc entire output — only `sync_sheet.ts`. Root `$S/rt.sh tests`, app `$S/at.sh tests/unit` — green (known local `sentry/job_reporting` failures excepted, verify they also fail on `main`).
- [ ] **Step 2:** `gitleaks dir .` and `gitleaks git . --log-opts="origin/main..HEAD"` — no findings.
- [ ] **Step 3:** Commit docs; `git fetch origin main && git rebase origin/main`; push; open PR (not draft) — automerge deploys.
- [ ] **Step 4:** After deploy: on 104 run a read-only check that `fbitemphotos` gains `state` within two photo-job runs, and that `equiparlistings` rows with `unavailable` are not served by `/api/equipar/productos`.
