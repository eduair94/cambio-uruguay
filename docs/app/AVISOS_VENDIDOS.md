# Avisos vendidos y retirados (`/avisos-vendidos-uruguay`)

Qué se vendió, se alquiló, se reservó, se pausó o se retiró de cada directorio en los últimos 60 días,
con el último precio que **pedía**. Pedido del dueño (25/12/2026): «sección que permita ver qué se
vendió / publicaciones pausadas», para todos los directorios.

- Job: `currency-closed-listings` (`sync_closed_listings.ts`, `55 * * * *`), código en
  `classes/closedlistings/`. Lee lo que ya guardaron las cosechas; lo único que le pregunta a un portal
  es si un aviso de InfoCasas, Casasweb o Gallito que dejamos de ver está dado de baja.
- App: una página por directorio, con **su misma interfaz** (dueño, 26/12/2026: «los vendidos deberían
  usar la misma interfaz que su respectivo producto y tener cada uno su propia página»). La lista está en
  `utils/closedPages.ts`; `/avisos-vendidos-uruguay` es el índice. Ver «Las páginas».
- APP DB: `closedlistings` (una fila pública por aviso, armada campo por campo) y
  `closedlistingmetas` (`key: uy`: conteos por rubro y estado, `generatedAt`).

## Qué se afirma

| Estado guardado | Qué se sabe | Cómo se lee |
|---|---|---|
| `sold` | Lo marcó quien publicó | «Vendido»; en alquileres, «Alquilado» |
| `reserved`, `paused` | Lo marcó quien publicó | «Reservado», «Pausado» |
| `removed` | Facebook contesta que el aviso ya no está | «Ya no está publicado» |
| `unlisted` | Su portal lo dio de baja (ver abajo cómo se sabe) | «Ya no está publicado» |

**Un aviso que se fue no es una venta.** Mercado Libre vence los avisos a los 30 días y cualquiera
puede borrar el suyo, así que `removed` y `unlisted` nunca dicen «vendido». En el orden por defecto (`certain`) van
primero los vendidos, después los reservados y pausados, y al final ésos. El precio va siempre con «Pedía»: por cuánto se cerró no lo
publica nadie.

La fecha de `sold`, `reserved`, `paused` y `removed` es el día que lo vimos así; la de `unlisted`, el
último que estuvo publicado.

## Lo que se vacía y lo que se dice

- **Aviso retirado por su dueño** (`removed`): lista y ficha usan la misma constante de
  `app/utils/closedRemoved.ts` (fotos, enlace y citas del vendedor); un alquiler, `withoutRentalAdvert`.
  `closedDirectory` exige el campo `removed`.
- **«Dueño directo» e inmobiliaria** en alquilados aceptan la evidencia de cuando el aviso estaba
  publicado, no sólo la de los últimos 30 días: nadie vuelve a leer un aviso que se fue.
- **MCP** (`get_car`, `get_used_computer`, `get_rental`): la respuesta empieza con «YA NO SE OFRECE» y
  trae `closed` (`mcp/src/closed.ts`). Sólo dice vendido o alquilado si lo dijo el aviso.

## De dónde sale cada fila

- **Facebook, en cada corrida**: `fbitemphotos` con `state` (lo escriben `currency-fb-sold` y
  `currency-fb-photos`, ver `FB_FOTOS.md`), cruzado con la fila de su directorio. Un aviso que está en
  dos directorios sale una vez, en el más específico (`FACEBOOK_ORDER`). Si su directorio ya podó la
  fila, la guardada se queda hasta cumplir los 60 días.
- **Autos y motos**: los `retiredAt` de Mercado Libre, Shopping de Autos y Julio. `isRelisting` saca los
  que el mismo vendedor volvió a publicar. La fecha es la última vez que se lo vio (`lastSeen`), no
  `retiredAt`, que llega dos barridas después.
- **Alquileres**: los que dicen «alquilado» o «reservado» en su propio título (`takenStatus`) y los de
  InfoCasas, Casasweb y El País (Gallito) que el portal confirmó dados de baja.
- **Viviendas en venta**: los de InfoCasas y Casasweb que el portal confirmó dados de baja. Pasan por
  `publicSaleListing`, el mismo filtro del directorio, así que un precio de relleno o en la moneda
  equivocada no sale.

## No haberlo visto no es que se haya ido

Medido el 25 y el 26/12/2026, abriendo los avisos que nuestras lecturas dejaron de ver:

| Portal | Resultado | Qué se hace |
|---|---|---|
| Mercado Libre, autos y motos | 32 de 32 «finalizada» o «pausada» (6 de 6 vivos sin ninguna de las dos) | se publican |
| Shopping de Autos, Julio | la página ya no existe | se publican |
| Otras automotoras | dejan la página del auto vendido en pie | afuera |
| InfoCasas, ventas | 12 de 24 seguían publicados | se le pregunta por cada uno |
| InfoCasas, ventas con `retiredAt` | 14 de 16 seguían publicados: la cosecha lo pone también cuando el vendedor oculta el precio | se le pregunta por cada uno |
| InfoCasas, alquileres | 3 de 14 seguían publicados | se le pregunta por cada uno |
| Mercado Libre, alquileres | muro de seguridad, también para los vivos (desde el 8/12; frena igual a `currency-rentals-ml-detail`) | afuera |
| El País (Gallito), alquileres | 6 de 43 seguían publicados, 8 sin aclarar (12 de 12 vivos, bien) | se le pregunta por cada uno |
| Casasweb, alquileres | 2 de 45 seguían publicados (12 de 12 vivos, bien) | se le pregunta por cada uno |
| Casasweb, ventas | 2 de 9 seguían publicados | se le pregunta por cada uno |
| TikTok, Instagram, alquileres.uy | sin medir (~280 en 60 días) | afuera |

Cómo dice cada uno que un aviso ya no está (`classes/closedlistings/portals.ts`):

- **InfoCasas**: una redirección que lo nombra (`?addeletedid=<id>`). Algunos borrados (2 de 24) van a un
  listado sin nombrarlo: eso y un 404 quedan «sin aclarar» y no se publican.
- **Casasweb** (`casasweb.com/<referencia>`): un 404 o una redirección al listado de su tipo y zona.
  Ninguna de las dos nombra el aviso.
- **Gallito** (`gallito.com.uy/property/<id>`, a donde se mudó El País Inmuebles): un 410, o una página
  200 que dice «Este aviso ya no está disponible. Lo dieron de baja». Uno vivo redirige a su dirección;
  un id que nunca existió contesta 404. Algunos dan una página 200 vacía: sin aclarar. El 25/12 se había anotado «la misma respuesta para vivos y
  borrados»: era un error de esa medición.

La baja de Casasweb y la de Gallito no nombran el aviso, así que serían también la respuesta a todo el día
que cambien sus direcciones. Por eso cada corrida les pregunta antes por tres alquileres vistos en los
últimos dos días (`needsControl`): si ninguno contesta «publicado», ese portal no se consulta en la corrida.

`classes/closedlistings/confirm.ts` pregunta a los tres a la vez, hasta 240 a InfoCasas (una por segundo)
y 120 a cada uno de los otros (una cada dos o tres segundos; Gallito contesta 429 si se lo apura): unos
9 minutos por corrida. Guarda cada respuesta
en la privada `closedlistingchecks` al recibirla y vuelve a preguntar a la semana por los que no estaban
dados de baja. Viviendas y alquileres se turnan en la cola. Cinco negativas seguidas (403, 429, 5xx o sin
conexión) cortan ese portal. La cola inicial de InfoCasas (13.800 avisos) se vacía en unos dos días y
medio; la de Gallito (1.900) y la de Casasweb (800), en menos de uno.

Para sumar un portal hay que medirlo primero: una muestra de los que dejamos de ver y otra de avisos
vivos como control.

Un precio que en esa moneda no pide nadie se deja vacío (`PESO_FLOOR`): Facebook rotula todo en pesos
y «950» por una PC son dólares. Tampoco se publica uno de relleno («$ 11.111», `isPlaceholderPrice`). Un aviso `removed` no lleva foto ni enlace: quien lo borró borró
también eso. Sólo se guardan fotos que no vencen.

## Copias enteras

Para mostrar un vendido con la misma tarjeta, los mismos filtros y la misma ficha que tenía publicado hace
falta la fila entera, y cada directorio la borra a su ritmo. Los alquileres son los más urgentes: una propiedad
cuyo aviso de Facebook se alquiló se borra en la hora siguiente, con fotos y descripción. Desde el
26/12/2026 `sync_rentals.ts` guarda antes una copia en la privada `rentalclosed`
(`classes/rentals/closed.ts`), con sólo los avisos que se cerraron, sin la identidad del cruce, sin el
contacto y sin el nombre de un particular; `sync_closed_listings.ts` hace lo mismo con los que un portal
confirmó dados de baja, mientras el directorio todavía los tiene (los borra a los 21 días). Las copias se
borran solas a los 90 días. Sus fotos de Facebook se conservan 75 (`FB_FOTOS.md`).

Cada directorio tiene su colección (`CLOSED_SNAPSHOTS`, `classes/closedlistings/snapshots.ts`) y la hace
quien sabe armar su fila. La lista de trabajo es la misma para todos: lo que `closedlistings` ya cuenta y
todavía no tiene copia (`wantedCopies`), lo vendido primero.

| Colección | Quién la escribe | De dónde |
|---|---|---|
| `rentalclosed` | `sync_rentals`, `sync_closed_listings` | la propiedad, antes de que se borre; un alquiler de Facebook que ya se había borrado se rearma de `rentaldepartures` y `rentalfacebookdetails` (`keepDepartedRentals`) |
| `equiparclosed`, `movilidadclosed`, `cortacespedclosed`, `carpartclosed` | `sync_closed_listings` | la fila pública, que sigue guardada con `unavailable` |
| `propertysaleclosed` | `sync_closed_listings` | el aviso crudo, por `publicSaleListing` al día que se lo vio |
| `computerclosed` | `sync_computadoras` | el aviso crudo, con los vigentes al lado (moneda e iguales); sin oportunidad |
| `carclosed` | `sync_autos`, 3.000 por corrida | ídem, con el consenso de su modelo, su costo y sus repuestos |
| `motoclosed` | `sync_motos` | ídem, con la cilindrada de su modelo |

Lo que no se puede armar (un precio imposible, una fila ya borrada) deja una marca `unbuilt` que ninguna
página lee, para no gastar el turno en lo mismo cada hora.

**Sin hueco entre la venta y la ficha.** Hasta el 29/12/2026 la copia esperaba dos pasadas (la lista a los
:55, la copia en la corrida siguiente del catálogo, el sello en el otro :55) y mientras tanto la ficha de lo
recién vendido contestaba 404, hasta unas dos horas. Ahora autos, motos, computadoras y alquileres leen
ellos mismos lo que la lista va a contar (`readClosedNow`), copian y sellan (`stampCopies`) en la misma
corrida que saca el aviso. Una copia hecha después de que empezó la pasada de los :55 no se borra aunque la
lista no la cuente todavía (`copyFate`, `justMade`): decide la pasada siguiente. Medido el 29/12/2026 en
producción: 0,3 s para los 2.858 cerrados de Facebook y 12 s para los 30.649 de todos los portales juntos
(cada job lee sólo los suyos).

**El bloque `closed`** hace publicable a una copia y lo pone `classes/closedlistings/stamp.ts`, con el
veredicto de `closedlistings`: estado, `certain`, `since`,
`listedSince`, `listedExact` y `days`. La fecha de publicación es la del portal (`fbitemdates` para
Facebook); si no la da, el primer día que lo vimos y `listedExact: false`, o sea «N días o más». Una fecha
del portal de más de dos años es de un aviso reusado y no cuenta. Un aviso que volvió pierde la copia; una vivienda que sigue ofrecida por otro aviso
no se muestra. La meta guarda por rubro cuántos hay y la mediana de días de los **vendidos** con fecha
del portal (`pages`, desde 10 ventas).

## Las páginas

| Directorio | Lo que ya no se ofrece |
|---|---|
| `/autos-usados-uruguay` | `/vendidos` |
| `/motos-usadas-uruguay` | `/vendidas` |
| `/computadoras-usadas-uruguay` | `/vendidas` |
| `/alquileres-uruguay` | `/alquilados` |
| `/venta-viviendas-uruguay` | `/vendidas` |
| `/equipar-casa-uruguay/productos` | `/vendidos` |
| `/monopatines-electricos-uruguay` | `/vendidos` |
| `/bicicletas-electricas-uruguay` | `/vendidas` |
| `/cortadoras-de-cesped-uruguay` | `/vendidas` |
| `/repuestos-de-autos-uruguay` | `/vendidos` |

No hay un directorio copiado: es el MISMO componente en «modo cerrado».

- **En el navegador** la página llama a `useClosedMode(rubro, facetas)` y monta su directorio dentro de
  `<ClosedPage>` (migas, título, en cuánto se vende, SEO y cómo leerla). Las piezas compartidas se
  adaptan solas con `useClosed()`: el panel de filtros suma los propios (`ClosedScopeFilters`), las
  etiquetas y el contador los incluyen, la vista rápida dice qué pasó y esconde el teléfono, y el
  asistente, los contactos, «Fuentes y cobertura» y el aviso de guardados no se dibujan. En el
  directorio queda pedir a `…/vendidos`, sumar `closed.applied()` y `closed.next()`, armar el orden con
  `useClosedSort` y poner `<ClosedMark>` en la tarjeta.
- **En el servidor** `closedDirectory(event, rubro, { match, respond })` corre el cuerpo de la API del
  directorio sobre la colección de copias: le saca a la consulta lo que exige seguir publicado
  (`lastSeen`, `unavailable`, `freshUntil`), suma los filtros propios y le pega a cada fila su bloque
  `closed`. La consulta de cada directorio está en `server/utils/closedMatch.ts`, que también usa el
  índice: los dos cuentan lo mismo.
- **Filtros propios** (`utils/closedScope.ts`): qué pasó (`cierre`), días publicado (`demora`), cuándo
  dejó de ofrecerse (`cerrado`) y el orden (`ordenCierre`: vendidos primero, los que se fueron más
  rápido, los que tardaron más, o el del directorio).
- **Qué se dice del tiempo**: «Se vendió en 12 días» sólo con `sold`; en los demás «Estuvo publicado 12
  días». Sin la fecha del portal, «12 días o más». La mitad del encabezado sale de los vendidos con
  fecha del portal, con los filtros puestos, y desde 10.
- **Lo más visto** de cada directorio conserva en su puesto lo cerrado, con la misma etiqueta (`MAS_VISTOS.md`).
- **La ficha** de un auto, una moto, una computadora, un alquiler o una vivienda cerrados es la misma,
  con el aviso arriba (`ClosedNotice`), sin teléfono y `noindex`. Los demás directorios no tienen ficha:
  la tarjeta va al aviso original, salvo que su portal lo haya borrado.

Un directorio nuevo: su fila en `CLOSED_PAGES`, su consulta en `CLOSED_MATCH`, su `vendidos.get.ts`, su
página de veinte líneas y su colección en `ClosedCopies.ts` y en `snapshots.ts`.

## Guardas

- Escribe sólo lo que cambió (`hash` por fila).
- Una mitad que respalda menos del 50 % de lo guardado (con 200 filas o más) no toca nada y sale con 1:
  es una fuente que falló, no un mercado que volvió a la venta.
- `classes/freshness/registry.ts` avisa si la corrida se atrasa y si un portal lleva 3 días sin contestar
  como siempre (`answeredAt.<portal>` de la meta).

Medido contra producción el 25/12/2026: 4,9 s para 27.800 filas, sin contar las preguntas.

## SEO

Cada página se indexa sin filtros y con avisos; con cualquier filtro, `noindex, follow`. Van al sitemap por
`UNLISTED_ROUTES` y no al menú: las enlazan su directorio y el índice, que sí está en el menú. Las fichas
cerradas son `noindex`. Las direcciones viejas del índice (`?rubro=autos&estado=vendido`) redirigen a la
página del rubro (`closedLegacyTarget`).
