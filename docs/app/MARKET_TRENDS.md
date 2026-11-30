# Termómetro del mercado: ¿sube, baja o no hay tendencia clara?

Job: `currency-market-trends` (`dist/sync_market_trends.js`, `33 13 * * *`). Código:
`classes/markettrends/` (estadística pura en `stats/`, armado en `build.ts`, veredicto en `verdict.ts`,
informe en `report.ts`, Mongo en `store.ts`, la corrida en `refresh.ts`). Diseño:
`docs/superpowers/specs/2026-11-29-termometro-del-mercado-design.md`.

## Qué es

Para cada cohorte de `marketseries` (alquileres y viviendas en venta por moneda × tipo × dormitorios ×
ámbito; autos por modelo, modelo+año y "todos") y para cuatro cotizaciones (dólar, euro, real, peso
argentino), una respuesta con tres valores posibles: **sube**, **baja** o **sin tendencia clara**.
Nunca "estable": un test de tendencia no prueba que no la haya, y la página no lo afirma.

El dato de la cotización que más informa casi siempre no es la tendencia (casi nunca la hay: una
cotización es un paseo al azar) sino **en qué percentil del último año está hoy**, que se publica
siempre que la serie llegue a 330 días.

## De dónde lee

- **`marketseries`** (APP DB), sin los histogramas: la mediana diaria (`med`) y su `n` de cada cohorte.
  Corre media hora después de `currency-market-series` (13:03 UTC), que escribe el punto del día. NO lee
  `marketpricelogs` ni ninguna cosecha.
- **Cotizaciones** (base del backend, por `classes/predictions/series.ts` `fetchRecentSeries(code, 13)`):
  los anclajes canónicos de `CANONICAL_FX` — USD, BRL y ARS billete del BCU, EUR del BROU —, 13 meses
  para tener la ventana de 365 días y el percentil. Un día con varias filas se queda con la última.

## Qué escribe (APP DB)

| colección | qué | cuándo |
|---|---|---|
| `markettrends` | un documento por serie (clave = la de `marketseries`, o `fx\|<moneda>`): veredicto, ritmo, p y q de cada ventana, la ventana principal, la base del cálculo (`median` o `mix-adjusted`), el último cambio de régimen, el veredicto publicado (con su pendiente de histéresis) y el historial de los últimos 120 veredictos; en cotizaciones, además, `fx` (percentil del año, mínimo y máximo) | cada corrida, reemplazo entero por clave. Un documento que no se reescribe hace más de 7 días (la cohorte dejó `marketseries`) se borra después de una escritura buena |
| `markettrendmetas` | `summary`: conteos por mercado (con veredicto, sube, baja, sin tendencia), lo que más sube y lo que más baja (hasta 10, ordenados por avisos detrás) y las cotizaciones | cada corrida |
| `markettrendreports` | un documento por mes (`AAAA-MM`): hasta 8 titulares, los conteos y la serie y el enlace de cada titular | los días 1–7 del mes siguiente, si falta. Se inserta con `$setOnInsert` y **nunca se reescribe**: es la foto congelada del mes |

## Método (y por qué cada pieza)

Todo medido antes de publicar; las tablas están en el encabezado de `classes/markettrends/verdict.ts`.

- **Medianas de mercado: Mann-Kendall sobre el log de la mediana con la corrección de varianza AR(1) y
  φ en su cota superior al 95 %** (`mk-ar1`). Las medianas diarias de avisos casi no cambian de un día
  al otro (los mismos avisos siguen ahí): medido el 29/11/2026, **φ ≈ 0,8–0,9** en las cohortes
  grandes, con un **ruido diario de 0,4–0,6 %**. Con eso la corrección de Hamed-Rao del diseño daba
  25 % de tendencias falsas con φ = 0,6 y 45 % con φ = 0,9; la cota de φ las deja en ≤ 5,5 % por serie
  y paga con potencia. Es la respuesta honesta: con φ = 0,9 un mes de datos casi no informa.
  El ritmo (% por mes) es la pendiente de Theil-Sen.
- **Cotizaciones: deriva** (media de los rendimientos diarios en log) con error de Newey-West y valor
  crítico **fixed-b** de Kiefer-Vogelsang: con el de la normal el tamaño real a 30 días era 8–10 %.
- **Benjamini-Hochberg** (FDR 5 %) por familia = mercado × ventana: las ~600 cohortes de alquiler a
  60 días son una familia, las cuatro cotizaciones a 90 días otra.
- **Materialidad 0,5 % por mes**: un ritmo "significativo" menor no es noticia y queda sin tendencia.
- **Muestra mínima**: la ventana necesita mediana publicada en ≥ 80 % de sus días **y** una mediana de
  **≥ 30 avisos por día**; sin eso la ventana existe pero no es elegible (`reason: "sample"`). Menos de
  10 puntos es `short`. Una ventana sólo existe cuando la serie ya la abarca (30, 60 y 90 días; en
  cotizaciones 30, 90 y 365).
- **Cohortes agregadas** (un barrio "todas las viviendas", un modelo de auto, "todos los autos"): se
  testea la **mediana ajustada por composición** sobre sus subcohortes finas, para que un cambio en la
  mezcla de avisos publicada no se lea como tendencia; si el día base las subcohortes presentes suman
  menos del 70 % de los avisos de la cohorte, se usa su mediana propia. `basis` dice cuál fue.
- **Histéresis de 3 corridas**: un veredicto publicado cambia sólo si el nuevo sale tres corridas
  seguidas. Lo que más sube / baja del resumen exige además que el veredicto de HOY coincida con el
  publicado (si no, la fila mostraría un ritmo que contradice su título).
- **Cambio de régimen**: PELT con costo de recta por tramo sobre el log de la mediana (cotizaciones:
  costo de media sobre los rendimientos), tramo mínimo de 14 días, penalización 9·ln n (3·ln n), mirando
  sólo el último año; se publica la fecha del último cambio y el ritmo antes y después sólo si los dos
  tramos tienen veredicto distinto a p ≤ 0,005. Medido: ≤ 4 % de cambios falsos sobre ruido sin
  tendencia.
- **Ninguna cifra no finita** llega a un documento: una ventana con p o ritmo no finitos (o un ritmo
  absurdo) queda no elegible.

## Informe mensual

Se arma los días 1–7 de cada mes (un día 1 fallido se reintenta solo) con los datos **truncados al
último día del mes anterior** y sin corrida previa (sin histéresis): es la foto a fin de mes. El primero
es noviembre de 2026: si en diciembre no hay ningún informe, se arma ese aunque sea después del día 7.

- Titulares **por plantilla con las cifras de cada serie, nunca texto generado por IA**:
  "Alquileres de 2 dormitorios en Pocitos: subieron 1,8 % en 60 días", "El dólar subió 3,0 % en 90 días
  y está en el 5 % más alto del último año".
- Ordenados por **avisos detrás** (no por tamaño del cambio: el más grande suele ser la cohorte más
  chica). Las cotizaciones van primero —son el dato central del sitio— pero **dos como máximo**, las de
  mayor movimiento. Hasta 8 titulares.
- **Veredicto confirmado**: un titular exige el mismo `sube`/`baja` armando el informe al último día
  del mes y a los dos días anteriores (tres armados, cada uno truncado y sin corrida previa); en el
  dry-run del 29/11, "Autos usados", HB20 y Ecosport cambiaban de veredicto con correr la ventana un día.
- **Muestra del titular**: un titular de mercado exige una mediana de **≥ 100 avisos por día** en su
  ventana (`TREND_REPORT_MIN_N`); con el piso de 30 entraba Neptunia a −20 %/mes con 33 avisos.
- **Sin duplicados**: si dos candidatos son padre e hija (`childrenOf`) y sus avisos difieren ≤ 5 %,
  queda sólo el padre (el más amplio): "Viviendas…" y "Apartamentos… en Tres Cruces" decían lo mismo.
- Un mes sin ningún hallazgo publica igual "Ningún mercado se movió de forma clara este mes".
- Un informe armado con menos de 20 series con veredicto **no se congela** (lo más probable es una base
  caída, y un informe no se puede corregir después) — el job lo avisa con `console.warn`, que llega a
  Sentry Logs.

## Guardas

- **Corrida flaca**: si la anterior tenía ≥ 20 series con veredicto y ésta trae menos del 60 % de ese
  número, no escribe NADA (ni documentos, ni informe, ni poda) y sale con 1.
- Una corrida para un día **anterior** al de un documento ya guardado (una corrida a mano con la fecha
  vieja) devuelve ese documento intacto y no lo escribe: reescribirlo borraría los días más nuevos de su
  historial y haría retroceder la histéresis.
- `APP_MONGO_URI` obligatorio (el `MONGO_URI` de `app/.env` se mapea como en `sync_market_series.ts`);
  la base del backend se abre primero porque sin ella `fetchRecentSeries` devuelve `[]` en silencio.

## En el sitio (app)

- Contrato espejo en `app/utils/marketTrends.ts` (tipos, `marketSlug`, claves, textos), con paridad
  leída como texto en `app/tests/unit/marketTrends.test.ts`. Modelos de sólo lectura en
  `app/server/models/MarketTrends.ts`.
- APIs (`public, max-age=600, s-maxage=600, stale-while-revalidate=86400`; Mongo caído → `no-store` y
  vacío): `/api/market-trends` (el `summary`), `/api/market-trends/series?keys=` (hasta 20 claves, sin
  `history`), `/api/market-trends/report/<AAAA-MM>` y `/api/market-trends/barrio?department=&barrio=`
  (slugs de la página del barrio). La del barrio resuelve el barrio en el servidor con el mismo snapshot
  que la página —las grafías crudas del nombre no salen al navegador—, prueba una clave
  `alquiler|UYU|todas|any|b:<dep>:<grafía>` por grafía y devuelve la serie con más avisos; si la página
  del barrio no es indexable devuelve null.
- `MarketTrendVerdict.vue` muestra SÓLO el veredicto publicado, con el ritmo y la ventana de la ventana
  principal; si la histéresis sostiene un veredicto que el ritmo de hoy ya no confirma, dice "desde el
  <fecha>" en vez de un ritmo que lo contradiga. Un mercado con la ventana principal no elegible (pocos
  avisos) no dibuja nada: su "sin tendencia" sería falta de datos. En cotizaciones el percentil del año
  va siempre que exista. Está en el barrio (sólo indexable), la página de cada modelo de auto, las tres
  páginas de evolución (serie nacional) y `/cotizacion/<moneda>` (dólar, euro, real, peso argentino).

## Medición real (29/11/2026, dry-run en el VPS)

- 4.426 cohortes en `marketseries` (alquiler 1.777, venta 1.366, autos 1.283); 4.129 con documento (las
  demás tienen menos de 30 días de serie) más las 4 cotizaciones.
- Cohortes con una mediana de **≥ 30 avisos diarios**: **626 / 480 / 194** (alquiler / venta / autos)
  en la medición del diseño; en el dry-run, 634 / 493 / 196 a 60 días.
- Con veredicto (ventana principal elegible): alquiler 624 (2 suben, 3 bajan), venta 493 (4 y 3), autos
  192 (0 y 13), cotizaciones 4 (ninguna con tendencia). 1.313 en total: casi todo es "sin tendencia
  clara", que es lo que el método promete con series de ~10 semanas.
- Real (BRL, ancla agregada para este job): 323 cotizaciones en 13 meses, percentil del año calculado.
- Corrida completa: ~4 s de cálculo, ~8 s con conexión.

## Correrlo a mano

```bash
node dist/sync_market_trends.js --dry-run               # calcula, imprime resumen, 10 veredictos, no escribe
node dist/sync_market_trends.js --dry-run --report=2026-11   # imprime el informe de ese mes
node dist/sync_market_trends.js --report=2026-11        # lo inserta si no existe (sólo un mes terminado)
```

**La base local no sirve para medir** (sus `marketseries` están vacías). El dry-run se corre en el VPS,
sin tocar `/root/cambio-uruguay` ni su `dist/`: copiar los archivos versionados del backend (sin `app/`,
`docs/`, `mcp/`, `bots/`, `tests/`) a un directorio descartable de `/tmp`, enlazar `node_modules`,
`.env` y `app/.env` a los del repo del servidor y correr
`TS_NODE_TRANSPILE_ONLY=1 node -r ts-node/register sync_market_trends.ts --dry-run`; borrar el directorio
al terminar. Fuera de pm2 (sin `pm_id`) y sin `SENTRY_ENABLED=1`, `sentry_job` no reporta nada.
`--dry-run` no crea índices, no escribe documentos, no inserta informes y no poda.
