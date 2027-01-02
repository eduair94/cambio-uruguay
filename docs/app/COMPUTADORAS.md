# Computadoras usadas (`/computadoras-usadas-uruguay`) y precios de componentes (`/precios-componentes-pc-uruguay`)

Las computadoras y piezas usadas que se publican en Facebook Marketplace y Mercado Libre, cada una
con lo que se leyó de ella (procesador, placa de video, RAM, discos, fuente, mother) y lo que cuesta
**armarla hoy** pieza por pieza: el precio nuevo de cada pieza en Uruguay (Mercado Libre y diez
tiendas de informática) y el precio usado (las piezas sueltas del mismo directorio). Job:
`currency-computadoras` (diaria) y `currency-computadoras-hourly` (`sync_computadoras.ts --fast`).
Diseño: `docs/superpowers/specs/2026-11-23-computadoras-usadas-design.md`.

**Asistente con IA (3/12/2026):** el toolset `computadoras` del MCP (`mcp/src/computers/`,
`https://mcp.cambio-uruguay.com/mcp/computadoras`) lee `/api/computadoras*` y recomienda según el uso y el
presupuesto; `/asistente-ia` dibuja sus resultados como tarjetas y las páginas de la familia enlazan con
`AssistantCta`. Cambiar la forma de esas rutas rompe el MCP sin romper la página: `cd mcp && npm run smoke`.

## Fuentes (medido el 23/11/2026)

| fuente | qué aporta | cómo se lee |
|---|---|---|
| Facebook Marketplace | PCs, notebooks y muchas piezas sueltas usadas | `readMarketplaceSearches` (Chrome del perfil, candado compartido): 22 palabras + «pc gamer» y «notebook» partidas en 5 bandas de precio + la categoría `computers`, desde Montevideo, y desde el 19/12/2026 «notebook» y «pc gamer» desde 11 capitales del interior con radio de 40 km (`FB_INTERIOR_QUERIES`, `classes/facebook/anchors.ts`; ese día el 80 % de lo guardado era de Montevideo o Canelones). La horaria lee 6 palabras rotando, por más nuevas, desde Montevideo. |
| Ficha de Facebook | la descripción (las piezas, casi siempre en líneas rotuladas), `attribute_data` (estado, marca, sistema), la fecha de publicación | `readFacebookPageTexts` sobre `/marketplace/item/<id>/`, 60 por diaria y 40 por horaria a 6 s: primero los candidatos a oportunidad y las máquinas con precio dudoso, después las nunca leídas. Se relee a los 21 días; una que cargó a medias, a los 2. |
| Mercado Libre usados | PCs (MLU1649), notebooks (MLU1652), mini PC (MLU407379), iMac/all-in-one (MLU443594) y piezas usadas | puente `:9656`, `condition=used`, 20 por página, secuencial a 1,5 s. |
| Mercado Libre nuevos | la tabla de precios nuevos | las categorías de pieza (procesador MLU1693, placa MLU1658, RAM MLU1694/MLU3582, discos MLU1672, mother MLU1692, fuente MLU1695, gabinete MLU1696, notebooks MLU1652) + búsquedas puntuales de los procesadores y placas que usa el directorio y la tabla no tiene. |
| Tiendas | precio nuevo de las piezas | WooCommerce Store API con el adaptador de `classes/retail/`: Thot, Zonic, Digital World, Laaca, Lidertek, Aslan, PC Parts, Obsidian (Tecsys apagada el 23/12/2026: 403 a la IP del servidor). Todas en dólares; el adaptador lee la moneda dibujada y divide por `currency_minor_unit`. Desde el 23/12/2026 también Gamer.com.uy y TCOMPONENTES (`sources/catalogs.ts`), que publican su catálogo entero en una sola página o archivo. |

**Lo que no se puede leer:** la ficha de un usado de Mercado Libre (el puente sólo atiende fichas de
catálogo — `/product/<id>` contesta «listing ids are not supported» — y `articulo.mercadolibre.com.uy`
redirige al login), así que de ML va sólo el título.

**Otros lugares relevados** (23/11/2026): Gallito ya no tiene informática (sólo inmuebles); OLX y
DeRemate cerraron; Locanto y Evisos casi no tienen avisos; r/UruguayMarketplace trae unos cinco por
semana (candidato para una v2, por la API oficial o Arctic Shift). De veinte tiendas de componentes,
once quedaron afuera por plataforma (nopCommerce, Sublime, Nibiru, Wix, Fenicio con diez piezas).

## Lectura de especificaciones (`classes/computadoras/specs.ts`, `cpu.ts`, `gpu.ts`)

Precisión sobre recall, con todos los casos medidos en `tests/computadoras/`:

- **Tipo**: la categoría de ML manda; en Facebook, palabras del título (la descripción sólo si el
  título no dice nada). Se rechazan accesorios («Cargador Laptop Toshiba»), televisores, consolas,
  monitores (pulgadas + Hz sin palabras de PC) y avisos de muchos equipos («DESDE $20000», «lote»).
  «Portátil» no cuenta como notebook: «PC de torre … por una CONSOLA PORTÁTIL».
- **Procesador**: modelo exacto → identidad (`cpu:i5-12400f`) con generación, socket, tipo de RAM,
  si es de notebook y año aproximado de la SERIE. «i7» sin número es una familia y no se valúa como
  ningún i7. Generación de texto («10ma gen», «12agen16gb»), pero «2da» suelto es «segunda mano».
- **Placa de video**: «2070rtx», «Nvidia 4070ti», «1060 6gb» y «Amd 9070» (sólo números que no son
  también Ryzen). La VRAM pegada no es RAM si sigue «ram»/«ddr4», y más de 16 GB sólo en x90/7900.
  Una dedicada de notebook no tiene identidad: no se vende suelta.
- **RAM y discos**: se leen sobre el texto sin la placa (blanqueada con `#`, que ningún `\s*` cruza).
  «32gb 1tb ssd»: el ssd es del 1tb. Un terabyte se escribe con su unidad («Vega 11 … Ssd» no son
  11 TB) y «M2 2022» es el chip y el año. Los discos se leen en los dos órdenes (número→palabra y
  palabra→número) y gana la lectura con menos discos sin tipo.
- **Fallas declaradas** (no enciende, no da video, para repuesto, pantalla, teclado, batería,
  bloqueada, sin disco, sin cargador): del texto del vendedor, con «sin fallas» y «no tiene fallas»
  como negación.

### La pieza ajena y la placa sin su serie (25/12/2026)

`fb-1566490073215778` decía «Gráfica ASUS ROG STRIX 3070 TI / Rendimiento similar a RTX 5060 TI» y se
publicaba con la RTX 5060 Ti. Eran dos fallas juntas:

- **Una pieza nombrada no siempre es la del aviso** (`mentions.ts`, `withoutForeignParts`). Antes de leer
  procesador y placa se borran los modelos que siguen a una comparación («similar a», «a la par de», «mejor
  que», «superior a»), a lo que se tomaría en permuta («permuto por»), a lo que se podría sumar («se puede
  agregar una», «soporta hasta») y a lo que ya no está («tenía una»). La lista sigue («RTX 3070 / RTX 4060
  Ti») mientras sea la misma clase de pieza. Sólo afecta a procesador y placa: RAM, discos y tipo de aviso
  se leen del texto entero.
- **La placa sin «RTX»/«GTX»/«RX»** se acepta con un rótulo o una marca delante («Gráfica MSI 1070ti», «RTX
  ASUS 3050») y, en NVIDIA, con el sufijo «Ti»/«Super» como última lectura. No se acepta un «1080» suelto
  (una resolución), una lista «5070 / 5070 Ti / 5080» (un catálogo) ni «RTX 570» (puede ser GTX o RX).

También: la RX M («RX 5600M») es de notebook, «RTX 3050 M.2» no es una 3050M, y si el título nombra la placa
sin su memoria la completa la descripción cuando es el mismo modelo.

Medido sobre los 22.622 avisos guardados, lector viejo contra nuevo: 64 avisos pasan de «sin placa» a la suya,
28 placas que no eran del equipo y se van, 11 procesadores corregidos y ningún cambio de RAM.

### La memoria de la placa (28/12/2026)

La mitad de las máquinas con placa dedicada no mostraba su memoria. Un aviso decía «RTX EVGA 2060 6gb» y «potencial
de upgrade, ejemplo R7 5800x3d, rtx 3070»: la marca entre la serie y el número escondía la placa y la ficha tomaba la
del ejemplo. Tres reglas:

- La marca del ensamblador puede ir entre la serie y el número, y lo que se propone como mejora es ajeno.
- «6gb» seguido de «Ram: 32gb» en el renglón siguiente es de la placa.
- Si el aviso no la dice, `withFactoryVram` pone la única memoria con la que salió ese modelo (`vramInferred`; la
  ficha lo aclara) o, si hubo varias, la menor (`vramFloorGb`). Las de notebook tienen su propia tabla.

Medido sobre 7.126 avisos: máquinas con la memoria a la vista, de 733 a 1.146 de 1.510; 19 lecturas de placa
cambiaron y las 19 eran correcciones.

## Precios por pieza (`classes/computadoras/parts.ts`)

Identidades: `cpu:<modelo>`, `gpu:<modelo>[-<vram>gb]` + la base sin VRAM para los modelos que se
venden con dos memorias, `ram:<ddr>[-sodimm]:<gb>`, `storage:<nvme|ssd|hdd>:<tramo>`,
`motherboard:<chipset>` y `motherboard:socket-<socket>`, `psu:<tramo de watts>`, `case:basico`.

- **Nuevo**: mediana de las ofertas de ML y tiendas que leen EXACTAMENTE esa pieza, con ≥ 3 ofertas
  de ≥ 2 vendedores, una por vendedor y título. Si la lectura de piezas nuevas falla, se conserva la
  anterior.
- **Usado**: las piezas sueltas del directorio de los últimos 30 días, sin fallas, ≥ 3 avisos. Una
  pieza de Facebook a menos de $ 6.000 que la tarjeta dice en pesos no entra (puede ser en dólares).
- Fuera de [mediana/3, mediana×3] contra su propia identidad no es esa pieza.
- Historial diario de las dos medianas (120 días).

## Lo que cuesta armarla (`classes/computadoras/valuation.ts`)

PC de escritorio: procesador, placa (si es dedicada, o «no declarada» si el procesador no tiene
gráficos), RAM, cada disco, mother, fuente y gabinete. Mother (por socket), fuente (por la placa) y
gabinete casi nunca se declaran: van **supuestos**, al cuartil bajo de las nuevas, y la página lo dice.

- `newTotalUsd` y `usedTotalUsd` sólo si TODAS las piezas tienen precio; si no, el parcial y lo que
  falta. Una pieza supuesta sin precio usado entra al total usado al nuevo más barato
  (`usedFromNew`); una declarada sin precio usado deja el total usado sin calcular.
- Veredicto (`muy-por-debajo` < 60 %, `por-debajo` < 90 %, `parejo` hasta 110 %, `por-encima`)
  **sólo contra usados**: el total de sus piezas usadas o, sin ese total, la mediana de las PCs
  iguales del directorio (`reference: "comparables"`, ≥ 4 avisos con el mismo procesador y la misma
  placa, o «sin placa dedicada declarada»). Contra el total NUEVO se publica el porcentaje y no un
  veredicto: medido en la primera corrida, 20 de los 27 «muy por debajo» eran piezas usadas
  comparadas contra la misma nueva, que es lo normal de un usado. Una cohorte de sólo procesador
  mezclaba una PC de oficina con una gamer y no se usa. Nunca con moneda deducida ni con una falla.
- Notebooks, all-in-one y mini PC no se arman: comparables (mismo procesador exacto y RAM, o familia
  + generación + RAM; nunca una familia sin generación) con ≥ 4 avisos, y la notebook nueva con el
  mismo procesador en ML (≥ 3 ofertas, 2 vendedores).
- Pieza suelta: contra su misma identidad usada; la nueva se muestra al lado.

## Línea de notebook y cohortes (`classes/computadoras/notebook.ts`, 24/11/2026)

La mitad de los títulos de notebook no dice el procesador (492 de 1.108) pero el 70 % dice la
línea. `readNotebookLine` lee `line` (`macbook-air`, `thinkpad`, `ideapad`…), `lineLabel`, `model`
(«T490», «3», «E5530»; también «Lenovo T480» y «Asus X515» sin la palabra de la línea) y, en los
Mac, `modelYear` (el año del título; la resolución «2560 x 1600» y el «A2179» no son un año).

Una línea SIN procesador ni año no es una cohorte: «IdeaPad 3» va de US$ 119 a US$ 1.100. Las
cohortes de notebook, de la más estrecha a la más ancha (≥ 4 avisos, sin fallas ni moneda deducida):

1. procesador exacto + RAM, 2. procesador exacto — en un Mac, **dentro de su línea** («Apple M1»
   junta una Air de US$ 799 con una Pro de US$ 900);
3. Mac sin chip: línea + año del título («MacBook Air de 2015»);
4. línea + modelo + familia del procesador («ThinkPad T490 con Intel Core i5»);
5. familia + generación + RAM.

Las dos primeras son `strict` (sostienen una oportunidad sólida). Cada tipo de máquina con los
suyos: un Mac mini M1 y un iMac M1 comparten chip y nada más, y juntos hacían del Mac mini una
«oportunidad».

## Oportunidades (`classes/computadoras/opportunity.ts`, `/oportunidades-computadoras-usadas-uruguay`)

El directorio abre con estos avisos desde el 23/12/2026: ver [MEJOR_OPORTUNIDAD.md](MEJOR_OPORTUNIDAD.md).

Un aviso lleva `opportunity` si pide entre el **45 % y el 85 %** de su referencia y además: sin
fallas declaradas, sin moneda deducida, visto ayer u hoy, precio ≥ US$ 40, y — si es de Facebook —
con la ficha leída (la descripción es donde el vendedor dice lo que falla; la horaria lee primero
la ficha de los que serían oportunidad si la tuvieran, `loadOpportunityCandidates`). Por debajo del
45 % queda afuera: a ese precio un error de moneda, una falla callada o una estafa son más
probables que una ganga.

| referencia | `reference` | sólida si |
|---|---|---|
| PC: la suma de sus piezas con precio usado REAL | `used` | siempre (≥ 2 piezas declaradas) |
| máquina: la mediana de sus iguales | `comparables` | cohorte `strict` y ≥ 6 avisos |
| pieza suelta: la mediana usada de la misma pieza | `part` | ≥ 5 avisos |

**Por qué la PC no usa el total usado de la valuación**: ese total cuenta mother, fuente y gabinete
supuestos a precio NUEVO (cota de arriba) y contra él cualquier PC parece barata. La oportunidad
usa la cota de abajo — sólo las piezas con precio usado real — y la etiqueta lo dice («sin contar
mother, fuente ni gabinete»). Tope de 3 por vendedor de ML con nombre; los particulares llegan sin
id (`ml:unknown`, 1.778 de 1.784 usados) y no cuentan como un vendedor. Medido sobre la corrida del
24/11/2026: 60 oportunidades (20 sólidas) de 2.154 avisos.

**Revisadas una por una** las oportunidades de la primera publicación (24/11/2026), tres reglas más:

- Una PC con un procesador SIN gráficos (Ryzen 5 5600X, i5-12400F) y la placa sin declarar no tiene
  iguales: no es «sin placa dedicada», tiene una y no se sabe cuál. Esa cohorte dio una «sólida» de
  52 %.
- Sólo 4, 8, 16, 32 y 64 GB hacen cohorte por RAM: un «MacBook Pro M4 Pro 24 GB» se comparaba contra
  «… y 32 GB». Los tamaños intermedios van a la cohorte sin RAM.
- «(sin Pantalla)», «no funciona pantalla» y «con detalles» son fallas declaradas; «sin detalles» y
  «Sin Touch Bar» no.

**Segunda revisión, sobre lo publicado (24/11/2026)**. «Detalle(s)» aparece en 56 títulos de 6.783 y
la regla sólo leía «con detalles»:

- También declaran una falla «c/detalle» (diez notebooks de un mismo vendedor), «detalles
  estéticos», «único detalle …» y, **sólo en el título**, «… (detalles)» al final y «detalles en
  fotos». En una descripción «más detalles por privado» es otra cosa y no se lee. «Sin», «ningún» y
  «cero» niegan. «Con detalles verdes» o «en madera» es diseño. Sobre 4.977 avisos: 20 ganan la
  marca, sale una oportunidad («MacBook Pro 2017 … (detalles)») y no entra ninguna.
- La etiqueta pública de esa marca es «con detalles o fallas»: «tiene una falla» afirmaba más de lo
  que el vendedor escribió.
- **Lo pedido a cambio no es lo que se vende**: «Vital 125 … permuto x PC gamer», «Kayak … o permuto
  por notebook gamer», «Vendo S23 Ultra o permuto por PC gamer» salían como computadoras (14 avisos:
  una moto, un kayak, una bicicleta, un Xbox…), y «PC gamer permuto por laptop» salía como notebook
  (7). `withoutWanted` saca la frase «permuto/cambio por …» antes de clasificar: entera si lo pedido
  es de computación, y hasta donde vuelve lo vendido si no («permuto por PS5 y plata NOTEBOOK GAMER
  RTX 4060» sigue siendo la notebook). «Permuto PC gamer por PS5» no cambia.

## Precios de notebooks (`classes/computadoras/report.ts`, `/precios-notebooks-usadas-uruguay`)

Un documento (`computermetas`, `uy-computadoras-notebooks`) armado del catálogo ya publicado:
seis números, franjas de precio, marca, familia de procesador, generación (i5/i7), la escalera de
MacBook (por año del título en los Intel y por chip en los M), RAM, placas dedicadas, modelos con
más oferta, la usada contra la nueva (misma clave que la referencia nueva: procesador, y línea en
Mac) y qué se consigue con cada presupuesto. Muestra mínima 8, y 5 en las celdas de escalera y de
generación. Sin fallas ni moneda deducida; medianas y cuartiles, nunca promedios. Son precios
PEDIDOS, no ventas. Las referencias de notebook nueva vencen a los 14 días.

## Moneda de Facebook (`classes/facebook/currency.ts`, compartido con equipar y movilidad desde el 5/12/2026)

La tarjeta dice UYU por defecto. Dólares si el texto lo dice («(USD)», «US$ 1.350», «10mil dolares»
con el mismo número) o si sólo cierra en dólares: en pesos menos de un quinto de su referencia y en
dólares entre 0,3 y 2,5 veces (o hasta su techo, ver abajo). Lo deducido se marca
`currencyInferred` y queda fuera de veredictos y comparables. Equipar y movilidad deducen hasta
$ 6.000; computadoras, hasta $ 20.000.

### Las máquinas potentes en pesos (18/12/2026)

El dueño lo vio en el orden por rendimiento: lo mejor del directorio estaba publicado en pesos.
«PC Gamer Tope de gama» (Core Ultra 7 265K + RTX 5080) a US$ 234, «Pc gamer» (i5-14600KF + RTX 5070
Ti) a US$ 152, «PC GAMER | i7 13700k RTX 4070ti» a US$ 61 (la misma máquina estaba dos veces más a
2.500 dólares), una ROG Strix G18 con Core Ultra 9 275HX a US$ 92. Cuatro agujeros, uno por aviso:

- **Nadie miraba por encima de $ 6.000.** La referencia sólo se calculaba hasta ese monto. Ahora
  hasta `CURRENCY_DOUBT_MAX_UYU` ($ 20.000): más arriba la lectura en pesos ya es un precio de
  computadora. Con una falla declarada sigue en $ 6.000: un equipo roto a $ 9.000 es lo normal.
- **El techo en dólares se medía contra una referencia a medias.** La referencia son las piezas
  DECLARADAS con precio, y a las máquinas caras les falta justo el procesador o la placa: la del
  i7-13700K tenía US$ 1.007 de referencia y «2.600 dólares» quedaba 83 dólares por encima de 2,5
  veces eso. Ahora el techo es lo mayor entre 2,5 veces la referencia y `ceilingUsd`: sus piezas
  declaradas a precio de nuevas por dos (`CEILING_NEW_PARTS`), o lo que piden los más caros de su
  nivel más un cuarto (`CEILING_LEVEL`). Con una falla declarada no se ensancha.
- **Sin piezas con precio ni iguales no había referencia.** Una notebook no se valúa por piezas y
  las más potentes no juntan cuatro iguales. La referencia de último recurso es **lo que se pide por
  su nivel de rendimiento** (`levelPrices`): la mediana y el percentil 90 de los avisos sin duda de
  moneda, por tramo de 10 puntos del índice, notebooks y PCs por separado, con 8 avisos o más; un
  tramo sin avisos toma el más cercano hacia abajo, nunca uno más caro. Medido ese día, la mediana
  sube sin un retroceso (notebooks de 30 a 79 puntos: 585, 1.006, 1.404, 2.380 y 2.700 dólares).
  Por debajo de 30 puntos no se usa: ahí viven las torres viejas que sí valen $ 800. El orden es
  piezas (si suman US$ 150 o más) → iguales → nivel.
- **«Precio: 10mil dolares».** La PC de la RTX 5080 lo decía en la descripción y el lector no
  entendía los miles escritos con la palabra. «4k» no cuenta como miles: es una pantalla.

Y lo que no cierra de ninguna forma **no se publica**: una máquina de Facebook en pesos, sin falla,
a menos del 15 % (`IMPOSSIBLE_SHARE`) de lo que vale —lo mayor entre sus piezas y sus iguales o su
nivel— y que en dólares tampoco entra en la ventana («PC GAMER» con Core i9 y RTX 3060 a «$ 3.300»:
US$ 77 en pesos, y 3.300 dólares es el triple de sus piezas nuevas). El precio no se corrige: no se
sabe qué es el número. Esos avisos tampoco entran en los comparables de nadie, y la corrida los
cuenta en su log («moneda: N avisos con dólares deducidos, M sin publicar…»). Un «Core i9» o un
«Ryzen» sin modelo cuentan como pieza moderna (los dos nacieron en 2017): «Macbook Pro Core i9 —
$ 1.200» estaba a US$ 28.

Simulado sobre las 4.732 máquinas publicadas ese día: 6 pasan a dólares, 1 se retira y ninguna de
las baratas de verdad cambia («Torre de pc Intel pentium dual e2200» a $ 800, «Pc torre HP Prodesk»
a $ 5.500, los MacBook Pro de 2012 a $ 2.000).

**Lo que la simulación no vio, y la primera corrida sí** (14:03 UTC del mismo día). La simulación
corrió sobre lo PUBLICADO, y la regla también alcanza a lo que antes no se publicaba: aparecieron 25
avisos nuevos con dólares deducidos. Revisados uno por uno, 23 estaban bien (una MacBook Pro M5 Pro
a 2.990, una Predator con RTX 5070 Ti a 1.699) y dos no:

- «Macbook 6.1 2009 — $ 2.000», un lote con fallas, salió a 2.000 dólares. Dos causas: el techo
  ensanchado valía también para equipos con falla, y «placa h310ch5-m2» de la descripción se leyó
  como un Apple M2 (y de ahí salieron sus «iguales»). Con falla el techo ya no se ensancha, y el
  final de un número de parte no es un chip.
- «Pc gamer — $ 1.111» (un i7-9700 sin placa de video, precio de relleno) salió a 1.111 dólares: el
  techo era el DOBLE de lo que piden los más caros de su nivel. Ahora es un cuarto más. Con eso
  «Pc gamer — $ 6.500» (i5-14600KF + RTX 5070 Ti) tampoco se deduce: 6.500 dólares es más de lo que
  cuesta nueva y nada en el aviso dice dólares, así que no se publica.

Además, un título que termina en «repuestos» («MacBook Pro a2338 repuestos») declara la falla
`para-repuesto`. Regla para la próxima: una regla que decide qué se publica se mide también sobre lo
que hoy NO se publica, y eso sólo está en la primera corrida real.

Sin referencia no se deduce nada, y eso tiene un caso que no se puede publicar: «Rtx 3090 24gb evga
ftw3 — $ 825» sería una 3090 a US$ 20 encabezando «las más baratas». Un aviso de Facebook en pesos de
$ 6.000 o menos, sin referencia, con piezas modernas (placa dedicada de 2016 en adelante, procesador
de 2017 en adelante o un Apple M) y que en pesos valdría menos de US$ 80, no se publica. Uno sin
piezas que lo contradigan («Laptop dell $ 1000») sí, en pesos. Tampoco entran los precios de relleno
(123456, 111111, 1234; los nueves sí, «$ 9.999» es un precio).

### Un precio dudoso espera su ficha (24/11/2026)

La primera corrida de producción leyó **4.991 tarjetas** de Marketplace (las pruebas, con Facebook
frenado, habían leído 550) y mostró lo que la muestra chica no: Facebook **nunca** informa dólares en
la tarjeta (0 de 4.991) y había 424 máquinas sin falla entre $ 628 y $ 3.000. Mezcladas: dólares
evidentes («Macbook Pro 14" M3 Pro — $ 1.610»), pesos evidentes («Torre de pc retro Pentium III —
$ 1.000») y dudosos («Pc Gamer — $ 1.300»). Ordenado por precio, el directorio abría con una
«Laptop Gamer Dell G5 Ryzen 7 RX5600M» a US$ 16.

La descripción lo resuelve casi siempre (trae las piezas, y de ahí sale la referencia), así que
`waitsForDetail` no publica una máquina de Facebook de hasta `HOLD_MAX_UYU` ($ 3.000) hasta leer su
ficha. No espera si el título dice «dólares», si declara una falla (un equipo roto sí vale $ 1.000) o
si sus piezas ya dieron una referencia. Esas fichas van primero en la cola, junto con las de los
candidatos a oportunidad, y el presupuesto subió a 40 fichas por hora y 60 en la diaria (como
`currency-rentals-detail`). Con la ficha leída y sin nada que lo contradiga, el número va en pesos.
`meta.counts.heldForDetail` dice cuántas esperan (313 en el volcado de esa corrida).

Lo que la ficha no resuelve: «PC Gamer — $ 650» con una descripción que no dice ni una pieza. Una
máquina que se anuncia gamer por menos de $ 3.000, sin falla y sin nada declarado, no es creíble en
pesos y no se puede decidir que sea en dólares: no se publica. Una «Notebook Toshiba — $ 1.180» sin
esa palabra sí.

Las otras guardas de precio que salieron de la misma corrida: una pieza a menos del 15 % de la
mediana usada de su identidad (≥ 3) o a más del doble de la nueva no es un precio («GTX 1650 —
$ 1.000», «RTX 5080 — $ 186.497»); una máquina a más de 5 veces la mediana de sus iguales tampoco; y
los rellenos con un dígito repetido en cualquier parte (188888).

Y de clasificación: la pieza que ABRE el título es lo que se vende aunque nombre la máquina a la que
va («Memoria notebook 8gb ddr4», «Disco Duro Interno … (Notebook / PS4 / PC)»); muebles y audio
(«Mesa escritorio computadora», «Parlante Gamer … Pc»); la caja vacía («Caja de tarjeta gráfica»);
el «all in one» de otros rubros («Pioneer DJ … All-in-One»); el despiece («Carcasa Y Partes»);
varios equipos dichos con palabras («Dos notebook Lenovo»); y el título que llega con `+` por
espacios («Computadora+para+respuesto+»).

## Armar una PC, los componentes en venta y el análisis (23/12/2026)

Diseño: `docs/superpowers/specs/2026-12-23-armar-pc-analiticas-design.md`. Hasta ese día el job leía
unas 3.300 ofertas nuevas por corrida para sacar medianas y **las descartaba**. Ahora las guarda, y con
ellas salen tres páginas:

| página | qué contesta | dato |
|---|---|---|
| `/armar-pc-uruguay` | la PC que se puede comprar hoy con tu plata, pieza por pieza | `computermetas` `uy-computadoras-armados` + `computerpartoffers` |
| `/componentes-pc-uruguay` | los avisos de cada pieza, nuevos y usados, contra la mediana | `computerpartoffers` |
| `/analisis-computadoras-uruguay` | armar o comprar armada, qué rinde más por dólar, qué conviene usado, si los precios se mueven | `computermetas` `uy-computadoras-analisis` |

**Ofertas** (`offers.ts` → `computerpartoffers`): una fila por aviso de UNA pieza (`isSinglePart` saca
combos, kits y accesorios), con los datos que deciden si entra: zócalo, chipset, tipo de RAM, watts,
gráficos propios, cooler. La diaria las rehace; una tienda que no contestó conserva las suyas 4 días
(`OFFER_KEEP_DAYS`), Mercado Libre 2. Las usadas salen de las piezas sueltas del directorio en cada
corrida. `offerPricing.ts` les pone la mediana de su pieza en su mismo estado y `credible`: por debajo
del 70 % (nueva) o del 50 % (usada) de la mediana el aviso se ve, pero no entra solo en un armado.
Medido el 23/12: 4.122 ofertas, 3.036 nuevas de 8 tiendas y Mercado Libre y 1.086 usadas.

**Compatibilidad** (`compat.ts`, y `pcIssues` en `app/utils/pcBuilder.ts` para lo que el lector cambia
a mano): procesador ↔ chipset por la lista de cada generación (el zócalo solo miente: una B450 pide
BIOS nueva para un Ryzen 5000), tipo de RAM, SO-DIMM, NVMe en mothers de DDR3, watts que pide la placa
(+100 W con los procesadores que más consumen) y nivel de cooler (`coolers.ts`). No se comprueban las
medidas del gabinete: los avisos no las dicen, y la página lo avisa.

**Armados** (`builds.ts`): la mejor combinación por uso (4) × modo (nuevo, nuevo y usado) × presupuesto
(48 pasos de US$ 300 a 5.000), todas de una vez. Los pasos del control de la página SON la grilla, así
que nadie espera un cálculo. Fuente, disco y cooler van siempre nuevos. Una diferencia que no se nota
(`SAME_VALUE`) la gana el más barato. Una placa que ya no recibe drivers para juegos (`GPU_SUPPORTED_FROM`)
cuenta un 20 % menos al elegir, así que entra sólo si le saca ventaja a las demás, y la página lo avisa.
`app/utils/pcBuilder.ts` es espejo de los pasos, los pesos del índice y las reglas:
`tests/computadoras/app_mirror.test.ts` compara los dos lados.

**La dirección es el armado** (`uso`, `presupuesto`, `modo`, `piezas`, `tengo`): se comparte y «Atrás»
deshace. `tengo` guarda modelos, no avisos: lo que el lector ya tiene no suma y el resto se vuelve a
buscar con toda la plata (`pcBestAround`, ~1 ms sobre la grilla). Sólo la dirección limpia se indexa.

**Análisis** (`analysis.ts`): ahorro de lo usado por pieza y rubro, puntos de rendimiento por US$ 100,
movimiento de precios (cada pieza contra sí misma, 14 días como mínimo) y, por presupuesto, el armado
contra la PC de escritorio usada del medio. Una pieza descatalogada con otra igual o mejor mucho más
barata va `outpriced` y su precio nuevo no se recomienda. Las frases de la página salen de esas cifras
(`app/utils/pcAnalysis.ts`): sin dato no hay frase.

El servidor del sitio tiene las ofertas en memoria (`app/server/utils/pcData.ts`): armar tarda menos de
1 ms y filtrar el listado entre 10 y 65 ms con las 4.122. El identificador de un particular
(`sellerId`) nunca sale de la API (`pcPublicOffer`). Para mirar las páginas sin base:
`--replay=<dump> --json=<archivo>` y `COMPUTADORAS_PREVIEW_FILE=<archivo>` en el dev del app.

### La torre, la importación y el asistente (23/12/2026)

Diseño: `docs/superpowers/specs/2026-12-23-armador-ia-visual-design.md`.

**La torre** (`components/pc/Tower.client.vue`): three.js, sin modelos ni texturas bajadas; cada pieza
se dibuja en `utils/pcTower/scene.ts` según sus datos (`utils/pcTower.ts`: largo de placa, módulos,
torre de aire o líquida) y la que falta queda en contorno. Se baja recién cuando está por entrar en
pantalla, no se dibuja sin WebGL y nada depende de ella: las tarjetas dicen lo mismo.

**Precios de EE.UU.** (`currency-computadoras-eeuu`, `abroad.ts` → `computermetas`
`uy-computadoras-eeuu`): Amazon y eBay por la API Merchant de DataForSEO, sólo procesador, memoria,
disco y placa (`ABROAD_*` tiene los topes; US$ 5 por mes, en código; 327 modelos cuestan ~3,9 al ritmo actual). Los avisos de Amazon y eBay no se
leen de sus páginas: sus robots.txt lo prohíben. Cada pedido se guarda al pagarlo y se recoge en la
corrida siguiente, así que un modelo nuevo tiene precio unas 4 horas después. Lo de eBay cuenta siempre
como usado, porque la fuente no dice el estado. El sitio muestra un precio de 14 días como máximo.
`credibleAbroad` saca lo que cuesta allá menos del 30 % de lo más barato de acá (un ventilador titulado
«With… RTX 5060» publicaba la placa a US$ 41), y el cuadro del análisis salta una pieza que acá se pide
«nueva» a más de 2,5 veces su usado: placas discontinuadas que nadie paga a ese precio. Un precio guardado
se vuelve a leer por su título en cada corrida (`mergeAbroad`): si con las reglas de hoy es otra pieza, sale.

**Usados y reacondicionados de otras tiendas** (24/12/2026): por los procesadores y placas de la grilla se
hace una segunda pregunta a Google Shopping («refurbished …»), porque la que nombra a eBay casi no trae
otras. Entra una tienda sólo si el título dice que es usado o reacondicionado, o si vende sólo usados
(`SECOND_HAND_SHOP`: Mercari, ItsWorthMore, Swappa, Back Market, Jawa…); se guarda con `store: other` y
su nombre en `seller`. Las subastas (Whatnot) quedan afuera, y un solo aviso en otra tienda no es un
precio. El tope del mes no cambió.

**La cuenta de traer** (`app/utils/pcImport.ts`): mercadería + impuesto de venta de Miami (entra en la
factura que mira la Aduana) + flete del courier más barato que publica su tarifa completa + IVA si
corresponde. Las reglas son las de `courierImport` y las cifras del régimen, las de `/api/aduana`: acá
no se repite ninguna.

- `pcPurchasePlan` recibe las piezas y prueba **todas las formas de repartirlas en compras** (cuatro
  piezas son quince) y, en cada una, qué compras usan la franquicia que queda: 3 envíos y US$ 800 por
  año menos lo que el lector dice que ya usó (`envios`, `gastado`). La que no usa franquicia paga la
  prestación única. Una compra de más tiene que ahorrar US$ 15: gasta otro envío del año.
- `pcImportPlan` busca qué piezas conviene traer, también cuando se paga el IVA. Una usada de allá en
  lugar de una nueva de acá sólo se recomienda si cuesta 15 % menos (`PC_USED_MIN_DISCOUNT`), y la misma
  regla decide si una usada le gana a la nueva de allá.
- `ImportSteps.vue` lo cuenta en pasos: qué va en cada compra, qué paga, que cada una viaje con su guía,
  el tope de la factura, la papelería y lo que queda de cupo. Las fechas y montos salen de `RegimeRules`.

En la dirección: `traer=cpu,gpu`, `usadas=si|no` (sin ella, sí en «Nuevas y usadas» y no en «Todo nuevo»),
`tiendas=gpu:ebay-used`, `envios=1`, `gastado=300`. El asistente recibe lo mismo en `pc_build_suggest` y
`pc_import_from_us` (`usadas_de_afuera`, `envios_usados`, `usd_usados`).

**El asistente** (`app/utils/pcAssistant.ts`, `components/assistant/Bubble.vue`): el chat de
`/asistente-ia` en un panel al lado del armado, con herramientas propias (`pc_*`) que corren en el
navegador. Cada una termina en una dirección nueva del armador, así que lo que hace la IA se ve, se
comparte y se deshace con «Atrás». El modelo sólo puede poner ofertas que devolvió una búsqueda, y los
totales, la compatibilidad y la importación los calcula la página. Con `traer_de_eeuu` también se prueban
los armados de los cuatro escalones de arriba: vale el que, con el paquete puesto en Uruguay, entra en la
plata que hay. El contrato para otra página es `utils/assistantWorkspace.ts` (ver `ASISTENTE_IA.md`).

## Corridas y guardas

- Diaria 17:17 UTC, horaria :03. Candado propio (`cambio-computadoras.lock` en el tmp): la horaria
  se saltea si la diaria corre; la diaria espera hasta 20 minutos.
- Las piezas nuevas (Mercado Libre y tiendas) las lee la diaria. Una horaria las lee sólo si no
  queda ninguna oferta nueva vigente (`hasFreshNewOffers`): sin ellas el armador no tiene qué armar.
- Sin cotización del dólar no corre. Facebook ocupado o sin sesión conserva lo anterior.
- Un aviso se publica mientras se lo haya visto en los últimos 4 días (`COMPUTER_FRESH_DAYS`); la
  horaria nunca retira por ausencia. Lo crudo se borra a los 60 días.
- Una corrida que publicaría menos del 40 % de lo publicado (con ≥ 50 publicados) no pisa nada y
  sale con 1.
- `--dry-run [--json=<archivo>]` no escribe; el archivo `{ meta, items, parts }` lo lee el app en dev
  con `COMPUTADORAS_PREVIEW_FILE`. `--dump=<archivo>` guarda además todo lo leído (crudo, fichas,
  ofertas nuevas) y `--replay=<archivo> --json=<salida>` rearma catálogo y tabla desde eso en
  segundos, sin red ni base: así se prueba un cambio del lector contra una corrida real.
- `COMPUTADORAS_FB_ENABLED=0` / `COMPUTADORAS_STORES_ENABLED=0` apagan una fuente.

## Datos (APP DB)

`computerlistings` y `computerfbdetails` (privadas: lo crudo y las fichas, con la descripción),
`computerphotospecs` (privada: lo que se leyó en las fotos de cada aviso, con el renglón
transcripto; ver «Especificaciones leídas de las fotos»),
`computercatalog` (pública, una fila por aviso, sin descripción ni vendedor; el texto va aparte, [DESCRIPCIONES.md](DESCRIPCIONES.md)), `computerparts`
(pública, una fila por pieza), `computerpartoffers` (una fila por oferta de una pieza; la API nunca
entrega `sellerId`), `computermetas` (`uy-computadoras` la corrida, `uy-computadoras-refs` las
notebooks nuevas de referencia, `uy-computadoras-refusal` la última negativa,
`uy-computadoras-armados` la grilla de armados y `uy-computadoras-analisis` el análisis),
`computercomparables` (pública, un documento por mediana de usados; ver abajo).

## Los avisos con los que se compara (24/12/2026)

«Pide 55 % menos que la mediana de AMD Ryzen 5 5600X usada (6 avisos)» lleva debajo «Ver los 6
avisos»: un popup con la muestra **exacta** de la que salió la mediana, del más barato al más caro.
No es una búsqueda parecida en el catálogo: los precios usados de una pieza miran 30 días y el
catálogo menos, así que varios de esos avisos ya no están publicados (la lista lo dice con «Lo vimos
por última vez»).

- `classes/computadoras/comparables.ts` arma los grupos en la misma corrida que calcula las
  medianas: las computadoras iguales (`comparables.id` de la fila) y cada pieza usada
  (`valuation.parts[].usedSlug`). Sólo se guardan los grupos que alguna fila nombra. `publish` los
  escribe antes que las filas y borra los viejos después.
- Contra la suma de piezas usadas hay un plegable por pieza, porque el precio no se comparó con
  computadoras enteras.
- `GET /api/computadoras/comparables?aviso=<slug>` los sirve con la foto copiada y la fecha de
  publicación de Facebook. `GET /api/cars/comparables?aviso=<key>` hace lo mismo con las
  oportunidades de autos, cuya muestra ya estaba guardada en la fila.
- **«Ver todos en el directorio (N)»** (25/12/2026) abre en otra pestaña el directorio con los avisos
  de ese grupo, del más barato al más caro (`computerGroupDirectory`, `carGroupDirectory`). Una pieza
  va a `/componentes-pc-uruguay` con su modelo exacto y usado; una máquina, a este directorio con
  `grupo=<id>` (`computerGroupOf`, la misma regla que `cohortKeys`; sólo llega por enlace, su chip lo
  nombra y lo saca); un auto, a los de su modelo y año, sin acotar versión ni kilómetros. N lo cuenta
  la API con la regla de ese directorio y no es la muestra: hoy pueden ser más (la muestra descarta
  precios fuera de rango) o menos (guarda avisos que ya se fueron). Con menos de dos, o si contar
  tarda más de 2 s, no hay botón. Armarlo con los filtros del panel no servía: sin la generación ni
  «sin placa dedicada», 4 avisos abrían 150. Una forma nueva en `cohortKeys` necesita su caso en
  `computerGroupOf`; lo vigila `tests/computadoras/comparables.test.ts`.
- Piezas del app: `components/directory/ComparablesButton.vue` (en la vista rápida y en la ficha),
  `ComparablesDialog.vue` y `ComparablesList.vue`.
- Medido en producción el 24/12/2026: 209 grupos de iguales con 1.732 avisos (el mayor, 44) y 113
  piezas con precio usado (la mayor, 64). Por eso la lista no lleva tope ni páginas.

## ¿Corre este juego? (28/12/2026)

La sección «¿Corre tu juego?» de la ficha, el filtro «Juegos que corre» y las tools `can_computer_run_game` y
`search_used_computers(games)` del MCP comparan un aviso con los requisitos que publica cada juego.

- **De dónde salen**: `sync_pc_games.ts` lee la ficha pública de Steam (`appdetails`, sin clave) de los 3.000 juegos
  más vendidos en Uruguay, 400 por corrida, cada 4 horas: la primera carga tarda unas 8 corridas y después sólo relee
  a los 90 días. Los que no están en Steam (Fortnite, VALORANT, Minecraft…) están en `classes/pcgames/official.json`,
  leídos a mano de la página de su editor.
- **Cómo se comparan**: `requirements.ts` lleva cada renglón a la escala de `performance.ts` (el índice de la placa y
  del procesador del directorio). Entre alternativas («i5-8500 / Ryzen 5 3500») vale la de menor índice; lo
  recomendado nunca pide menos que lo mínimo. Se guarda el texto (`fields`) y los niveles se rehacen en cada corrida:
  mejorar el lector no obliga a releer Steam.
- **La regla vive dos veces** (`app/utils/pcGames.ts`): `pcNeedChecks` da el veredicto y `pcNeedMatch` el filtro de
  Mongo. `pcGames.test.ts` las coteja máquina por máquina. En la ficha, un dato que falta es «Faltan datos», nunca
  «No llega»; en el filtro ese aviso queda afuera. Los requisitos son de Windows: una Mac no entra.
- **Lo que el juego no escribe de un modo comparable** («6 núcleos a 3,5 GHz», «placa compatible con DirectX 11») no
  se mira, y la ficha y el MCP lo dicen (`uncompared`): ahí nunca sale «Procesador, placa y memoria llegan». Si sólo pide memoria
  de video, unos gráficos integrados no la cumplen por encima de 1 GB. «≈8 GB» en una placa es la memoria de fábrica
  de ese modelo, no la que dice el aviso.
- **El filtro** (`juego`, hasta 6 y se piden todos; `juegoNivel=rec`) lo resuelve el servidor (`computerMatchOf`), así
  que vale también para lo vendido y para «Avisarme». Un juego desconocido no devuelve avisos.
  Lo recomendado incluye lo mínimo (`pcGameNeeds`), y un juego que no publica recomendados se mira con su mínimo: lo
  dicen la ayuda del filtro y el MCP.
- Es una estimación con lo que declara el vendedor: no dice cuadros por segundo ni compara el espacio en disco.

Vista previa: `npx ts-node sync_pc_games.ts --dry-run --limit=60 --json=<archivo>` y `PC_GAMES_PREVIEW_FILE=<archivo>`.

## Vista rápida y modo repaso (5/12/2026)

En el directorio y en las oportunidades, tocar la foto abre la vista rápida común
(`utils/computerQuickView.ts`): la valuación por piezas al pie del precio
(`computerValuationLines`, la misma cuenta de la tarjeta) y la oportunidad o el veredicto como línea
de comparación. Las dos páginas comparten lo oculto y lo guardado (`composables/useComputerReview.ts`).
Ver `docs/app/MODO_REPASO.md`.

## Selección múltiple, filtro de placa y orden por rendimiento (18/12/2026)

Pedido del dueño: elegir varias opciones en un filtro, filtrar por placa («RTX 5050») y ordenar de
mejor a peor según las piezas. Diseño en
`docs/superpowers/specs/2026-12-18-computadoras-filtros-multiples-gpu-rendimiento-design.md`.

**Selección múltiple.** Diez filtros aceptan varias opciones (`COMPUTER_MULTI_KEYS` en
`app/utils/computadoras.ts`): `tipo`, `marcaEquipo`, `linea`, `marca`, `familia`, `gpu`, `ramTipo`,
`pantalla`, `estado`, `departamento`. En la consulta siguen siendo un texto, con comas
(`marcaEquipo=HP,Lenovo`), validado, sin repetir y en un orden fijo: un solo valor es exactamente lo
que esas claves llevaron siempre, así que los enlaces compartidos, el MCP y los enlaces del informe
no cambian, y la misma selección es siempre la misma URL. `multiFilterList()` (`app/utils/multiFilter.ts`,
compartido con repuestos) da la lista; `computerMatch` arma igualdad con un valor y `$in` con varios (la marca del equipo, una expresión
con alternativas; la pantalla, un `$or` de rangos: entre 14,5″ y 15″ hay un hueco a propósito).
`piezas` y `todos` son vistas enteras y van solas. Un filtro con varias opciones es UN chip
(«HP o Lenovo»); su cruz lo saca entero y el panel es donde se quita una sola. Los mínimos (RAM,
disco, memoria de video, año del procesador, días) no son listas: un mínimo ya incluye lo de arriba.

En el panel los diez usan un solo control, `components/directory/ManySelect.vue` (un `VSelect`
múltiple con fichas; con `search`, un `VAutocomplete`). La lista muestra cada opción con su conteo
(«RTX 4060 (35)») y la ficha de lo elegido el nombre solo (`label` de cada ítem): en escritorio, al
lado del riel de anuncios, la columna de filtros mide unos 205 px y con el conteo cada ficha partía
en dos líneas. Una ficha que igual parte (un nombre largo) necesita su lugar: Vuetify fija en 1,5rem
la selección de un autocompletar y la ficha de dos líneas pisaba la etiqueta del campo; la regla que
lo corrige es global (`assets/css/legacy-vuetify.css`, la vigila `chipNeverShrinks.test.ts`). La
prueba de navegador no carga anuncios, así que angosta el campo a mano para medirlo.

**Placa de video.** El control viejo filtraba por `gpuSlug`, la identidad de PIEZA, que una placa
de notebook no tiene (una RTX 3050 de notebook no es la de escritorio): no se podía filtrar una
notebook por su placa. Cada fila lleva ahora `gpuModel` (`gpuModelSlug` en
`classes/computadoras/gpu.ts`: «RTX 4060 Ti» → `rtx-4060-ti`, el mismo para notebook y PC; sin la
memoria; `null` en una integrada), el parámetro es `gpu` y su faceta `gpuModels`, con buscador en el
panel. `placa` (`gpu:rtx-3060`) sigue valiendo como parámetro de enlace (la tabla de componentes) y
su faceta `gpus` sólo se cuenta cuando la consulta lo trae.

**Rendimiento estimado** (`classes/computadoras/performance.ts`, campo `performance` de cada fila,
orden `rendimiento`). Un índice propio de 0 a 100, no un benchmark: 45 % el procesador, 40 % la
placa, 10 % la memoria y 5 % el disco (`PERFORMANCE_WEIGHTS`).

- El nivel de cada pieza es una aproximación propia por gama y generación (un i5 de 12ª de
  escritorio, un Ryzen 5 serie 5000 de notebook, una RTX 4060 de notebook), con unas pocas
  excepciones por modelo donde la gama engaña. No se copió ninguna base de puntajes: alcanza para
  ordenar una lista y no para afirmar cuadros por segundo.
- La escala es una raíz (`100·√(nivel/tope)`): entre una placa media y la más cara hay 4× de puntaje
  y nadie siente 4× de computadora.
- Lo que el aviso no declara cuenta como lo más básico: decir la pieza nunca deja peor que callarla.
- Un «i7» sin modelo se toma como el más viejo de esa familia que todavía se publica, y el índice
  queda `approx` (la página lo escribe con «≈»). En una notebook, un modelo sin sufijo es el de
  notebook, y sólo una placa dedicada de juego sube a la clase H un procesador sin modelo.
- Sin procesador ni placa dedicada identificados no hay índice (`null`): con memoria y disco solos
  no se ordena una máquina. Esos avisos NO salen de la lista: quedan al final (el orden es
  descendente y Mongo deja lo que falta al fondo), y a igual índice va primero el más barato.
- Una placa o un procesador sueltos llevan el índice de la pieza; el resto de las piezas, ninguno.

La tarjeta muestra el índice sólo cuando la lista está ordenada por él (es el número que explica el
orden); la vista rápida y la ficha lo muestran siempre, la ficha con el desglose por pieza.
`computercatalog` se reescribe entero en cada corrida, así que los dos campos aparecen con la
primera horaria posterior al despliegue del backend; hasta entonces el control de placa no se
dibuja (faceta vacía) y el orden por rendimiento cae al precio.

## Servidor en casa y gasto de luz (27/12/2026)

Pedido del dueño: ver cuáles sirven de servidor en casa, cuánto sale tenerlas prendidas 24 horas y cuáles
rinden más por watt. Diseño y enfoques descartados en
`docs/superpowers/specs/2026-12-27-computadoras-servidor-consumo-design.md`.

El job estima **watts** (`classes/computadoras/server.ts`) y el sitio los pasa a **pesos**
(`app/utils/computerServer.ts`) con `COMPUTER_KWH_UYU`: el escalón 101-600 kWh de la Residencial Simple con
IVA, el mismo de equipar y de transporte (`uteExtraKwhPrice()`). Es una constante porque importar el pliego
entero sumaba 27 KB a la página; `computerServer.test.ts` falla si deja de coincidir.

- `power`: `idleW` (reposo, pantalla apagada), `averageW` (24 horas como servidor: reposo + 15 % de lo que
  suma el procesador a pleno), `loadW` y `fullW` (con la placa dedicada). `null` sin procesador identificado.
- El reposo de lo moderno sale de los watts medidos que publica Energy Star (1.857 equipos leídos el
  27/12/2026); lo usado y lo armado va por encima. A pleno, el límite de potencia del fabricante. El 15 % se
  midió en una notebook que hace de servidor (siete días, 16 %). Es una estimación y la página lo dice.
- `server`: índice 0–100 (`SERVER_WEIGHTS`: procesador 40, memoria 30, consumo 20, disco 10), `efficiency`
  (procesador por watt), `value` (capacidad por lo que cuesta comprarla y tenerla prendida tres años; sólo
  ordena) y `fit`. `null` con una falla que no la deja andar; una pantalla rota o una batería muerta no cuentan.
- `fit` («Sirve de servidor en casa», `servidor=1`): procesador con modelo escrito y al menos 5.000 puntos
  propios (un i5 de 4ª de escritorio), 8 GB declarados o más.
- `luzMax` (3, 5, 10, 15 o 20 pesos por día) se traduce a watts en el momento de la consulta.
- Órdenes `servidor`, `servidor_costo`, `luz` y `eficiencia`. `luz` y `servidor_costo` sacan de la lista a las
  que no tienen el dato; las otras dos las dejan al final, igual que `rendimiento`.

La tarjeta muestra índice, watts y pesos por día sólo con esos órdenes o filtros; la vista rápida y la ficha
siempre. `SERVER_KWH_UYU` es la única cifra de tarifa del job (ordena `servidor_costo`) y se
coteja con la del sitio en las dos suites. Un ajuste de UTE cambia las dos constantes en el mismo commit.

## Especificaciones leídas de las fotos (18/12/2026)

Un aviso que no escribe sus piezas a veces las MUESTRA: la pantalla «Acerca de» de Windows, dxdiag,
«Acerca de esta Mac», la etiqueta del equipo, la factura de la tienda, una captura de la página del
modelo o texto escrito sobre la foto. Medido el 18/12/2026: 1.470 de 4.724 máquinas no tenían índice
de rendimiento (928 de Facebook); de 27 de esas con fotos ya copiadas, 16 (59 %) muestran las
especificaciones en una foto y 14 pasan a tener índice. Diseño:
`docs/superpowers/specs/2026-12-18-computadoras-specs-de-fotos-design.md`.

- **Job `currency-computadoras-photos`** (`sync_computadoras_photos.ts`, `31 * * * *`). Lee
  `computerlistings` + `computerfbdetails`, calcula con el lector de TEXTO qué le falta a cada máquina
  de Facebook de la ventana fresca y con la ficha ya leída, toma sus fotos de `fbitemphotos` (las
  copias de `fotos.cambio-uruguay.com`; nunca abre Facebook) y le muestra hasta 12 a Claude Haiku.
  Guarda en la privada `computerphotospecs`. No publica: lo toma la horaria (:03).
  - Cola (`photos/queue.ts`): primero las que no tienen procesador ni placa dedicada (las sin
    índice), después las que sólo tienen huecos (procesador sin modelo, RAM, disco); más nuevas
    primero. Un aviso se lee una vez por galería (`photoSig`, la huella de los nombres de sus fotos):
    si `currency-fb-photos` copia fotos nuevas, se relee. Una falla espera 1/3/7/30 días y nunca
    borra una lectura buena anterior.
  - Topes: 40 avisos y 8 minutos por corrida, `COMPUTADORAS_PHOTOS_MONTHLY_USD` (3) sumado de
    `spend.<AAAA-MM>` de la propia colección. `COMPUTADORAS_PHOTOS_ENABLED=0` lo apaga; `--dry-run` y
    `--probe=N` no escriben.
  - **Respaldo de Gemini, acotado** (`photos/ask.ts`). El primer día en producción las tres claves de
    Claude del sitio estaban agotadas por el mes y el job no leyó ninguno de los 946 avisos en cola.
    Cuando ninguna clave de Claude puede contestar, lee Gemini (`gemini-2.5-flash-lite`, la misma
    pregunta y los mismos rótulos), hasta `COMPUTADORAS_PHOTOS_GEMINI_MAX` (10) avisos por corrida;
    `=0` lo apaga. El tope es de avisos porque su cupo no se cobra pero lo comparten los demás jobs,
    que caen a Gemini todos a la vez cuando Claude se agota. No es una segunda opinión: una respuesta
    mala de Claude con Claude en pie es una falla del aviso. Acá se puede (y en
    `currency-photo-facts` no) porque el modelo sólo transcribe y el filtro es el mismo: sobre las
    mismas 27 galerías, Claude deja 16 avisos con datos y 14 con índice, Gemini 15 y 13, y 20 de 27
    quedan idénticos.
  - El bucle (precarga de fotos, topes, corte a las tres llamadas sin respuesta) es
    `classes/vision/run.ts`, extraído de `photofacts`; `runPhotoFacts` quedó como envoltorio.
- **El modelo transcribe, el lector del directorio decide** (`photos/schema.ts`, `photos/evidence.ts`).
  Por cada dato el modelo devuelve el renglón tal cual (`read`) y su versión normalizada como la
  escribiría un aviso (`value`). Tres filtros:
  1. `value` pasa por los MISMOS lectores que un título (`readCpu`, `readGpu`, `readRam`…). Lo que
     no reconocen no existe: «Intel ICP 847» se lee perfecto y no es nada.
  2. Todo número de `value` tiene que estar en `read`: «Core i5» en una calcomanía no puede volverse
     «i5-8350U», y una placa «GEFORCE RTX» sin modelo no gana uno. Y el nombre también: la familia
     del procesador y la serie de la placa tienen que estar escritas, o el renglón solo alcanzar
     para identificarlos (Gemini leyó «CPU: Intel ICP 847» y devolvió «Intel Celeron 847»: acertó de
     memoria). El tipo de un disco vale si el renglón lo escribe o nombra el aparato
     («SA400S37480G»); si no, queda sin tipo.
  3. Entre fotos manda la de mayor rango (pantalla de sistema > texto del vendedor > etiqueta y
     factura > captura de tienda > foto del equipo); dos del mismo rango que se contradicen anulan
     el campo.
- **La cuenta es del código.** El modelo transcribió bien y sumó mal en la sonda, así que la RAM y
  los discos salen del renglón: «15,8 GB utilizable» → 16, «2x16» o «(cantidad 2)» → 32, «932 GB» →
  1 TB, «232 GB» → 250 (el tamaño comercial más cercano, a menos de 2 %). El espacio libre no es una
  capacidad: «264 GB disponibles» no es un disco de 264, y «875 GB disponibles de 930 GB» es 1 TB.
- **Cada foto va rotulada** («Foto 0», «Foto 1»…, un bloque de texto antes de cada imagen:
  `askClaudeWithImages` acepta `label`). Sin el rótulo el modelo contó seis fotos donde había cinco;
  un dato atribuido a una foto que no existe se descarta.
- **La foto sólo llena lo que el texto calla** (`readComputerSpecs`, base `"photo"`), y sólo en
  máquinas. Dos excepciones, las mismas que ya valen para la descripción: completa un procesador del
  que el texto dice sólo la familia (misma familia) y nombra la placa dedicada cuando el texto trae
  sólo la integrada.
- **Privacidad**: la pregunta prohíbe nombres, nombre del dispositivo, series, identificadores,
  teléfonos y correos; un renglón con un correo o un celular se descarta; y `read` no sale de la
  colección privada. La fila pública lleva sólo `photoRead: { fields, photo }` (qué campos y de cuál
  foto), que la ficha usa para decir «Leído en una foto del aviso por una IA» en cada dato y enlazar
  la foto. `tests/computadoras/photos.test.ts` vigila que el texto transcripto no llegue a la fila.
- **Oportunidades**: una oportunidad apoyada en piezas leídas de una foto es «exploratoria», nunca
  «sólida».

Fuera de v1: Mercado Libre (del aviso usado sólo se tiene la portada), las piezas sueltas, y un
«¿Está mal?» por dato. La cobertura sigue a la cola de `currency-fb-photos` (docs/app/FB_FOTOS.md):
un aviso sin fotos copiadas espera.

### Tipo de aviso, memoria y lo que el vendedor busca (25/12/2026)

Una auditoría de los avisos publicados encontró cuatro familias de lecturas malas. Cada regla tiene su caso
real en `tests/computadoras/misread.test.ts`.

- **El tipo se decide en `kind.ts`**, que antes era una lista corta de palabras del título dentro de
  `specs.ts`. El orden importa: primero lo que no es una computadora (accesorio, servicio, compra, varios
  equipos), después la máquina que el título nombra (la palabra, el modelo o el procesador de notebook o de
  torre) y al final la pieza o el combo. Un «combo» con placa madre y procesador sin gabinete ni disco es
  `combo`, no una PC: la descripción dice lo que falta. Dos máquinas en un aviso son `multi`.
- **La memoria y los discos se leen en `memory.ts`**: primero lo rotulado («RAM instalada: 16,0 GB»),
  después los juegos de módulos («2x16») y recién entonces una cifra suelta. Lo que el equipo SOPORTA, la
  VRAM y el espacio libre no son su memoria ni su disco.
- **Lo que el vendedor busca no es lo que vende** (`withoutSought`, en `mentions.ts`): «Características de la
  que busco: 512 GB, gráfica 3050, 16 RAM» se borra antes de leer cualquier dato, no sólo las piezas.
- **Placa dedicada sin modelo** («tarjeta gráfica NVIDIA GeForce», «RTX 6 GB»): se publica como «modelo sin
  indicar», sin `slug`. No tiene precio, así que el aviso no lleva total de piezas ni entra a oportunidades
  por ese total. Una foto nunca aporta una placa así.
- **Familias nuevas de procesador**: Core M, Atom, AMD serie E y Apple serie A. Una familia nueva va en
  `report.ts`, `app/utils/computadoras.ts` y `mcp/src/computers/recommend.ts`.

Medido contra la auditoría (errores que quedan / errores corregidos): RAM 64 / 226, discos 193 / 237, placa
34 / 299, procesador 54 / 226, tipo 48 / 394. Sobre 15.264 avisos cambia el tipo de 1.079: 217 que se
rechazaban ahora entran y 457 que se publicaban salen. El lector tarda alrededor de 1 ms por aviso.

**Lo que queda mal**: cuando el título y la descripción se contradicen («RTX 3060» arriba, «RTX 3070» abajo)
gana el título; un equipo vendido junto con una impresora, un monitor o un televisor sigue siendo ambiguo; y quedan los
discos que la auditoría vio y el lector todavía no (193).

## Avisarme (28/12/2026)

El directorio y las oportunidades guardan una alerta `computer-search`; los componentes, una `pcpart-search`.
Un dato que llega después (placa leída de una foto, oportunidad) también avisa. Un campo filtrable nuevo que
pueda llegar tarde se suma a `COMPUTER_MARKS` (`app/server/utils/listingAlertGoods.ts`). Ver
`docs/app/RENTAL_ALERTS.md`.

## Piezas por modelo y «¿hay algo mejor por la misma plata?» (28/12/2026)

Diseño: `docs/superpowers/specs/2026-12-28-componentes-pc-por-modelo-design.md`.

| página | qué contesta |
|---|---|
| `/componentes-pc-uruguay/<pieza>` | cuántos avisos hay de cada modelo, nuevos y usados, y desde cuánto |
| `/componentes-pc-uruguay/<pieza>/<modelo>` | los avisos de un modelo y si por ese precio hay otro mejor |

Siete piezas (`PC_PIECES` en `app/utils/pcModels.ts`); los gabinetes no tienen modelo y su casillero abre el
directorio. Un modelo de placa junta sus variantes de memoria (`pcModelKey`): la página muestra cada una con su
precio. Todo sale de las ofertas en memoria (`app/server/utils/pcHub.ts`, una vez por lectura de la base): no hay
job ni colección nuevos.

**El comparador** (`app/utils/pcBetter.ts`, `GET /api/computadoras/mejor?modelo=&estado=&precio=`) busca, de
cualquier marca, un aviso que cueste lo mismo o menos (hasta 2 % más) y rinda claramente más: 10 % en placas,
15 % en procesadores, y más de 3 puntos del índice. Se compara el cuadrado del índice, que es la raíz del
rendimiento. Reglas, todas por un caso real:

- El candidato necesita precio creíble, moneda dicha y mediana de su mismo estado. Si su precio es una excepción,
  se dice cuánto se pide normalmente.
- Contra una usada, el mismo modelo nuevo por lo mismo o menos también es una respuesta (138 avisos usados el
  28/12/2026 pedían al menos lo que vale nuevo).
- Contra una pieza nueva, una usada se ofrece aparte y sólo si le gana a lo mejor que se consigue nueva.
- Una placa sin drivers para juegos nuevos (anterior a 2018) no le gana a una que los tiene; las de estación de
  trabajo no se comparan; un Ryzen X3D sólo contra otro X3D, porque el índice no mide su caché.
- RAM: mismo tipo y formato, más GB. Disco: tecnología y tamaño. Fuente: sólo certificadas.
- Mother, cooler y gabinete no tienen «mejor».
- El índice de un procesador suma todos sus núcleos, así que uno con núcleos más de 15 % más lentos no se llama
  mejor (`pcCoreSpeed`): el Ryzen 5 4500 le gana en el índice al i3-12100F y pierde en juegos. De un Xeon o un FX,
  que no están en esa tabla, no se afirma nada.
- Por rendir parecido y costar menos no se ofrece un procesador que pide otra mother o deja sin imagen.
- «Más barata» nombra el modelo con su memoria, y primero la de más memoria: una 5060 Ti de 8 GB no es la de 16.
- Cada opción trae lo que se pierde o hay que revisar: menos memoria, otra mother (también con el mismo zócalo, si
  no comparten ninguna), otra fuente o un cable, sin DLSS, sin gráficos integrados o con unos bastante peores.

El consejo depende de leer bien la pieza: en una placa suelta la memoria vale en cualquier lugar del título
(`withTitleVram`, sólo una con la que ese modelo salió de fábrica), un disco suelto es NVMe si el título lo dice en
cualquier lado y SATA si dice «M.2 SATA» o niega el NVMe («NOT for NVMe Slots») (`looseDrive`), una memoria es de
notebook si lo dice el título o, cuando éste calla, la descripción (`readSodimm`; lo que pide a cambio no cuenta), y una placa externa Thunderbolt no es una placa de video.
Un «SSD M.2» a secas puede ser SATA: figura como NVMe en la lista y no se recomienda. En discos, memorias y fuentes
una página junta varios modelos, así que «sin uso» se dice «del mismo tipo y capacidad» y entre dos NVMe se avisa que
puede ser más lento. «4 TB o más» se compara con el tamaño del aviso que tiene ese precio.

**Las fotos.** Cada modelo lleva la de una tienda, si no la de Mercado Libre y si no la de Marketplace. El 29/12/2026
57 de 378 modelos sólo tenían fotos de Marketplace, que vencen o se borran. Para esos, cada corrida del job recuerda
la última foto de producto que hubo, y la diaria busca las que falten en Mercado Libre de Argentina y México
(`classes/computadoras/modelPhotos.ts`, `computermetas` `uy-computadoras-fotos`). La horaria no busca: el puente a esa
hora es de otros jobs. Se acepta sólo si el mismo lector de los avisos reconoce esa pieza en el título y no nombra un
accesorio; de esas búsquedas no sale ningún precio. Un gabinete o un cooler «básico» no lleva foto de referencia: su
clave junta aparatos distintos. Una foto equivocada suele ser un aviso mal leído (una mother «DDR4 4 DIMM» figuraba
como memoria de 4 GB): se corrige en `isSinglePart`, que además lo saca de la lista, de los precios y del comparador. En el sitio es el respaldo
(`backup` del modelo, `stock` del aviso): aparece si la foto falta o no carga, y en un aviso dice «Foto de referencia».

**Lo que se espera.** Las ofertas viven en la memoria del proceso y se releen cada cinco minutos en segundo plano
(`server/utils/keptFresh.ts`): el 29/12/2026 quien llegaba justo al vencer esperaba la lectura entera, a veces más de
diez segundos. Con la base caída se sigue mostrando lo último hasta dos horas; pasado ese
rato, o si el proceso estuvo dos horas sin pedidos, el siguiente espera la lectura.

La tarjeta del directorio muestra una línea con la mejor opción (`pcBetterForOffer`) y, si corresponde, «Va en otra
mother», «Puede traer menos memoria», «Pide un cable de la fuente» o «Puede ser más lento»; el «Cambiar» del armador no.

Se indexan las piezas con 20 avisos y los modelos con 8 y un precio claro (`pcModelIndexable`, el mismo piso que usa
el sitemap). Leyendo las comparaciones de las 5.583 ofertas reales se corrigieron quince niveles de
`classes/computadoras/performance.ts` que daban mal consejo: la Arc A750 le ganaba por 45 % a la RX 6600.

## Lo que queda

- Puntajes medidos por modelo: el índice de rendimiento usa niveles propios por gama y generación.
  PassMark prohíbe copiar; Blender Open Data se declara libre de derechos y es el candidato para
  reemplazarlos por una medición por modelo.
- r/UruguayMarketplace como fuente; las tiendas que no son WooCommerce (Banifox, Infinit, PC Store…).
