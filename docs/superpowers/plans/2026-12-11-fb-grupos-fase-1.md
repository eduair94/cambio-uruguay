# Grupos de Facebook, fase 1 (lector + colección privada) — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un job `currency-fb-groups` que lee los grupos de Facebook de los que la sesión `backup-1` es miembro, clasifica cada post y lo guarda en la colección privada `fbgroupposts` (con fotos en B2), sin publicar nada; más el informe para medir una semana antes de prender consumidores.

**Architecture:** Un lector propio (porte de `extractPosts` de trustpilot) sobre el turno de Chrome de `classes/facebook/instances.ts`, que gana la opción `only` y una pausa compartida por sesión que respetan y escriben todos los lectores. Módulos puros en `classes/fbgroups/` (registro, clasificación, identidad/copias, plan de lectura) y uno con base (`store.ts`); el entrypoint `sync_fb_groups.ts` los cose.

**Tech Stack:** TypeScript 6 (CommonJS), puppeteer-core por CDP, mongoose sobre APP DB (`appModel`), B2 (`classes/media/b2.ts`), vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-fb-grupos-ingesta-design.md` (aprobado 11/12/2026). Fases 2–4 (alquileres, autos/motos, compraventa) tienen plan propio DESPUÉS de la semana de medición.

## Global Constraints

- Primera importación del entrypoint: `import "./sentry_job";` (`tests/sentry/job_entrypoints.test.ts`).
- Sin `APP_MONGO_URI` el job se niega a correr (`appDbConfigured()`), salvo `--dry-run`, que no conecta a Mongo.
- Cron `35 11-23/2 * * *`, fork, `autorestart: false`, una instancia. Fila en `ecosystem.config.js` y en `OTHER_APPS` de `scripts/deploy-backend.sh`.
- Turno: `acquireFacebookSeat("fb-groups", 10 * 60_000, { only: "backup-1" })`; nunca `primary`.
- Topes (env, con estos defaults): `FB_GROUPS_ENABLED` (≠`"0"`), `FB_GROUPS_PER_RUN=12`, `FB_GROUPS_MAX_DAY=100` (cargas de página por día de Uruguay), `FB_GROUPS_SCROLLS=3`, pausa entre grupos 6–12 s al azar, `FB_GROUPS_MINUTES=25` de reloj por corrida.
- Frenos: login/checkpoint/texto de bloqueo → pausa compartida 24 h + Telegram; 4 grupos seguidos con 0 posts → pausa del job 2 h.
- Colección `fbgroupposts`: nunca nombre, URL de perfil ni id crudo del autor; `authorKey = HMAC-SHA256(key = HMAC-SHA256(API_ADMIN_TOKEN, "fb-groups-author"), authorId)` en hex; texto con `rentalDescription(text, 4_000)`; poda 45 días por `lastSeen`.
- Fotos: sólo `kind ∈ {alquiler, vivienda-venta, auto, moto, producto}`, hasta 6 por post, nombre `fbg/<postId>/<sha1 16>.<ext>`.
- Repo público: fixtures SINTÉTICOS (ids inventados, textos inventados); ningún nombre de grupo, persona ni texto real en tests, docs o commits. Logs de error: sólo la clase del error.
- Antes de empujar: `npx tsc -p tsconfig.production.json --noEmit` entero (único error esperado: `sync_sheet.ts` → `./sheet_key.json`).
- Sin fila en `docs/seo/experiments.json`.

## Review Focus

1. **Página que carga sin posts por un muro suave** (Facebook sirve el grupo vacío sin redirigir a login): cuenta como grupo vacío; cuatro seguidos cortan y pausan 2 h. Test en Task 6 (`readBreaker`).
2. **El mismo post en dos grupos o leído en dos corridas**: un solo documento, `groupIds` sumados, `firstSeen` conservado. Test en Task 8 (`upsertPosts`) y Task 5 (`copyDecision`).
3. **Grupo nuevo que no está en el registro** (la OMEN 15 se une a grupos nuevos cada día): `kind` sale del nombre o `mixto`, nunca se descarta. Test en Task 4.
4. **Post de Marketplace compartido sin `target.id`** (el id no vino): queda sin `marketplaceItemId` y la copia se detecta por autor+título+precio. Test en Task 5.
5. **Precio absurdo o «busco» con precio** («busco apto hasta $20.000»): `busco` gana a toda otra regla. Test en Task 4.

---

### Task 1: Turno de Chrome con `only` y pausa compartida por sesión

**Files:**
- Modify: `classes/facebook/instances.ts`
- Test: `tests/facebook/instances.test.ts` (agregar casos)

**Interfaces:**
- Produces:
  - `facebookPauseFile(instance: Pick<FacebookInstance, "lockDir">): string` → `${lockDir}.paused-until` (al LADO del candado: la carpeta del candado se borra al soltar).
  - `pauseFacebookInstance(instance: FacebookInstance | null, hours: number, reason: string, now?: Date): void` — escribe `{ until: ISO, reason, at: ISO }`; nunca acorta una pausa más larga ya escrita; `null` no hace nada; nunca lanza.
  - `facebookInstancePausedUntil(instance, now?: Date): string | null` — ISO si la pausa sigue vigente.
  - `FACEBOOK_SESSION_PAUSE_HOURS = 6`.
  - `acquireFacebookSeat(owner, waitMs, options & { only?: string })`.
- Comportamiento: `usableFacebookInstances` excluye instancias en pausa; el respaldo de `acquireFacebookSeat` a `primary` (sin ninguna usable) también excluye la pausada. Con `only`, los candidatos son sólo esa instancia y **no** hay respaldo a `primary`: sin ella usable → `null`.

- [ ] **Step 1: Tests que fallan** — en `tests/facebook/instances.test.ts`:
  - `"only takes the named instance and never falls back to the primary"`: health `{ primary: VALID, "backup-1": MISSING }`, `acquireFacebookSeat("fb-groups", 0, { env, health, only: "backup-1", ...quiet })` → `null`; con `"backup-1": VALID` → `seat.instance.id === "backup-1"`.
  - `"a paused instance is not usable and is not the fallback"`: `pauseFacebookInstance(backup, 24, "test")` → `usableFacebookInstances` sin `backup-1`; pausar `primary` con todo inválido → `acquireFacebookSeat` devuelve `null`.
  - `"a pause never shortens a longer one and expires"`: pausar 24 h y luego 2 h → `facebookInstancePausedUntil` sigue en +24 h; con `now` = +25 h → `null`.
  - `"the pause file sits beside the lock, so releasing the seat keeps it"`: tomar turno, pausar, `release()` → el archivo existe.
- [ ] **Step 2:** `npx vitest run tests/facebook/instances.test.ts` → FAIL (`pauseFacebookInstance` no existe).
- [ ] **Step 3:** implementar en `classes/facebook/instances.ts` (lectura/escritura con `fs`, JSON; un archivo ilegible = sin pausa).
- [ ] **Step 4:** mismo comando → PASS (incluidos los casos viejos).
- [ ] **Step 5:** `git commit -m "feat(facebook): pausa compartida por sesión y turno de una instancia concreta"`

### Task 2: El navegador detecta el muro por texto y espera otra cosa que avisos

**Files:**
- Modify: `classes/facebook/browser.ts`
- Test: `tests/facebook/session.test.ts` (agregar), `tests/facebook/scroll.test.ts` (agregar)

**Interfaces:**
- Produces:
  - `facebookBlockReason(url: string, visibleText: string): string | null` — porte de `detectFacebookBlock` de trustpilot: `login`/`checkpoint` por ruta, `block-text:<fuente>` por los nueve patrones de `BLOCK_TEXT` (temporalmente bloquead, has ido demasiado rápido, you're temporarily blocked, going too fast, misusing / uso indebido, cuenta restringida/suspendida/inhabilitada, account restricted/suspended/disabled, confirma tu identidad).
  - `FacebookSessionError` gana `readonly reason: string` (constructor `(message, reason = "login")`); `guard` pasa `login`/`checkpoint`.
  - `FacebookListScroll` gana `readySelector?: string` (default el de hoy, `a[href*="/marketplace/item/"]`) y `checkBlock?: boolean`: tras cargar y tras el último desplazamiento lee `document.body.innerText.slice(0, 4_000)` y lanza `FacebookSessionError(…, reason)` si `facebookBlockReason` dice algo.
- [ ] **Step 1: Tests que fallan:** `facebookBlockReason("https://www.facebook.com/checkpoint/123", "")` → `"checkpoint"`; con ruta de grupo y texto `"Estás temporalmente bloqueado"` → empieza con `"block-text:"`; texto normal → `null`. En `scroll.test.ts` (con el doble de página que ya usa): `readySelector` se pasa a `waitForSelector`; `checkBlock` con `innerText` de bloqueo rechaza con `FacebookSessionError` cuyo `reason` empieza con `block-text`.
- [ ] **Step 2:** `npx vitest run tests/facebook/session.test.ts tests/facebook/scroll.test.ts` → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** mismo comando → PASS; además `npx vitest run tests/facebook` entero → PASS (nadie más cambia de comportamiento).
- [ ] **Step 5:** `git commit -m "feat(facebook): detectar el muro de Facebook por el texto de la página"`

### Task 3: Todos los lectores escriben la pausa compartida

**Files:**
- Modify: `classes/facebook/search.ts` (catch de `FacebookSessionError`, ~línea 253), `classes/autos/sources/facebookBrowser.ts` (~259), `sync_armadores.ts` (~132), `sync_computadoras.ts` (~129), `sync_rentals_detail.ts` (~120), `sync_fb_photos.ts` (~179)
- Test: `tests/facebook/session_pause_writers.test.ts` (nuevo)

**Interfaces:**
- Consumes: `pauseFacebookInstance`, `FACEBOOK_SESSION_PAUSE_HOURS` (Task 1); `FacebookSessionError.reason` (Task 2).
- En cada catch de `FacebookSessionError`: `pauseFacebookInstance(<instancia en uso>, FACEBOOK_SESSION_PAUSE_HOURS, error.reason)`. La instancia en uso es `seat.instance` (search, autos, armadores, computadoras) o la `instance` elegida (fb-photos, rentals-detail). Un `seat.instance === null` (tests con candado inyectado) no escribe nada.
- [ ] **Step 1: Test que falla** — `session_pause_writers.test.ts` lee el texto de los seis archivos y, para cada uno, exige que el bloque que maneja `FacebookSessionError` llame a `pauseFacebookInstance(` (mismo estilo de trinquete estático que `tests/sentry/job_entrypoints.test.ts`). Un segundo caso, de comportamiento, sobre `readFacebookSearches` de `search.ts` con candado y navegador inyectados que lanzan `FacebookSessionError`: el resultado sigue siendo `sessionLost: true` (no cambió).
- [ ] **Step 2:** `npx vitest run tests/facebook/session_pause_writers.test.ts` → FAIL.
- [ ] **Step 3:** agregar las seis llamadas.
- [ ] **Step 4:** el test → PASS; `npx vitest run tests/facebook tests/fbphotos tests/autos` → PASS.
- [ ] **Step 5:** `git commit -m "feat(facebook): un muro visto por un lector pausa la sesión para todos"`

### Task 4: Lector de posts y de grupos, registro y clasificación

**Files:**
- Create: `classes/facebook/groupPosts.ts`, `classes/fbgroups/registry.ts`, `classes/fbgroups/classify.ts`, `classes/fbgroups/types.ts`
- Test: `tests/fbgroups/groupPosts.test.ts`, `tests/fbgroups/classify.test.ts`, `tests/fbgroups/fixtures/feed.json` (sintético)

**Interfaces:**
- Produces (`classes/fbgroups/types.ts`):
  ```ts
  export type FbGroupKind = "alquiler" | "autos" | "compraventa" | "comunidad" | "mixto";
  export type FbPostKind = "alquiler" | "vivienda-venta" | "auto" | "moto" | "producto" | "busco" | "otro";
  export interface FbGroupPostRaw {
    postId: string; url: string | null; createdAt: string | null; authorId: string | null; groupId: string | null;
    text: string | null; attachmentTitle: string | null; sale: { priceText: string | null; location: string | null } | null;
    marketplaceItemId: string | null; images: string[];
  }
  export interface FbJoinedGroup { id: string; name: string; joinState: string | null }
  ```
- `extractGroupPosts(texts: readonly string[]): FbGroupPostRaw[]` en `classes/facebook/groupPosts.ts`, sobre `fbBlobs`. Porte literal de `extractPosts` (`visitObjects` iterativo, `findFirst` en anchura saltando `attachments|attached_story|all_subattachments|comet_footer_renderer|notif`, `mergeInto`, fotos deduplicadas por ruta, ≤20), sin reacciones/comentarios/compartidos ni nombre/URL del autor (sólo `actors[0].id`). Agrega: `marketplaceItemId = fbId(style.target.id)` cuando el adjunto trae `formatted_price` o `location_text`, o `target.__typename` contiene `Marketplace`/`CommerceProduct`; si no, el primer `/marketplace/item/(\d{6,20})` del `message`. La fuente de referencia es la copia del 104 (`/root/trustpilot/classes/FacebookAgent/facebookGraph.ts`, sólo lectura).
- `extractJoinedGroups(texts): FbJoinedGroup[]` — porte de `extractGroups` (`__typename === "Group"`, `id`, `name`, `viewer_join_state`), descartando `joinState ∈ {"CAN_JOIN", "CAN_REQUEST", "REQUESTED"}`.
- `classes/fbgroups/registry.ts`: `FB_GROUP_REGISTRY: Readonly<Record<string, Exclude<FbGroupKind, "mixto">>>` sembrado con los 85 `{id → kind}` de `~/.claude/tools/fb-grupos/grupos.json` (sólo id y kind, sin nombres); `groupKind(id: string, name: string): FbGroupKind` — registro, si no palabras del nombre (`alquil|arriend` → alquiler; `auto|moto|camioneta|vehícul` → autos; `compra|venta|vendo|feria|usado` → compraventa), si no `mixto`.
- `classifyPost(post: FbGroupPostRaw, groupKind: FbGroupKind): { kind: FbPostKind; reason: string; category?: string }` en `classify.ts`, reglas en este orden (precisión sobre recall):
  1. `^\s*(busco|buscamos|necesito|se busca|alguien (?:que )?(?:alquile|venda))` en el texto o en el título → `busco`.
  2. Título de vivienda de Marketplace `/^\d+\s+dormitorios?\s+·\s+\d+\s+baños?\s+·/i`, o `parseCaption(lines, hashtagsIn(text)).rejected === null` → `alquiler`; si el texto dice `\bvend(o|e)\b|\bventa\b` y no `alquil` → `vivienda-venta`.
  3. Vehículo (regla gruesa, decisión del plan: el diccionario de autos se arma con ~20.000 avisos de ML y no entra en este job; autos/motos identifican de verdad en su fase): `motoRejection(title) === null` y (`displacementOf(text)` o `motoTypeFromTitle(title)`) → `moto`; `yearFromText(text, añoActual + 1)` y (`kmFromText(text)` o `/\b(auto|camioneta|pick ?up|sedan|hatch|utilitario)\b/i`) → `auto`.
  4. `categoryFor(title, text, [...EQUIPAR_CATEGORIES, ...MOVILIDAD_CATEGORIES, ...CORTACESPED_CATEGORIES])` no nulo → `producto` con `category = category.key`.
  5. Si no → `otro`. El `groupKind` sólo desempata entre 2 y 4 (`alquiler` gana en grupo de alquiler, `producto` en grupo de compraventa); nunca saca un post de `otro`.
- [ ] **Step 1: Fixture sintético** `tests/fbgroups/fixtures/feed.json`: un array de blobs con la forma medida (`Story` con `post_id`, `creation_time`, `to: { __typename: "Group", id }`, `actors: [{ id, name, url }]`, `message: { text }`, `attachments[].styles.attachment` con `title_with_entities`, `media.photo_image.uri` y `all_subattachments.nodes[].media.image.uri`, `target: { __typename, id, formatted_price: { text }, location_text: { text } }`). Cinco posts inventados: Marketplace de vivienda con `target.id`; Marketplace sin `target.id` con el enlace en el texto; alquiler escrito a mano; «busco 2 dormitorios hasta $ 25.000»; post vacío. Ids `1000000000000001…`, textos inventados, CDN `https://scontent.xx.fbcdn.net/v/t1/<n>.jpg`.
- [ ] **Step 2: Tests que fallan** — `groupPosts.test.ts`: 5 posts (el mismo `post_id` repetido en dos blobs se une en uno); `marketplaceItemId` = `target.id` en el primero y el id del enlace en el segundo; el autor sale sólo como `authorId` (el objeto no tiene `name` ni `url` de autor: `expect(JSON.stringify(posts)).not.toContain(<nombre del actor del fixture>)`); fotos sin duplicar por ruta. `extractJoinedGroups` descarta `CAN_JOIN`. `classify.test.ts`: los cinco del fixture → `alquiler`, `alquiler`, `alquiler`, `busco`, `otro`; «Vendo Gol 2012 120.000 km» → `auto`; «Moto 110cc impecable» → `moto`; «Heladera no frost funcionando» en grupo `compraventa` → `producto`; «Vendo apartamento 2 dormitorios US$ 95.000» → `vivienda-venta`; `groupKind("999", "Compra venta Canelones")` → `compraventa`, `groupKind("999", "Vecinos")` → `mixto`; un id del registro → su `kind`.
- [ ] **Step 3:** `npx vitest run tests/fbgroups` → FAIL.
- [ ] **Step 4:** implementar los cuatro archivos.
- [ ] **Step 5:** mismo comando → PASS.
- [ ] **Step 6:** `git commit -m "feat(fb-grupos): lector de posts y grupos, registro y clasificación"`

### Task 5: Identidad del autor y decisión de copia (puro)

**Files:**
- Create: `classes/fbgroups/identity.ts`
- Test: `tests/fbgroups/identity.test.ts`

**Interfaces:**
- Produces:
  - `authorKey(authorId: string | null, adminToken: string): string | null` — `null` sin id o sin token (el job entonces no guarda autor y no une por autor).
  - `normalizedText(post: Pick<FbGroupPostRaw, "text" | "attachmentTitle">): string` — minúsculas, sin acentos, emojis, signos ni espacios repetidos; `""` si no queda nada.
  - `copyKeys(post: { authorKey: string | null; text: string; attachmentTitle: string | null; priceText: string | null; marketplaceItemId: string | null }): string[]` — en orden: `item:<id>`; `at:<authorKey>:<sha1(normalizedText)>` si el texto tiene ≥ 30 caracteres; `atp:<authorKey>:<sha1(título normalizado|precio)>` si hay título y precio.
  - `suspectByPhoto(photoHashes: string[], authorKey: string | null, others: Array<{ postId: string; authorKey: string | null; photoHashes: string[] }>): string | null` — el `postId` de otro autor con alguna huella igual, o `null`.
- [ ] **Step 1: Tests que fallan:** la misma `authorId` con el mismo token → misma clave de 64 hex, otro token → otra; sin token → `null`; dos textos que difieren en emojis/acentos/espacios → mismo `normalizedText`; un post con id de Marketplace tiene `item:` primero; texto de 20 caracteres → sin clave `at:`; autor `null` → sólo `item:`; `suspectByPhoto` con el mismo autor → `null`, con otro autor → su `postId`.
- [ ] **Step 2:** `npx vitest run tests/fbgroups/identity.test.ts` → FAIL.
- [ ] **Step 3:** implementar (`crypto.createHmac`, `crypto.createHash("sha1")`).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(fb-grupos): huella del autor y claves de copia"`

### Task 6: Qué grupos leer y cuándo cortar (puro)

**Files:**
- Create: `classes/fbgroups/plan.ts`
- Test: `tests/fbgroups/plan.test.ts`

**Interfaces:**
- Consumes: `FbGroupKind` (Task 4).
- Produces:
  - `interface GroupState { id: string; name: string; kind: FbGroupKind; lastReadAt: string | null; postsPerDay: number | null; newestPostId: string | null }`
  - `pickGroups(groups: GroupState[], now: Date, n: number): GroupState[]` — puntaje `horasDesdeLaÚltimaLectura × (1 + min(postsPerDay ?? 10, 100) / 10)`; nunca leído = primero; empate por id.
  - `uruguayDay(now: Date): string` (`YYYY-MM-DD` en UTC−3).
  - `pagesLeft(meta: { day?: string; pages?: number } | null, now: Date, maxDay: number): number`.
  - `class ReadBreaker { constructor(limit = 4); record(posts: number): boolean }` — `true` al cuarto grupo seguido con 0 posts.
  - `postsPerDay(previous: number | null, newPosts: number, hoursSinceLastRead: number): number` — media móvil exponencial (α = 0,3) de `newPosts × 24 / horas`, con horas ≥ 1.
- [ ] **Step 1: Tests que fallan:** nunca leído va primero; un grupo leído hace 6 h con 90 posts/día va antes que uno leído hace 10 h con 2; `pagesLeft` de otro día = `maxDay`, del mismo día = `maxDay - pages` y nunca negativo; `uruguayDay(2026-12-12T02:00Z)` = `"2026-12-11"`; `ReadBreaker`: 0,0,0 → false, un 5 reinicia, cuatro 0 seguidos → true.
- [ ] **Step 2:** `npx vitest run tests/fbgroups/plan.test.ts` → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(fb-grupos): orden de lectura, tope diario y freno por grupos vacíos"`

### Task 7: Fotos con prefijo propio

**Files:**
- Modify: `classes/fbphotos/photos.ts`
- Test: `tests/fbphotos/photos.test.ts` (agregar)

**Interfaces:**
- Produces: `photoName(itemId, bytes, ext, prefix = "fb")` y `mirrorPhotos(itemId, photos, bucket, previous, fetcher = fetch, options: { prefix?: string; max?: number } = {})` — `prefix` default `"fb"`, `max` default `FB_PHOTOS_MAX_PER_ITEM`. Los llamados actuales no cambian.
- [ ] **Step 1: Test que falla:** `mirrorPhotos("123", [foto], bucket, [], fetcher, { prefix: "fbg", max: 6 })` sube un nombre que empieza con `fbg/123/`; con 8 fotos sube 6.
- [ ] **Step 2:** `npx vitest run tests/fbphotos/photos.test.ts` → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** → PASS (los casos viejos también).
- [ ] **Step 5:** `git commit -m "feat(fb-photos): copia de fotos con prefijo y tope por llamada"`

### Task 8: Modelos y almacén

**Files:**
- Create: `classes/models/FbGroup.ts`, `classes/models/FbGroupPost.ts`, `classes/fbgroups/store.ts`
- Test: `tests/fbgroups/store.test.ts`

**Interfaces:**
- `fbgroups` (`FbGroupModel`): `id` (único), `name`, `kind`, `joinedSeenAt`, `lastReadAt`, `postsPerDay`, `newestPostId`, `newestAt`, `reads`, `posts`. Meta del job en `fbgroupmetas` (`key: "state"`: `day`, `pages`, `pausedUntil`, `joinsReadAt`).
- `fbgroupposts` (`FbGroupPostModel`), un documento por `postId`: `postId` (único), `groupIds[]`, `groupKind`, `url`, `createdAt`, `firstSeen`, `lastSeen`, `authorKey`, `text`, `attachmentTitle`, `sale { priceText, location }`, `marketplaceItemId`, `photos[]` (forma `StoredPhoto`), `photoHashes[]`, `kind`, `kindReason`, `category`, `copyKeys[]`, `copyOf`, `suspectOf`. Índices: `postId` único; `{ kind: 1, lastSeen: -1 }`; `authorKey`; `marketplaceItemId`; `copyKeys`; `photoHashes`; `lastSeen`.
- Produces (`store.ts`):
  - `loadGroups(): Promise<GroupState[]>`; `saveJoinedGroups(groups: FbJoinedGroup[], now: Date): Promise<number>` (upsert; `kind` de `groupKind`; no borra grupos que no vinieron).
  - `knownPostIds(groupId: string, days = 7): Promise<Set<string>>`.
  - `findCopyOf(keys: string[], postId: string): Promise<string | null>` — el `postId` más viejo (por `firstSeen`) con alguna clave en común y sin `copyOf`.
  - `photoNeighbours(hashes: string[]): Promise<Array<{ postId: string; authorKey: string | null; photoHashes: string[] }>>`.
  - `upsertPost(doc: FbGroupPostDocument, now: Date): Promise<"new" | "seen">` — `$setOnInsert` de `firstSeen` y campos de lectura; `$set` de `lastSeen`; `$addToSet` de `groupIds`. Si `copyOf` existe, además `$addToSet` de ese `groupId` en el original.
  - `markGroupRead(id: string, update: Partial<GroupState>): Promise<void>`; `readMeta()` / `saveMeta(patch)`; `prunePosts(now: Date, days = 45): Promise<{ deleted: number; photos: StoredPhoto[] }>`.
- [ ] **Step 1: Tests que fallan** con el patrón de `tests/fbphotos/save_read.test.ts` (modelo con métodos simulados; el repo no tiene Mongo en memoria), verificando los filtros y operadores que recibe cada llamada: el mismo `postId` desde dos grupos → un documento con dos `groupIds` y el `firstSeen` del primero; un post con clave compartida → `copyOf` = el más viejo y el original suma el grupo; `prunePosts` borra sólo `lastSeen` de más de 45 días y devuelve sus fotos.
- [ ] **Step 2:** `npx vitest run tests/fbgroups/store.test.ts` → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** `git commit -m "feat(fb-grupos): colecciones privadas fbgroups y fbgroupposts"`

### Task 9: El job `sync_fb_groups.ts`

**Files:**
- Create: `sync_fb_groups.ts`, `classes/fbgroups/run.ts`
- Modify: `ecosystem.config.js` (fila después de `currency-fb-photos`), `scripts/deploy-backend.sh` (`OTHER_APPS`: agregar `currency-fb-groups` después de `currency-fb-photos`)
- Test: `tests/fbgroups/run.test.ts`

**Interfaces:**
- Consumes: todo lo anterior; `connectFacebookBrowser(instance.cdpUrl)`, `scrollFacebookList(browser, url, { readySelector: "[role=\"feed\"]", checkBlock: true, maxScrolls: FB_GROUPS_SCROLLS, stagnantRounds: 2, deadline, onText, count, enough })`, `notifyAdmin`, `B2Bucket` + `fbPhotosB2Config`.
- Produces: `runFbGroups(deps: FbGroupsDeps, options: { dryRun: boolean; now: Date }): Promise<FbGroupsSummary>` en `run.ts`, con `deps` inyectable (turno, navegador, almacén, cubo, notificación, reloj, `sleep`, `random`) para testear sin red; `sync_fb_groups.ts` sólo arma `deps` reales, llama y loguea `[fb-groups] <json>`.
- Flujo de `runFbGroups`:
  1. `FB_GROUPS_ENABLED === "0"` → resumen `{ note: "apagado" }`. Meta `pausedUntil` vigente → `{ note: "en pausa" }`. `pagesLeft` 0 → `{ note: "tope diario" }`.
  2. Turno `acquireFacebookSeat("fb-groups", 10 min, { only: "backup-1" })`; `null` → `{ note: "sesión backup-1 no disponible u ocupada" }`, sale 0.
  3. Una vez por día de Uruguay (`joinsReadAt`): `https://www.facebook.com/groups/joins/` con `readySelector: "a[href*=\"/groups/\"]"`, hasta 8 desplazamientos, `extractJoinedGroups` → `saveJoinedGroups`. Cuenta 1 página.
  4. `pickGroups(min(FB_GROUPS_PER_RUN, pagesLeft))`; por grupo: `https://www.facebook.com/groups/<id>/?sorting_setting=CHRONOLOGICAL`; `enough` = algún `postId` extraído ∈ `knownPostIds(id)`. Por post nuevo: `classifyPost` → `authorKey` → `copyKeys` → `findCopyOf`; si no es copia y su `kind` lleva fotos: `mirrorPhotos(postId, images→{uri,width:null,height:null}, bucket, [], fetch, { prefix: "fbg", max: 6 })`, huellas = sha1 de cada nombre, `suspectByPhoto` → `suspectOf`; `upsertPost`. `markGroupRead` con `postsPerDay`. `ReadBreaker` → corta y `saveMeta({ pausedUntil: +2 h })`. Pausa 6–12 s entre grupos.
  5. `FacebookSessionError` → `pauseFacebookInstance(instance, 24, error.reason)`, `saveMeta({ pausedUntil: +24 h })`, `notifyAdmin("Grupos de Facebook: la sesión backup-1 mostró <reason>; lectores en pausa 24 h")`. Otro error de navegador → nota con la clase del error.
  6. `finally`: `browser.disconnect()`, `release()`. Después: `saveMeta({ day, pages })`, `prunePosts` y borrar del cubo sus fotos.
  7. `--dry-run`: no toca Mongo ni el cubo ni la meta; imprime los primeros 20 posts clasificados con `postId`, `kind`, `kindReason`, `marketplaceItemId`, `images.length` y los primeros 80 caracteres del texto saneado. Lee a lo sumo 2 grupos.
- `FbGroupsSummary`: `{ groups, pages, posts, newPosts, copies, suspects, byKind: Record<FbPostKind, number>, withItemId, photos, photoFailures, pruned, sessionLost, tripped, pausedUntil, note }`.
- Fila de `ecosystem.config.js`: `{ name: "currency-fb-groups", autorestart: false, exec_mode: "fork", script: "dist/sync_fb_groups.js", cron_restart: "35 11-23/2 * * *", log_date_format: "YYYY-MM-DD HH:mm Z" }`, con un comentario de dos líneas (qué lee, por qué sólo `backup-1`).
- [ ] **Step 1: Tests que fallan** (`run.test.ts`, todo con dobles): (a) sin turno → nota y ninguna lectura; (b) un grupo con el fixture de Task 4 → 5 posts, `byKind.alquiler = 3`, `busco = 1`, fotos sólo de los tres alquileres, ninguna foto del `busco`; (c) el navegador lanza `FacebookSessionError("…", "checkpoint")` → `pauseFacebookInstance` llamado con 24 h, meta con `pausedUntil`, `notifyAdmin` una vez, `release` llamado; (d) cuatro grupos con 0 posts → `tripped: true`, pausa 2 h, el quinto no se lee; (e) `enough` corta cuando aparece un `postId` conocido; (f) `dryRun` → el almacén y el cubo no reciben ninguna llamada de escritura; (g) `pagesLeft` 3 → se leen a lo sumo 3 grupos (el `joins` cuenta).
- [ ] **Step 2:** `npx vitest run tests/fbgroups/run.test.ts` → FAIL.
- [ ] **Step 3:** implementar `run.ts`, `sync_fb_groups.ts` (primera línea `import "./sentry_job";`, después `import "dotenv/config";`), la fila de pm2 y `OTHER_APPS`.
- [ ] **Step 4:** `npx vitest run tests/fbgroups tests/sentry tests/no_scheduler_in_api.test.ts` → PASS.
- [ ] **Step 5:** `npx tsc -p tsconfig.production.json --noEmit` → sólo el error esperado de `sync_sheet.ts`.
- [ ] **Step 6:** `git commit -m "feat(fb-grupos): job currency-fb-groups (lee y guarda, no publica)"`

### Task 10: Informe, documentación y registro

**Files:**
- Create: `scripts/oneoff/fb_groups_report.ts`, `docs/app/FB_GRUPOS.md`
- Modify: `package.json` (`"fb_groups_report": "ts-node scripts/oneoff/fb_groups_report.ts"`), `AGENTS.md` (fila de la tabla de pm2 después de `currency-fb-photos` y `sync_fb_groups.ts` en la lista de entrypoints)

**Interfaces:**
- `fb_groups_report` (sólo lectura, `--days=7` por defecto): por grupo (id, kind, lecturas, posts nuevos/día); por `kind`; con `marketplaceItemId` y, de ésos, cuántos coinciden con un enlace `/marketplace/item/<id>` escrito en el propio texto (la verificación de que `target.id` ES el artículo); copias; `suspectOf`; fotos y fallas; páginas por día desde la meta; alquileres escritos a mano que coinciden por precio+dormitorios+barrio (`parseCaption`) con algún `rentallistings` de los últimos 10 días (el dato que decide la guarda antes de la fase 2); `--sample=50` imprime 50 posts al azar con `kind`, `kindReason` y 160 caracteres de texto saneado para la revisión manual. Nunca imprime `authorKey`. Sin el dato: se corre con `mongo147 run --` desde esta PC o en el VPS.
- `docs/app/FB_GRUPOS.md`: qué lee, con qué sesión y por qué, topes, frenos y pausa compartida, colecciones, privacidad (huella, saneado), cómo apagarlo (`FB_GROUPS_ENABLED=0`), el informe y qué decide, y las fases 2–4 pendientes con sus llaves.
- [ ] **Step 1:** escribir el informe; correrlo con `--days=1` contra una base sin colecciones → imprime ceros sin lanzar.
- [ ] **Step 2:** escribir `FB_GRUPOS.md`, la fila de AGENTS.md y el script de npm.
- [ ] **Step 3:** `npx tsc -p tsconfig.production.json --noEmit` (el informe vive en `scripts/oneoff/`, excluido: compila aparte con `npx tsc --noEmit -p tsconfig.json` sólo si lo incluye; si no, `npx ts-node --transpile-only scripts/oneoff/fb_groups_report.ts --help` → sin error).
- [ ] **Step 4:** `git commit -m "docs(fb-grupos): informe de la semana de medición y documentación"`

### Task 11: Publicar y primera medición

- [ ] **Step 1:** `npm test` entero en la raíz → PASS (por `srv run -- "npx vitest run"` si la PC está ocupada; mirar `~/.claude/tools/game-mode/state.json`).
- [ ] **Step 2:** gitleaks como el gate: `gitleaks dir .` y `gitleaks git . --log-opts="origin/main..HEAD"` → sin hallazgos.
- [ ] **Step 3:** `git fetch origin && git rebase origin/main`, push de `feat/fb-grupos-ingesta`, PR listo (no borrador) con resumen y el «🤖 Generated with Claude Code»; el `automerge` lo mergea y despliega.
- [ ] **Step 4:** después del deploy, en el VPS sólo lectura: `pm2 describe currency-fb-groups` registrado; esperar la corrida de las :35 y leer su línea `[fb-groups]` en el log (por ssh, sin tocar nada). Esperado: `groups ≥ 1`, `sessionLost: false`.
- [ ] **Step 5:** actualizar la memoria `fb-grupos-unirse-y-feedback.md`: fase 1 en producción, fecha de fin de la semana de medición, comando del informe.
