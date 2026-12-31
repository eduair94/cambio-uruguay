# mcp/ — AGENTS

Open-source MCP server (`cambio-uruguay-mcp`, published to npm) wrapping the public cambio-uruguay rates API AND the site API (rentals, used cars, used computers, products) as 42 read-only tools in 7 toolsets, plus the reader's own account (11 tools at `/mcp/cuenta`, OAuth) and a Claude skill; isolated package with its own build and deploy surface.

Start with `mcp/README.md` (client configs, tool list, env table) and `mcp/DEPLOY.md` (hosted endpoint, nginx). This file = only what's beyond them.

## Layout (all under `src/`, ESM, `tsc` Node16 → `dist/`)
| file | role |
|---|---|
| `index.ts` | entrypoint (`bin`). Picks transport from `MCP_TRANSPORT`: `stdio` (default) or `http`. HTTP server exposes `/mcp`, `/mcp/<toolset>`, `/mcp/cuenta`, its metadata under `/.well-known/` and `/health`. |
| `server.ts` | `buildServer(api, { site, toolsets })` — registers each toolset from `src/register/` (exchange = the original 7 tools + prompt) and sends `instructions.ts`. |
| `tools.ts` | PURE handlers over the `CambioApi` seam (data in → structured data out, no MCP types, no network). Rate/retail-filter logic. |
| `api.ts` | `CambioApi` interface + `httpCambioApi(base)` live client (global `fetch`). Types: `RateRow`, `HouseInfo`, `InsightResult`. |
| `news.ts` | Google News RSS feeds + parse/merge/dedupe (news comes straight from RSS, NOT the API). |
| `lib.ts` | library entry — package `main`/`exports` (`.`, `./api`, `./tools`, `./news`) for programmatic use. |
| `test/*.test.ts` | vitest, pure handlers against a FAKE `CambioApi` / `fakeSite()` — no network. `server.test.ts` drives the real server through `InMemoryTransport`. |

## Site toolsets: alquileres, autos, computadoras, productos, sitio

29 more tools read the **site** API (`SITE_BASE_URL`, default `https://cambio-uruguay.com`, the Nuxt
`app/server/api/*` routes over the APP DB), not the rates API. Same pattern as `tools.ts`: pure
handlers `(site: SiteApi, input) => Promise<ToolOutput>` in `src/rentals/`, `src/cars/`,
`src/products/`; zod + descriptions in `src/register/*.ts`; `safe()` turns failures into MCP tool
errors. `buildServer(api, { site, toolsets })`; HTTP picks toolsets by path (`/mcp`, `/mcp/alquileres`,
`/mcp/autos`, `/mcp/computadoras`, `/mcp/productos`, `/mcp/sitio`, `/mcp/cambio`), stdio by `MCP_TOOLSETS`. `src/instructions.ts` is sent
at initialisation; `src/register/prompts.ts` holds 7 guided workflows.

| dir | role |
|---|---|
| `src/site.ts` | `SiteApi` + `httpSiteApi()`: TTL cache (60 s searches, 10 min catalogues), in-flight dedupe, 25 s timeout (90 s for `/api/rentals/fit`), one retry on 502/503/504, Spanish `SiteError`s |
| `src/format.ts` | money/percent formatting, `fold`, `slugify`, `toQuery`, `siteUrl` (links always to the public site) |
| `src/rentals/` | search + geocode, household ranking (`POST /api/rentals/fit`), ficha + zone profile, analysis, estimate, zones, opportunities |
| `src/cars/` | directory, opportunities, ficha, model market, declared risks, report |
| `src/computers/` | directory, opportunities, one advert, part prices, and `recommend.ts`: ranks the directory for a purpose and a budget. Its score is an ordering aid (tier + series year of the processor, RAM, disk, graphics card, unspent budget, discount), never shown as a benchmark |
| `src/products/` | unified search (phones, chairs, equipar, movilidad), home basket, stores, SIPC prices, directories |
| `src/directories/` | `search_directory`: one tool for every directory without its own. `registry.ts` is DATA (API route, page, filters, row → `cleanRow`), `search.ts` the only handler, `discounts.ts` the card discounts (two API routes). **A new directory on the site = one entry in `registry.ts`**; `app/tests/unit/mcpDirectories.test.ts` runs each filter through the page's own normaliser, so a filter the page does not understand fails in CI |
| `src/data/` | `get_site_data`: one tool for the data behind every other page. `registry.ts` is DATA (121 datasets: API route, page, parameters), `params.ts` writes each parameter as its route wants it, or refuses it, by how its hint starts ("número: …", "con guiones: …"), `view.ts` cuts the answer to 9 000 characters and says what is missing, `echo.ts` finds the values the site did not take, `coverage.ts` lists the routes that read and stay out, each with its reason. **A new route in `app/server/api` that reads = a tool, one line in `registry.ts`, or one in `coverage.ts`** (rule of the owner, 2026-12-31): `app/tests/unit/mcpCoverage.test.ts` fails for a route that is in none, and for a parameter the site does not read |
| `src/sitio/` | whole-site search (`/api/site/search`: navigation hits from the header search index + BM25 passages from the nightly RAG index `ragchunks`, no embeddings per query), page text (`/api/site/page`, 8 000-char windows), menu (`/api/site/sections`). Passage numbers are as of the crawl date, which every result carries |
| `skills/buscador-uruguay/` | Agent Skill; `npm run pack-skill` writes `app/public/descargas/buscador-uruguay-skill.zip` (test fails on drift) |
| `scripts/smoke.mjs` | `npm run smoke`: every site handler against production. Run it after touching a handler: it found 4 real defects the unit tests could not |

## The account: `/mcp/cuenta`

Everything `/mcp` has, plus what the person has in their account. Protocol, scopes and routes: `docs/api/OAUTH.md`.

| file | role |
|---|---|
| `src/account/http.ts` | the door: RFC 9728 metadata for this path only, 401 + `WWW-Authenticate` without a good token, 503 when the site cannot check it |
| `src/account/api.ts` | `AccountApi`: one per request, with the token of the person. **No cache and no shared requests**, unlike `SiteApi`. `tokenChecker` remembers a good token for 30 s (by hash) |
| `src/account/tools.ts` | pure handlers over `AccountApi`; `src/register/account.ts` registers them |

- `cuenta` is not in `TOOLSETS`: `/mcp`, `?toolsets=cuenta` and stdio never show it.
- `/mcp` publishes no metadata, and neither does the root path: a client that finds it asks for an account nobody needs.
- The tools that change something exist only when the token has `account:write`. They use `ADDS`, `CHANGES` or `REMOVES`,
  never `READ_ONLY`: clients ask the person before running them.
- A route of the site answers a token only when it is in `OAUTH_ROUTES` (`app/utils/oauth.ts`). A new tool over another
  route needs its line there, in the same commit.
- Never log a token, a request or an answer.

### Gotchas measured against production (2026-09-21)
- **Rental price filters are ALWAYS pesos** (`priceMin`/`priceMax` compare `priceUyu`); the site `currency`
  param only keeps adverts published in that currency. Hence `priceMinUyu`/`priceMaxUyu` + `listedCurrency`.
- **`refLat`/`refLng` only SORT by distance**, they never filter; the radius is applied in the handler over a
  48-row page, and the text says how many fall inside, not the catalogue total.
- **The IDE geocoder** misses "Avenida Italia 2500" (finds "Italia 2500"), reads "Julio Herrera y Reissig" as an
  intersection and sometimes answers 503. `geocodeItems` retries without the street type; errors advise lat/lng.
- **Category offer lists are not curated** (a 20-peso fridge, a paring knife under "chef knife"): an offer only
  counts when it reaches 60 % of the p25 of the band for its condition (`plausibleOffers`).
- **Mobility searches use the advert directory**, `/api/movilidad/productos`, not category summaries.
  Matching a brand against a category's keywords and returning its cheapest offer can recommend another
  brand. `src/products/mobility.ts` forwards the page's filters (text, brand, variant, seller, source,
  condition and price range) and preserves them in the public link. The API accepts integer pesos and
  facet keys only; reject invalid keys or crossed ranges instead of letting its normalizer drop them.
  `total` is the filtered directory total, not the number of returned rows (24 per upstream page).
- **`/api/computadoras` ignores what it does not accept** instead of failing: minimums only work on its own steps
  (`STEPS` in `src/computers/search.ts`; a value is moved to the neighbouring step and the answer says so) and it
  reads `380.5` as 3805, so amounts travel as whole dollars. With its database down it answers 200 with an empty
  list and `status: "unavailable"`: that is an error (`assertAvailable`), never "there are none".
- **Decoy prices lead any cheapest-first list of computers** (measured 2026-12-03: a 13700K + RTX 4070 Ti at US$ 62, a
  9800X3D + RTX 3090 at US$ 79). `implausiblePrice` keeps them out of a recommendation and the answer counts them.
  A notebook with more than 64 GB of "RAM" is its disk ("MacBook Air 128GB").
- **`/api/rentals/fit`** is 10 req/min per IP and 30/min per worker, and a cold worker needs 30–60 s to load the
  catalogue (Cloudflare can 502 once): the hosted server shares one IP, so heavy use hits 429.
- The car valuation `diesel` coefficient is computed but not advice (it measures the version); it is not shown.
- **The chat cuts a tool description at 2,000 characters** (`toFunctionDeclarations`) and every definition travels on
  every question. That is why `search_directory` lists the directories and filters in its parameters and shows the
  first `SHOWN_FILTERS` of each: `list_directories` has them all.
- **A shareable link must say what it leaves out**: `filtersInLink: false` when a filter has no parameter on the page.
  A link that silently drops a filter shows other results than the answer.
- Never log request bodies: household incomes and addresses travel in `rank_rentals_for_household`.
- **CORS** (`src/cors.ts`): only the site origins (+ `MCP_CORS_ORIGINS`) get headers, for the browser chat at `/asistente-ia` (Puter.js user-pays sign-in, `app/utils/puterChat.ts`, or the visitor's own Gemini key, `app/utils/geminiChat.ts`). The preflight is answered before the SDK transport, which would 405. Removing the site origin breaks that page silently.


## Build / run / test (cwd = `mcp/`)
- `npm install && npm run build` → `dist/` (`tsc -p tsconfig.json`, `rootDir src`, `outDir dist`, declarations).
- `npm test` (`vitest run`) · `npm run dev` (`tsx src/index.ts`) · `npm run inspect` (MCP Inspector on source).
- Node ≥18. Deps: only `@modelcontextprotocol/sdk` + `zod`.

## Non-obvious rules / gotchas
- **ESM `.js` specifiers**: source `.ts` imports use `.js` suffixes (`./api.js`) — required by Node16 moduleResolution. Keep it.
- **Upstream API is the only source of truth** (`API_BASE_URL`, default `https://api.cambio-uruguay.com`). Endpoints consumed: `GET /`, `GET /localData`, `GET /evolution/:origin/:currency?period=N`, `POST /ai/insights`. No DB, no scraping, no secrets here.
- **Market math excludes** `origin==="bcu"` and `INTERBANK_TYPES` (`INTERBANCARIO`, `FONDO/CABLE`, `CABLE`, `BILLETE`, `PROMED.FONDO`) — see `isRetail()` in `tools.ts`. Don't reintroduce those into averages/best-house.
- **Rate convention** (baked into tool descriptions): buy a currency = house `sell` price → best is LOWEST sell; sell it = house `buy` price → best is HIGHEST buy. Getting this backwards is the classic bug.
- **HTTP transport is stateless**: fresh `McpServer`+`StreamableHTTPServerTransport` per request (`sessionIdGenerator: undefined`), closed on `res` close. No session affinity. Behind nginx, responses are SSE — proxy must NOT buffer (`proxy_buffering off`; see DEPLOY.md).
- Handlers `throw` on empty results (e.g. `No retail rates found for currency "X"`) — surfaced as MCP tool errors.
- **`tools/list` is what every client pays for on every session** (~10.1k tokens for `/mcp`), and public monitors grade it (Glimind, 2026-10-28: 78/100 for undescribed params, a 2.2k-token `search_rentals` and no annotations on the exchange tools). `test/readiness.test.ts` enforces: a `.describe()` on every parameter, nested ones too (format + example); `annotations: READ_ONLY` from `src/register/annotations.ts` on every tool, all four hints spelled out (the spec defaults `destructiveHint` to true); ≤ 4,600 chars per definition (Glimind counts ~2.4 % over chars/4, so that is ~1,180 of its tokens, under the 1,200 it flags); and no `$ref`. To fit, `search_rentals` dropped what a caller can already say another way (`source` = `excludeSources` of the rest, `excludeTypes` = list the others in `types`), folded `near` into one string that also takes `"lat,lng"`, and dropped five niche filters (`agency`, `expensesMaxUyu`, `areaMax`, `hideReported`, `hidePerNightPrices`; each result already flags reported and per-night prices with ⚠). Adding a filter now means paying for it in text elsewhere: long explanations go in the skill references, not in descriptions.
- **Never reuse one zod instance twice inside a tool**: zod-to-json-schema emits the second use as a `$ref`. Shared fields are factories (`lat()`, `page(max)` in `register/rentals.ts`).

## Production
- pm2 app **`currency-mcp`** in repo-root `../ecosystem.config.js` (fork mode, `cwd: ./mcp`, `script: dist/index.js`, env `MCP_TRANSPORT=http` / `MCP_HTTP_PORT=8788` / `API_BASE_URL`). Live at `https://mcp.cambio-uruguay.com/mcp`.
- **Deployed by the merge** (since 2026-12-03): `scripts/deploy-backend.sh` ends with `scripts/deploy-mcp.sh` (own fingerprint, staging build, reload, `/health` check with rollback), and `deploy.yml` runs this package's tests when `mcp/` changes. Not in `OTHER_APPS`: the backend build never touches `mcp/`. Manual fallback and first-time setup: DEPLOY.md. Health: `curl -s localhost:8788/health`.
- Released to npm by CI: bump `version` in `mcp/package.json` and push to main; `.github/workflows/publish.yml` publishes it (npm trusted publishing, no token) and tags `cambio-uruguay-mcp@<version>`. `prepublishOnly` builds; `files` ships `dist` + README + LICENSE only.
