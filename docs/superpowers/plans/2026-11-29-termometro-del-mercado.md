# Termómetro del mercado — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A daily job that gives every price series the site already collects (FX, rentals, homes for sale, used cars) a statistically defensible verdict (`sube`/`baja`/`sin-tendencia`), served in a new hub page, a frozen monthly report, and a verdict block inside existing pages.

**Architecture:** Pure statistics in `classes/markettrends/stats/` (no I/O). `classes/markettrends/` builds series from `marketseries` (APP DB) and the canonical FX series (backend DB), computes verdicts, writes three APP DB collections. The app reads them through `app/server/api/market-trends/*` and renders `MarketTrendVerdict` + two new pages.

**Tech Stack:** TypeScript 6 (root, CommonJS, vitest), Nuxt 4.4 / Vuetify 4 (app), MongoDB (mongoose / raw collections via `classes/appdb.ts`).

**Spec:** `docs/superpowers/specs/2026-11-29-termometro-del-mercado-design.md` — read it first; this plan argues from it.

## Global Constraints

- Work ONLY in the worktree `C:\Users\airau\Documents\GitHub\cu-termometro` (branch `feat/termometro-del-mercado`). Never touch the shared checkout `C:\Users\airau\Documents\GitHub\cambio-uruguay`.
- Root vitest on this box: run through `cmd //d //c "cd /d C:\Users\airau\Documents\GitHub\cu-termometro && npx vitest run <path>"` (lowercase `c:` breaks vitest with "reading 'config'").
- No new npm dependencies. Statistics hand-written in TS.
- No LLM text anywhere in this feature. Headlines are templates with computed numbers.
- Currencies never converted; a USD cohort and a UYU cohort are separate series.
- Repo is public: zero revenue figures in code, comments, docs, commits.
- Before pushing anything touching `classes/`, `tests/` or an entrypoint: `npx tsc -p tsconfig.production.json --noEmit`, whole output; only allowed error: `sync_sheet.ts` → `./sheet_key.json`.
- Every root pm2 job imports `./sentry_job` first (`tests/sentry/job_entrypoints.test.ts`).
- Spec values: FDR 5 % (Benjamini-Hochberg); hysteresis = 3 consecutive runs; PELT min segment 14 days, BIC penalty; sample gate = median published on ≥ 80 % of window days AND median daily n ≥ 30; mix-adjusted day dropped if present children weigh < 70 % of base; false-verdict rate on null simulations ≤ 5 %; thin-run guard = fewer than 60 % of previous run's verdict-bearing series → don't write, exit 1.
- Defaults the spec left to the builder, fixed here: materiality `0.005` (0.5 %) per month for every market and FX; market windows `[30, 60]` days (+`90` when ≥ 90 days exist), primary = longest available; FX windows `[30, 90, 365]`, primary = 90; FX anchors USD bcu/BILLETE, EUR brou/"", ARS bcu/BILLETE, BRL bcu/BILLETE (verify BRL returns data in Task 4's dry-run; if not, fall back to `resolveAnchor`).
- First verdict of a series with no history publishes immediately; only CHANGES wait for hysteresis.
- Job: `currency-market-trends`, `dist/sync_market_trends.js`, cron `33 13 * * *`.

## Review Focus

1. A cohort whose median series has gaps (days with `med: null`) — must be skipped by the gate, never interpolated or treated as zero.
2. FX series with duplicate dates (BCU emits several `type` rows; weekends missing) — one point per day, last value wins, weekends simply absent.
3. A monthly report for a month that already has a document — must never be rewritten (frozen).
4. Barrio page whose raw neighbourhood spellings match no `marketseries` cohort — block hidden, page unaffected, no error.
5. Series with constant values (all ties) — MK variance 0 → verdict `sin-tendencia`, no NaN in the stored document.

Each line has its test in the owning task (marked **[RF n]**).

---

### Task 1: Statistics core

**Files:**
- Create: `classes/markettrends/stats/normal.ts`, `mannKendall.ts`, `theilSen.ts`, `neweyWest.ts`, `pelt.ts`, `fdr.ts`, `index.ts` (re-exports)
- Test: `tests/markettrends/stats.test.ts`

**Interfaces — Produces:**
- `normalCdf(z: number): number`; `twoSidedP(z: number): number`
- `mannKendall(y: number[], opts?: { hamedRao?: boolean }): { s: number; varS: number; z: number; p: number; n: number }` — Hamed-Rao (1998) variance correction using ranks of the Sen-detrended series, lags with significant autocorrelation at 5 % only (pyMannKendall `hamed_rao_modification_test` semantics). Ties handled in `varS`.
- `theilSen(y: number[], x?: number[]): { slope: number; intercept: number }` (x defaults to 0..n-1; median of pairwise slopes; intercept = median(y - slope·x)).
- `driftTest(returns: number[], lag?: number): { mean: number; se: number; t: number; p: number; n: number }` — Newey-West HAC SE, Bartlett kernel, default lag `floor(4*(n/100)^(2/9))`.
- `pelt(y: number[], opts: { minSize: number; penalty?: number }): number[]` — change indices (start of each new segment), Gaussian mean+variance cost, default penalty BIC = `k * ln(n)` with k = 2 parameters per segment → `2 * Math.log(n)`; empty if none.
- `benjaminiHochberg(p: number[]): number[]` — adjusted q-values, same order as input, monotone, capped at 1.

- [ ] **Step 1: Write failing tests** in `tests/markettrends/stats.test.ts`:
  - `mannKendall([1..10])` → `s === 45`, `varS === 125`, `z ≈ 3.9355` (±1e-3), `p < 1e-4`.
  - `mannKendall([5,5,5,5,5,5])` → `s === 0`, `p === 1`, no NaN **[RF 5]**.
  - `mannKendall` with ties `[1,2,2,3,3,3,4]` → `varS` equals the tie-corrected formula `(n(n-1)(2n+5) - Σt(t-1)(2t+5))/18` = `(7·6·19 - (2·1·9 + 3·2·11))/18`.
  - Hamed-Rao on an AR(1) φ=0.8 seeded series without trend (seeded mulberry32, n=120): `p_hamedRao >= p_plain`.
  - `theilSen` on `y = 2x+1` with one outlier `y[5]=100` → slope `2`, intercept `1`.
  - `driftTest(Array(60).fill(0.001))` → `mean === 0.001`, `se === 0` handled as `p === 0` only when mean ≠ 0; `driftTest` on seeded zero-mean noise n=500 → `p > 0.05`.
  - `pelt` on 50×N(0,1)+50×N(3,1) seeded, `minSize: 14` → one change within ±3 of 50; on 100×N(0,1) → `[]`.
  - `benjaminiHochberg([0.01, 0.04, 0.03, 0.005])` → `[0.02, 0.04, 0.04, 0.02]`.
- [ ] **Step 2:** run, expect FAIL (modules missing).
- [ ] **Step 3:** implement the files above. Seeded RNG helper `mulberry32(seed)` + `gaussian(rng)` go in `tests/markettrends/rng.ts` (test-only, reused by Task 2).
- [ ] **Step 4:** run, expect PASS.
- [ ] **Step 5:** commit `feat(termometro): núcleo estadístico (Mann-Kendall/Hamed-Rao, Theil-Sen, Newey-West, PELT, BH)`.

### Task 2: Verdict engine + composition + null-simulation validation

**Files:**
- Create: `classes/markettrends/types.ts`, `classes/markettrends/composition.ts`, `classes/markettrends/verdict.ts`
- Test: `tests/markettrends/composition.test.ts`, `tests/markettrends/verdict.test.ts`, `tests/markettrends/false_positive.test.ts`

**Interfaces — Consumes:** Task 1. **Produces** (in `types.ts`):
```ts
export type TrendVertical = "alquiler" | "venta" | "autos" | "fx";
export type TrendVerdict = "sube" | "baja" | "sin-tendencia";
export interface DayValue { d: string; v: number; n: number }          // n = sample size that day (FX: 1)
export interface WindowResult { days: number; points: number; verdict: TrendVerdict; ratePerMonth: number; p: number; q: number | null; method: "mk-ar1" | "drift-nw"; eligible: boolean; reason?: "sample" | "short" }
export interface RegimeChange { d: string; rateBefore: number; rateAfter: number; verdictBefore: TrendVerdict; verdictAfter: TrendVerdict }
export interface PublishedVerdict { verdict: TrendVerdict; since: string; pending: { verdict: TrendVerdict; count: number } | null }
export const TREND_FDR = 0.05, TREND_HYSTERESIS_RUNS = 3, TREND_MATERIALITY_PER_MONTH = 0.005,
  TREND_MIN_COVERAGE = 0.8, TREND_MIN_DAILY_N = 30, TREND_MIX_MIN_WEIGHT = 0.7, TREND_PELT_MIN_SIZE = 14;
export const MARKET_TREND_WINDOWS = [30, 60, 90] as const; export const FX_TREND_WINDOWS = [30, 90, 365] as const;
```
- `composition.ts`: `mixAdjusted(children: Array<{ key: string; points: DayValue[] }>, fromDay: string, toDay: string): DayValue[]` — base weight of each child = its `n` on the first day of the window where it has a value (child absent on base day → weight 0); day value = Σw·v/Σw over present children; skip the day when Σw(present)/Σw(base) < `TREND_MIX_MIN_WEIGHT`; output `n` = Σ child n that day.
- `verdict.ts`:
  - `windowSlice(points: DayValue[], days: number, asOf: string): DayValue[]` (inclusive `asOf`, calendar days back).
  - `evaluateWindow(points: DayValue[], days: number, kind: "market" | "fx"): Omit<WindowResult, "q">` — gate (market only): coverage = points/days ≥ 0.8 and median(n) ≥ 30, else `eligible:false, reason:"sample"`; fewer than 10 points → `reason:"short"`. Market: MK+Hamed-Rao on `ln v`, rate = `exp(sen·30) - 1`. FX: drift on daily log returns, rate = `exp(mean·30) - 1` (returns between consecutive available days, divided by day gap). Preliminary verdict before FDR stored as `sin-tendencia`.
  - `applyFdr(results: WindowResult[]): WindowResult[]` — BH over `eligible` results only; verdict `sube`/`baja` iff `q ≤ TREND_FDR` AND `|ratePerMonth| ≥ TREND_MATERIALITY_PER_MONTH`.
  - `detectRegime(points: DayValue[], kind): RegimeChange | null` — PELT on daily log returns, minSize 14; take last change; evaluate the segments before/after with `evaluateWindow`-style test (no gate, no FDR, p ≤ 0.05 + materiality); return only if the two verdicts differ.
  - `advancePublished(prev: PublishedVerdict | null, today: TrendVerdict, day: string): PublishedVerdict` — null prev → publish today immediately; same verdict → clear pending; different → pending count+1 (reset if pending verdict differs), switch when count reaches 3, `since = day`.

- [ ] **Step 1: failing tests**:
  - composition: two children A (n=10, v=100 every day) and B (n=30, v=200); B's n jumps to 300 on day 5 → mix-adjusted value stays `175` every day (weights fixed at base). Drop B on day 3 with A weight 10/40 < 0.7 → day 3 absent.
  - verdict: rising-by-1%/month seeded noisy series of 60 days, n=40 → `verdict` after `applyFdr` = `sube`, `ratePerMonth ≈ 0.01` (±0.003). Same series with n=20 → `eligible:false, reason:"sample"`. Series with `med: null` on 15 of 60 days (skipped when building points) → coverage 0.75 → not eligible **[RF 1]**.
  - `advancePublished`: null → immediate; `sube,sube,baja,baja` → still `sube` with pending count 2; third `baja` → `baja`, since = that day; `baja,sube,baja` interleaving resets count.
  - regime: 40 days flat then 40 days +3 %/month (seeded, low noise) → change date within ±5 days of day 40, `verdictBefore:"sin-tendencia"`, `verdictAfter:"sube"`.
- [ ] **Step 2:** run, FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5: false-positive validation test** (`false_positive.test.ts`): 400 seeded null series per scenario, run `evaluateWindow` + `applyFdr` per batch of 100 (a batch = one "run"), assert share of `sube|baja` ≤ 0.05 for: (a) market: level 30 000 × exp(N(0, 0.02)) daily, n=40, windows 30 and 60; (b) market with AR(1) φ=0.6 noise; (c) FX: random walk with daily σ = 0.004 (USD-like), windows 30/90/365. If (b) or (c) fails, harden the method (not the threshold) and note what changed in the spec §5.
- [ ] **Step 6:** commit `feat(termometro): veredicto con FDR, materialidad, histéresis y mediana ajustada por composición`.

### Task 3: Series assembly, report and store

**Files:**
- Create: `classes/markettrends/series.ts`, `classes/markettrends/report.ts`, `classes/markettrends/store.ts`, `classes/markettrends/build.ts`
- Modify: `classes/predictions/series.ts` — `fetchRecentSeries(currency: string, months = 6)`; add `BRL` to `CANONICAL`; export `CANONICAL_FX = ["USD","EUR","BRL","ARS"] as const`.
- Test: `tests/markettrends/series.test.ts`, `tests/markettrends/report.test.ts`, `tests/markettrends/build.test.ts`

**Interfaces — Consumes:** Tasks 1–2; `MarketSeriesDoc` from `classes/marketseries/types.ts`. **Produces:**
- `series.ts`:
  - `marketPoints(doc: MarketSeriesDoc): DayValue[]` — from `points[]` where `med !== null`, `v = med`, `n = point.n`.
  - `childrenOf(parent: MarketSeriesDoc, all: Map<string, MarketSeriesDoc>): MarketSeriesDoc[]` — housing: same vertical/currency/scope token, type ∈ {apartamento,casa} if parent `todas` else same, beds ∈ {0,1,2,3,4plus} if parent `any` else same, excluding parent; autos: `all` → every `m:<slug>` (no year); `m:<slug>` → every `m:<slug>|y:*`; year → none.
  - `fxPoints(raw: Array<{ date: string; value: number }>): DayValue[]` — dedupe by date (last wins), sort, `n: 1` **[RF 2]**.
- `report.ts`: `buildMonthlyReport(month: string /* AAAA-MM */, docs: MarketTrendDoc[], generatedAt: string): MarketTrendReport` and headline templates (Spanish, exact copy):
  - market sube/baja: `` `${label}: ${verbo} ${pct(rate*days/30)} en ${days} días` `` where `verbo` = `subieron`/`bajaron` (alquiler, autos plural) — `pct` uses es-UY, one decimal, sign omitted.
  - fx: `` `El ${nombre} ${subió|bajó} ${pct} en ${days} días y está en el ${percentil} % más ${alto|bajo} del último año` `` (percentil shown only when ≤ 20 or ≥ 80).
  - empty month: single headline `"Ningún mercado se movió de forma clara este mes"`.
  - Order by n desc, max 8; each headline carries `link: TrendLink`.
- `TrendLink = { kind: "barrio"; department: string; neighborhood: string } | { kind: "modelo"; slug: string } | { kind: "cotizacion"; code: string } | { kind: "evolucion"; vertical: "alquiler"|"venta"|"autos" }`.
- `MarketTrendDoc` (collection `markettrends`, unique `key`): `{ key; vertical: TrendVertical; label: string; labels: MarketCohortLabels | null; dims: MarketCohortDims | null; currency: string; link: TrendLink; updatedAt: string; dataAsOf: string; latest: { v: number; n: number }; windows: Record<string, WindowResult>; primaryWindow: number; regime: RegimeChange | null; published: PublishedVerdict | null; history: Array<{ d: string; verdict: TrendVerdict }> /* last 120 */; fx?: { percentile1y: number; min1y: number; max1y: number } }`. FX key = `fx|<CODE>`.
- `MarketTrendReport` (collection `markettrendreports`, unique `key` = month): `{ key; month; dataAsOf; generatedAt; headlines: Array<{ text; vertical; seriesKey; n; ratePerMonth; windowDays; link: TrendLink }>; counts: Record<TrendVertical, { sube; baja; sinTendencia; eligible }> }`.
- `MarketTrendSummary` (collection `markettrendmetas`, key `summary`): `{ key: "summary"; generatedAt; dataAsOf; markets: Record<TrendVertical, { sube; baja; sinTendencia; eligible }>; movers: { up: MoverRow[]; down: MoverRow[] }; fx: MoverRow[]; latestReport: string | null }`, `MoverRow = { key; label; vertical; verdict; ratePerMonth; windowDays; n; link }`, movers = top 10 by n among published sube/baja.
- `build.ts`: `buildTrends(input: { marketDocs: MarketSeriesDoc[]; fx: Record<string, DayValue[]>; previous: Map<string, MarketTrendDoc>; asOf: string }): { docs: MarketTrendDoc[]; summary: MarketTrendSummary }` — pure. Uses mix-adjusted points when `childrenOf` is non-empty, own points otherwise; FDR family = (vertical, window); link: housing `b:` scope → barrio (labels), `d:`/`uy` → evolucion, autos `m:` → modelo, `all` → evolucion.
- `store.ts`: `loadMarketSeries()`, `loadPreviousTrends()`, `saveTrends(docs, summary)` (bulk upsert by key), `saveReportIfAbsent(report): Promise<boolean>` — `updateOne({key}, {$setOnInsert: report}, {upsert:true})`, returns whether inserted **[RF 3]**; `ensureTrendIndexes()`.

- [ ] **Step 1: failing tests**: `fxPoints` dedupe/sort **[RF 2]**; `childrenOf` for `alquiler|UYU|todas|any|d:montevideo` returns the 10 type×beds cohorts present and not the `b:` ones; `buildMonthlyReport` with no verdicts → the empty headline; with 10 movers → 8 headlines ordered by n, exact text for a fixture (`"Alquileres de 2 dormitorios en Pocitos: subieron 1,8 % en 60 días"` style — the label comes from the cohort's `label`); `buildTrends` twice with the same input and `previous` = first output → `published.since` unchanged; `saveReportIfAbsent` contract tested by asserting the operation uses `$setOnInsert` (unit-test the operation builder `reportUpsertOperation(report)` rather than Mongo).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS. **Step 5:** commit `feat(termometro): armado de series, informe mensual y store`.

### Task 4: Job, pm2, deploy wiring, docs

**Files:**
- Create: `sync_market_trends.ts`, `classes/markettrends/refresh.ts`, `docs/app/MARKET_TRENDS.md`
- Modify: `ecosystem.config.js` (new app after `currency-market-series`), `scripts/deploy-backend.sh` (`OTHER_APPS` += `currency-market-trends`), `AGENTS.md` (table row + entrypoint list + `markettrends` in the `classes/` feature dir list)
- Test: `tests/markettrends/refresh.test.ts`

**Interfaces — Consumes:** Task 3. **Produces:** `refreshMarketTrends(opts: { dryRun: boolean; reportMonth?: string; now?: Date }): Promise<{ series: number; withVerdict: number; skipped?: string; reportWritten: string | null }>`.

- Entry point mirrors `sync_predictions.ts` (open default mongoose via `MongooseServer.startConnectionPromise()` for FX, refuse without `APP_MONGO_URI` — map `MONGO_URI` like `sync_market_series.ts`) and `sync_market_series.ts` (flags). Flags: `--dry-run` (compute, print summary + 10 sample verdicts + the report headlines, write nothing), `--report=AAAA-MM` (force building that month's report from data truncated at month end).
- `refresh.ts`: load; FX via `fetchRecentSeries(code, 13)`; thin guard (previous summary eligible-with-verdict count ≥ 20 and new < 60 % → `skipped`, exit 1); write; if today (Montevideo) is day 1..7 of a month and the previous month's report is absent → build it with data truncated at that month's last day (`truncateAt(docs, day)` = rebuild verdicts from points ≤ day, no hysteresis) and `saveReportIfAbsent`. Also when no report exists at all and the current month is 2026-12 → build `2026-11` (spec §7).
- [ ] **Step 1: failing test**: thin guard — previous 100 eligible with verdict, new 50 → `skipped`; report scheduling — `now = 2026-12-03` & no report → `reportMonth === "2026-11"`; `now = 2026-12-15` & report exists → none.
- [ ] **Step 2:** FAIL. **Step 3:** implement + wiring + `docs/app/MARKET_TRENDS.md` (what, how, collections, flags, thresholds and why).
- [ ] **Step 4:** PASS; then `npx tsc -p tsconfig.production.json --noEmit` (only `sheet_key.json` error) and `tests/sentry/job_entrypoints.test.ts` green.
- [ ] **Step 5: dry-run against real data (read-only):** `npx ts-node sync_market_trends.ts --dry-run` from the worktree root (the root `.env` reaches production Mongo; dry-run never writes). Record: series count, how many pass the 30-per-day gate per vertical, BRL anchor OK, sample verdicts. Report those numbers in the task result (spec §5.6 requires measuring before publishing). If the gate leaves < 15 rental cohorts, propose a measured alternative in the result instead of changing it.
- [ ] **Step 6:** commit `feat(termometro): job currency-market-trends y cableado de deploy`.

### Task 5: App data layer + verdict component in existing pages

**Files:**
- Create: `app/utils/marketTrends.ts` (type mirror + `trendLinkPath(link): string` + `formatRate(rate, days): string` + `verdictCopy(doc): { title: string; detail: string; tone: "up"|"down"|"flat" }`), `app/server/models/MarketTrends.ts` (3 read-only models, `autoCreate:false`, like `MarketSeries.ts`), `app/server/api/market-trends/index.get.ts` (summary), `app/server/api/market-trends/series.get.ts` (`?keys=k1,k2` max 20 → docs without `history`), `app/server/api/market-trends/barrio.get.ts` (`?department=&aliases=a,b` → the `alquiler|UYU|todas|any|b:<marketSlug(dep)>:<marketSlug(alias)>` doc with the largest `latest.n`, or null **[RF 4]**), `app/server/api/market-trends/report/[month].get.ts`, `app/components/MarketTrendVerdict.vue`
- Modify: `app/pages/alquiler/[departamento]/[barrio].vue`, `app/pages/autos-usados-uruguay/precios/[slug].vue`, `app/pages/evolucion-precio-{alquileres,viviendas,autos-usados}-uruguay.vue`, `app/pages/cotizacion/[moneda].vue`
- Test: `app/tests/unit/marketTrends.test.ts` (parity of constants/key pattern with `classes/markettrends/types.ts` read as text, like `marketSeries.test.ts`; `trendLinkPath` for each kind uses `rentalBarrioPath`; `verdictCopy` copy; `formatRate(0.0123, 30)` → `"1,2 %"`)

- `marketSlug` mirror already exists in `app/utils/marketSeries.ts` — reuse.
- Cache headers: `public, max-age=600, s-maxage=600, stale-while-revalidate=86400`; Mongo down → `no-store` + null (same as `market-series`).
- Component: renders nothing when the doc is null or `published` is null; shows verdict + rate + window, regime line when present, the "misma oferta" `w30` beside it when the page passes it (`:same-offer`), a one-line method note and a link to `/termometro-del-mercado-uruguay`. FX variant shows the 1-year percentile always.
- Barrio page: fetch with the page's existing raw-spelling aliases (`RentalBarrioSummary` carries them) and only when the page is indexable.
- [ ] Steps: failing unit test → FAIL → implement → PASS → `npm run lint` in `app/` (use an installed worktree per memory if local lint is broken) → commit `feat(termometro): API y bloque de veredicto en barrio, modelo, evolución y cotización`.

### Task 6: Hub, monthly report pages, site integration, experiments row

**Files:**
- Create: `app/pages/termometro-del-mercado-uruguay/index.vue`, `app/pages/termometro-del-mercado-uruguay/[mes].vue`
- Modify (whatever the coverage tests demand; at least): `app/utils/siteNav.ts`, `app/utils/llmsIndex.ts`, `app/utils/relatedPages.ts`, sitemap source (follow how `/evolucion-precio-alquileres-uruguay` is registered), `classes/revenueplan/value.ts` (new route in the matching list), `app/utils/linkedinPosts.ts` + `app/utils/xPosts.ts` (one post per published report, built from its headlines), `docs/seo/experiments.json` (append one row: `id: "termometro-del-mercado"`, `shippedOn` = merge day, `routes: ["/termometro-del-mercado-uruguay"]`, queries e.g. "suben los alquileres uruguay", "precio alquileres montevideo 2026", "evolucion precio autos usados uruguay", "va a subir el dolar uruguay")
- Test: existing app coverage suites (`familiaNav`, `llmsIndex`, `temaIndex`, `siteNav` coverage, `experiments_routes`, `experiments_overlap`) + `app/tests/unit/termometroReport.test.ts` (month param validation `^\d{4}-\d{2}$`, unknown month → 404, report page title contains the month in Spanish).

- Hub (`useSeoMeta` title ≤ 60 chars, e.g. "¿Suben o bajan los precios en Uruguay? Termómetro"): four market cards from the summary (counts + top movers with links via `trendLinkPath`), FX row (4 currencies, percentile), latest report link, "Cómo lo medimos" (Mann-Kendall con corrección AR(1) — ver spec §5 —, deriva Newey-West con valores críticos fixed-b, FDR, materialidad, histéresis, muestra ≥ 30, serie desde 18/9/2026 — plain Spanish), FAQ.
- Report page: headlines as a list linking to entities, counts, data date, "foto congelada" note; first report says it covers ~10 weeks.
- Run `npm run seo_debt` from root first; a route in an open window → leave that page's block out of the experiments row and say so in the PR.
- [ ] Steps: failing test → FAIL → implement → full `app` suite (`npm test`) + root suite → lint → commit `feat(termometro): portada, informe mensual e integración del sitio`.

### Task 7: Ship

- [ ] Full root `npm test`, app `npm test`, lint, `tsc` production — all green, output read.
- [ ] Merge `origin/main` into the branch, re-run both suites.
- [ ] Push, open PR (not draft) with summary + the Task 4 dry-run numbers; automerge deploys. Watch the deploy run.
- [ ] After deploy: on the VPS `pm2 start` happens via `deploy-backend.sh`; run once by hand (`pm2 restart currency-market-trends`) and read its log; then measure `/api/market-trends`, the hub, `/termometro-del-mercado-uruguay/2026-11` (after the first report exists), one barrio page and one model page in production.
- [ ] Prune merged local branches; remove the worktree safely (no junctions).
