# Itaú ↔ Prex en las dos direcciones — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/cambiar-dolares-itau-prex-uruguay` cuenta vender y comprar dólares vía Prex, con la ganancia en pesos y en dólares y el plan de transferencias para que todo llegue al instante.

**Architecture:** Toda la cuenta vive en funciones puras con test: `utils/itauPrexCopy.ts` (estado, cifras y año por dirección) y `utils/transferPlan.ts` nuevo (partes iguales, días, minutos, llegada de la transferencia común). La página sólo elige la dirección desde `?direccion=` (dibujada en el servidor) y pinta; lo que depende de la hora se resuelve en el navegador después de montar.

**Tech Stack:** Nuxt 4.4, Vuetify 4.2, TypeScript, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-05-itau-prex-dos-direcciones-design.md`

## Global Constraints

- Topes: instantánea `INSTANT_TRANSFER_CAP` = $ 22.000 / US$ 500 por transferencia; Prex `PREX_DAILY_LOAD_CAP_USD` = 10.000, `PREX_CUMULATIVE_CAP_USD` = 15.000, `PREX_SMALL_LOAD_USD` = 50 y $ 1.500. Todos ya existen en `app/utils/transferFees.ts`: no se repiten números.
- Partes iguales, enteras, que difieren a lo sumo en 1 y nunca pasan el tope; nunca «tope + resto».
- Días sólo en vender (US$ 10.000 por día). En comprar, nunca se parte por días ni se afirma el acumulado: frase de «no aclara cómo cuenta una carga en pesos».
- Tiempo: 1 minuto por transferencia + 1 por cada cambio, rotulado «estimado».
- Llegada de la transferencia común: día hábil (lunes a viernes fuera de `calendarioDe(year)`) y antes de las 16 h de Montevideo (UTC−3 fijo) → hoy; si no, próximo día hábil escrito «el lunes 7/12». Se calcula sólo en el navegador después de montar.
- Sin pizarra de la dirección elegida no hay cifra (`unknown`): vender usa compras, comprar usa ventas.
- La versión por defecto (sin parámetro) no cambia su `<title>`, descripción ni h1. `?direccion=comprar` lleva su propio título y h1; canonical siempre la ruta sin parámetro.
- Prex → Itaú tiene el mismo tope por transferencia instantánea que Itaú ($ 22.000 / US$ 500; confirmado por el dueño el 5/12/2026). La vuelta se parte con las mismas reglas, sin frases de «no publica un tope».
- Paso 3: se conserva el corte de $ 22.000 y se completa con US$ 500.
- Worktree sin `node_modules`: vitest y prettier con los binarios del checkout principal (`../../../app/node_modules/.bin/…` desde `_wt/cu-itau-prex/app`). Tests con `vue/compiler-sfc`, eslint y la suite entera: en CI (PR).
- Commits terminan con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Repo público: cero cifras de ingreso.

## Review Focus

1. Monto con decimales («1.000,5») → el plan muestra partes enteras que suman el monto redondeado. Test en Task 3.
2. Falta sólo la venta de Prex (la compra está) → comprar dice «sin dato» y vender sigue con cifras. Test en Task 2.
3. `?direccion=` con cualquier valor que no sea `comprar` → vender. Test en Task 2.
4. La llegada «hoy / el lunes» no puede venir del HTML cacheado: con el reloj del navegador fijado en sábado tiene que decir «el lunes». Test e2e en Task 5.
5. Fin de año: 31/12 a las 17 h → el 1/1 es feriado, la llegada es el próximo día hábil del año siguiente. Test en Task 3.

---

### Task 1: La cotización trae también la venta

**Files:**
- Modify: `app/composables/useTransferQuotes.ts` (`TransferQuote`, `pickTransferQuote`)
- Test: `app/tests/unit/useTransferQuotes.test.ts`

**Interfaces:**
- Produces: `TransferQuote { buy: number | null; sell: number | null; type: string }`.

- [ ] **Step 1: Write the failing test** — en el describe existente de `pickTransferQuote`:

```ts
it('trae la venta de la misma fila, o null si no es número', () => {
  const rows = [
    { origin: 'prex', code: 'USD', type: '', buy: 40.79, sell: 41.61 },
    { origin: 'itau', code: 'USD', type: '', buy: 39.9, sell: null },
  ] as unknown as ExchangeRate[]
  expect(pickTransferQuote(rows, 'prex')).toEqual({ buy: 40.79, sell: 41.61, type: '' })
  expect(pickTransferQuote(rows, 'itau')?.sell).toBeNull()
})
```

- [ ] **Step 2:** `../../../app/node_modules/.bin/vitest run tests/unit/useTransferQuotes.test.ts` → FAIL (falta `sell`).
- [ ] **Step 3:** agregar `sell` con la misma regla que `buy` (número o `null`). Ajustar los `toEqual` existentes que comparan el objeto entero.
- [ ] **Step 4:** el mismo comando → PASS.
- [ ] **Step 5:** commit `feat(itau-prex): la cotización por canal trae la venta`.

---

### Task 2: Estado y cifras por dirección

**Files:**
- Modify: `app/utils/itauPrexCopy.ts`
- Test: `app/tests/unit/itauPrexCopy.test.ts` (los tests existentes se reescriben a la firma nueva)

**Interfaces:**
- Consumes: `evaluateRoute`, `projectMonthlyRoute`, `transferFee`, `PREX_*` de `transferFees.ts`.
- Produces:
  - `type Direction = 'vender' | 'comprar'`; `parseDirection(q: unknown): Direction` (sólo `'comprar'` da comprar).
  - `interface ItauPrexRates { itauBuy, itauSell, prexBuy, prexSell: number | null | undefined }`.
  - `type ItauPrexState = { kind: 'gain'; gapPerThousand: number } | { kind: 'worse'; itau: number; prex: number } | { kind: 'unknown' }`.
  - `itauPrexState(direction, rates): ItauPrexState` — vender: `(prexBuy − itauBuy)·1000`; comprar: `(itauSell − prexSell)·1000`; redondeado a peso; ≤ 0 → `worse` con las dos tasas de esa dirección.
  - `itauPrexTitle(direction, state): string` — vender igual que hoy (mismo texto exacto); comprar con ganancia: `` `Comprar dólares en Prex: ${formatUYU(gap, 0)} menos por US$ 1.000` ``; sin ganancia: `'Comprar dólares de Itaú en Prex, sin comisiones'`.
  - `itauPrexFigures(direction, rates, monthlyUsd): ItauPrexFigures` con `today: { fees, net, netUsd }` (todos `number | null`), `year: { months, yearNetUyu, yearNetUsd, capMonth } | null`, `warnings: string[]`, `capNotice: string | null`, `pesosPerMonth: number | null` (comprar: `monthlyUsd·prexSell`; vender: `null`).
  - En dólares: vender `netUsd = net / itauBuy`; comprar `netUsd = net / prexSell` (son las fórmulas del spec con las comisiones descontadas).
  - Comprar: comisiones = `transferFee` de Itaú→Prex en `UYU` + Prex→Itaú en `USD` (hoy 0); el año es lineal (neto mensual × mes), `capMonth: null`.
  - `warnings` ya no repite lo que cubre el plan (instantánea, tope diario): sólo la carga chica — vender `0 < monthlyUsd < PREX_SMALL_LOAD_USD` con el texto actual de la carga menor a U$S 50; comprar `0 < pesosPerMonth < 1.500` con «Una carga a Prex desde el banco menor a $ 1.500 cuesta USD 1,97 + IVA: con montos así la comisión se come la diferencia de pizarra.»
  - `capNotice`: vender el de `capMonthNotice` como hoy; comprar, si `monthlyUsd·12 > PREX_CUMULATIVE_CAP_USD`: «Prex fija el acumulado de cargas en USD 15.000 y no aclara cómo cuenta una carga en pesos: si cargás pesos todos los meses, confirmalo con Prex.»

- [ ] **Step 1: Write the failing tests** (valores del 5/12: `R = { itauBuy: 39.9, itauSell: 42.5, prexBuy: 40.79, prexSell: 41.61 }`):

```ts
it('vender: $ 890 por US$ 1.000, US$ 22 en dólares, año 21.360 y mes 8', () => {
  const f = itauPrexFigures('vender', R, 2000)
  expect(Math.round(f.today.net!)).toBe(890)
  expect(Math.round(f.today.netUsd!)).toBe(22)
  expect(Math.round(f.year!.yearNetUyu)).toBe(21360)
  expect(f.capNotice).toContain('mes 8')
})
it('comprar: $ 890 menos por US$ 1.000, US$ 21 más, año 21.360, sin mes y con «no aclara»', () => {
  const f = itauPrexFigures('comprar', R, 2000)
  expect(Math.round(f.today.net!)).toBe(890)
  expect(Math.round(f.today.netUsd!)).toBe(21)
  expect(Math.round(f.year!.yearNetUyu)).toBe(21360)
  expect(f.year!.capMonth).toBeNull()
  expect(f.capNotice).toContain('no aclara')
  expect(Math.round(f.pesosPerMonth!)).toBe(83220)
})
it('falta sólo la venta de Prex: comprar sin cifra, vender con cifra', () => {
  const r = { ...R, prexSell: null }
  expect(itauPrexFigures('comprar', r, 2000).today.net).toBeNull()
  expect(itauPrexFigures('vender', r, 2000).today.net).not.toBeNull()
})
it('carga chica: vender US$ 45 y comprar US$ 30 avisan; US$ 50 no', () => {
  expect(itauPrexFigures('vender', R, 45).warnings.join()).toMatch(/U\$S 50/)
  expect(itauPrexFigures('comprar', R, 30).warnings.join()).toMatch(/\$ 1\.500/)
  expect(itauPrexFigures('vender', R, 50).warnings).toEqual([])
})
it('el título por defecto no cambia y el de comprar entra en el SERP', () => {
  expect(itauPrexTitle('vender', itauPrexState('vender', R))).toBe('Itaú → Prex: $ 890 más por US$ 1.000')
  expect(itauPrexTitle('comprar', itauPrexState('comprar', R)).length).toBeLessThanOrEqual(45)
})
it('parseDirection: sólo «comprar» es comprar', () => {
  expect(parseDirection('comprar')).toBe('comprar')
  expect(parseDirection('xyz')).toBe('vender')
  expect(parseDirection(undefined)).toBe('vender')
  expect(parseDirection(['comprar'])).toBe('vender')
})
```

Más los casos que ya existen, pasados a la firma nueva (sin una pizarra → `unknown`, sin avisos; monto 0 → sin año; Prex peor → sin año; `parseMonthlyUsd` sin cambios).

- [ ] **Step 2:** `../../../app/node_modules/.bin/vitest run tests/unit/itauPrexCopy.test.ts` → FAIL.
- [ ] **Step 3:** implementar las firmas de arriba en `app/utils/itauPrexCopy.ts`. Vender reusa `evaluateRoute`/`projectMonthlyRoute` como hoy.
- [ ] **Step 4:** el mismo comando → PASS; `../../../app/node_modules/.bin/vitest run tests/unit/transferFees.test.ts` → PASS (no se tocó).
- [ ] **Step 5:** commit `feat(itau-prex): cifras de vender y comprar, en pesos y en dólares`. (La página todavía usa la firma vieja: se arregla en Task 4; no empujar entre Task 2 y Task 4.)

---

### Task 3: El plan de transferencias y la llegada de la común

**Files:**
- Create: `app/utils/transferPlan.ts`
- Test: `app/tests/unit/transferPlan.test.ts`

**Interfaces:**
- Consumes: `INSTANT_TRANSFER_CAP`, `PREX_DAILY_LOAD_CAP_USD` (`transferFees.ts`); `calendarioDe` (`feriadosAnuales.ts`); `Direction` (Task 2).
- Produces:
  - `TRANSFER_MINUTES_ESTIMATE = 1`, `EXCHANGE_MINUTES_ESTIMATE = 1`.
  - `splitEqual(amount: number, cap: number): number[]` — redondea `amount` a entero; `n = ceil(amount / cap)`; partes enteras que difieren ≤ 1 y suman el monto redondeado; `[]` si ≤ 0.
  - `interface PlanLeg { currency: 'USD' | 'UYU'; parts: number[] }`; `interface PlanDay { outbound: PlanLeg; exchange: { from: number; to: number }; back: PlanLeg }`.
  - `interface TransferPlan { direction: Direction; days: PlanDay[]; transfers: number; minutes: number; outboundOverCap: boolean; pesosLoadNotice: string | null }`.
  - `transferPlan(direction: Direction, amountUsd: number, prexRate: number | null): TransferPlan | null` — `prexRate` = compra de Prex (vender) o venta (comprar); `null` si `amountUsd ≤ 0` o sin tasa. Vender: días = `splitEqual(amountUsd, PREX_DAILY_LOAD_CAP_USD)`; por día ida US$ partida a 500, pesos `round(día·tasa)`, vuelta $ partida a 22.000. Comprar: un día; pesos `round(amountUsd·tasa)` partidos a 22.000 a la ida; vuelta US$ partida a 500; `pesosLoadNotice` si `amountUsd > PREX_DAILY_LOAD_CAP_USD`: `` `Prex fija su tope diario de carga en USD 10.000 y no aclara cómo cuenta una carga en pesos: si vas a cargar más de ${formatUYU(round(10000·tasa), 0)} en un día, confirmalo con Prex.` ``. `minutes = transfers·1 + días·1`. `outboundOverCap` = la ida del primer día tiene más de una parte.
  - `type Arrival = { kind: 'today' } | { kind: 'next'; iso: string; label: string }`; `commonTransferArrival(now: Date): Arrival` — hora de Montevideo = UTC−3; hábil = lunes a viernes y no `observado` de `calendarioDe(año)`; hábil y hora < 16 → `today`; si no, el próximo hábil (puede ser del año siguiente) con `label` «el lunes 7/12» (día de la semana en minúscula, `d/m` sin ceros).

- [ ] **Step 1: Write the failing tests:**

```ts
it('partes iguales, enteras, sin pasar el tope', () => {
  expect(splitEqual(2000, 500)).toEqual([500, 500, 500, 500])
  expect(splitEqual(1020, 500)).toEqual([340, 340, 340])
  expect(splitEqual(1001, 500)).toEqual([334, 334, 333])
  expect(splitEqual(81580, 22000)).toEqual([20395, 20395, 20395, 20395])
  expect(splitEqual(0, 500)).toEqual([])
})
it('un monto con decimales se reparte en enteros que suman el redondeo', () => {
  const p = splitEqual(1000.6, 500)
  expect(p.reduce((a, b) => a + b, 0)).toBe(1001)
  expect(p.every(Number.isInteger)).toBe(true)
})
it('vender US$ 2.000: 4 de US$ 500, $ 81.580, 4 de $ 20.395, 8 transferencias, 9 minutos', () => {
  const p = transferPlan('vender', 2000, 40.79)!
  expect(p.days).toHaveLength(1)
  expect(p.days[0].outbound.parts).toEqual([500, 500, 500, 500])
  expect(p.days[0].exchange.to).toBe(81580)
  expect(p.days[0].back.parts).toEqual([20395, 20395, 20395, 20395])
  expect(p.transfers).toBe(8)
  expect(p.minutes).toBe(9)
  expect(p.outboundOverCap).toBe(true)
})
it('vender US$ 25.000 se parte en 3 días de hasta US$ 10.000', () => {
  const p = transferPlan('vender', 25000, 40.79)!
  expect(p.days.map(d => d.exchange.from)).toEqual([8334, 8333, 8333])
})
it('comprar US$ 2.000: 4 de $ 20.805 a la ida y 4 de US$ 500 a la vuelta, sin días', () => {
  const p = transferPlan('comprar', 2000, 41.61)!
  expect(p.days).toHaveLength(1)
  expect(p.days[0].outbound).toEqual({ currency: 'UYU', parts: [20805, 20805, 20805, 20805] })
  expect(p.days[0].back.parts).toEqual([500, 500, 500, 500])
  expect(p.pesosLoadNotice).toBeNull()
})
it('comprar más de US$ 10.000: un solo día y la frase de «no aclara»', () => {
  const p = transferPlan('comprar', 12000, 41.61)!
  expect(p.days).toHaveLength(1)
  expect(p.pesosLoadNotice).toContain('$ 416.100')
})
it('sin monto o sin tasa no hay plan', () => {
  expect(transferPlan('vender', 0, 40.79)).toBeNull()
  expect(transferPlan('comprar', 2000, null)).toBeNull()
})
it('la común: viernes 15 h llega hoy; 17 h, el lunes; víspera de Navidad, después del feriado', () => {
  expect(commonTransferArrival(new Date('2026-12-04T18:00:00Z'))).toEqual({ kind: 'today' })
  expect(commonTransferArrival(new Date('2026-12-04T20:00:00Z'))).toEqual({ kind: 'next', iso: '2026-12-07', label: 'el lunes 7/12' })
  expect(commonTransferArrival(new Date('2026-12-24T20:00:00Z'))).toMatchObject({ iso: '2026-12-28' })
})
it('31/12 a las 17 h: el 1/1 es feriado, llega el primer hábil de 2027', () => {
  expect(commonTransferArrival(new Date('2026-12-31T20:00:00Z'))).toMatchObject({ iso: '2027-01-04' })
})
```

- [ ] **Step 2:** `../../../app/node_modules/.bin/vitest run tests/unit/transferPlan.test.ts` → FAIL (no existe el módulo).
- [ ] **Step 3:** implementar `app/utils/transferPlan.ts` con las firmas de arriba.
- [ ] **Step 4:** el mismo comando → PASS.
- [ ] **Step 5:** commit `feat(itau-prex): plan de transferencias en partes iguales y llegada de la común`.

---

### Task 4: La página en las dos direcciones

**Files:**
- Modify: `app/pages/cambiar-dolares-itau-prex-uruguay.vue`
- Modify: `docs/seo/experiments.json` (fila `itau-prex-pagina-dedicada`: sumar las consultas `"comprar dolares prex"` y `"comprar dolares itau prex"`; nada más)

**Interfaces:**
- Consumes: Task 1 (`quoteFor(...).sell`), Task 2 (`parseDirection`, `itauPrexFigures`, `itauPrexState`, `itauPrexTitle`), Task 3 (`transferPlan`, `commonTransferArrival`, constantes de minutos).

- [ ] **Step 1: Selector.** `VBtnToggle` arriba del h1 (mismo estilo que los atajos, `mandatory`, `aria-label="Qué querés hacer"`): «Tengo dólares» (`vender`) / «Tengo pesos» (`comprar`). La dirección sale de `parseDirection(useRoute().query.direccion)` (así el servidor dibuja la elegida); al tocar, `router.replace({ query: vender ? {} : { direccion: 'comprar' } })` preservando el hash. En el celular, el selector a todo el ancho como los atajos.
- [ ] **Step 2: h1, título y textos por dirección.** Vender: h1, lead, `<title>` y descripción idénticos a hoy. Comprar con ganancia: «¿Tenés pesos y querés dólares? Comprá en Prex: <span class="ip-gain">$ 890 menos</span> cada US$ 1.000»; `worse`: «Hoy Prex te vende el dólar a $ X e Itaú a $ Y: hoy no conviene»; `unknown`: «Comprá dólares en Prex con tus pesos de Itaú, sin pagar transferencias». El `<title>` sale de `itauPrexTitle(direction, state)`; canonical sin parámetro siempre.
- [ ] **Step 3: Tarjeta del año.** La cifra grande en la moneda que recibís y la otra debajo, más chica: vender «+ $ 21.360» / «≈ US$ 535 en un año»; comprar «− $ 21.360» como ahorro («te ahorrás») / «+ US$ 513 más en un año» (dólares redondeados a entero con `formatUSD(x, 0)`). En comprar, debajo del campo: «Son $ 83.220 por mes a la venta de Prex.» (`pesosPerMonth`). El campo sigue rotulado «Por mes» y en dólares.
- [ ] **Step 4: Tarjeta de hoy.** Vender: filas actuales (Itaú/Prex te paga, Transferencias, Te quedás de más) y una fila «En dólares» con `netUsd`. Comprar: «Itaú te cobra», «Prex te cobra» (venta × 1.000), Transferencias, «Te ahorrás», «En dólares» («+ US$ 21 con los mismos pesos»). La línea de pizarras muestra compras o ventas según la dirección; el aviso de pizarra quieta sigue igual.
- [ ] **Step 5: Tarjeta del plan** (nueva, entre el héroe y los pasos; `VCard variant="outlined"`, título h2 «Tu plan para que llegue al instante»), con `transferPlan(direction, monthly, tasa de Prex de la dirección)`:
  - Por día (si hay más de uno, «Día 1», «Día 2»…): ida «Itaú → Prex: 4 × US$ 500» (partes iguales; si difieren, «3 × US$ 334 y 1 × US$ 333»), cambio «Cambiás en Prex: recibís $ 81.580», vuelta «Prex → Itaú: 4 × $ 20.395» (Prex tiene el mismo tope: $ 22.000 / US$ 500 por transferencia).
  - Resumen: «N transferencias y un cambio · unos M minutos (estimado: 1 minuto por transferencia contando el código por SMS)». Con varios días: «el cambio de cada día va a la pizarra de ese día; la cifra de arriba usa la de hoy».
  - `pesosLoadNotice` como `VAlert` informativo.
  - Si `outboundOverCap`: la otra opción, «O la ida en una sola transferencia común: » + llegada. En el HTML del servidor va la regla («llega en el día si es hábil y la hacés antes de las 16 h»); en `onMounted` se calcula `commonTransferArrival(new Date())` y se reemplaza por «llega hoy si la hacés antes de las 16 h» o «llega el lunes 7/12». Nunca se llama en `setup` fuera de `onMounted`.
  - Sin plan (monto 0 o sin tasa) la tarjeta no se dibuja.
- [ ] **Step 6: Pasos.** Mismos 4 pasos y grabados; por dirección cambian moneda y verbo: vender igual que hoy salvo el paso 3; comprar: 1 «Mandá los pesos de Itaú a Prex» (hasta $ 22.000 al instante), 2 «Comprá los dólares en Prex» (con la venta de hoy), 3 «Volvé los dólares a Itaú», 4 «O dejalos en Prex». El paso 3 de las dos direcciones dice: «Transferencia de Prex a tu cuenta de Itaú, gratis. El mismo corte de la instantánea: hasta $ 22.000 o US$ 500 por transferencia llega al momento; el plan de arriba te dice cuántas.» El texto del paso 1 de vender que explica partir en giros de US$ 500 remite al plan («el plan de arriba te dice cuántas»).
- [ ] **Step 7: Preguntas frecuentes.** Agregar `{ id: 'comprar-dolares', question: '¿Y si tengo pesos y quiero dólares?', answer: 'Lo mismo al revés: mandás los pesos de Itaú a Prex (gratis, hasta $ 22.000 al instante por transferencia), comprás en Prex, que vende el dólar más barato que Itaú, y volvés los dólares a Itaú gratis. Tocá «Tengo pesos» arriba para ver la cuenta de hoy.' }` y que `cuanto-tarda` nombre los dos topes ($ 22.000 / US$ 500) en los dos tramos y remita al plan.
- [ ] **Step 8: Libro de cambios.** En `docs/seo/experiments.json` sumar las dos consultas a la fila existente.
- [ ] **Step 9: Verificar.** `../../../app/node_modules/.bin/prettier --check pages/cambiar-dolares-itau-prex-uruguay.vue` → limpio; `../../../app/node_modules/.bin/vitest run tests/unit/itauPrexCopy.test.ts tests/unit/transferPlan.test.ts tests/unit/useTransferQuotes.test.ts tests/unit/temaIndex.test.ts tests/unit/relatedInlineParity.test.ts` → PASS.
- [ ] **Step 10:** commit `feat(itau-prex): vender o comprar dólares, con el plan para que llegue al instante` (página + experiments.json en el mismo commit).

---

### Task 5: e2e y verificación en CI

**Files:**
- Modify: `app/tests/e2e/itau-prex.spec.ts`

- [ ] **Step 1: Tests nuevos** (los cuatro de capturas siguen, con `?direccion=comprar` agregado al bucle de temas a 1440 y 360 → capturas `{theme}-{width}-{direction}-{fold,full}.png`):

```ts
test('?direccion=comprar llega dibujado en comprar y el selector vuelve a vender', async ({ page }) => {
  await page.goto(`${ROUTE}?direccion=comprar`, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1')).toContainText(/pesos/i)
  await page.getByRole('button', { name: 'Tengo dólares', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`${ROUTE}$`))
  await expect(page.locator('h1')).toContainText(/dólares/i)
})
test('el plan parte US$ 2.000 en 4 de US$ 500', async ({ page }) => {
  await page.goto(ROUTE, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Tu plan para que llegue al instante' })).toBeVisible()
  await expect(page.getByText('4 × US$ 500')).toBeVisible()
})
test('la llegada de la común usa el reloj del navegador', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T15:00:00-03:00')) // sábado
  await page.goto(ROUTE, { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('el lunes 7/12')).toBeVisible({ timeout: 30_000 })
})
```

- [ ] **Step 2:** commit `test(itau-prex): e2e de las dos direcciones y del plan`; empujar la rama y abrir el PR en borrador.
- [ ] **Step 3:** `gh workflow run e2e.yml --ref feat/itau-prex-dos-direcciones -f spec=tests/e2e/itau-prex.spec.ts` y, en el PR, unit + lint + backend + gitleaks → todos en verde. Bajar el artefacto `playwright-report` y mirar las capturas (claro/oscuro × 1440/360 × vender/comprar). Arreglar lo que muestren.
- [ ] **Step 4:** PR listo (`gh pr ready`); el automerge mergea y despliega. Medir en producción: la ruta sin parámetro conserva título y h1; `?direccion=comprar` da su h1 y canonical a la ruta sin parámetro; sin «NaN».
