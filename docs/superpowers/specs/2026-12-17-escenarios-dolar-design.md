# Escenarios del dólar: proyección con eventos y correcciones explicadas

Fecha: 2026-12-17. Pedido del dueño, en tres partes:

1. «Relacionar nuevos eventos y mostrar, a decisión del usuario, un gráfico predictivo haciendo un
   análisis de IA y tomando en consideración eventos futuros plausibles con probabilidades.»
2. «A medida que el gráfico vaya variando con respecto a la predicción, ir aplicando correcciones con
   datos que expliquen dichas variaciones.»
3. (Contexto: el mismo día se agregó zoom y la lista de saltos al gráfico de `/historico`, #858.)

## Qué hay hoy y por qué no alcanza

`currency-predictions` (09:23 UTC) guarda por moneda y día en `pricepredictions` una inclinación
(`up/down/flat`), una confianza y un párrafo de la IA, más pronósticos de terceros. No tiene números,
horizonte, ni eventos, y nadie lo puntúa. El párrafo del 17/12 afirma que «la Fed elevó sus tasas»:
es texto libre sin fuente. No se toca (es un libro aparte), pero lo nuevo no se apoya en él.

## Principio: la IA no dibuja la curva

El precio proyectado sale de **estadística medida**; la IA sólo aporta **eventos fechados, con fuente,
probabilidad e impacto acotado**. Así cada pieza se puede verificar y puntuar por separado:

- **Base** (sin IA): abanico de precios a 90 días por *bootstrap por bloques* de los rendimientos
  logarítmicos diarios del dólar billete del BCU de los últimos 2 años (bloques de 10 días para
  conservar la racha), centrados en cero. Percentiles p10/p25/p50/p75/p90 por día hábil.
  **Medido el 17/12/2026** sobre la serie BCU 2022–2026 (arranques cada 10 días, ~90 por plazo): la
  banda del 80 % contuvo el precio real el 81 % de las veces a 21 días hábiles, 75 % a 42 y 74 % a 63
  (con bloques de 5: 78/75/73; de 20: 78/72/72). Algo angosta a 3 meses porque el dólar tiene rachas
  que un paseo centrado no reproduce; por eso la calibración se publica al lado del abanico.
- **Eventos** (IA con búsqueda, `askGrounded`): 3–6 eventos dentro del horizonte que pueden mover el
  USD/UYU: reuniones del COPOM del BCU y de la Fed, IPC de EE.UU. y de Uruguay, decisiones de Brasil y
  Argentina, elecciones, etc. Cada uno: `date` (o ventana), `title`, `probability` (0–1) de que
  ocurra el resultado que mueve el precio, `impactPct` (signo y tamaño si ocurre), `sources` (URLs que
  la búsqueda abrió de verdad; sin fuente, el evento no entra) y `rationale` corto.
- **Acotar el impacto con historia propia**: `|impactPct|` no puede superar el p95 de los saltos
  diarios medidos (`detectMoves` del archivo) — si la IA dice +6 % en un día, se recorta al máximo
  que este mercado mostró. Probabilidades fuera de [0,02; 0,98] se recortan. Fechas fuera del
  horizonte o pasadas se descartan.
- **Mezcla**: Monte Carlo con semilla fija (2.000 caminos): a cada camino base se le suma, en la fecha
  de cada evento, su salto con probabilidad `p` (y un ruido de ±50 % del tamaño). Resultado: el
  abanico «con eventos». Determinista: misma entrada, mismo abanico, en el job y en el navegador.

## «A decisión del usuario»

En `/historico/<casa>/usd` (y `/por-que-sube-el-dolar`) un interruptor **«Ver proyección»**, apagado
por defecto. Prendido:

- el eje x se extiende 90 días hacia adelante; banda p10–p90 clara, p25–p75 más fuerte, mediana
  punteada, todo anclado al último precio de la casa (el abanico es relativo: se aplica como % sobre
  el precio de la serie que se está viendo);
- un rombo en la fecha de cada evento (clic imantado como los saltos);
- debajo, la lista de eventos con su probabilidad, impacto y fuentes, **cada uno con su casilla**: el
  lector saca o pone eventos y la proyección se recalcula en el acto (misma función de Monte Carlo en
  el navegador, ~2 ms). Sin eventos = sólo la base estadística;
- la calibración a la vista: «de las proyecciones de los últimos N días, el precio real cayó dentro
  de la banda del 80 % el X % de las veces» (sólo con ≥ 30 proyecciones vencidas a ese plazo).
- Aviso fijo: escenarios con probabilidades, no un pronóstico ni asesoramiento.

## Correcciones explicadas con datos

Cada día el job compara el precio real con cada proyección guardada cuyo horizonte sigue abierto:

- **Percentil observado** (dónde cayó el precio dentro del abanico de esa fecha). Fuera de p10–p90,
  o fuera de p25–p75 dos días seguidos, abre una **corrección**.
- La corrección es **datos, no prosa libre**: cuánto se desvió (real vs mediana), qué drivers se
  movieron entre la fecha de la proyección y hoy (`attributeMove` sobre la ventana: DXY, real, bono
  a 10 años, dólar argentino), qué saltos fuertes hubo en el medio con su explicación archivada
  (`moveexplanations`), y qué eventos previstos **se resolvieron** (ocurrió / no ocurrió / se
  postergó, con la fuente que lo confirma: una pregunta con búsqueda por evento vencido). El texto
  es una plantilla con esas cifras.
- La proyección del día siguiente parte del precio real y saca los eventos resueltos: la «corrección»
  queda escrita al lado, para que se lea qué cambió y por qué.

## Datos

APP DB (la del sitio, como `pricepredictions`):

- `scenarioforecasts` — un documento por (moneda, día). Libro: nunca se reescribe. `{ currency,
  date, anchor (precio BCU), horizonDays, returnsSample (los rendimientos del bootstrap, para que el
  navegador recalcule), base: quantiles[], events: [...], mixed: quantiles[], seed }`.
- `scenariocorrections` — una por (proyección, día de corrección): `{ forecastDate, date, actual,
  percentile, median, deviationPct, drivers[], moves[], resolvedEvents[] }`.
- `scenariometas` — `{ currency, calibration: { horizon, n, coverage80, coverage50 } }`.

API: `GET /api/scenarios/:currency` (última proyección + correcciones abiertas + calibración), con
caché de 30 min como `/api/analysis`. Proyección campo por campo: nunca se sirve el prompt.

## Job

`currency-scenarios`, `sync_scenarios.ts`, diario 11:33 UTC (después de `currency-explain` a las
10:07, para que el salto de hoy ya tenga explicación, y lejos de `currency-banks-news` a las 10:37).
Pasos: resultado de los eventos vencidos (UNA pregunta con búsqueda para hasta 8; un resultado firme
exige una fuente que la búsqueda abrió) → evaluaciones a 5/21/63 días hábiles y correcciones → serie
BCU → base → eventos (1 pregunta con búsqueda) → acotar → mezcla → guardar → calibración (backtest
del modelo base sobre la serie propia + cobertura de lo ya puntuado). Créditos de Claude por
`classes/llm.ts`; sin respuesta con fuentes, la proyección se guarda **sin eventos** (base sola) y
lo dice. `--dry-run` no escribe. Necesita `APP_MONGO_URI`. v1 sólo USD; EUR y ARS reusan todo.

## Código compartido

La función del abanico (`bootstrap`, `mixEvents`, `quantilesByDay`, RNG con semilla) es pura y vive
en `app/utils/scenarioFan.ts`; el backend lleva una copia en `classes/scenarios/fan.ts` con test de
paridad (precedente: `marketOutlier.ts`), porque el job tiene que guardar exactamente el abanico que
el navegador dibuja con todos los eventos prendidos.

## Qué NO hace

- No reemplaza ni borra `pricepredictions`.
- No usa texto de la IA como cifra: la IA sólo propone eventos; el tamaño lo acota la historia.
- No publica una proyección sin la base estadística, ni un evento sin fuente.
- No es un número de «a cuánto va a estar el dólar»: siempre banda + probabilidades.

## Orden de entrega

1. Este documento + `scenarioFan.ts` (con tests de determinismo, cobertura de la base sobre la propia
   historia y efecto de un evento) — PR A.
2. Job, modelos, API, calibración y correcciones — PR B (backend + ruta del app).
3. Interruptor, banda, rombos, lista de eventos con casillas, correcciones y calibración en el gráfico
   — PR C, sobre #858.
