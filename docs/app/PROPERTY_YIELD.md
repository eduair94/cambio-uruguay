# Rentabilidad de comprar para alquilar (`/venta-viviendas-uruguay`)

Cada vivienda en venta del directorio lleva, cuando hay con qué compararla, **cuánto se pide por
alquilar las parecidas**, entre qué valores, y la rentabilidad que eso da sobre el precio pedido. Lo hay de dos
maneras que nunca se suman: **todo el año** (alquiler mensual) y **temporada de verano** (un enero).
Las que dejan más que lo usual en su zona están juntas en `/oportunidades-compra-para-alquilar-uruguay`.
La ficha suma el calculador con los costos; el directorio, el selector «Rentabilidad por alquiler»
(todo el año o temporada, con su piso y sus órdenes por porcentaje y por dólares) y la tabla por zona.

## Piezas

| pieza | qué hace |
|---|---|
| `sync_seasonal_rentals.ts` → `classes/propertyyield/seasonalSource.ts` | pm2 `currency-seasonal-rentals`, martes 00:37 UTC. Lee los avisos de **alquiler temporal** de InfoCasas (`/alquiler-temporal/{apartamentos,casas}/<departamento>?order=3`), por turnos entre las diez listas (5 departamentos × 2 tipos), del más nuevo al más viejo. Escribe la privada `seasonalrentallistings` y `seasonalrentalmetas` |
| `classes/propertyyield/estimate.ts` | puro: arma las cohortes, estima cada fila (`rentabilityOf`) y el documento por zona (`snapshot`) con la réplica del informe de InfoCasas (`validationRows`) |
| `classes/propertyyield/askingModel.ts` | puro: el estimador (27/12/2026). Cuánto pediría una vivienda según los avisos más parecidos, corregidos por lo que cambia, con su rango y su error medido. Lo usan el alquiler y el precio de venta |
| `classes/propertyyield/deals.ts`, `net.ts`, `advertText.ts` | puros: qué vivienda es una oportunidad para alquilar, la cuenta neta y lo que dice el aviso (cuánto paga el inquilino, si hay obra) |
| `classes/propertyyield/presale.ts`, `classes/propertysales/presaleText.ts` | puros: una vivienda en pozo contra una terminada parecida, y la entrega y los gastos de ocupación que dice el aviso. Ver «Viviendas en pozo» |
| `sync_property_opportunities.ts` | en la publicación del catálogo (`publishSaleCatalog(..., enrich)`), diaria y horaria, escribe `rentability` en cada fila de `propertysalecatalog` y guarda `propertyyieldsnapshots` (`key: "uy"`). Si la estimación falla, el catálogo se publica igual, sin estimación |
| `app/utils/propertyRentability.ts` | proyección pública campo por campo (`publicRentability`, `publicYieldSnapshot`) y la cuenta del calculador (`annualReturn`, `seasonReturn`) |
| `components/property-sales/Rentability.vue` | el calculador de la ficha («¿Conviene comprarla para alquilar?») |
| `components/property-sales/YieldZones.vue` | la sección plegable «Rentabilidad por zona» del directorio (`#rentabilidad`), pedida por el navegador a `/api/property-sales/rentabilidad` al abrirla: el HTML medido del directorio no cambia |
| `components/property-sales/RentLens.vue` | el selector «Rentabilidad por alquiler» del directorio: sin calcular, todo el año o temporada, y el piso de ese alquiler. Ver «En el directorio» |
| `components/property-sales/RentDealsMethod.vue`, `utils/rentDealsFaq.ts`, `utils/rentalDealText.ts` | lo que explica la página de oportunidades y los textos de una oportunidad (tarjeta, vista rápida, ficha) |
| `app/server/utils/rentComparables.ts` | los avisos de alquiler detrás de la estimación que siguen publicados, para la ficha (hasta 6, por su clave) |
| parámetro `rentDeal=1` y orden `rent_deal` | sobre `rentability.deal.score`. Ver «Oportunidades para alquilar» |
| parámetros `rent`, `minYield` y órdenes `yield_desc` / `rent_desc` / `season_desc` / `january_desc` | sobre `rentability.annual.{grossPct,rentUsd}` y `rentability.season.{januaryPct,januaryUsd}` (`RENT_FIELDS` en `app/utils/propertySalesQuery.ts`); los dos porcentajes tienen índice |
| `app/utils/propertySaleRentText.ts` | los textos de una estimación, escritos una vez para la tarjeta, la vista rápida y la comparación de guardados |

## En el directorio

El lector elige **con qué alquiler** quiere leer la rentabilidad, arriba de los resultados
(`rent=annual` o `rent=season` en la URL; sin el parámetro está apagada, que es como arranca):

- **Apagada** no filtra ni agrega nada: la tarjeta lleva, como antes, un renglón gris con los
  porcentajes que tenga (bruto al año, un enero).
- **Encendida** deja sólo los avisos que tienen esa estimación (los demás no tendrían nada que
  mostrar ni lugar en el orden), y cada tarjeta lleva un bloque con el porcentaje bruto, los dólares
  (por mes, o por un enero), en cuántos años o eneros de alquiler se paga el precio y con cuántos
  avisos de qué zona se estimó. «Precio bajo para la zona» y «Precio alto para la zona»
  (`pricePosition`) aparecen sólo acá, porque lo que matizan es la rentabilidad.
- **El piso** (`minYield`) vive al lado del selector y vale para el alquiler elegido: 4–8 % al año,
  2–6 % en un enero. Cambiar de alquiler lo suelta: un 6 % al año no es un 6 % en un enero.
- **Los órdenes** que ofrece el selector de «Ordenar» son los de ese alquiler: por porcentaje
  (`yield_desc`, `season_desc`) y por dólares (`rent_desc`, `january_desc`), con nombres cortos
  («Mayor rentabilidad (%)», «Mayor alquiler (US$)») porque el selector ya dice el alquiler. Entre avisos con el mismo
  alquiler estimado (los de una misma cohorte), por dólares va primero el que pide menos. Al encender
  el selector desde el orden por defecto se ordena por porcentaje; al pasar de un alquiler al otro se
  conserva la clase de orden (porcentaje o dólares); al apagarlo vuelve «más recientes». Apagado,
  «Ordenar» ofrece los dos por porcentaje, uno de cada alquiler, y elegir uno lo enciende.
- **Los enlaces de antes siguen andando**: `sort=yield_desc`, `sort=season_desc` o `minYield=6` sin
  `rent` encienden el alquiler que corresponde (`normalizePropertySalesQuery`), y con ellos las alertas
  de búsqueda guardadas.
- La vista rápida y la comparación de guardados dicen **los dos** alquileres de cada aviso («Sin
  estimación» en la comparación cuando falta), esté el selector encendido o no.

**La rentabilidad neta** aparece en la lista sólo con las oportunidades para alquilar, donde ordena y va
con sus supuestos escritos. En el resto de la lista las cifras son brutas: ahí no hay supuestos.

Las búsquedas con el
selector encendido son variantes con filtros, `noindex, follow` como las demás.

**Qué se mide** (desde el 7/12/2026, `app/utils/directoryFilterTracking.ts`): el evento GA4
`directory_filter` de ventas lleva además `filter_value` cuando el filtro es `rent` (`annual`,
`season`) o `minYield` (un piso del menú), y `directory_sort` lleva el orden elegido (`sort`). Las
listas son `PROPERTY_SALES_TRACKED_VALUES` y `PROPERTY_SALES_TRACKED_SORTS`: un valor fuera de ellas
—un piso escrito a mano en la URL— viaja sin valor. Un orden que cambió porque cambió el alquiler no
cuenta como elegido. Para leerlos en GA4 hacen falta las dimensiones de evento `directory`, `filter`,
`filter_value` y `sort` (ver `docs/analytics/ENGAGEMENT_MEASUREMENT.md`).

## El dato de temporada

Cada aviso temporal de InfoCasas trae en `__NEXT_DATA__` un arreglo `seasons`: el precio que el dueño
pone para cada período con nombre (`enero`, `pqenero`/`sqenero`, `reveillon`, `febrero`, `carnaval`…),
con fechas y moneda. Es lo mismo que usó el informe de InfoCasas que publicó El Observador, y por eso
se puede comparar. Reglas (`readSeasons`):

- sólo dólares; un período cobrado por día nunca se multiplica a un mes;
- menos de US$ 40 por día es un relleno (US$ 1) o un precio por noche;
- un período que terminó hace más de 330 días es un verano viejo; si una clave se repite, gana la más nueva;
- un período más barato por día que la mitad del enero del mismo aviso es un error de tipeo (medido el
  6/12/2026: un chalet con enero a US$ 24.800 y Réveillon a «US$ 800»);
- enero = el precio de «Enero» o, si no hay, la suma de las dos quincenas. Una quincena sola no es un enero.

`robots.txt` prohíbe `/alquiler-temporal/*-y-*`: por eso no hay filtros combinados ni Treinta y Tres.
Desde el VPS cada página tarda ~8 s (750 KB, con el freno por host de `classes/rentals/net.ts`): tope
de 1.500 páginas y 150 minutos. La primera lectura (6/12/2026) terminó sola en 661 páginas, con 5.303
avisos con precio de este verano. Una lista corta tras 3 páginas sin avisos nuevos o 4 sin precio
vigente. Una lectura vacía, con más de 20 % de páginas fallidas o con menos del 40 % de la anterior
no se guarda.

## La estimación

- **Cohorte fija antes de mirar precios**: mismo departamento, zona, tipo y dormitorios (5 = 5 o más).
  La zona es el barrio; si no hay, la localidad; el departamento sólo en los que no son diversos (nunca
  Montevideo, Maldonado, Canelones, Rocha ni Colonia). Temporada: barrio o localidad, nunca el departamento.
- **Mínimos**: año, 6 avisos de 3 anunciantes en el barrio (8 en la localidad, 10 en el departamento);
  temporada, 5 avisos de 2 anunciantes (8 en la localidad). Un aviso sin anunciante con nombre cuenta
  como su propio anunciante. Un mismo inmueble en tres portales es una observación (`propertyKey`).
- **Banda**: fuera de q25/3 … q75×3 de la propia cohorte es un error (pesos por dólares, un día por un mes).
- **Alquiler anual**: `askingModel.ts`, abajo. Las cohortes de estos puntos siguen valiendo para la
  tabla por zona, la validación y la temporada. Avisos vistos en los últimos 30 días; temporada, 45.
- **El plazo que dice el aviso** (`rentalTerm`). Un aviso que nombra la temporada (temporal, quincena,
  enero, verano, Réveillon, por día…) nunca entra al alquiler anual. **En una zona con mercado de verano**
  (≥ 5 avisos temporales frescos en ese barrio o localidad) sólo entran los avisos que dicen anual,
  invernal, largo plazo o una garantía de contrato largo (ANDA, CGN, Porto Seguro, SURA). Medido el
  6/12/2026 en apartamentos de 2 dormitorios de Punta del Este: los avisos que nombran la temporada
  piden 2 a 3 veces más que los que dicen anual, y los que no dicen nada mezclan los dos (en la costa, un
  «alquiler» publicado en diciembre suele ser un mes de verano). Sin la regla, un apartamento de 2 dormitorios en
  Playa Brava daba 14,5 % bruto (US$ 4.000 por mes); con ella, 7,2 % (US$ 1.980). «Disfrutar todo el año», «seguridad permanente» y «jardín de invierno»
  quedan afuera a propósito: son textos del edificio y marcaban avisos de verano de lujo. La fila
  anual de esas zonas lleva `summerMarket: true`, y el calculador arranca con 2 meses vacía y lo explica.
- **Fuera de banda no se publica**: año, 1–12 % bruto; un enero, 0,5–10 % del precio. Fuera de eso la
  cohorte no describe al aviso. Hasta el 6/12/2026 la banda era 1–20 % y el orden «más rentable» ponía
  primero una casona de 349 m² comparada con apartamentos, un apartamento de 50 m² rotulado en otro
  barrio y una vivienda para reciclar; las medianas por zona van de 2,5 a 12 % y la validación no cambia.
- **No se estima** una vivienda para reciclar ni un proyecto: el alquiler de una terminada no la describe.
- **Posición del precio**: por encima del p90 o por debajo del p10 de las ventas limpias de la misma
  cohorte (sin proyecto, ocupada ni para reciclar, n ≥ 8). El alquiler típico subestima una casa de lujo
  y sobreestima una que necesita obra: la ficha lo avisa.
- No se proyecta valorización ni suba del alquiler.

### El alquiler anual, vivienda por vivienda

Hasta el 27/12/2026 era la mediana de la cohorte (zona, tipo y dormitorios) movida por el m², y el rango
publicado, q25–q75. Desde entonces, en cada corrida:

1. **Cuánto vale cada característica adentro de una zona** (superficie, dormitorios, baños, cochera,
   muebles, a estrenar): regresión sobre el logaritmo de lo que se pide, por tipo y región, con cada zona
   medida contra su propio promedio.
2. **Los 40 avisos más parecidos** de la zona y de las cuadras cercanas (1 km), cada uno corregido por
   esas diferencias y pesado por parecido y distancia. La estimación es su medio ponderado.
3. **El rango** no es la dispersión de los parecidos: se calibra con avisos cuyo alquiler se conoce, para
   que contenga 8 de cada 10. `errorPct` es el error mediano de los avisos con una dispersión parecida.

Medido el 27/12/2026 con 67.224 avisos de alquiler y 22.707 de venta. Cada aviso se estimó sin mirarlo a
él ni a sus copias en otros portales:

| | antes | ahora |
|---|---|---|
| Error mediano | 15,0 % | 12,3 % |
| A menos de 20 % de lo que pide | 61,1 % | 69,0 % |
| El 25 % peor se equivoca por más de | 29,2 % | 23,7 % |
| El 10 % peor se equivoca por más de | 48,9 % | 40,1 % |
| Avisos que se pueden estimar | 89,5 % | 96,7 % |
| Avisos dentro del rango publicado | 51,6 % | 80,5 % |

Sin los otros avisos de la misma inmobiliaria el error es 12,4 %: no copia a la agencia. Por lugar y tipo
va de 11 % (apartamentos de Montevideo) a 21 % (casas del interior); cada corrida lo vuelve a medir sobre
hasta 4.000 avisos y lo publica (`propertyyieldsnapshots.accuracy`), y la página y la tabla por zona lo
muestran.

**Contra lo que se paga.** 684 avisos de venta con inquilino dicen cuánto paga. Contra ese dato el error
mediano es 13,5 % (antes 15,2 %). Con el lector que usa el job quedan unos 560, con 14,1 % de error y
estimaciones 9 % por encima: lo que se pide hoy es más que un contrato ya firmado. Está dicho en la página.

**Se probó y quedó afuera**: árboles con refuerzo de gradiente (12,26 %, la misma cifra con un modelo que
no se puede explicar) y sumar los gastos comunes al alquiler antes de comparar (empeora).

**Tiempo**: 85 s para las 22.707 ventas en una PC cargada, más 14 s de lectura y ajuste. Corre en el job,
nunca en un pedido.

## Oportunidades para alquilar

`/oportunidades-compra-para-alquilar-uruguay` es el directorio con `rentDeal=1` puesto (una página de
búsqueda, `docs/app/PAGINAS_DE_BUSQUEDA.md`, que además está en el menú y en todos los idiomas). El mismo
filtro está en el directorio («Oportunidades para alquilar»; en el teléfono, dentro de «Filtros») y el
orden es «Mejor para alquilar».

**La regla** (`deals.ts`): con un alquiler cauto, deja más por año que lo usual en su zona, después de
gastos.

- **Alquiler cauto**: el que paga hoy el inquilino si el aviso lo dice y no supera el rango; si no, el más
  bajo del rango.
- **Neto** (`net.ts`): los supuestos con los que abre el calculador —8 % de gastos de compra, 1 mes vacía
  (2 en zona de temporada) con sus gastos comunes, 0,5 % en arreglos, 10,5 % de IRPF—. La igualdad con la
  ficha la vigila `app/tests/unit/propertyNetYieldParity.test.ts`. **Contribución y Primaria no están**:
  dependen del valor catastral, que ningún aviso publica. No se inventa un promedio; la página lo dice.
- **Lo usual**: la mediana neta del tipo en el barrio (8 avisos o más) o en el departamento (20 o más).
- **Quedan afuera** (`DEAL_POLICY`): menos de 10 parecidos o poco parecidos, un rango muy ancho, una
  superficie lejos de la de los parecidos, obra pendiente, proyecto, ocupada sin decir cuánto paga, otro
  barrio en el título, gastos comunes imposibles, un aviso de hace más de 10 días, un precio más de 45 %
  por debajo de las parecidas en venta, la segunda copia del mismo aviso.
- **Advertencias**, no exclusiones: precio 25 % o más por debajo, con inquilino, «a actualizar», gastos
  comunes altos o sin decir, zona de temporada, gastos de compra aparte, distribución especial.

Con el rendimiento bruto en vez del neto, la primera versión ponía arriba apartamentos de Punta del Este
al borde de la banda. En la corrida de prueba del 27/12/2026 quedaron 594 de 16.721 viviendas con
estimación. **No se midió** el error del precio de venta estimado, que sólo decide las exclusiones por
precio y la frase «pide N % menos que las parecidas».

## Viviendas en pozo

`/apartamentos-en-pozo-uruguay` es el directorio con `presale=1` y `type=apartamento` puestos. El mismo filtro
está en el directorio («En pozo o en construcción») y tiene tres órdenes: `presale_gap` (contra una
terminada), `presale_net` (neto con la espera) y `presale_soon` (se entrega antes). En
los dos primeros, los que piden 25 % menos o todavía menos van al final. Se excluye con
`rentDeal`, `rent` y `minYield`, que miden viviendas terminadas.

**Qué cuenta como pozo**: el riesgo `project` del análisis de oportunidades. Desde el 31/12/2026 suma los
avisos que dicen «en pozo», «en construcción» o una entrega futura en el texto (`soldBeforeBuilt`): 356
avisos que antes contaban como viviendas terminadas y entraban en los comparables (30 leídos al azar, 30
correctos). Una fecha después de «hasta», «alquilado» o «renta» no es una entrega, ni un año suelto que puede ser el
número de una calle. Queda afuera del pozo el aviso que dice «entrega inmediata» o que sólo da una fecha ya pasada
(`saysFinished`, 92).

**La cuenta** (`PRESALE_POLICY`), en `propertysalecatalog.presale`:

- **Precio con gastos**: el precio más los gastos de ocupación que dice el aviso. Si no los dice, 4 %, la
  mediana de los que sí; la página lo aclara (`costPct: null`).
- **Contra una terminada**: lo que pide hoy una terminada parecida según `askingModel.ts`, a estrenar. Nunca
  entra otra en pozo entre las parecidas. Más de 45 % de diferencia no se publica: es un error
  del aviso, y la ficha lo dice (`outOfScale`).
- **Alquiler**: el que pediría hoy si estuviera terminada, con la cuenta neta de `net.ts`. `decadePct` reparte
  ese neto en los diez años que empiezan hoy, con los meses hasta la entrega sin renta.
- **No se supone** que el precio o el alquiler suban, ni se descuenta la exoneración de vivienda promovida.
- Sin fecha de entrega o sin superficie no hay comparación: el aviso queda en la lista, sin cifra, al final.

Medido sobre producción el 30/12/2026: 22.127 avisos en venta, 3.127 en pozo, 2.335 con fecha de entrega,
unos 2.000 comparados con una terminada y 2.044 con alquiler. La diferencia mediana es −1 % (p5 −23 %, p95
+28 %), con un error típico de 15,4 % en el precio. La cuenta suma unos 4 s a la corrida. La espera, en
la mediana, **no viene con descuento**: es lo que dice la página, con la diferencia por barrio (`presale` en
`propertyyieldsnapshots`).

En el app: `utils/presale.ts` (proyección pública, meses y textos), `utils/presaleFaq.ts` (la explicación, con
sus límites atados a la política por `tests/unit/presale.test.ts`), `PresaleMethod.vue` (debajo de la lista)
y `Presale.vue` (el bloque de la ficha).

## El calculador

Por defecto: gastos de compra 8 % (ITP 2 % sobre el valor catastral, escribano 3 % + IVA, comisión
3 % + IVA: entre 7 y 10 %), 1 mes vacía por año, administración 0 %, reserva para arreglos 0,5 % del
valor por año (supuesto, no una tasa publicada). IRPF: retención del 10,5 % sobre lo cobrado como
definitiva, o 12 % sobre lo cobrado menos deducciones (Decreto 148/007: comisión de administración y
contribución/primaria; los arreglos no se deducen), o no pago. Año: el inquilino paga los gastos
comunes, el dueño sólo los meses vacía. Temporada: el dueño paga los gastos comunes los 12 meses y la
contribución se deduce a prorrata de los meses alquilados. Sin gastos comunes en el aviso, en un
apartamento de Maldonado se usa el 2 % del valor por año del informe de InfoCasas, rotulado como tal.

## Validación contra el informe de InfoCasas (El Observador, diciembre de 2026)

`snapshot.validation` repite las cuentas del informe con nuestros datos, ponderando cada zona por sus
avisos de venta. Primera corrida (6/12/2026, 22.198 viviendas en venta, 56.679 alquileres anuales,
2.736 temporales con enero):

| medida | informe | nuestra cifra |
|---|---|---|
| Punta del Este (Punta Ballena a José Ignacio): un enero sobre el valor | 4 % (≈25 eneros) | 3,86 % (≈26) |
| Apartamentos en La Barra | 5,1 % | 5,14 % |
| Casas en José Ignacio | 3,6 % | 3,9 % |
| Casas de 4 dormitorios en La Barra, Montoya, Manantiales y José Ignacio | 3 % | 3,12 % |
| Montevideo, apartamento todo el año (bruto) | 5,3 % | 5,08 % |

Cobertura de esa corrida: 17.592 viviendas en venta con alquiler anual estimado, 7.733 con enero.
Las dos fuentes miden precios pedidos sobre avisos de los mismos portales, así que coincidir prueba que
la cuenta está bien hecha, no que el alquiler firmado sea ése.

## Probar

- `npx ts-node --transpile-only sync_seasonal_rentals.ts --dry-run --pages=20 --report=/tmp/s.json`
  (el `.env` local escribe en producción: sin `--dry-run` guarda).
- `npx ts-node --transpile-only sync_property_opportunities.ts --analyze-only --dry-run --report=/tmp/o.json`:
  la clave `yield` del informe es el documento entero; la consola imprime entradas, cobertura y validación.
- Tests: `tests/propertyyield/`, `app/tests/unit/rentDeals.test.ts`, `app/tests/unit/propertyNetYieldParity.test.ts`, `app/tests/unit/propertyRentability.test.ts`,
  `app/tests/unit/propertySaleRentLens.test.ts` (parámetros, órdenes, enlaces viejos, textos).
- El selector en el navegador: `app/tests/e2e/property-sales.spec.ts` («rentabilidad por alquiler»),
  a 320, 390 y 1440 px. Con capturas en los dos temas, sin levantar nada en local:
  `gh workflow run e2e.yml --ref <rama> -f spec=tests/e2e/property-sales.spec.ts -f shots=true`
  (artefacto `playwright-report`, carpeta `sale-rent/`).
