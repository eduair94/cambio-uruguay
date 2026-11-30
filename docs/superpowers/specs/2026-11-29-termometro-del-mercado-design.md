# Termómetro del mercado — diseño

Fecha: 2026-11-29. Estado: borrador para aprobación.

## 1. Intención

Que más gente llegue al sitio y vuelva. El sitio ya junta todos los días cotizaciones (desde
2022, y el BCU desde antes), alquileres, viviendas en venta y autos usados (`currency-market-series`,
desde el 18/9/2026), pero sólo publica **números**: la mediana de hoy, la variación de la misma
oferta a 7/30/90 días. Ninguna página contesta la pregunta que la gente hace — **¿sube o baja, de
verdad, y desde cuándo?** — con un veredicto que se pueda leer en una línea, compartir y citar.

El termómetro es ese veredicto, calculado con métodos estadísticos estándar sobre los datos propios,
publicado donde la gente ya llega y resumido en un informe mensual que se puede citar.

## 2. Objetivos, no objetivos, anti-objetivos

**Objetivos**
- Un veredicto por serie: `sube` / `baja` / `sin tendencia clara`, con su ritmo (% por mes), la
  confianza, y la fecha del último cambio de ritmo si lo hubo.
- Tres superficies:
  1. **Portada** `/termometro-del-mercado-uruguay`: el estado de hoy de los cuatro mercados
     (cotizaciones, alquileres, viviendas, autos), lo que más sube y más baja, y el enlace al
     informe del mes.
  2. **Informe mensual** `/termometro-del-mercado-uruguay/<AAAA-MM>`: foto congelada del mes, con
     titulares escritos por plantilla ("Los alquileres de 2 dormitorios en Montevideo subieron
     1,8 % en 90 días"), citables. Una URL por mes que no cambia después de publicada.
  3. **Bloque de veredicto** en las páginas que ya existen por entidad: `/alquiler/<dep>/<barrio>`,
     `/autos-usados-uruguay/precios/<modelo>`, las tres `/evolucion-precio-*` y las páginas de
     cotización del dólar, euro, real y peso argentino.
- Cada informe nuevo sale por los feeds de LinkedIn y X que ya existen (IFTTT).

**No objetivos**
- Pronosticar. El sitio ya tiene la inclinación diaria de la IA (`currency-predictions`); el
  termómetro describe lo que pasó, no lo que va a pasar.
- Páginas nuevas por segmento (barrio × dormitorios, modelo). Competirían en Google con las de
  barrio y modelo que ya existen; el veredicto va dentro de ésas.
- Una API o conjunto de datos para empresas en esta etapa (queda posible: el documento que escribe el
  job es la misma forma que serviría `/api/datos`).
- Estacionalidad en alquileres, viviendas y autos: la serie tiene 10 semanas, hace falta ≥ 2 años.

**Anti-objetivos** (fracaso aunque funcione)
- Afirmar una tendencia que es ruido. Con cientos de series, un umbral de p < 0,05 sin corregir
  "encuentra" decenas de tendencias falsas por día, y la lista de "lo que más sube" se llenaría de
  ellas.
- Un veredicto que cambia de un día al otro sin que el mercado cambie (el lector deja de creerle).
- Confundir "cambió qué avisos hay publicados" con "cambió el precio".
- Páginas flacas indexadas: un barrio con 9 avisos no lleva veredicto.
- Texto generado por IA en los titulares. Los titulares salen de plantillas con cifras calculadas.

## 3. Mejores prácticas relevadas (GitHub, 2026-11-29)

| Práctica | Referencia | Uso acá |
|---|---|---|
| Mann-Kendall + pendiente de Theil-Sen | `mmhs013/pyMannKendall` (incluye la variante de Hamed-Rao para autocorrelación) | Test de tendencia de cada serie |
| Corrección por autocorrelación (Hamed-Rao) | ídem | Obligatoria: las series diarias de precios están autocorrelacionadas y el test simple sobreestima la significancia |
| Detección de cambios de régimen (PELT) | `deepcharles/ruptures` | Fecha del último cambio de ritmo |
| Índice de ventas repetidas | Case-Shiller; `cran/REPS` (CBS, Países Bajos) | **No decide el veredicto** (ver §4): sobre precios PEDIDOS sesga a la baja. Ya existe como "misma oferta" (`w30`) y se muestra al lado como corroboración |
| Mediana ajustada por composición (estratificada) | método de ABS/ONS para precios de vivienda; `cran/REPS` | Veredicto de las cohortes agregadas (departamento, Uruguay, todos los autos) |
| Índice hedónico | `cran/REPS`, `SatvikPraveen/KubeEstateHub` | Fuera de alcance v1 (§9) |
| Descomposición STL | `ServiceNow/stl-decomp-4j` | Sólo cotizaciones, fuera de v1 (§9) |
| Indicadores técnicos (EMA, RSI…) | `bennycode/trading-signals`, `cinar/indicatorts` | No: son señales de trading, no veredictos para el público, y el sitio no da consejo de inversión |

Todo se implementa en TypeScript puro dentro de `classes/` (el VPS es CentOS 7 y no corre Python ni
dependencias nativas). Mann-Kendall, Theil-Sen, Hamed-Rao, Newey-West, PELT, Benjamini-Hochberg y la
mediana ajustada por composición son unos cientos de líneas y se testean contra valores de referencia
de pyMannKendall, statsmodels y ruptures.

## 4. Qué serie se testea

**Cotizaciones** (USD, EUR, BRL, ARS): la serie diaria canónica que ya usan `classes/predictions/series.ts`
y `app/server/utils/analysis.ts` (BCU billete para USD y ARS, BROU para EUR; BRL a definir por el
constructor con el mismo criterio). Ventanas: 30 días, 90 días, 1 año. Además, dónde está el valor de
hoy dentro del rango del último año (percentil). El test corre sobre el logaritmo del precio.

**Alquileres, viviendas, autos**: el veredicto sale de la **mediana pedida diaria** que
`marketseries` ya guarda en `points[].med` desde el 18/9/2026 — sin reconstruir nada hacia atrás.

- **Cohortes finas** (barrio × tipo × dormitorios, modelo × año): su propia mediana diaria. Dentro de
  una cohorte así la composición ya está controlada por la definición de la cohorte.
- **Cohortes agregadas** (departamento, Uruguay, "todos los autos", y el barrio entero de la página de
  barrio): **mediana ajustada por composición** = promedio ponderado de las medianas de sus
  subcohortes finas, con pesos FIJOS (la cantidad de avisos de cada subcohorte en el primer día de la
  ventana **con más subcohortes presentes**: si fuera el primer día con algún dato, una cosecha flaca
  ese día dejaría con peso 0 a las subcohortes grandes toda la ventana y el agregado pasaría a ser
  una subcohorte chica con el nombre del agregado — revisión de la tarea 2). Así un mes en que entran muchos monoambientes no "baja" el alquiler de Montevideo. Una
  subcohorte sin mediana un día se omite y se renormalizan los pesos de ese día; si las presentes
  pesan menos del 70 % de la base, ese día no tiene punto.

Por qué NO un índice de misma oferta (lo decía la versión anterior de este documento y la revisión lo
tumbó): (a) `marketpricelogs` no guarda barrio, dormitorios, modelo ni los días en que se vio cada
aviso, así que no se puede armar la cohorte desde ahí; (b) sobre precios **pedidos**, un aviso que
cambia de precio casi siempre lo BAJA (no se alquiló), mientras que la suba del mercado entra por
avisos NUEVOS a precio nuevo, que un índice de misma oferta nunca ve: el veredicto saldría sesgado
hacia "baja"; (c) en viviendas en venta los avisos casi no cambian de precio y no habría veredicto.

La "misma oferta" (`w30`, ya publicada en las páginas de evolución y de modelo) **se queda como está**
y el bloque la muestra al lado, rotulada como lo que es ("los dueños que ya publicaban bajaron/
subieron X %"): corrobora o matiza, no decide. No se cambia ninguna cifra publicada hoy.

Los primeros días de `marketseries` (18–24/9) sólo afectan a los pares; las medianas de nivel son
válidas desde el 18/9. Ventanas: 30 y 60 días; 90 cuando haya 90 días.

**Correspondencia de barrios**: la página `/alquiler/<dep>/<barrio>` agrupa con
`rentalBarrioSlug(rentalZoneName(...))` y `marketseries` con `marketSlug(barrio crudo)`, así que una
página puede corresponder a varias cohortes o a ninguna. El job arma la correspondencia explícita
(cohortes de `marketseries` → slug de la página) con la misma función que usa la página, y el barrio de
la página es una cohorte agregada (ajustada por composición) sobre las cohortes que le corresponden.

## 5. Cuándo hay veredicto

Para cada serie y ventana:

1. **Qué se testea depende de la naturaleza de la serie.**
   - Medianas de mercado (ruido alrededor de un nivel que deriva): Mann-Kendall sobre el logaritmo
     de la mediana → p-valor. **Cambio medido (tarea 2, 29/11/2026)**: la corrección de Hamed-Rao
     daba 25 % de tendencias falsas con ruido AR(1) φ = 0,6 y 45 % con φ = 0,9 (TFPW y bloques de 7
     días tampoco bajaban del 15 % con φ = 0,9); se reemplazó por la corrección de varianza AR(1) de
     Yue y Wang con φ en su cota superior de una cola al 95 % (`mannKendallAr1`), que queda ≤ 5,5 %
     por serie en φ ∈ {0; 0,6; 0,9} y 30/60/90 días, a costa de potencia. Tabla en
     `classes/markettrends/verdict.ts`.
   - Cotizaciones (casi un paseo al azar): Mann-Kendall sobre el NIVEL de un paseo al azar declara
     tendencias falsas muy seguido aun con Hamed-Rao. Para ellas se testea la **deriva**: media de los
     rendimientos diarios en log con error estándar de Newey-West → p-valor (con el valor crítico
     "fixed-b" de Kiefer-Vogelsang: con el de la normal el tamaño real a 30 días era 8–10 %). Va a dar "sin tendencia
     clara" la mayoría de las veces, y eso es verdad: el dato fuerte de la cotización es el percentil
     de hoy dentro del año, que se publica siempre.
2. Theil-Sen → ritmo, expresado en % por mes (para las cotizaciones, la deriva anualizada a mes).
3. **Benjamini-Hochberg** sobre todas las series de la misma corrida y el mismo mercado (FDR 5 %):
   controla los falsos positivos de testear cientos de cohortes a la vez.
4. Veredicto `sube`/`baja` sólo si pasa BH **y** el ritmo supera un umbral de materialidad (un
   0,05 % por mes "significativo" no es noticia). El umbral lo fija el constructor por mercado y lo
   deja escrito con su razón.
5. Si no, `sin tendencia clara`. Nunca "estable": Mann-Kendall no prueba ausencia de tendencia.
6. **Muestra mínima** para alquileres/viviendas/autos (NO `MARKET_PAIR_MINIMUM`, que es 8 y no
   filtra nada): la cohorte necesita una mediana publicada (n ≥ `MARKET_SAMPLE_MINIMUM`) en al menos
   el 80 % de los días de la ventana **y** una mediana de **30 avisos o más** por día dentro de la
   ventana. Una cohorte agregada cuenta la suma de sus subcohortes. El constructor mide cuántas
   cohortes pasan con 30 y lo reporta antes de publicar; si son muy pocas, propone otro número con su
   medición en vez de bajarlo a ojo. En la página de barrio, además, el bloque aparece sólo si la
   página ya es indexable por su propia regla (`RENTAL_BARRIO_MIN_CELLS`).
7. **Histéresis**: un veredicto publicado cambia sólo si el nuevo se sostiene 3 corridas seguidas,
   para que no parpadee de un día al otro.

**Validación antes de publicar** (criterio de aceptación, con test): correr el procedimiento completo
(pasos 1–4) sobre series simuladas sin tendencia — paseos al azar con la volatilidad medida de cada
cotización, y ruido + nivel fijo con el ruido medido de las medianas de cada mercado — y sobre las
series reales con los rendimientos barajados por bloques. La tasa de veredictos falsos tiene que
quedar en ≤ 5 %. Si no, se endurece el método antes de publicar, no después.

**Cambio de régimen**: PELT sobre los rendimientos diarios (log) de la cotización, y sobre el
logaritmo de la mediana con una recta por tramo para los mercados, segmento mínimo de 14 días,
penalización BIC. Se publica sólo la fecha del último cambio y el ritmo antes y después, y sólo si
los dos tramos tienen veredicto distinto. **Cambio medido (tarea 2)**: sobre los rendimientos de una
mediana ruidosa PELT no encontraba ni un quiebre de 0 % a 3 % mensual, y el costo de media y varianza
hace de cualquier tramo congelado un régimen propio; la versión publicada usa costo de recta (mercado)
o de media (cotizaciones), penalización 9·ln n / 3·ln n y veredicto de cada tramo a p ≤ 0,005, y
publica ≤ 4 % de cambios falsos sobre ruido sin tendencia (≤ 2,5 % en cotizaciones con GARCH).

## 6. Dónde vive

- **Job nuevo** `currency-market-trends` (`sync_market_trends.ts`, raíz), diario, después de
  `currency-market-series` (13:03 UTC) — sugerido 13:33 UTC. Lee la base del backend (cotizaciones)
  y la del app (`marketseries`; NO `marketpricelogs`); escribe en la del app. Necesita `APP_MONGO_URI`.
  `sentry_job` primero; agregar a `OTHER_APPS` en `deploy-backend.sh`.
- **Colecciones** (base del app):
  - `markettrends`: un documento por serie (clave = la de `marketseries`, o `fx|<moneda>`) con el
    veredicto por ventana, el último cambio de régimen y el historial de veredictos (para la
    histéresis y para "desde cuándo").
  - `markettrendreports`: un documento por mes (`<AAAA-MM>`), congelado al publicarse: los titulares,
    las cifras y la lista de series que los sostienen. Nunca se reescribe.
  - `markettrendmetas`: el resumen de la portada (estado de cada mercado, lo que más sube y baja,
    fecha de datos).
- **Código**: `classes/markettrends/` (estadística pura en `stats/`, armado de series, store, armado
  del informe). La estadística no toca la red ni Mongo y se testea sola.
- **App**: `app/server/api/market-trends/*` (portada, informe por mes, veredicto por serie), páginas
  nuevas y un componente de bloque (`MarketTrendVerdict`) que usan las páginas existentes.
- **Guarda de corrida flaca** como el resto de los jobs: si la corrida trae menos del 60 % de las
  series con veredicto que la anterior, no escribe y sale con 1.

## 7. Informe mensual

- Se arma el día 1 de cada mes con los datos al último día del mes anterior y se congela. Si el
  job todavía no existía ese día (noviembre 2026), se arma la primera vez que corre, **con los datos
  al 30/11** (las medianas de `marketseries` y las cotizaciones son históricas, así que la foto es la
  misma que habría salido el 1/12) y la página dice la fecha de los datos.
- Titulares por plantilla, uno por hallazgo que pasó §5, ordenados por cantidad de avisos detrás (no
  por tamaño del cambio: el cambio más grande suele ser la cohorte más chica). Máximo ~8.
- **Medido en el dry-run del 29/11 (tarea 4), tres condiciones más por titular**: (a) el mismo
  `sube`/`baja` armando el informe al último día del mes y a los dos anteriores (sin histéresis, un q
  cerca de 0,05 cambiaba con correr la ventana un día); (b) en mercados, una mediana de ≥ 100 avisos
  diarios en la ventana (`TREND_REPORT_MIN_N`; con 30 entraba Neptunia a −20 %/mes con 33 avisos); (c)
  entre padre e hija (`childrenOf`) con avisos a ≤ 5 %, sólo el padre. Las cotizaciones, dos como máximo.
- Cada titular enlaza a la página de su entidad (barrio, modelo, cotización).
- Un mes sin ningún hallazgo publica igual, diciendo que el mercado no se movió de forma clara: eso
  también es dato.
- El primer informe (noviembre 2026) sale con ~10 semanas de serie; la página lo dice.
- Entra al feed de LinkedIn y X (`app/utils/linkedin*`/`x*`, ver `docs/app/X_FEED.md`) como un post
  por informe, con la tarjeta social firmada que ya existe.

## 8. Reglas del repo que aplican

- **`docs/seo/experiments.json`**: una fila en el mismo commit que publica la portada, el informe y
  el bloque en las páginas de barrio/modelo. Correr `npm run seo_debt` y el test de solapes antes:
  si alguna de las rutas de barrio o modelo tiene una ventana abierta, el bloque espera a que se
  libere o se publica sólo en las que no.
- Familia nueva en `classes/revenueplan/value.ts` y en el sitemap; enlaces desde la barra de familia
  de alquileres, autos y cotizaciones.
- Repo público: ninguna cifra de ingreso.
- `npx tsc -p tsconfig.production.json --noEmit` entero antes de empujar.

## 9. Fuera de alcance v1 (anotado para después)

- Índice hedónico (precio por m² ajustado por dormitorios y barrio): más preciso que el de misma
  oferta para viviendas en venta, donde los avisos cambian poco de precio.
- Estacionalidad STL de las cotizaciones (efecto fin de mes, aguinaldo): útil para "¿conviene
  comprar dólares hoy?", que quedó como segunda vuelta a medir con Search Console.
- `/api/datos/tendencias` (CC BY), con el mismo documento.

## 10. Decisiones y a quién

- **Del dueño**: enfoque B (portada + informe mensual + bloque en páginas existentes) sobre A (sólo
  bloque) y C (herramienta del dólar); objetivo = tráfico y uso.
- **Mías, corregibles**:
  - no hay páginas por segmento (por canibalización con barrio/modelo), cambio respecto de la
    propuesta inicial de B;
  - el veredicto de alquileres/viviendas/autos sale de la mediana pedida (fina o ajustada por
    composición), no de un índice de misma oferta (cambio tras la revisión: §4 explica por qué);
    la "misma oferta" publicada hoy no se toca y se muestra al lado;
  - medianas: Mann-Kendall + Hamed-Rao; cotizaciones: deriva con Newey-West; en las dos,
    Benjamini-Hochberg + umbral de materialidad + histéresis de 3 corridas, y validación por
    simulación (≤ 5 % de veredictos falsos) antes de publicar;
  - muestra mínima: mediana en ≥ 80 % de los días y ≥ 30 avisos por día, medida antes de publicar;
  - el informe de noviembre 2026 sale cuando el job exista, con datos al 30/11;
  - nada de indicadores técnicos;
  - ruta `/termometro-del-mercado-uruguay` (el título de la página puede ser la pregunta que la
    gente busca: "¿Suben o bajan los precios en Uruguay?").
- **Del constructor**: umbrales de materialidad por mercado, el ancla de BRL, el diseño visual del
  bloque y de la portada (siguiendo el sistema de la app), la cantidad exacta de titulares.
