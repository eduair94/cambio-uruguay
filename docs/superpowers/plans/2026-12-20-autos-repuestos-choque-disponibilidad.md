# Repuestos por modelo y año (choque, mecánica, mantenimiento) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada aviso de `/autos-usados-uruguay` dice, para su modelo y año, si sus repuestos se consiguen (Fácil/Regular/Difícil) y cuánto cuestan (Económico/Promedio/Caro), con filtros, órdenes, bloque en vista rápida y ficha, y filas en el comparador.

**Architecture:** El job `currency-autos-parts` pasa de 6 a 17 piezas y guarda las ofertas crudas (precio, vendedor, rango de años del título, total de la búsqueda). `currency-autos` califica cada modelo-año con un módulo puro, escribe el detalle en la colección pública `carpartsreports` y un resumen compacto `parts` en cada fila de `carcatalog` (mismo camino que `saleSpeed`). El app filtra, ordena y muestra desde esa fila; el detalle por pieza se pide por `/api/cars/repuestos/<marketSlug>?year=Y`.

**Tech Stack:** TypeScript 6 (backend CommonJS, vitest), Mongoose (APP DB), Nuxt 4.4 + Vuetify 4.2 (app, vitest).

**Spec:** `docs/superpowers/specs/2026-12-20-autos-repuestos-choque-disponibilidad-design.md`

## Global Constraints

- `PublicCarAdvisorParts.index` se calcula **exactamente igual** que hoy: mismas seis claves (`pastillas`, `filtro_aceite`, `amortiguador`, `embrague`, `distribucion`, `optica`), misma fórmula y misma base, a nivel modelo. Las piezas nuevas no entran a ese índice.
- Claves de pieza sin dígitos (gitleaks `generic-api-key`): `paragolpe_delantero`, `paragolpe_trasero`, `capot`, `guardabarros`, `espejo`, `parabrisas`, `optica`, `tapa_cilindro`, `radiador`, `alternador`, `arranque`, `bomba_agua`, `pastillas`, `filtro_aceite`, `amortiguador`, `embrague`, `distribucion`.
- Grupos: `choque` = paragolpe_delantero, paragolpe_trasero, capot, guardabarros, espejo, parabrisas, optica; `mecanica` = tapa_cilindro, radiador, alternador, arranque, bomba_agua; `mantenimiento` = pastillas, filtro_aceite, amortiguador, embrague, distribucion.
- Pieza disponible: ≥ 3 ofertas (`PART_MIN_OFFERS`) y ≥ 2 vendedores (`PART_MIN_SELLERS`); escasa: 1–2 ofertas o 1 vendedor; sin oferta: 0 con la búsqueda completa (`total` ≤ leído); sin dato: 0 con la página cortada (`total` > leído) o búsqueda no leída.
- Ningún aviso sin calificación se muestra como "difícil" ni con "sin datos": simplemente no lleva la línea.
- Rojo sólo para borrar (regla del dueño): "Difícil" y "Caro" van en tinta ámbar/neutra, nunca `error`.
- Sin scroll horizontal en teléfono (< 960 px): tablas con `DataTableTools`; colapsables con `CollapsibleSection`.
- Puente `:9656`: ventana :11–:13 de arranque, 10 min por corrida, 2 s entre pedidos, corte a los 3 fallos seguidos. No se cambia.
- Nada de títulos ni ids de vendedor de ML en lo público: sólo conteos y precios.
- Antes de empujar backend: `npx tsc -p tsconfig.production.json --noEmit` entero (único error esperado: `sync_sheet.ts` → `./sheet_key.json`).
- El `.env` local apunta a producción: todo dry-run es de sólo lectura.
- Repo público: cero cifras de ingreso.

## Review Focus

- **Rango de años mal leído** (cilindrada "1.6", "1.9d", códigos "G5", modelos con número "208 2019"): un número que no es año no puede excluir piezas. Test en Task 1.
- **Página cortada de un modelo popular** (Onix 2012 cuando los 50 resultados son del Onix nuevo): debe quedar "sin dato", no "sin oferta" → no "Difícil". Test en Task 4.
- **Registros viejos v1** (sin `offers`) mezclados con los nuevos durante la relectura: el índice viejo sigue funcionando y el modelo queda sin calificación nueva, sin romper el catálogo. Tests en Task 3 y Task 5.
- **Filtro con avisos sin calificación**: `rep=facil` no debe traer avisos con `parts: null`; el orden "más baratos" deja los nulos al final. Test en Task 7.
- **Golpe típico con una pieza faltante**: `hitUyu` null, nunca una suma parcial. Test en Task 4.

---

### Task 1: Lector de años del título

**Files:**
- Create: `classes/autos/repuestosYears.ts`
- Test: `tests/autos/repuestosYears.test.ts`

**Interfaces:**
- Produces: `export interface PartYearRange { from: number | null; to: number | null }` y `export function partYearRange(title: string, maxYear: number): PartYearRange | null` (null = el título no declara años); `export function rangeCovers(range: PartYearRange | null, year: number): boolean | null` (null cuando `range` es null).

- [ ] **Step 1: Write the failing test** — `it.each` con títulos reales y su resultado (`maxYear` = 2027):
  - `"Paragolpe Del. Chevrolet Onix Prisma G1 Ltz 2013...2016"` → `{from: 2013, to: 2016}`
  - `"Paragolpe Del Chevrolet Onix 17-17"` → `{from: 2017, to: 2017}`
  - `"Paragolpe Delantero Chevrolet Onix/prisma 2017-2020"` → `{from: 2017, to: 2020}`
  - `"Bomba De Agua Volkswagen Gol 1.6 G5 G6 G7 G8 2009/2023"` → `{from: 2009, to: 2023}`
  - `"Bomba Agua + Cuerpo Volkswagen Gol 1.6 1.8 1.9d Hasta 2008"` → `{from: null, to: 2008}`
  - `"Paragolpe Delantero Chevrolet Onix G3 2020..."` → `{from: 2020, to: null}`
  - `"Paragolpe Del Gm Chevrolet Onix 2022"` → `{from: 2022, to: 2022}`
  - `"Kit Distribucion Volkswagen Gol G5 / G6 / G7 / Fox / Suran"` → `null`
  - `"Amortiguador Peugeot 208 Delantero"` → `null` (208 no es año)
  - `"Paragolpe Delantero Chevrolet Onix Lt 2017 /..."` → `{from: 2017, to: null}`
  - `"Faro Renault Clio desde 2013 en adelante"` → `{from: 2013, to: null}`
  - `"Optica Fiat Palio 96/00"` → `{from: 1996, to: 2000}`
  - `rangeCovers({from: 2013, to: 2016}, 2018)` → `false`; `rangeCovers(null, 2018)` → `null`.
- [ ] **Step 2: Run** `npx vitest run tests/autos/repuestosYears.test.ts` — Expected: FAIL (módulo inexistente).
- [ ] **Step 3: Implement** sobre el título plegado con `fold()` de `./normalize`: sacar primero cilindradas (`\d[.,]\d`) y siglas de generación (`\bg\d+\b`); años de 4 dígitos válidos entre 1970 y `maxYear`; pares de 2 dígitos separados por `-`, `/`, `...` (a 2 dígitos: ≤ `maxYear % 100` → 20xx, si no 19xx); "hasta"/"desde"/"en adelante"/"+"/"..." al final abren un extremo. Números de 3 dígitos nunca son año.
- [ ] **Step 4: Run** la misma prueba — Expected: PASS.
- [ ] **Step 5: Commit** `feat(autos): lector de rangos de años en títulos de repuestos`

### Task 2: Las 17 piezas y el índice viejo intacto

**Files:**
- Modify: `classes/autos/repuestos.ts` (`CAR_PARTS`, `partsIndex`)
- Modify: `classes/autos/publicTypes.ts:767` (`PublicCarPartKey`), `app/utils/carsPublic.ts` (su espejo, mismo nombre)
- Modify: `app/utils/carAdvisorFigures.ts` (`CAR_PART_LABELS` para las 11 nuevas)
- Test: `tests/autos/repuestos.test.ts`

**Interfaces:**
- Produces: `export type CarPartGroup = "choque" | "mecanica" | "mantenimiento"`; `CarPart` gana `group: CarPartGroup`; `export const LEGACY_PART_KEYS: readonly PublicCarPartKey[]` (las seis de hoy); `export const CAR_PART_GROUPS: Record<CarPartGroup, readonly PublicCarPartKey[]>` (los de Global Constraints). `PublicCarPartKey` incluye las 17 claves.

- [ ] **Step 1: Verificar categorías** — para cada pieza nueva, `mcp__mercadolibre__ml_search` con `"<query> chevrolet onix"` y `"<query> volkswagen gol"`; anotar el `category_id` dominante de las ofertas que SÍ son la pieza (ej. paragolpe delantero vio `MLU46175` y `MLU412402`). Si la pieza se reparte en dos categorías, usar la categoría padre que el puente acepte con `filters.category` aplicada y documentarlo en el comentario de la pieza. Anotar 5 títulos reales "sí" y 5 "no" por pieza para el test.
- [ ] **Step 2: Write the failing tests**:
  - por pieza nueva, `partTitleMatches` acepta sus 5 títulos "sí" y rechaza sus 5 "no" (incluir al menos: "Rejilla Paragolpe…", "Amortiguador De Capot…", "Espejo Interior…", "Escobilla Parabrisas…", "Junta Tapa De Cilindro…", "Tapa Radiador…", "Regulador Alternador…", "Bendix Arranque…").
  - `partsIndex(records)` con registros que traen las 6 viejas + piezas nuevas da el mismo `index` y la misma `baseline` que con sólo las 6 viejas (fixture de 6 modelos).
  - `Object.values(CAR_PART_GROUPS).flat()` tiene las 17 claves sin repetir; `LEGACY_PART_KEYS` son las seis de hoy.
- [ ] **Step 3: Run** `npx vitest run tests/autos/repuestos.test.ts` — Expected: FAIL.
- [ ] **Step 4: Implement** las 11 piezas en `CAR_PARTS` (front/perUnit: paragolpes front según clave, `perUnit: true` para guardabarros, espejo y óptica); `partsIndex` filtra `record.parts` a `LEGACY_PART_KEYS` antes de calcular; labels nuevos en `CAR_PART_LABELS` ("Paragolpe delantero", "Paragolpe trasero", "Capot", "Guardabarros delantero", "Espejo exterior", "Parabrisas", "Tapa de cilindro", "Radiador", "Alternador", "Motor de arranque", "Bomba de agua").
- [ ] **Step 5: Run** backend + `cd app && npx vitest run tests/unit/carAdvisor tests/unit/carCompare tests/unit/carInsight` — Expected: PASS (nada de la app cambió de número).
- [ ] **Step 6: Commit** `feat(autos): once piezas nuevas de choque y mecánica en el relevamiento`

### Task 3: El relevamiento guarda ofertas y total

**Files:**
- Modify: `classes/autos/repuestos.ts` (`CarPartsRecord`), `classes/autos/repuestosHarvest.ts` (`recordFrom`, `shouldReplacePartsRecord`, `planPartsTargets`)
- Modify: `sync_autos_parts.ts` (log: piezas con oferta por modelo)
- Test: `tests/autos/repuestosHarvest.test.ts`

**Interfaces:**
- Consumes: `partYearRange` (Task 1), `CAR_PARTS`/`LEGACY_PART_KEYS` (Task 2).
- Produces: `export interface CarPartOffer { uyu: number; seller: string; from: number | null; to: number | null; years: boolean }` (`years` = el título declaró años); `CarPartsRecord` gana `version?: 2` y `reads?: Array<{ key: PublicCarPartKey; total: number; read: number; offers: CarPartOffer[] }>` (una entrada por pieza cuya página se leyó bien, también con 0 ofertas). `parts` (resúmenes) se sigue escribiendo igual.

- [ ] **Step 1: Write the failing tests** (fetcher falso como los tests existentes):
  - un registro nuevo trae `version: 2` y `reads` con las 17 piezas; una pieza con `paging.total: 120` y 50 resultados guarda `total: 120, read: 50`.
  - una oferta "Paragolpe Del Chevrolet Onix 17-17" queda `{from: 2017, to: 2017, years: true}`; una sin años `{from: null, to: null, years: false}`.
  - `planPartsTargets` pone primero los registros sin `version: 2` (aunque tengan < 14 días) y después el orden de hoy.
  - `shouldReplacePartsRecord(prev v2 con 12 piezas con oferta, next v2 con 5)` → `false`; reglas viejas sobre las seis siguen como hoy.
- [ ] **Step 2: Run** `npx vitest run tests/autos/repuestosHarvest.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; `maxYear` del lector = año actual + 1. Una pieza cuya página falló no entra a `reads` y el modelo no se guarda (regla de hoy: las N búsquedas tienen que contestar).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(autos): el relevamiento de repuestos guarda ofertas, años y total`

### Task 4: Calificación por modelo y año (módulo puro)

**Files:**
- Create: `classes/autos/repuestosGrade.ts`
- Modify: `classes/autos/publicTypes.ts` (tipos públicos abajo), espejo en `app/utils/carsPublic.ts`
- Test: `tests/autos/repuestosGrade.test.ts`

**Interfaces:**
- Consumes: `CarPartsRecord` v2 (Task 3), `rangeCovers` (Task 1), `CAR_PART_GROUPS` (Task 2), `PublicCarAdvisorParts.index` (índice viejo del asesor).
- Produces:
  - `export type PublicCarPartState = "disponible" | "escasa" | "sin_oferta" | "sin_dato"`
  - `export type PublicCarPartsEase = "facil" | "regular" | "dificil"`; `export type PublicCarPartsCost = "economico" | "promedio" | "caro"`
  - `export interface PublicCarPartsGroupGrade { ease: PublicCarPartsEase | null; easeScore: number | null; cost: PublicCarPartsCost | null; costIndex: number | null }`
  - `export interface PublicCarPartsGrade { ease: PublicCarPartsEase | null; cost: PublicCarPartsCost | null; easeRank: number | null; costIndex: number | null; hitUyu: number | null; readAt: string }` (lo que va a `carcatalog`)
  - `export interface PublicCarPartsYear { year: number; groups: Record<CarPartGroup, PublicCarPartsGroupGrade>; parts: Array<{ key: PublicCarPartKey; state: PublicCarPartState; offers: number; sellers: number; median: number | null; p25: number | null; p75: number | null }>; grade: PublicCarPartsGrade }`
  - `export interface PublicCarPartsReport { marketSlug: string; brand: string; model: string; readAt: string; years: PublicCarPartsYear[] }`
  - `export const PARTS_GRADE_POLICY` con: `easyMin: 0.85`, `hardBelow: 0.5`, `hardNoOffer: 2`, `minWithDataChoque: 4`, `minWithDataMecanica: 3`, `minPricedForIndex: 3`, `cheapBelow`, `pricyFrom` (provisionales 0.9 y 1.15 hasta la Task 6), `hitParts: ["paragolpe_delantero", "optica", "capot"]`.
  - `export function gradeModelYears(records: readonly CarPartsRecord[], years: ReadonlyMap<string, readonly number[]>, legacyIndex: ReadonlyMap<string, number | null>, policy = PARTS_GRADE_POLICY): Map<string, PublicCarPartsReport>` — `years` = marketSlug → años con avisos.

Algoritmo (no lo determina la firma):
1. Ofertas de una pieza para el año Y: las de rango que cubre Y; si son ≥ 3, sólo ésas; si no, ésas más las sin años. Un rango que no cubre Y nunca entra.
2. Estado: disponible / escasa según Global Constraints; con 0 ofertas, `sin_oferta` si `total <= read`, si no `sin_dato`. Pieza sin entrada en `reads` = `sin_dato`.
3. Base de costo por pieza: mediana de las medianas de todos los modelo-año con la pieza disponible (cada modelo-año pesa uno), con ≥ 5 modelo-año.
4. Grupo choque/mecánica: `easeScore = (disponibles + 0.5·escasas) / piezas con dato`; null si piezas con dato < mínimo del grupo. `ease`: `dificil` si score < `hardBelow` o `sin_oferta` ≥ `hardNoOffer`; `facil` si score ≥ `easyMin`; si no `regular`. `costIndex` = media geométrica de mediana/base con ≥ `minPricedForIndex` piezas con precio.
5. Mantenimiento: `ease` null; `costIndex` = índice viejo del modelo (`legacyIndex`).
6. Total: `easeRank` = mínimo de easeScore choque y mecánica, null si falta alguno; `ease` del total con las mismas reglas sobre ese mínimo (y `sin_oferta` sumados de los dos grupos); `costIndex` total = media geométrica de los costIndex de grupo no nulos, null con < 2; `cost` por cortes. `hitUyu` = suma de medianas de `hitParts` sólo si las tres tienen mediana; redondeo a la centena.
7. Registros sin `version: 2` → el modelo no sale en el mapa.

- [ ] **Step 1: Write the failing tests** con registros de fixture:
  - Onix con 17 piezas disponibles para 2018 → choque `facil`, mecánica `facil`, total `facil`, `hitUyu` = suma redondeada.
  - paragolpe con ofertas `2013–2016` ×4 y `2017–2020` ×4: para 2015 cuenta 4, para 2018 cuenta 4 (no 8).
  - página cortada (`total: 300, read: 50`), ninguna oferta cubre 2010 → pieza `sin_dato` para 2010, y el grupo no es `dificil` por esa pieza.
  - búsqueda completa (`total: 0`) en paragolpe trasero y capot → `sin_oferta` ×2 → choque `dificil`.
  - capot sin precio → `hitUyu: null`.
  - mecánica con 2 piezas con dato → grupo `ease: null` → total `ease: null`, `easeRank: null`.
  - registro v1 → el modelo no aparece en el resultado.
  - mantenimiento `costIndex` = el índice viejo pasado.
- [ ] **Step 2: Run** `npx vitest run tests/autos/repuestosGrade.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(autos): calificación de repuestos por modelo y año`

### Task 5: Publicar desde la corrida de autos

**Files:**
- Create: `classes/models/CarPartsReport.ts` (backend, colección `carpartsreports`, índice único `marketSlug`), `app/server/models/CarPartsReport.ts` (espejo de lectura)
- Modify: `classes/autos/store.ts` (`saveCarPartsReports(reports)`: upsert por `marketSlug` y borra los `marketSlug` que ya no vienen, sólo si la lista nueva no cayó más del 40 % contra la guardada)
- Modify: `classes/autos/project.ts` (`CatalogContext.partsOf?: (listing: CarListing) => PublicCarPartsGrade | null`, campo `parts` en la fila pública, como `saleSpeed`)
- Modify: `sync_autos.ts` (después del asesor: `gradeModelYears(...)`; años = años con avisos por `marketSlug`; `legacyIndex` = `advisor.models[].parts.index`; `partsOf` = reporte[marketSlug].years[year].grade; guarda reportes salvo `--dry-run`; log `[autos] repuestos: N modelos calificados, M avisos con calificación, T ms`)
- Modify: `app/server/utils/cars.ts` (`'parts'` en `carListingProjection`, `parts: carPartsRow(row.parts)` en `publicCarRow`)
- Test: `tests/autos/project.test.ts`, `tests/autos/store.test.ts`

**Interfaces:**
- Consumes: `gradeModelYears`, tipos de Task 4.
- Produces: `PublicCarListing.parts: PublicCarPartsGrade | null` (backend y espejo del app); `carPartsRow` se define en Task 7 — en esta task `publicCarRow` lo importa de `app/utils/carParts.ts`, que se crea acá con sólo `carPartsRow(value: unknown): PublicCarPartsGrade | null` (revalida enums y números; inválido → null).

- [ ] **Step 1: Write the failing tests**: `buildCarCatalog` con `partsOf` pone `parts` en la fila; sin `partsOf` → `parts: null`; `saveCarPartsReports` no borra si la lista nueva es < 60 % de la guardada (fake collection como en `store.test.ts`); `carPartsRow({ease: "x"})` → null.
- [ ] **Step 2: Run** `npx vitest run tests/autos/project.test.ts tests/autos/store.test.ts` y `cd app && npx vitest run tests/unit/carParts.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**. Si el armado de reportes tira, la corrida sigue sin `parts` (try como el asesor) y conserva los reportes anteriores.
- [ ] **Step 4: Run** los mismos tests + `npx tsc -p tsconfig.production.json --noEmit` — Expected: PASS / sólo el error de `sheet_key.json`.
- [ ] **Step 5: Commit** `feat(autos): reportes de repuestos y resumen por aviso en el catálogo`

### Task 6: Medir y fijar los cortes

**Files:**
- Create: `scripts/oneoff/parts_grade_report.ts` + `"parts_grade_report"` en `package.json` scripts
- Modify: `classes/autos/repuestosGrade.ts` (`PARTS_GRADE_POLICY` con los cortes medidos y la fecha en comentario)
- Modify: `docs/app/AUTOS.md` (sección "El asesor de compra y los repuestos": las piezas nuevas, reglas de títulos, años, estados, cortes medidos), `AGENTS.md` (fila `currency-autos-parts`: 17 piezas, ofertas crudas, `carpartsreports`)

- [ ] **Step 1: Leer una muestra real**: `sync_autos_parts.ts --dry-run --models=<15 slugs>` mezclando populares (chevrolet-onix, volkswagen-gol, fiat-palio), viejos (peugeot-206, renault-clio, chevrolet-corsa), raros (3 modelos de < 20 avisos) y chinos (2), con `AUTOS_ML_API=http://100.108.202.47:9656/mercadolibre` (tailnet de 104) dentro de la ventana :11 o con `--models` (que ya saltea la ventana); si el puente no contesta desde acá, hacer la medición con los datos de producción después del deploy de las Tasks 1–5 (los registros v2 entran primero: ~50 modelos/día) y seguir con UI mientras tanto con los cortes provisionales.
- [ ] **Step 2: `npm run parts_grade_report`** (sólo lectura; con `--from-file` toma la salida del dry-run): imprime por grupo la distribución de `easeScore` y `costIndex` (p10/p33/p50/p67/p90), cuántos modelo-año quedan `dificil` y la lista de sus piezas `sin_oferta`.
- [ ] **Step 3: Revisar a mano 20 "difícil"** buscando cada pieza `sin_oferta` en ML (`ml_search`): si la pieza existe con otro nombre, arreglar `mustSay`/`query` de esa pieza (Task 2) en vez de cambiar el corte.
- [ ] **Step 4: Fijar** `cheapBelow`/`pricyFrom` en los terciles medidos del costIndex total, y `easyMin`/`hardBelow` de modo que "difícil" sólo marque casos confirmados en el Step 3. Números y fecha en el comentario de la política y en `AUTOS.md`.
- [ ] **Step 5: Run** `npx vitest run tests/autos` — Expected: PASS (ajustar los fixtures de Task 4 sólo si un corte cambió).
- [ ] **Step 6: Commit** `fix(autos): cortes de repuestos medidos sobre N modelos`

### Task 7: Filtros, órdenes y conteos en el directorio

**Files:**
- Modify: `app/utils/carParts.ts` (constantes y textos), `app/utils/cars.ts` (query, `carsMatch`, `carsSortField`, `carsSort`, `CAR_SORTS`, chips de filtros activos ~915), `app/server/api/cars/index.get.ts` (dos facetas), `app/components/cars/Filters.vue` (dos selectores como `draft.sale`)
- Test: `app/tests/unit/carParts.test.ts`, `app/tests/unit/carFiltersMore.test.ts`

**Interfaces:**
- Produces (en `app/utils/carParts.ts`): `CAR_PARTS_EASES = ['facil','regular','dificil'] as const`, `CAR_PARTS_COSTS = ['economico','promedio','caro'] as const`, `CAR_PARTS_EASE_LABELS` ("Fáciles de conseguir", "Regulares", "Difíciles de conseguir"), `CAR_PARTS_COST_LABELS` ("Económicos", "Precio promedio", "Caros"), `carPartsCardText(grade): string | null` ("Repuestos fáciles · económicos"; con un solo eje, sólo ése; sin ninguno, null). Query: `rep: PublicCarPartsEase[]`, `repcosto: PublicCarPartsCost[]` (listas como `sale`). Órdenes: `'parts_easy'` → `{ 'parts.easeRank': -1, 'parts.costIndex': 1, priceUsd: 1, key: 1 }`, `'parts_cheap'` → `'parts.costIndex'` ascendente (por `carsSortField`, nulos fuera).
- Facetas: `partsEases`, `partsCosts` en `CarsResponse.facets`, en el orden de la escala, como `saleSpeeds`.

- [ ] **Step 1: Write the failing tests**: `normalizeCarsQuery({rep: 'facil,x', repcosto: 'economico'})` → `rep: ['facil'], repcosto: ['economico']`; `carsMatch` con `rep: ['facil','regular']` → `match['parts.ease'] = {$in: [...]}` (un aviso con `parts: null` no cumple); `carsSortField({sort: 'parts_cheap'})` → `'parts.costIndex'`; chip activo "Repuestos fáciles de conseguir o regulares"; `carPartsCardText({ease:'facil', cost:'economico', ...})` → `"Repuestos fáciles · económicos"`.
- [ ] **Step 2: Run** `cd app && npx vitest run tests/unit/carParts.test.ts tests/unit/carFiltersMore.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; en `Filters.vue` los dos selectores van juntos bajo un subtítulo "Repuestos", con la nota "Medido en avisos de repuestos nuevos de Mercado Libre para el modelo y año; un auto sin medición no aparece al filtrar".
- [ ] **Step 4: Run** + `cd app && npm run lint` — Expected: PASS.
- [ ] **Step 5: Medir a volumen real**: contra producción por túnel (`mongo147` no aplica: el catálogo está en la APP DB de 104; usar `/api/cars?rep=facil&sort=parts_cheap` del deploy de staging o, sin staging, `explain` de la consulta por `ssh` de sólo lectura): tiempo de `countDocuments` + `find` + facetas sobre ~21.000 avisos. Si pasa de 300 ms, índice `{ 'parts.ease': 1 }` y `{ 'parts.costIndex': 1 }` en `app/server/models/CarCatalog.ts`. Números al PR.
- [ ] **Step 6: Commit** `feat(autos): filtros y órdenes por repuestos en el directorio`

### Task 8: Tarjeta, vista rápida y ficha

**Files:**
- Create: `app/components/cars/Parts.vue` (bloque "Repuestos" con `CarsFigureBlock`), `app/server/api/cars/repuestos/[slug].get.ts`
- Modify: `app/components/cars/ListingCard.vue` (línea después de "Venta"), `app/components/cars/QuickView.vue` (después de `CarsSafety`), `app/pages/autos-usados-uruguay/[key].vue` (en `car-figures`, después de `CarsSafety`), `app/components/cars/OwnershipInsight.vue` (sacar la línea `<li v-if="insight.parts">`; la frase del índice queda en "Datos para decidir")
- Test: `app/tests/unit/carParts.test.ts`, `app/tests/unit/carListingCardQuickView.test.ts`

**Interfaces:**
- Consumes: `PublicCarPartsReport`/`PublicCarPartsYear` (Task 4), `carPartsCardText` y labels (Task 7).
- Produces: ruta `GET /api/cars/repuestos/<marketSlug>?year=Y` → `{ marketSlug, model, readAt, year: PublicCarPartsYear } | 404`, `cache-control: public, max-age=600, s-maxage=3600`, proyección campo por campo (función `publicPartsYear(doc, year)` en `app/utils/carParts.ts`, testeada). `<CarsParts :car="car" />` pide la ruta en el cliente (`useLazyFetch`, `server: false`) sólo si `car.parts` existe.

- [ ] **Step 1: Write the failing tests**: `publicPartsYear` descarta campos desconocidos y devuelve null para un año ausente; la tarjeta muestra `data-testid="car-parts-line"` con "Repuestos fáciles · económicos" cuando `car.parts` lo trae y no la muestra con `parts: null`; el bloque renderiza tres filas (choque, mecánica, mantenimiento), "Un golpe delantero típico: ~$ 14.500 en piezas" cuando `hitUyu: 14500`, y no esa frase con `hitUyu: null`; "Difícil" usa la clase de tinta ámbar, no `text-error`.
- [ ] **Step 2: Run** `cd app && npx vitest run tests/unit/carParts.test.ts tests/unit/carListingCardQuickView.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**. Texto fijo del pie: "Avisos de repuestos nuevos en Mercado Libre que nombran el modelo y sirven para el {año}, leídos el {fecha}. Sin mano de obra ni pintura." Tabla de las 17 piezas (Pieza · Se consigue · Precio típico) con `DataTableTools` dentro de `CollapsibleSection` "Ver las 17 piezas"; estado `sin_dato` se escribe "sin medir", `sin_oferta` "no se encontró". Mantenimiento muestra "N % menos/más que el promedio" con la misma frase de `OwnershipInsight`.
- [ ] **Step 4: Run** + `npm run lint` — Expected: PASS.
- [ ] **Step 5: Verificar en el navegador** (servidor de dev por `srv dev`, Chrome del servidor por `cdp-own-window`, ventana propia cerrada al final): tarjeta, vista rápida y ficha a 360, 740 y 1280 px, claro y oscuro; sin scroll horizontal. Capturas en `.scratch/screenshots/`.
- [ ] **Step 6: Commit** `feat(autos): repuestos en la tarjeta, la vista rápida y la ficha`

### Task 9: Comparador

**Files:**
- Modify: `app/utils/carCompare.ts` (sección `repuestos` ~1381), `app/server/api/cars/compare.get.ts` o `compare-listings.get.ts` (lo que arme las columnas: leer `carpartsreports` por `marketSlug` + año de cada columna)
- Test: `app/tests/unit/carCompare.test.ts`

- [ ] **Step 1: Write the failing test**: dos columnas (Onix 2018 `facil/economico`, otro 2012 `dificil/caro`) → filas "Choque: se consigue", "Mecánica: se consigue", "Costo de choque", "Golpe delantero típico"; gana la columna mejor sólo si la diferencia de `easeScore` ≥ 0,15 o de `costIndex` ≥ 8 puntos (el margen de ruido existente del índice); un dato faltante no gana ni pierde. El "Índice de repuestos" viejo sigue igual.
- [ ] **Step 2: Run** `cd app && npx vitest run tests/unit/carCompare.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; agregar el margen 0,15 a la frase de márgenes (~1566).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(autos): repuestos de choque y mecánica en el comparador`

### Task 10: Entrega

- [ ] **Step 1:** `npx vitest run` (raíz, entero) y `cd app && npx vitest run && npm run lint` — Expected: PASS.
- [ ] **Step 2:** `npx tsc -p tsconfig.production.json --noEmit` — Expected: sólo `sheet_key.json`.
- [ ] **Step 3:** `node ~/.claude/skills/pre-landing-review/scripts/gate-diff.mjs --base origin/main` — Expected: sin hallazgos de compuerta.
- [ ] **Step 4:** `git fetch origin main && git rebase origin/main`; `gh pr list` para descartar otro PR sobre autos/repuestos; PR con los números de Task 6 (distribución, cortes) y Task 7 (tiempos de consulta), y el presupuesto del puente (búsquedas/día). Auto-merge del repo.
- [ ] **Step 5:** Tras el deploy: `/api/cars?rep=facil` y una ficha con `parts` en producción; con 0 avisos calificados el primer día es lo esperado (los registros v2 entran ~50 modelos/día) — volver a mirar a las 48 h y anotar cuántos avisos tienen calificación.
