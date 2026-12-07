# Tasadores y calculadora de patente

Tres herramientas que comparten motor y componentes (desde el 2026-11-30), y una página de
lectura que las compara con otro tasador (`/comparativa-tasadores-de-autos-uruguay`, ver
`TASADOR_COMPARATIVA.md`):

| Página | Qué contesta | Datos |
|---|---|---|
| `/cuanto-vale-mi-auto-uruguay` | Cuánto se pide por un auto como el tuyo; si te lo ofrecen, si está caro; cuánto cuesta tenerlo | `carcatalog`, `carmarketsnapshots`, `carreportsnapshots`, `caradvisorsnapshots` |
| `/cuanto-vale-mi-moto-uruguay` | Lo mismo para una moto | `motocatalog`, `motocatalogmetas` |
| `/calculadora-de-patente-uruguay` | La patente del año, cada cuota y el ahorro del contado | Fórmula del SUCIVE; `carmarketsnapshots` y `carreportsnapshots` sólo para estimar el valor |

No hay job nuevo: todo lee lo que ya publican `currency-autos` y `currency-motos`.

Diseño: `docs/superpowers/specs/2026-11-30-tasador-autos-motos-patente-design.md`.

## El tasador de autos

La página ya existía y contestaba la pregunta del que vende (`app/utils/carsValuation.ts`: la
cohorte de modelo y año, corregida por kilómetros). Lo que se agregó es la pregunta del que compra.

**No hay un análisis nuevo.** `GET /api/cars/tasar?modelo=&anio=&km=&precio=&version=&combustible=`
arma un aviso SINTÉTICO con lo que la persona escribió (`carAppraisalSubject`) y le corre
`loadCarInsight` → `buildCarInsight`, el análisis «¿Vale lo que piden?» de la ficha de cada aviso
del directorio. Un precio recibe el mismo veredicto, contra los mismos avisos sin deuda ni choque
declarados, esté publicado o no. La `key` vacía del aviso sintético no coincide con ningún par, así
que ninguno queda excluido por error.

- Con `precio`: `priceFrom: 'pedido'` y la página dibuja `<CarsPriceInsight offer>` (las mismas
  frases, con «te piden» en vez de «este aviso pide»).
- Sin `precio`: el análisis corre sobre la mediana del tasador (`priceFrom: 'estimado'`) para dar
  lo que cuesta tenerlo, y NO se muestra un veredicto: compararía el mercado contra sí mismo.
- Sin precio y sin cohorte (ni el año ni ningún vecino a tres años junta cinco avisos): 422, no
  hay nada que analizar.

### La escalera del precio (desde el 2026-11-30, segunda tanda)

`estimateCarValue` tenía un solo escalón —modelo y año con cinco avisos— y se abstenía con el
resto: 1 de cada 3 avisos del directorio. Comparando con otro tasador (`TASADOR_COMPARATIVA.md`) se
midió cuánto costaba esa abstención y se agregó el escalón de **años vecinos**:

| Escalón | Avisos que alcanza | Error mediano |
|---|---|---|
| Versión elegida (motor y caja), si junta 5 | — | 7,6 % |
| Mismo modelo y año | 67,3 % | 8,0 % |
| Años vecinos, a uno | +17,3 % | 9,8 % |
| Años vecinos, a dos | +4,0 % | 10,9 % |
| Años vecinos, a tres | +2,0 % | 11,5 % |
| (ni a tres años se juntan cinco) | 9,5 % sin número | — |

Medido tasando cada uno de 16.316 avisos limpios con todos los demás, con la función real y el
snapshot armado como lo arma el backend. El escalón entero queda a 10,1 % en los avisos donde antes
no había respuesta; la regresión por modelo del otro tasador, reimplementada, a 11,1 % en los mismos.

- Cada fila vecina se lleva al año pedido con `CAR_VALUATION_YEAR_STEP` (4,7 % por año, medido
  dentro de cada modelo con los km en la misma cuenta) y a los km pedidos contra SU kilometraje
  típico. Usar la caída anual cruda del informe contaría los km dos veces.
- Se promedian pesando por avisos y por cercanía (`n / (1 + años de diferencia)`).
- El rango se ensancha por `CAR_VALUATION_NEIGHBOUR_SPREAD` (1,8): promediar cuartiles de otros
  años lo deja angosto, y un año con un solo aviso no tiene cuartiles (sin ensanchar, 38 % de los
  avisos reales adentro, contra 46 % del año propio; con 1,8, 47 %).
- **Entran los años flacos** (`thinYears`, tercera tanda del 2026-11-30). La primera versión del
  escalón usaba sólo los años vecinos con cinco avisos, que era lo único que traía el snapshot, y
  contestaba el 83 %. Lo que quedaba afuera no era falta de avisos sino la regla: un modelo con
  doce avisos repartidos en ocho años no tiene ninguna fila de cinco (8,8 % de los avisos vigentes).
  `buildMarketSnapshots` publica ahora esos años aparte —NO en `years`, que todo el sitio lee como
  «años con muestra»— y `neighbourPool` los suma: ventana más chica que junte cinco avisos en
  total. Los del propio año pedido, aunque sean dos, entran con el peso más alto. Alcance 91 %,
  igual que la regresión del otro tasador, y menos error que con filas solas (9,8 / 10,9 / 11,5 %
  contra 10,5 / 12,1 / 13,1 %).
- Un snapshot anterior al cambio no trae `thinYears`: el tasador se comporta como la primera
  versión hasta la corrida siguiente de `currency-autos` (cada hora).
- La página marca en el selector los años que se calculan así, dice qué años usó y publica el
  margen del escalón (`CAR_VALUATION_MEASURED_ERROR`).

### El veredicto mira los kilómetros

Hasta el 2026-11-30 la etiqueta de «¿Vale lo que piden?» comparaba contra la mediana del año, sin
los km, aunque el párrafo de abajo ya mostraba el precio esperable para esos km. `kmAwarePosition`
(en `carInsight.ts`) hace que la etiqueta use ese mismo número cuando hay con qué
(`position.verdictBasis: 'km'`), en la ficha de cada aviso y en el tasador. No lo hace si la
posición es de una versión y la corrección por km sólo existe para el año entero. Medido: en los
1.836 avisos a más de 50.000 km del kilometraje típico de su año, la mediana cruda erra 13 % y la
corregida 10 %.

La validación de la URL es una sola función (`normalizeCarAppraisalQuery`) para la página y el
endpoint: lo que la página acepta, el análisis lo recibe.

## El tasador de motos

No es el de autos con otra colección. De autos hay ~19.000 avisos y la cohorte modelo + año existe;
de motos hay ~1.200, repartidos en cientos de nombres de modelo. Medido el 2026-11-30 sobre 1.185
avisos limpios, tasando cada aviso con todos los demás (dejando uno afuera) y comparando con lo
que pide:

| Método | Avisos que alcanza | Error mediano |
|---|---|---|
| Mismo modelo, año ±1, mediana cruda | 3 % | 9 % |
| Mismo modelo, llevado al año y los km pedidos | 18 % | 12 % |
| Misma marca y cilindrada ±10 % (donde el modelo no alcanza) | 54 % más | 16 % → 15 % |
| Misma cilindrada y tipo, cualquier marca | 32 % | **28 %** |

La segunda cifra del escalón de marca es la de después de pesar los años cercanos (ver abajo).

De ahí la escalera de `app/utils/motoValuation.ts`: **modelo → marca + cilindrada → nada**. El
último escalón no existe: una 125 cc de una marca no cuesta lo que la de otra. El resultado dice
siempre en cuál cayó, y la página publica el margen medido al lado del método (lo calcula
`motoValuationAccuracy` sobre el catálogo del día, no es una cifra fija).

- **Coeficientes medidos, no de manual.** `motoValuationCoefficients` ajusta a la vez cuánto pesa
  un año y cuánto 10.000 km, DENTRO de cada modelo (se le resta a cada aviso la media de su modelo)
  y con todos los modelos juntos. El 30/11: −2,2 % por año y −3,4 % cada 10.000 km. Con menos de
  120 avisos con km creíbles usa ese respaldo fechado. La corrección por km se topea en 25 %.
- **Los comparables de años cercanos pesan más** (segunda tanda del 2026-11-30). Cuando hay que
  abrir la ventana a «todos los años», un nombre de modelo junta generaciones y la caída anual
  medida (2 %) no alcanza para llevar una moto de 2026 a 2014: una Yamaha FZ 2014 salía en US$ 2.759
  con dos avisos reales de 2014 a 1.750 y 2.100. `motoWeightedQuantile` pesa cada comparable con
  `1 / (1 + años de diferencia)`; con pesos iguales da exactamente el cuantil de siempre. El error
  del escalón de marca y cilindrada con todos los años bajó de 18,9 % a 15,3 %.
- **El veredicto mira el rango, no la mediana**: dentro de la mitad central es «dentro del rango»;
  «muy» por debajo o por encima es recién a más de 15 % del borde. Con un error mediano de 12-16 %,
  decir «5 % cara» sería afirmar más de lo que el dato sostiene.
- **Avisos limpios**: sin riesgo declarado, sin marcas, moneda leída y no deducida. La proyección de
  `server/utils/motoValuation.ts` tiene que traer esos campos; un test lo vigila (una proyección sin
  el campo de una guarda la deja muerta con todo en verde).
- **Por qué se lee el catálogo entero.** El segundo escalón y los coeficientes cruzan modelos, así
  que no hay consulta por modelo que alcance. Son unas decenas de KB: `loadMotoValuationData` los
  guarda 15 minutos en memoria del proceso, comparte las lecturas simultáneas y sirve la copia
  vencida si la base no contesta.
- `GET /api/motos/tasar-opciones` da las marcas; con `?marca=`, los modelos de esa marca con su
  cilindrada mediana. Todos juntos pesaban 200 KB en el HTML.

## Cuánto cuesta tenerlo

`app/utils/vehicleCosts.ts` + `<VehiclesCostBreakdown>`. No es un modelo de costos nuevo: pone en
una forma común (una lista de renglones) dos que ya existían, y deja que la persona mueva sus
kilómetros, su consumo y lo que paga de seguro voluntario o cochera sin volver al servidor.

- **Auto**: `carOwnershipCosts`, la función del asesor de compra, el comparador y la ficha. El
  navegador la ESCALA a otros km (el combustible es proporcional; del mantenimiento, sólo la parte
  variable); `vehicleCosts.test.ts` prueba que escalar da lo mismo que volver a correrla.
- **Moto**: las cifras fechadas de `transportAssumptions.ts` (SOA, mantenimiento, consumo). La
  pérdida de valor sale de los coeficientes del tasador: un año más Y los km del año.
- **Un renglón sin número no vale cero**: lleva `annualUyu: null`, se muestra con su motivo y el
  total dice qué le falta. El caso real es la patente de casi todas las motos usadas.
- El seguro voluntario y la cochera no se estiman: no hay tarifa publicada. La persona los escribe.

## La calculadora de patente

`app/utils/patenteCalculator.ts`. Las cifras NO se repiten ahí: viven en
`carAdvisorFigures.ts#PATENTE_2026`, leídas del PDF del Texto Ordenado, y un test coteja que la
calculadora y `estimatePatenteUyu` (el asesor) den el mismo número.

Lo que una cuenta rápida se saltea, y que cambia el resultado:

1. El «sin IVA» es sólo para los 0 km y los eléctricos (arts. 2.1 y 7). Un usado a nafta o gasoil
   paga 4,5 % del valor de mercado **entero**.
2. Los dólares se pasan a pesos con el dólar del art. 8 ($ 41,826 para 2026), no con el de hoy.
3. Hay un piso (ningún modelo 1992 o posterior paga menos que la banda 1986-1991) y los modelos
   anteriores pagan un monto fijo por tramo de año.

**Dos entradas, y la página dice cuál se usó.** «Sé el valor» aplica la fórmula a lo que la persona
escribe: exacta. «Estimarlo» usa la mediana de lo que se pide hoy por ese modelo y año: una
estimación, rotulada, porque el aforo de cada vehículo sólo se ve con la matrícula.

**Patente 2027** (`PATENTE_2027`): el Congreso de Intendentes la resolvió el 15/11/2026. Combustión:
se mantiene el valor de 2026, sin ajustes. Eléctricos 0 km: 3 % si el valor sin IVA es menor a
US$ 19.000, 4 % hasta US$ 25.000, 5 % por encima. Al 30/11/2026 NO estaban publicados el texto
ordenado de 2027, el dólar del ejercicio, el calendario ni qué pasa con los eléctricos usados; la
página lo dice. **Cuando salga el texto ordenado 2027** (el de 2026 se publicó el 23/12/2025) hay
que revisar: el dólar, los bordes de las franjas, el calendario de vencimientos, los eléctricos
usados y `PATENTE_2027_STATUS` en `trafficFines.ts`.

**Motos**: sólo tienen alícuota desde 500 cc, y sólo las 0 km o las usadas empadronadas en los dos
últimos años. Para las demás `calculatePatente` devuelve `null` con el motivo: no se inventa un
porcentaje. La tabla de fictos de Montevideo (TOTID art. 410.10) se muestra con su año (2024) como
referencia y no entra en ningún cálculo: la Intendencia no publica la actualizada.

## Verificar en desarrollo

El `app/.env` local apunta a una Mongo vacía. **No apuntes `nuxt dev` a la base del servidor**: el
servidor de desarrollo corre las tareas programadas de Nitro (`alerts:check` cada 10 minutos, entre
otras), que mandarían avisos reales. Lo que se hizo: un túnel de sólo lectura, copiar las
colecciones de autos y motos a una base local aislada (`cu-tasador-test`) y levantar `nuxt dev`
contra esa.

### Por qué queda un 9 % sin respuesta (revisado el 2026-11-30)

No es el lector. De Mercado Libre entran 16.283 avisos de los 16.825 que informa, sin páginas
falladas, y aflojar los filtros del snapshot (precios en pesos, sin km) suma menos de un punto.
Sobre los 19.142 avisos vigentes, lo que no se puede tasar es: modelos con menos de cinco avisos en
total (982 avisos en 541 modelos; sólo 103 parecen el mismo modelo partido en dos nombres, como
«S10 2.8td Wt Mt 4wd» o «Gol G3»), y modelos donde ni a tres años se juntan cinco. Ahí abstenerse
es lo correcto.

## La patente estimada queda corta

Lo que se aprendió comparando (casos y fuentes en `TASADOR_COMPARATIVA.md`): el SUCIVE cobra el
4,5 % sobre el valor ENTERO —la fórmula de `PATENTE_2026` es la correcta—, pero su valor imponible
sale de una tabla de setiembre del año anterior y queda por encima de lo que se pide hoy: entre
14 % y 17 % en los dos casos confirmados con avisos de la misma versión. El modo «Estimarlo» de la
calculadora lo avisa con esos números (`valuationAforoGap`) y llama piso al resultado. No aplica
un porcentaje de corrección: dos casos no alcanzan para fijarlo.

## Lo que quedó afuera

- Seguro voluntario estimado (terceros, total): no hay tarifa publicada que citar.
- Patente de motos de menos de 500 cc: no hay fórmula nacional.
- Tasar celulares, computadoras o bicicletas con el mismo formulario: esos directorios ya publican
  bandas por modelo; el escalón de «te lo ofrecen a tanto» sería otra página.
- Herramientas del MCP (`mcp/`) para tasar desde el asistente.
- Una página por modelo y año, como tiene el otro tasador: hoy hay que llenar el formulario.
