# Fichas por app de /apps-hechas-en-uruguay — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una página indexable por proyecto (`/apps-hechas-en-uruguay/<slug>`) con cómo funciona, capturas y SEO completo, servida desde una colección de la APP DB que reemplaza al array de `app/utils/appsHechasEnUruguay.ts`.

**Architecture:** El backend escribe (script validado + job semanal de salud y capturas con `launchChrome`); el app lee por tres rutas Nitro (lista, ficha, captura). Validación editorial en un módulo puro de `classes/apps-uy/` que usan script y job. Índice y ficha leen la misma API.

**Tech Stack:** TypeScript 6 (backend CJS, app ESM), Mongoose (APP DB vía `classes/appdb.ts` / `app/server/models`), puppeteer (`classes/rentals/sources/social/chrome.ts`), Nuxt 4.4 + Vuetify 4.2, vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-apps-hechas-fichas-design.md`

## Global Constraints

- Slug = `id` actual (kebab-case, único). 12 apps al arrancar (`main` con #550).
- Reglas editoriales (hoy en `app/tests/unit/appsHechasEnUruguay.test.ts`) se aplican **al escribir**: sin nombres de persona, sin `u/<usuario>` ni `reddit.com/user`, GitHub sólo `github.com/python-social-auth`, https sin `utm_|ref|referral|aff|fbclid|gclid`, `publisher` sólo de la lista blanca, escalones `uruguayBy`/`origin` con las mismas regex de hoy (`domicilio-en-uruguay` admite `términos|ficha|Su web`).
- `price` ⇔ `priceKind` (`gratis|pago|freemium|codigo-abierto|null`); `offers` del JSON-LD sólo con `gratis|codigo-abierto` y `price: 0`; nunca `aggregateRating`.
- `howItWorks` 3–6 pasos `{title ≤ 60, text ≤ 280}`; `features` 3–8 (≤ 120 c/u); `audience` ≤ 200; `faq` 0–5; `summary` ≤ 300; `tagline` ≤ 90; `sources` ≥ 1 con `readAt` ISO.
- Title de la ficha + « | Cambio Uruguay» (17) ≤ 60; description ≤ 155.
- Index: title/description **sin cambios** hasta 2026-12-19.
- Escrituras a la APP DB: `--dry-run` por defecto, `--write` explícito (el `.env` local es producción).
- Capturas: `page.screenshot({ type: 'webp', quality: 70 })`, escritorio 1280×800, celular 390×844 `isMobile`. Una captura fallida/en blanco no reemplaza la anterior. Recaptura si falta, >30 días o cambió el `<title>`.
- Ficha con `health.downSince` > 14 días: aviso, fuera del sitemap, `noindex, follow`.
- Job: `import "./sentry_job"` primero; pm2 `currency-apps-uy`, `dist/sync_apps_uy.js`, cron `25 6 * * 2`, en `OTHER_APPS`, fila en AGENTS.md; una Chrome por corrida, cerrada en `finally`, tope 15 min; sale 1 si no logró ni una salud buena.
- Shot route: `Cache-Control: public, max-age=31536000, immutable`; hash desconocido → 302 al hash vigente; sin captura → 404.
- UI: `StepList` para los pasos, sin scroll horizontal, hover sin subrayado, exactamente un H1.
- Repo público: cero cifras de ingreso.

## Review Focus

1. Slug con mayúsculas o barra final (`/apps-hechas-en-uruguay/Subtitio/`) → misma ficha (minúsculas, sin barra), no un 404 ni contenido duplicado: canonical siempre en minúsculas.
2. App `hidden` o `draft` → 404 en ficha y API, fuera de lista, sitemap e ItemList.
3. HTML cacheado que pide `shot/<slug>/desktop-<hashViejo>.webp` tras una recaptura → 302 al vigente, no imagen rota.
4. Web del proyecto detrás de un desafío de Cloudflare → la captura nueva (título «Just a moment…» o < 8 KB) se descarta y queda la anterior.
5. Mongo caído en arranque en frío → índice 200 con «no pudimos cargar la lista» + `noindex`; ficha → 503, no 404 (no hace que Google la borre).

---

### Task 1: Tipos y validador editorial (backend)

**Files:**
- Create: `classes/apps-uy/types.ts`, `classes/apps-uy/validate.ts`
- Test: `tests/appsuy/validate.test.ts`

**Interfaces:**
- Produces: `type AppUy` (todos los campos del spec: `slug, status, name, url?, urlLabel?, docs?, platforms, android?, ios?, category, summary, tagline, howItWorks, features, audience, price?, priceKind, publisher?, uruguayBy, origin, originSource?, note?, faq, sources, verifiedAt, listedAt, updatedAt, shots, health, history`); `type AppUyInput = Omit<AppUy, 'shots'|'health'|'history'|'listedAt'|'updatedAt'>`; `validateAppUy(input: AppUyInput): string[]` (lista de errores, vacía = válido); constantes `APPS_UY_PUBLISHERS_ALLOWED`, `APPS_UY_GITHUB_ALLOWED`, `APPS_UY_CATEGORIES`, `APPS_UY_PLATFORMS`.

- [ ] **Step 1: Tests que fallan** — `tests/appsuy/validate.test.ts` con un `valid()` fixture (FirmaUY con pasos/fuentes) y casos: válido → `[]`; `url: 'https://github.com/alguien/x'` → error con `github`; `url` con `?utm_source=x` → error `seguimiento`; `origin` con `u/pepe` → error; `uruguayBy:'para-uruguay'` sin `no dice quién` → error; `domicilio-en-uruguay` con `origin` 'Su web la presenta … Uruguay.' → `[]`; `price` sin `priceKind` → error; `howItWorks` de 2 pasos → error; `publisher:'Juan Pérez'` → error; `sources: []` → error; slug `Firma_UY` → error.
- [ ] **Step 2:** `npx vitest run tests/appsuy/validate.test.ts` → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar `validateAppUy` en `classes/apps-uy/validate.ts` portando las regex de `app/tests/unit/appsHechasEnUruguay.test.ts` (TRACKING, REDDIT_HANDLE, ARRIVED_BY, CLAIMS_MADE_HERE, escalones) y los largos de Global Constraints.
- [ ] **Step 4:** Misma corrida → PASS.
- [ ] **Step 5:** Commit `feat(apps-uy): tipos y validador editorial de las fichas`.

### Task 2: Modelos espejados (APP DB)

**Files:**
- Create: `classes/models/AppUy.ts`, `classes/models/AppUyShot.ts`, `app/server/models/AppUy.ts`, `app/server/models/AppUyShot.ts`
- Modify: `tests/appdb/schema_parity.test.ts`

**Interfaces:**
- Consumes: `AppUy` (Task 1).
- Produces: `AppUyModel` (colección `hechasenuyapps`, índice único `slug`, índice `status`), `AppUyShotModel` (colección `hechasenuyshots`, `{slug, kind, hash, webp: Buffer, w, h, capturedAt}`, índice único `{slug, kind}`), mismos nombres del lado app (`app/server/models`, patrón de `EmprendimientoListing.ts`).

- [ ] **Step 1:** Agregar a `schema_parity.test.ts` dos `it` como el de `EmprendimientoListing` (campos top-level iguales; `collection.name` = `hechasenuyapps` / `hechasenuyshots`).
- [ ] **Step 2:** `npx vitest run tests/appdb/schema_parity.test.ts` → FAIL.
- [ ] **Step 3:** Crear los cuatro modelos (backend con `appModel`, app con `mongoose.models.X || model(...)` como sus vecinos).
- [ ] **Step 4:** Misma corrida → PASS.
- [ ] **Step 5:** Commit `feat(apps-uy): modelos hechasenuyapps y hechasenuyshots`.

### Task 3: Script de carga `apps_uy_upsert`

**Files:**
- Create: `scripts/oneoff/apps_uy_upsert.ts`, `classes/apps-uy/upsert.ts`
- Modify: `package.json` (`"apps_uy_upsert": "ts-node scripts/oneoff/apps_uy_upsert.ts"`)
- Test: `tests/appsuy/upsert.test.ts`

**Interfaces:**
- Consumes: `validateAppUy`, `AppUyModel`.
- Produces: `planUpsert(existing: AppUy | null, input: AppUyInput, now: string, by: string): { doc: AppUy; changed: string[] }` (puro: conserva `listedAt`, `shots`, `health`; agrega `{at, by, fields}` a `history` y lo corta en 20; `changed` vacío ⇒ no escribir).

- [ ] **Step 1:** Tests de `planUpsert`: alta nueva → `listedAt = now`, `history.length 1`; edición de `summary` → `changed ['summary']`, `listedAt` intacto, `shots` intactos; sin cambios → `changed []`; 25 ediciones → `history.length 20`.
- [ ] **Step 2:** `npx vitest run tests/appsuy/upsert.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `planUpsert`; el CLI lee un JSON (`AppUyInput` o array), valida todo (cualquier error ⇒ imprime y sale 1 sin escribir), imprime el diff por slug y escribe sólo con `--write`; `--hide <slug>` pone `status: 'hidden'` (con `--write`). Rechaza sin `APP_MONGO_URI`.
- [ ] **Step 4:** Tests PASS; `npx tsc -p tsconfig.production.json --noEmit` sin errores nuevos (sólo el de `sheet_key.json`).
- [ ] **Step 5:** Commit `feat(apps-uy): script de carga validado (dry-run por defecto)`.

### Task 4: Contenido de las 12 fichas y carga en producción

**Files:**
- Create (scratchpad, no versionado): `apps-uy-seed.json`

- [ ] **Step 1:** Exportar las 12 entradas actuales del array a `AppUyInput` (`id→slug`, `what→summary`, `status:'published'`).
- [ ] **Step 2:** Por proyecto, leer su web/ficha (fuentes reales, `readAt` 2026-12-0x) y completar `howItWorks`, `features`, `audience`, `priceKind`, `faq` (opcional) y `sources`, con sus palabras y sin personas. En paralelo por subagentes (4 apps c/u).
- [ ] **Step 3:** `npm run apps_uy_upsert -- <seed>` → 12 «alta», cero errores.
- [ ] **Step 4:** `npm run apps_uy_upsert -- <seed> --write` → 12 escritos; `countDocuments({status:'published'}) = 12`.

### Task 5: Job `currency-apps-uy` (salud + capturas)

**Files:**
- Create: `classes/apps-uy/capture.ts`, `sync_apps_uy.ts`
- Modify: `ecosystem.config.js`, `scripts/deploy-backend.sh` (`OTHER_APPS`), `AGENTS.md` (fila + entrypoint)
- Test: `tests/appsuy/capture.test.ts`

**Interfaces:**
- Consumes: `AppUyModel`, `AppUyShotModel`, `launchChrome`.
- Produces: `needsCapture(app: AppUy, kind: 'desktop'|'mobile', siteTitle: string|null, now: Date): boolean`; `isBlankCapture(bytes: number, pageTitle: string): boolean` (< 8192 bytes o `/just a moment|attention required|access denied/i`); `nextHealth(prev: AppUy['health'], ok: boolean, status: number, now: string): AppUy['health']`; `shotHash(buf: Buffer): string` (sha1 hex, 12 chars).

- [ ] **Step 1:** Tests: `needsCapture` true sin shot, true con shot de 31 días, true si cambió el título guardado (`shots[].alt` guarda el `<title>` leído), false con shot de 5 días y mismo título; `isBlankCapture(5000,'Subtitio')` true, `(90000,'Just a moment...')` true, `(90000,'Subtitio')` false; `nextHealth` fija `downSince` al primer fallo, lo conserva en el segundo y lo limpia al éxito.
- [ ] **Step 2:** `npx vitest run tests/appsuy/capture.test.ts` → FAIL.
- [ ] **Step 3:** Implementar; `sync_apps_uy.ts` con `--dry-run` y `--only=<slug>`, CSS que oculta `[id*=cookie],[class*=cookie],[class*=consent]` antes de capturar, `waitUntil:'networkidle2'` + 2 s, reemplazo de shot = upsert `{slug,kind}` y actualizar `shots[]` del documento.
- [ ] **Step 4:** Tests PASS; `tsc --noEmit` limpio; `tests/sentry/job_entrypoints.test.ts` PASS.
- [ ] **Step 5:** Commit `feat(apps-uy): job semanal de salud y capturas`.

### Task 6: API del app (lista, ficha, captura)

**Files:**
- Create: `app/server/utils/appsHechas.ts`, `app/server/api/apps-hechas/index.get.ts`, `app/server/api/apps-hechas/[slug].get.ts`, `app/server/api/apps-hechas/shot/[slug]/[file].get.ts`
- Test: `app/tests/unit/appsHechasApi.test.ts`

**Interfaces:**
- Produces: `toPublicApp(doc): HechaEnUyPublic` (proyección campo por campo, sin `history`; `shots` → `{kind, src:'/api/apps-hechas/shot/<slug>/<kind>-<hash>.webp', w, h, alt}`; `stale: boolean` = downSince > 14 días); `loadPublishedApps(): Promise<{ items: HechaEnUyPublic[]; unavailable: boolean }>` con snapshot en memoria de respaldo; `normalizeSlug(raw: string): string` (minúsculas, sin barras).
- Respuestas: lista `{ items, unavailable }` (`s-maxage=600`); ficha `HechaEnUyPublic` o 404 (`hidden|draft|inexistente`) o 503 (Mongo caído); captura según Global Constraints.

- [ ] **Step 1:** Tests de `toPublicApp` (no filtra `history`, arma `src`, `stale` a 15 días true / 13 false), `normalizeSlug('Subtitio/')` = `subtitio`, `loadPublishedApps` con modelo que lanza y snapshot previo → items previos + `unavailable:false`; sin snapshot → `[]` + `unavailable:true`.
- [ ] **Step 2–4:** FAIL → implementar → PASS (`cd app && npx vitest run tests/unit/appsHechasApi.test.ts`).
- [ ] **Step 5:** Commit `feat(apps-uy): API de fichas y capturas`.

### Task 7: Utils del app sin datos + SEO de ficha

**Files:**
- Modify: `app/utils/appsHechasEnUruguay.ts` (borra `HECHAS_EN_UY`; helpers reciben `items`; `HECHAS_EN_UY_FAQ` → `hechasEnUyFaq(items)`; tipo `HechaEnUyPublic`)
- Create: `app/utils/appsHechasFicha.ts`
- Test: `app/tests/unit/appsHechasFicha.test.ts`

**Interfaces:**
- Produces: `fichaTitle(app): string` (`"<name>: <tagline>"` cortado en palabra a 43 chars); `fichaDescription(app): string` (de `summary`, ≤ 155, corta en palabra con «…»); `fichaJsonLd(app, canonical): object` (`@graph` con `WebApplication` | `MobileApplication` | `SoftwareApplication` según `platforms`, `image` = shot desktop absoluto, `offers` según Global Constraints, `BreadcrumbList` de 3 niveles); `fichaRelated(app, items, n = 4)` (misma categoría, sin sí misma).

- [ ] **Step 1:** Tests: título de FirmaUY ≤ 43 y empieza con «FirmaUY:»; description ≤ 155; JSON-LD de una app sólo web → `WebApplication`, con android → `MobileApplication`, `biblioteca` → `SoftwareApplication`; `priceKind:'pago'` → sin `offers`; `gratis` → `offers.price === 0`; nunca `aggregateRating`; `fichaRelated` excluye la propia y respeta n.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5:** Commit `feat(apps-uy): utilidades de ficha y helpers sin datos`.

### Task 8: Páginas (índice desde la API + ficha)

**Files:**
- Move: `app/pages/apps-hechas-en-uruguay.vue` → `app/pages/apps-hechas-en-uruguay/index.vue` (lee `/api/apps-hechas`; tarjeta + miniatura + «Ver cómo funciona»; title/description sin tocar)
- Create: `app/pages/apps-hechas-en-uruguay/[slug].vue` (secciones 1–9 del spec)
- Modify: `app/tests/unit/appsHechasEnUruguay.test.ts` (reglas editoriales migradas a Task 1 se borran acá; quedan las de página: un H1, conteo de la description «≥ 9 más» hasta el 19/12, enlaces `rel`, ninguna URL de Reddit fuera del hilo)

- [ ] **Step 1:** Ajustar el test de página: lee `pages/apps-hechas-en-uruguay/index.vue` y `[slug].vue`; `[slug].vue` tiene exactamente un `<h1`, usa `StepList`, `FaqSection`, `fichaTitle`, `fichaJsonLd`, emite `noindex` cuando `stale`, y llama `createError({ statusCode: 404 })` cuando la API devuelve 404.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar páginas; slug normalizado en la página (redirige 301 a minúsculas sin barra si difiere).
- [ ] **Step 4:** `cd app && npx vitest run tests/unit/appsHechas* tests/unit/seo*` PASS; `npm run lint` limpio.
- [ ] **Step 5:** Commit `feat(apps-uy): ficha por app y el índice desde la API`.

### Task 9: Sitemap y libro de cambios

**Files:**
- Modify: `app/server/api/__sitemap__/urls.get.ts` (bloque propio en try, `status:'published'` y no `stale`, `lastmod = updatedAt`), `docs/seo/experiments.json` (fila `apps-hechas-fichas`, `shippedOn` = día del deploy, las 12 rutas una por una, consultas por nombre de proyecto)
- Test: `app/tests/unit/sitemap-urls.test.ts` (caso nuevo), `tests/revenueplan/experiments_routes.test.ts` + `experiments_overlap.test.ts` (existentes)

- [ ] **Step 1:** Caso de sitemap: una published sana entra, una `stale` y una `hidden` no.
- [ ] **Step 2–4:** FAIL → implementar → PASS, más `npx vitest run tests/revenueplan` PASS.
- [ ] **Step 5:** Commit `feat(apps-uy): fichas en el sitemap y su fila de medición`.

### Task 10: Publicar y verificar

- [ ] **Step 1:** PR único con Tasks 1–9; esperar compuerta verde y automerge/deploy (app + backend).
- [ ] **Step 2:** En el VPS: `pm2 start ecosystem.config.js --only currency-apps-uy` si el deploy no lo registró; correr una vez `node dist/sync_apps_uy.js` y revisar log (12 saludes, ≥ 10 capturas).
- [ ] **Step 3:** Verificar en vivo: índice 200 con 12 tarjetas y miniaturas; 3 fichas 200 con un H1, canonical, `og:image` que responde 200 `image/webp`, JSON-LD válido; `/apps-hechas-en-uruguay/no-existe` 404; `/sitemap.xml` (o su índice) con las 12.
- [ ] **Step 4:** Memoria + correo al dueño con lo hecho.
