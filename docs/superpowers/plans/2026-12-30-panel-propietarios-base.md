# Base del panel de propiedades: plan de construcción

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un job diario deja, por cada aviso vigente de vivienda, su precio estimado, cuánto suele tardar en salir y de qué inmobiliaria es en todos los portales.

**Architecture:** Módulos puros en `classes/propertypanel/` (identidad de inmobiliarias, tiempo, bajas de venta, filas) y un solo escritor, `sync_property_panel.ts`. El precio sale del modelo que ya existe (`classes/propertyyield/askingModel.ts`); sus observaciones se extraen de `estimate.ts` para que la rentabilidad y el panel usen las mismas.

**Tech Stack:** TypeScript 6 (CommonJS), vitest, driver de Mongo de `classes/appdb.ts`, pm2.

**Spec:** `docs/superpowers/specs/2026-12-30-panel-propietarios-design.md` (piezas 1 y 6, y «Cuánto demora»)

## Global Constraints

- El tiempo es un rango en semanas, nunca días; dice «hasta que el aviso se retira y no vuelve».
- Un nivel (rápido, normal, lento) se publica sólo si la prueba fuera de muestra de esa corrida queda a 5 puntos o menos; todo lleva «provisorio».
- El tiempo de venta no se publica hasta pasar la misma prueba.
- No ver un aviso no prueba una baja. En InfoCasas y Casasweb vale sólo la respuesta del portal.
- Lo deducido se rotula y nunca se escribe en `rentallistings` ni en `propertysalecatalog`.
- Una corrida flaca (menos del 60 % de las filas guardadas) no escribe y sale con 1.
- `APP_MONGO_URI` obligatorio; `--dry-run` no escribe. El `.env` local es producción.
- Se cronometra con el volumen real (unas 72.000 ofertas de alquiler y 22.000 ventas) antes del PR.
- Repo público: ninguna cifra de ingreso.

## Review Focus

1. Una inmobiliaria con nombre de una palabra común («Prop», «Pointer», «Foti»): no se une a otra que sólo la contiene. Tarea 2.
2. El mismo aviso con candidatos de dos inmobiliarias: no se atribuye a ninguna. Tarea 2.
3. Una vivienda sin dormitorios, sin zona o con moneda deducida: fila sin estimación, no una fila con cero. Tarea 5.
4. Un portal caído el día de la corrida: sus avisos no pasan a ser bajas. Tarea 4.
5. Un aviso visto por primera vez hoy: tiempo del grupo, nunca «lleva 0 semanas, atrasado». Tarea 3.

---

### Tarea 1: Las observaciones del modelo, en un solo lugar

**Files:**
- Create: `classes/propertyyield/observations.ts`
- Modify: `classes/propertyyield/estimate.ts` (usa lo extraído)
- Test: `tests/propertyyield/observations.test.ts`

**Interfaces:**
- Produces: `zoneKeys(department, locality, neighborhood): Partial<Record<YieldScope, string>>`; `bedroomsKey(bedrooms: number | null): number | null`; `summerZones(seasonal: readonly SeasonalRentalListing[], now: number): Map<string, number>`; `rentObservations(rentals: readonly OpportunityListing[], summer: ReadonlyMap<string, number>, now: number, usdUyu: number): AskingObservation[]`; `saleObservations(sales: readonly PublicSaleListing[], usdUyu: number): AskingObservation[]`; `rentFeatures(row: OpportunityListing, bedrooms: number): HomeFeatures`

- [ ] **Step 1: test.** Un alquiler «por temporada» no da observación; en una zona con 5 avisos de temporada, el que no dice «anual» tampoco; dos avisos de una `propertyKey` dan una observación, la más nueva; una venta `project` no entra; `rentFeatures` y la observación del mismo aviso coinciden campo por campo.
- [ ] **Step 2:** correrlo y verlo fallar por módulo inexistente.
- [ ] **Step 3:** mover el código de `buildYieldModel` sin cambiar una regla. Las cohortes de alquiler que `buildYieldModel` arma en el mismo bucle siguen en `estimate.ts`.
- [ ] **Step 4:** `npx vitest run tests/propertyyield`: todos los existentes en verde **sin tocarlos**.
- [ ] **Step 5:** commit `refactor(rentabilidad): observaciones del modelo en su propio módulo`.

### Tarea 2: Identidad de inmobiliarias y avisos repetidos entre portales

**Files:**
- Create: `classes/propertypanel/agencies.ts`
- Test: `tests/propertypanel/agencies.test.ts`

**Interfaces:**
- Produces:
  - `interface PanelAdvert { id: string; source: string; operation: "rent" | "sale"; sellerName: string; agencyKey: string | null; title: string; department: string; neighborhood: string; propertyType: string; bedrooms: number | null; price: number; currency: string }`
  - `agencyCore(name: string): string`
  - `copyKey(advert: PanelAdvert): string | null`
  - `buildAgencies(adverts: readonly PanelAdvert[]): AgencyIndex`, con `AgencyIndex { agencies: Agency[]; of(advertId: string): { agencyId: string; basis: "named" | "matched" } | null; copies(advertId: string): string[]; review: { a: string; b: string; shared: number }[] }`
  - `interface Agency { id: string; name: string; names: { source: string; name: string; key: string | null }[]; adverts: number; matched: number }`

- [ ] **Step 1: test** con estos casos y resultados:
  - `agencyCore`: «ACSA» y «Acsa Inmobiliaria» → `acsa`; «RE/MAX» → `remax`; «REMAX FOCUS» → `remax focus`; «Inmobiliaria» → `""`.
  - Mismo núcleo y 2 avisos en común → una `Agency`; mismo núcleo y 1 en común → dos; núcleo vacío → nunca se une.
  - «RE/MAX» con 77 avisos en común con «Remax Focus» → separadas y en `review`.
  - Aviso «Mercado Libre» con el mismo título, zona, tipo, dormitorios y precio que uno de Acsa → `{ basis: "matched" }`; con candidatos de Acsa y de Imperium → `null`; «Particular» → `null` siempre.
  - `copyKey` sin barrio o sin precio → `null`.
  - El `id` de la agencia es estable al sumar avisos: la clave de InfoCasas si existe, si no `<núcleo con guiones>`.
- [ ] **Step 2:** verlo fallar. **Step 3:** implementar con unión por conjuntos sobre los nombres. **Step 4:** verde.
- [ ] **Step 5:** `scripts/oneoff/panel_agencies_check.ts` (sólo lee): repite la medición con las tiendas de ML como respuesta conocida e imprime acierto y cobertura. Se espera 90 % o más; se anota en `docs/app/PROPERTY_PANEL.md`.
- [ ] **Step 6:** commit.

### Tarea 3: Cuánto tarda, en semanas

**Files:**
- Create: `classes/propertypanel/time.ts`
- Test: `tests/propertypanel/time.test.ts`

**Interfaces:**
- Produces:
  - `interface Spell { start: number; end: number; gone: boolean; entry: number; source: string; zone: string; type: string; bedrooms: number | null; gapPct: number | null }` (días desde la época)
  - `survival(spells: readonly Spell[]): { day: number; left: number }[]`
  - `weeksRange(curve, p: [number, number]): { from: number; to: number | null } | null`
  - `buildTimeModel(spells: readonly Spell[], options: { heldOut: readonly Spell[] }): TimeModel`, con `TimeModel { of(home): TimeEstimate | null; check: { n: number; worstGapPts: number; tiersPublishable: boolean } }`
  - `interface TimeEstimate { fromWeeks: number; toWeeks: number | null; tier: "fast" | "normal" | "slow" | null; n: number; scope: "barrio" | "departamento" | "pais"; provisional: true }`

- [ ] **Step 1: test:** sin censura, `survival` es la fracción que queda; un aviso que entra a la muestra el día 40 no cuenta como vivo antes de ese día; todos vigentes → `toWeeks: null`; con menos de 100 avisos y 30 bajas en el barrio responde el departamento, después el país, después `null`; Mercado Libre se ajusta aparte (una caída a los 30 días en ML no mueve a InfoCasas); con peor diferencia de 6 puntos `tier` es `null` y el rango sigue; nunca devuelve una fracción de semana ni un campo con días.
- [ ] **Step 2:** verlo fallar. **Step 3:** Kaplan-Meier con entrada tardía (riesgo del día d = avisos con `entry <= d < end`). El nivel compara la proporción que sale antes de ocho semanas con la de su grupo de tipo y dormitorios en el país.
- [ ] **Step 4:** verde. **Step 5:** commit.

### Tarea 4: Registro de bajas de venta

**Files:**
- Create: `classes/propertysales/departures.ts`
- Test: `tests/propertysales/departures.test.ts`

**Interfaces:**
- Consumes: `checkOf`, `ClosedCheck` de `classes/closedlistings/confirm.ts`; `saleTwinKey` de `classes/closedlistings/build.ts`.
- Produces: `SALE_DEPARTURES_COLLECTION = "propertysaledepartures"`; `judgeSaleDepartures(input: { rows: readonly StoredSale[]; checks: ReadonlyMap<string, ClosedCheck>; today: string }): SaleDeparture[]`; `recordSaleDepartures(input & { dryRun?: boolean }): Promise<{ gone: number; written: number; outcomes: Record<string, number> }>`

- [ ] **Step 1: test:** aviso no visto por 21 días y portal dice `down` → `withdrawn`; dice `up` → no es baja; sin respuesta o `unclear` → `unverified`; `down` con otro del mismo anunciante, título, zona y dormitorios publicado después → `republished`; una respuesta anterior a la última vez que se lo vio no cuenta; el precio guardado es el último y trae su historia de `marketpricelogs`.
- [ ] **Step 2–4:** fallar, implementar, verde. Escribe sólo lo que cambió, sin vencimiento.
- [ ] **Step 5:** commit.

### Tarea 5: Las filas y el job

**Files:**
- Create: `classes/propertypanel/{rows,store,types}.ts`, `sync_property_panel.ts`, `docs/app/PROPERTY_PANEL.md`
- Modify: `ecosystem.config.js`, `scripts/deploy-backend.sh` (`OTHER_APPS`), `AGENTS.md` (tabla y lista de entrypoints), `classes/freshness/registry.ts`
- Test: `tests/propertypanel/{rows,store}.test.ts`

**Interfaces:**
- Consumes: tareas 1 a 4; `buildAskingModel` de `askingModel.ts`; `rentalOpportunityListings`, `loadRentalMarket`, `loadSaleCatalogInputs`.
- Produces: `buildPanelRows(input): { rows: PanelRow[]; agencies: Agency[]; meta: PanelMeta }`; colecciones APP DB privadas `propertypanelrows` (índices `id` único, `agencyId+operation`, `zone+operation`), `propertypanelagencies`, `propertypanelmetas`.
- `PanelRow { id; operation; source; listingId; url; title; department; neighborhood; propertyType; bedrooms; priceUsd; estimate: { usd; lowUsd; highUsd; n; gapPct } | null; time: TimeEstimate | null; weeksListed: number; changes: number; agencyId: string | null; agencyBasis: "named" | "matched" | null; copies: string[] }`

- [ ] **Step 1: test:** la estimación esconde el propio aviso, sus copias y los otros de la misma `agencyId`; sin dormitorios, sin zona o con `currencyInferred` → `estimate: null`; un proyecto en pozo → `estimate: null`; un aviso de hoy → `weeksListed: 0`; venta → `time: null`; con menos del 60 % de las filas guardadas `panelRefusal` devuelve motivo.
- [ ] **Step 2–4:** fallar, implementar, verde. Se guardan sólo las filas cuyo contenido cambió.
- [ ] **Step 5:** `--dry-run` contra producción: imprime filas, cobertura de estimación, error mediano, prueba del tiempo y segundos por etapa. Se anota en `PROPERTY_PANEL.md`.
- [ ] **Step 6:** cron `51 14 * * *` (después de `currency-market-series`, 13:03, y del recuento horario de las :17); registrar la app; frescura de 3 días sobre `propertypanelmetas`.
- [ ] **Step 7:** `npx tsc -p tsconfig.production.json --noEmit`, suite entera, `pre-landing-review`, agente `change-reviewer`, PR, deploy y mirar la primera corrida.

## Queda para otras etapas

- Los coeficientes para estimar una propiedad cargada a mano y su test de paridad van con el estimador.
- La evaluación de pozo usa `buildAskingModel` sobre ventas terminadas (Tarea 1) y tiene su propio plan.
