# Rentabilidad de comprar para alquilar (`/venta-viviendas-uruguay`)

Cada vivienda en venta del directorio lleva, cuando hay con qué compararla, **cuánto se pide por
alquilar las parecidas** y la rentabilidad bruta que eso da sobre el precio pedido. Lo hay de dos
maneras que nunca se suman: **todo el año** (alquiler mensual) y **temporada de verano** (un enero).
La ficha suma el calculador con los costos; el directorio, el selector «Rentabilidad por alquiler»
(todo el año o temporada, con su piso y sus órdenes por porcentaje y por dólares) y la tabla por zona.

## Piezas

| pieza | qué hace |
|---|---|
| `sync_seasonal_rentals.ts` → `classes/propertyyield/seasonalSource.ts` | pm2 `currency-seasonal-rentals`, martes 00:37 UTC. Lee los avisos de **alquiler temporal** de InfoCasas (`/alquiler-temporal/{apartamentos,casas}/<departamento>?order=3`), por turnos entre las diez listas (5 departamentos × 2 tipos), del más nuevo al más viejo. Escribe la privada `seasonalrentallistings` y `seasonalrentalmetas` |
| `classes/propertyyield/estimate.ts` | puro: arma las cohortes, estima cada fila (`rentabilityOf`) y el documento por zona (`snapshot`) con la réplica del informe de InfoCasas (`validationRows`) |
| `sync_property_opportunities.ts` | en la publicación del catálogo (`publishSaleCatalog(..., enrich)`), diaria y horaria, escribe `rentability` en cada fila de `propertysalecatalog` y guarda `propertyyieldsnapshots` (`key: "uy"`). Si la estimación falla, el catálogo se publica igual, sin estimación |
| `app/utils/propertyRentability.ts` | proyección pública campo por campo (`publicRentability`, `publicYieldSnapshot`) y la cuenta del calculador (`annualReturn`, `seasonReturn`) |
| `components/property-sales/Rentability.vue` | el calculador de la ficha («¿Conviene comprarla para alquilar?») |
| `components/property-sales/YieldZones.vue` | la sección plegable «Rentabilidad por zona» del directorio (`#rentabilidad`), pedida por el navegador a `/api/property-sales/rentabilidad` al abrirla: el HTML medido del directorio no cambia |
| `components/property-sales/RentLens.vue` | el selector «Rentabilidad por alquiler» del directorio: sin calcular, todo el año o temporada, y el piso de ese alquiler. Ver «En el directorio» |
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

**La rentabilidad neta no está en la lista a propósito.** Con los supuestos por defecto del
calculador es una transformación monótona de la bruta —ordenaría igual— y mostrarla como dato del
aviso haría pasar por medido lo que son supuestos (meses vacía, arreglos, IRPF). Queda en la ficha,
donde el lector los cambia.

Todo esto es del app: el job no cambia y `rentability` es el mismo objeto. Las búsquedas con el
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
- **Alquiler anual**: la mediana; con superficie, ajustada por el precio por m² de la cohorte, siempre
  dentro de q25–q75. Avisos vistos en los últimos 30 días; temporada, 45.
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
- Tests: `tests/propertyyield/`, `app/tests/unit/propertyRentability.test.ts`,
  `app/tests/unit/propertySaleRentLens.test.ts` (parámetros, órdenes, enlaces viejos, textos).
- El selector en el navegador: `app/tests/e2e/property-sales.spec.ts` («rentabilidad por alquiler»),
  a 320, 390 y 1440 px. Con capturas en los dos temas, sin levantar nada en local:
  `gh workflow run e2e.yml --ref <rama> -f spec=tests/e2e/property-sales.spec.ts -f shots=true`
  (artefacto `playwright-report`, carpeta `sale-rent/`).
