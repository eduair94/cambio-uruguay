# Descuentos con tarjeta: dos fuentes (Bankos y Tengui)

`/descuentos-con-tarjeta-uruguay` y su familia (emisor, rubro, marca, local, «cerca mío», el
análisis por banco) leen UN catálogo que junta dos fuentes:

| fuente | cómo llega | quién la escribe |
|---|---|---|
| **Bankos** | API viva, memoizada 30 min por proceso; si falla, el respaldo `bankossnapshots` | `currency-bankos` (diario) y `currency-discounts-refresh` |
| **Tengui** (`com.favageek.descuentos`) | sólo de Mongo: `kinguisnapshots/latest` | `currency-kingui` (diario) y `currency-discounts-refresh` |

El app **nunca** le pide nada a Tengui por pedido: lee el snapshot que el job ya cruzó con Bankos.

## Cada cuánto se actualiza

Las corridas diarias (08:33, 08:37 y 08:41 UTC) rehacen todo. Entre ellas, `currency-discounts-refresh`
(`sync_discounts_refresh.ts`, cada dos horas) mira si algo cambió y rehace sólo eso:

| qué | cómo se mira | cuándo se rehace |
|---|---|---|
| Bankos | un pedido; se compara la huella del contenido (`contentHash`) | siempre que conteste |
| Tengui | dos `HEAD` con `If-None-Match` (los `ETag` de la última lectura, en `etags`) | en el acto si publicó otra versión |
| páginas oficiales de los emisores (~680, de a una por segundo y por sitio) | no se puede saber sin leerlas | con cada cruce nuevo y, si no hubo ninguno, a las 11 h |
| topes y vigencias | una página por banco | a las 11 h |

Un cambio sólo de Bankos espera a que el cruce tenga cuatro horas: el sitio ya lo sirve en vivo.
Las reglas son puras y están en `classes/discountsync/plan.ts`. Cada paso falla por separado y deja
lo publicado como estaba. Si ningún emisor contesta, la corrida no publica un cruce sin contrastar.
`kinguisnapshots.checkedAt` es la última vez que se miró, hubiera cambios o no; `generatedAt`, la
última que se rehízo.

El app guarda cada catálogo 30 min en memoria: un cambio se ve, a lo sumo, media hora después.

## Dónde vive

- `app/utils/discountCatalog.ts` — la fusión, pura: `mergeDiscountSources(bankos, kingui, { today })`.
- `app/server/utils/kinguiCatalog.ts` — el cargador del snapshot (30 min de memoria, nunca lanza).
- `app/server/utils/bankos.ts` — `getDiscountCatalog()` (las dos fuentes) y `getRawCatalog()`
  (Bankos solo).
- `app/server/utils/bankosCatalogIndex.ts` — los índices por catálogo; recibe aparte el catálogo
  que decide las páginas de marca.

## Quién lee qué

| lector | catálogo | por qué |
|---|---|---|
| `/api/bankos/discounts`, `/cerca`, `/brands`, `/analysis`, `/marca/<slug>`, `/location/<id>` | `getDiscountCatalog()` | es la cobertura que ve la gente |
| qué marcas tienen página y con qué slug; sitemap; `/api/stores/<slug>` | Bankos solo | ver «Páginas» |
| tarea `bankos:alerts` | `getDiscountCatalog()` | avisa de lo que ve la gente; desde el 19/12/2026 lleva un libro de ofertas activas con huella (ver «Alertas») |

## Reglas de la fusión

1. **Nada de Bankos se pisa ni se muta.** Sin Tengui, `mergeDiscountSources` devuelve el MISMO
   objeto de Bankos. Con Tengui devuelve contenedores nuevos; los índices memoizados por objeto
   (`WeakMap`) siguen valiendo. Un par emisor+marca que está en las dos conserva el texto, los días
   y los ids de Bankos; las ofertas de Tengui van al lado en `offers`, cada una con su fuente.
   Nunca se concatenan textos ni se unen días o condiciones de dos fuentes.
2. **La identidad la resuelve el job** (`bankosBrandId`). Acá no se compara ningún nombre. Una marca
   nueva usa el id `kingui-…` del snapshot; un local nuevo, `kingui-<hash de marca+coordenada>`
   (cumple `BANKOS_LOCATION_ID_RE`).
3. **Cada nivel `{ productos, pct }` es una oferta propia** (`DiscountOffer`), con SUS productos y SU
   porcentaje. No hay «máximo para todos». El id de la oferta es `id de la fuente ~ productos ~ tipo`:
   no cambia cuando cambia el porcentaje o el texto (eso es la huella, no la identidad).
4. **Crédito o débito**, en este orden: los productos del nivel → lo que el titular o las condiciones
   dicen explícitamente («tarjeta» sola no dice nada) → el tipo de Bankos para el mismo par → si nada
   alcanza, `unknown`: el par se lista en los dos con `kindUnconfirmed` y el texto lo aclara.
5. **Días.** Los siete = todos los días, confirmado. Sin lista (o con un día ilegible) el par lleva
   `daysUnconfirmed`: entra en «hoy» como día no confirmado y ninguna pantalla dice «todos los días».
6. **Vigencia.** Una oferta con fecha de fin pasada o de inicio futura (hora de Montevideo) no entra.
   Una fecha ilegible no la saca.
7. **Locales.** Un punto de Tengui a ≤ 300 m de un local que Bankos ya tiene de la misma marca es el
   mismo local geocodificado distinto: no suma pin (medido el 19/12/2026 sobre 3.581 puntos de marcas
   compartidas: 1.835 a ≤ 10 m, 779 entre 10 y 150 m, 822 a más de 500 m). A ≤ 15 m además le presta
   su dirección y su ficha de Google Maps al local de Bankos (sólo lo que le falta: nunca lo pisa).
   Una marca sin coordenadas entra como marca, sin local inventado. Un punto que la ficha oficial del
   emisor contradice ya no llega acá: lo saca el job (ver «Contraste con la ficha oficial»).
8. **Alcance por sucursal** (`branchScope`). Un departamento se resuelve por el departamento que
   cierra la dirección del local; otro texto sólo si es una dirección o localidad que la dirección
   contiene. Si el par sólo tiene ofertas con alcance, lleva `onlyLocationIds` y las listas por local
   lo muestran sólo ahí. Un alcance que no se puede ubicar («Centro») deja el par sin ningún local:
   nunca se aplica a todas las sucursales.
9. **Rubros.** Tabla explícita subrubro → rubro del sitio (`KINGUI_SUBCATEGORY_MAP`,
   `KINGUI_CATEGORY_MAP`); lo que no está va a «Otros».
10. **Texto para las pantallas que leen la forma de Bankos.** Un par que sólo publica Tengui recibe
    `creditDescription`/`debitDescription` armados de sus datos: el titular si ya dice el número; si
    no, el número adelante; con varios niveles, «Hasta N% de descuento según la tarjeta».

## Alertas

La tarea diaria `bankos:alerts` (`app/server/tasks/bankos/alerts.ts`; las decisiones, puras, en
`app/utils/bankosAlerts.ts`) avisa por correo y notificación de tres cosas: un descuento **nuevo**,
uno que **cambió** (porcentaje, productos, condiciones, días o vigencia) y uno que **volvió**. Un
descuento que se va queda inactivo en el libro, sin aviso.

- **Identidad: un id por beneficio, nunca dos.** Un par emisor+marca con ofertas de Tengui se sigue
  por ESAS ofertas, una por id (`<emisor>~<marca>~<id de la oferta>`); el texto de Bankos del mismo
  par no es un segundo id, así que el mismo beneficio visto por las dos fuentes no se avisa dos
  veces. Un par sin ofertas se sigue por el texto de Bankos, uno por tipo de tarjeta
  (`<emisor>~<marca>~bankos~c|d`).
- **Huella.** De una oferta: porcentaje, extra, productos, tipo de tarjeta, días (y si están
  confirmados), alta, fin, condiciones (como conjunto: espacios, mayúsculas y orden no son un cambio)
  y alcance. Del texto de Bankos: el texto (sin mayúsculas, tildes ni puntuación: una frase
  retocada no es una novedad) y sus días. A→B→A son dos cambios y se avisan los dos.
  El id de una oferta de Tengui sin id nativo incluye su porcentaje: si el porcentaje cambia, se
  avisa como «nuevo», no como «cambió».
- **El libro** (`bankosalertstate`, `key: 'offers-v2'`) guarda cada id con su última huella, si
  está activo y el último día que lo estuvo. Los inactivos se guardan 180 días (y 20.000 como
  mucho), para reconocer una vuelta. Es una lista, no un mapa: los ids pueden tener puntos. El libro
  viejo de pares (`key: 'latest'`) quedó como estaba.
- **La primera corrida siembra en silencio**: sin libro, escribe todo lo activo y no avisa a nadie.
  Si se sembró sin Tengui, la primera vez que Tengui aparece sus pares también se siembran en
  silencio (`kinguiSeeded`).
- **Cambio de fuente = mismo beneficio.** Un par que pasa del texto de Bankos a ofertas de Tengui
  (o al revés) se vuelve a sembrar en silencio.
- **Una caída no es una novedad.** Sin Bankos (o con su mitad vacía) la corrida no escribe nada.
  Sin Tengui (estado distinto de `ok`/`stale`, o ningún par con ofertas), los pares que el libro
  sigue por Tengui quedan intactos: ni se inactivan ni pasan a Bankos, y la vuelta de Tengui no
  avisa nada. Si lo activo de hoy es menos del 60 % de lo activo del libro (sobre los pares que se
  comparan), la corrida no escribe y lo dice en su resultado. **Lo que venció por fecha no cuenta
  como caída**: el libro guarda el fin de cada oferta (`ends`) y una oferta que se va después de
  ese día se fue cuando tenía que irse. Medido el 19/12/2026: 1.715 de las 3.471 ofertas de la
  fuente terminan el 31/12; sin esa regla el 1 de enero la corrida saldría flaca, no escribiría, y
  al día siguiente otra vez, para siempre.
- **Lo que este libro no sigue.** En un par con ofertas de Tengui el texto de Bankos no tiene id:
  si Bankos publica ahí un medio de pago que Tengui no trae, sus cambios no se avisan. Es el precio
  de no avisar dos veces el mismo beneficio.
- **Uno por par.** Cada persona recibe a lo sumo una línea por emisor+marca y por corrida, con el
  evento más fuerte (nuevo > volvió > cambió), aunque se hayan movido varias ofertas del par. Una
  oferta de crédito va a quien tiene la de crédito de ese emisor, una de débito a quien tiene la de
  débito, y una sin tipo confirmado a quien tenga cualquiera de las dos, con la aclaración «sin
  confirmar si es con crédito o débito». Los textos que se envían son los de la fuente; ninguno dice
  «todos los días».
- **Departamentos.** La preferencia `alertDepartments` (vacía = todo Uruguay, lo que tiene toda
  cuenta vieja) se elige en el diálogo de avisos. Un beneficio entra si alguno de los locales donde
  aplica (los de su alcance, `onlyLocationIds`/`locationIds`, o si no todos los de la marca) cae en
  un departamento elegido. El departamento de un local sale de su dirección («…, Departamento de
  X», los de Tengui) o, si no, de su coordenada (`app/utils/alertDepartments.ts`: caja del
  departamento + capital más cercana, una aproximación). Una marca sin ningún local ubicado no está
  atada a un lugar y le llega a todos; un local cuyo departamento no se puede saber, o un alcance
  que no se pudo ubicar, no cuenta para un filtro.
- Se conservan los canales, los enlaces de baja, la agrupación por emisor, los topes por mensaje y
  la corrida única por día del clúster. El libro se escribe ANTES de enviar.
- **Sin cuenta, por correo (21/12/2026).** El diálogo ya no exige entrar: pide el correo y manda las
  tarjetas marcadas y los departamentos a `POST /api/bankos-alerts/subscribe`, con las mismas
  guardas que la alerta de cotización sin cuenta (campo trampa, límite por IP, prueba de trabajo,
  un correo cada 2 min por dirección, 300 confirmaciones por día en total). El pedido queda
  pendiente (`pending*`, 48 h) en un documento de `BankosUserCards` con `uid = email:<hash>` y la
  dirección en `guestEmail` (`select: false`); se activa sólo desde el enlace del correo
  (`/api/bankos-alerts/confirm`, GET pregunta y POST activa, para que un escáner de enlaces no lo
  active solo). La tarea le escribe a esa dirección en vez de preguntarle a Firebase; push no,
  porque un dispositivo sin cuenta no tiene quién lo maneje. La baja de un invitado borra el
  documento entero, dirección incluida. Las reglas puras en `app/server/utils/bankosGuestAlerts.ts`.

## Estado de cada fuente

Las respuestas de `/api/bankos/discounts` y `/brands` traen `sources`:

- `bankos.state`: `live` · `snapshot` (respaldo) · `down`.
- `kingui.state`: `ok` · `stale` (el job lleva más de 3 días sin escribir; se sigue usando) ·
  `expired` (más de 14 días: no se usa) · `missing` · `error`.

Una fuente caída no tapa a la otra: sin Tengui la salida es la de Bankos tal cual; sin Bankos (vivo
y respaldo) queda lo que publica Tengui, con los ids de Bankos de las marcas ya cruzadas. Si la base
deja de contestar, el cargador sigue sirviendo su última lectura buena y reintenta a los 5 minutos.

**Una sola lectura por proceso** (`getRawCatalog`, desde el 19/12/2026). El catálogo de Bankos pesa
~1,9 MB y de su objeto cuelgan la fusión y los índices. Dos reglas:

- Con la caché vacía, todos los pedidos que llegan esperan LA MISMA lectura.
- Con la caché vencida (30 min; 5 si se está sirviendo el respaldo) nadie espera: se sirve lo que
  hay y una sola lectura lo renueva por detrás. Si la API viva falla y el respaldo no es más nuevo
  que lo que ya está en memoria, se conserva el objeto: el mismo respaldo no rehace la fusión, y una
  lectura viva de hace media hora no se cambia por el respaldo de ayer. Si fallan la API viva y el
  respaldo, se sigue con el catálogo en memoria y se reintenta a los 5 minutos.

Antes cada pedido que llegaba durante una renovación hacía la suya: su descarga, su fusión y sus
índices. Con una ráfaga de rastreadores sobre las páginas de local eran decenas de copias vivas a
la vez, después de cada reinicio y cada media hora, con el heap del proceso en su tope: tres de
cinco deploys del 19/12 fallaron el chequeo de salud así.

## Páginas

La segunda fuente suma cobertura al buscador, no URLs:

- Qué marcas tienen `/marca/<slug>` y con qué slug lo decide **Bankos solo**. Con el catálogo
  fusionado la regla «≥ 4 locales o ≥ 2 emisores» habilitaría 162 páginas más (317 → 479, medido el
  19/12/2026) y un empate de nombre podría cambiarle el slug a una ya indexada. La página que existe
  sí muestra los emisores y locales de las dos fuentes.
- Un local `kingui-…` contesta en `/local/<id>` con la dirección de la fuente (sin consulta a
  Google), va `noindex` y no entra al sitemap.
- Los locales del sitemap se eligen sobre el catálogo **fusionado** (`loadIndexableBankosLocationIds`),
  con la misma regla que la página: uno que el contraste con la ficha oficial sacó, o donde ya no
  descuenta ningún emisor, no se declara aunque Bankos lo siga publicando (29/12/2026).
- **Todo local tiene cómo abrirse en Google Maps** (desde el 21/12/2026; antes sólo había «Cómo
  llegar», que traza un camino hasta un punto y no muestra el comercio). `buildLocationPlace`
  (`app/utils/bankosLocationPlace.ts`) elige la ficha exacta cuando la fuente la trae
  (`maps.google.com/?cid=…`, 1.380 de 5.044 puntos de Tengui; sólo enlaces https de Google) y, si
  no, una búsqueda del nombre con el mapa centrado en el punto. La sección «Datos del local»
  (`components/bankos/LocationDetailPlace.vue`) suma opiniones y horario de esa ficha, el teléfono y
  las direcciones que publica la ficha oficial del emisor con su enlace, y sitio/Instagram cuando no
  hay resumen de la marca. Todo viaja en `/api/bankos/location/<id>` (`place`); una respuesta vieja
  en caché sin `place` arma el enlace de búsqueda en el navegador.
- **El horario de Tengui viene de dos formas**: texto, o los períodos de Google Places
  `[díaAbre, minAbre, díaCierra, minCierra]` (0 = domingo). Hasta el 21/12/2026 el job descartaba
  los períodos (664 de 5.044 puntos sin horario); `formatKinguiHours` (`classes/kingui/hours.ts`)
  los escribe «Lun a Vie 09:00 a 18:00 · Sáb 10:00 a 13:00 · Dom Cerrado» y devuelve `null` ante
  cualquier período que no cierre (más de un día, 24 h o más, día fuera de rango).

## Contraste con la ficha oficial (`classes/kingui/official/`)

Tengui ubica cada comercio buscándolo por nombre en Google, y un homónimo entra como un local más.
El caso que lo destapó (reporte de un lector, 21/12/2026): «Alma Boutique», adherida a Club El País
en Punta Carretas Shopping, aparecía además en Santa Rosa (Canelones), donde hay otra tienda que se
llama parecido y no está adherida. Bankos tenía un solo local; la ficha oficial dice uno solo.

Antes de publicar, `currency-kingui` lee la página oficial de cada beneficio y la contrasta con
los locales. **La página del emisor es la última palabra sobre dónde vale SU beneficio** (pedido del
dueño, 21/12/2026): ni que Tengui ni que Bankos tengan el local lo salva si el emisor lo pone en otro
lado. Los lectores (`classes/kingui/official/`), todos con la misma forma (`OfficialListing`: locales
con texto, departamento, punto o enlace de Maps; o departamentos; o «toda la cadena»):

| Emisor | Página | Qué trae | Cómo se lee |
|---|---|---|---|
| Club El País | `/comercio/<slug>/`, una por comercio | `lugar-comercio` (dirección o «Ver Sucursales») y `telefono-comercio` | UA del bot; robots.txt sólo cierra `/wp-admin/`; hasta 400 |
| BBVA | `/personas/productos/tarjetas/descuentos/<rubro>/<comercio>.html` | bloque `promodetail__text`: «Local:», «Locales en Maldonado:», «Montevideo:», «Dirección:», cada local con su «(ir)» a Google Maps (a veces el enlace sólo está en `aria-label`); «Consulta las sucursales adheridas» = toda la cadena | **UA de navegador + cabecera `x-cambio-uruguay-bot`**: BBVA contesta 403 a todo agente que diga «bot», robots.txt incluido; su robots.txt permite todo salvo `*.content.html`, que no se pide. La misma excepción que `classes/stores/net.ts` y el lector de TikTok; hasta 600 |
| Santander | `/beneficios/<slug>` | un `article` por local con nombre, dirección, teléfono y `google.com/maps/dir//lat,lng` = **el punto exacto** | UA del bot; robots.txt sólo cierra rutas de Drupal; hasta 500 |
| Scotiabank | una sola página (`pushBenefit({...})`, la misma que lee `classes/bankbenefits/scotiabank.ts`) | por beneficio, los **departamentos** donde vale | cruce por nombre IGUAL normalizado; dos vigentes del mismo nombre suman departamentos; uno nacional o con un lugar que no se reconoce = toda la cadena |

Una pausa de 0,9 s entre páginas del mismo sitio; los sitios, a la vez. Los enlaces cortos de Maps
de BBVA se resuelven leyendo SÓLO las cabeceras `Location` (sin pedir la página de Google; el punto
sale de `!3d…!4d…`, si no de `q=`, si no del `@` del encuadre, y tiene que caer en Uruguay). Las direcciones sin punto se geocodifican (`geocodeBranch`, el mismo proxy y la
misma regla de aceptación que el registro del BCU). Sin tope por corrida; con cinco pedidos seguidos
sin respuesta se deja para la siguiente y se conserva el punto que había. Enlaces y geocodificaciones
se guardan entre corridas en el snapshot (`officialCache`: 120 días un acierto, 14 un fallo).

**Un local contra un emisor** (`judgeIssuer`/`judgeSite` en `verify.ts`), por cada local publicado:

- **Coincide** si la dirección escrita coincide (misma puerta y una palabra de la calle, o dos
  palabras si una no tiene número; un código postal no es una puerta), si está a ≤ 300 m del punto
  del emisor, dentro de un lugar conocido que la página nombra (shoppings, aeropuerto) o a ≤ 2 km de
  la dirección oficial geocodificada.
- **Está en otro lado** si el punto del emisor queda a más de 1,5 km (entre 300 m y 1,5 km no dice
  nada), si el lugar conocido o la geocodificación quedan lejos, o si cae fuera del departamento que
  la página le asigna. **El enlace de Maps de BBVA contradice sólo si la dirección escrita lo
  corrobora** (`pinIsFirm`: su geocodificación o el lugar que nombra a ≤ 2 km del enlace): lo pega
  una persona y a veces apunta a otro lado (Dollar Car Rental escribe «Gorlero 993», Punta del Este,
  y enlaza el aeropuerto, a 18 km). Sin corroborar, decide lo escrito. El punto de Santander sale de
  su sistema y vale solo. La misma dirección escrita igual (≥ 12 letras) coincide aunque no tenga
  puerta: Santander copia la de Google («Av. Giannattasio, 15000 Ciudad de la Costa…»). Los departamentos se comparan con cajas (las de `app/utils/uruguayBounds.ts`,
  copiadas y vigiladas por `officialDepartmentsParity.test.ts`) con margen: en los bordes no descarta
  (Las Piedras cae en la caja de Montevideo).
- El emisor contradice al local sólo si TODOS sus locales publicados lo ponen en otro lado. Un
  emisor que publica sólo departamentos (Scotiabank) lo contradice si el local cae fuera de todos;
  dentro no lo confirma. Una página ilegible, vacía o de «toda la cadena» no dice nada.

**Qué se hace con el veredicto**, por marca:

1. **Locales que el emisor publica y nadie tiene** se agregan, sólo con punto firme del emisor
   (Santander, o el enlace de Maps de BBVA corroborado por su dirección) y si no hay otro local de la
   marca a ≤ 300 m ni con la misma dirección escrita: sin duplicados. Llevan `official: {bankId, url}` y la página
   del local dice «Este local lo publica <emisor> en su lista de locales adheridos».
2. **Un local de Tengui que todos los emisores de la marca contradicen** sale del mapa
   (`droppedPoints`, con el motivo). «Todos» cuenta también los pares de Bankos: si un emisor que no
   se pudo contrastar (OCA, BROU, Itaú…) descuenta la marca, el local se queda.
3. **Un emisor que contradice a un local, aunque otro lo cubra**, deja de valer AHÍ: el job escribe
   `officialExclusions: [{bankId, points}]` y el app (`applyOfficialExclusions` en
   `app/utils/discountCatalog.ts`) convierte esos puntos en `onlyLocationIds` del par de ese
   emisor, **también si el par es de Bankos**, sin tocar un objeto de Bankos. Es el mismo mecanismo
   del alcance por sucursal, así que el mapa, las listas por tarjeta, «también descuenta con…», los
   avisos y la página del local (`offersAtLocation` en `bankosCatalogIndex.ts`) lo respetan solos.
4. **Un local (de Tengui o de Bankos) que después de eso ningún emisor cubre** sale de la marca y su
   URL da 404.

El resumen va en `kinguisnapshots.verification` (`pointsDropped`, `pointsScoped`, `bankosHidden`,
`sitesAdded` y muestras con el motivo) y el log de la corrida lo lista. La página leída viaja a la
ficha del local como `officialListings` («Según BBVA, el beneficio vale en …»; con más de 4
direcciones, «en N locales»; con departamentos, «en Maldonado y Rocha»). Una falla de toda la etapa
deja el snapshot como antes, sin contraste. `--no-official` la saltea.

Primera medición (21/12/2026, sólo Club El País): 173 fichas leídas, 3 locales sacados (Alma
Boutique en Santa Rosa; dos de Garnié).

Con los cuatro emisores (corrida en seco del 21/12/2026 contra los datos de producción, sin
escribir): 959 fichas (BBVA 280, Santander 266, Club El País 173, Scotiabank 240), 802 marcas
contrastadas, 1.135 locales confirmados y 551 sin veredicto. Primera corrida, con la caché vacía:
53 puntos de Tengui sacados, 93 locales de Bankos ocultos, 67 con alcance por emisor y 29
agregados. La segunda, con la caché de la primera (lo que pasa en producción al día siguiente):
40, 87, 67 y 15. Entre las dos entraron además las reglas de la dirección idéntica y del pin de
BBVA corroborado (Burger Time y Dollar), así que la baja no es sólo la caché; el resto la explica
el tope de 150 geocodificaciones por corrida que había entonces (se sacó el 29/12/2026). Revisadas a mano las muestras: los casos de Scotiabank
por departamento coinciden con su página (Bar Arocena y Luccianos sólo en Punta del Este, Meat
Boss en Montevideo, Pastrami en Canelones, Pura Vida en Rocha).

Pendiente: BROU (sus páginas remiten a una lista de locales aparte), Itaú (páginas por
departamento, no por comercio), OCA (todo a HandyOCA) y Mercado Pago no tienen una página por
comercio que diga dónde: sus locales no se contrastan. Las marcas que sólo publica Bankos (sin
Tengui) tampoco: el contraste parte de los enlaces de las ofertas de Tengui.

Abrir esas páginas a los buscadores es un cambio de tráfico: lleva su fila en
`docs/seo/experiments.json` y respeta las ventanas abiertas.

## En pantalla (`/descuentos-con-tarjeta-uruguay`)

Lo que la lista necesita además de los locales viaja en la misma respuesta de
`/api/bankos/discounts`, en campos nuevos; los viejos no cambian:

- `brandFacts[brandId]`: opiniones **con su cantidad**, nivel de precio, `firstSeenAt` y las ofertas
  de los emisores pedidos, compactas (`CompactOffer`: productos, porcentaje, días, fin, alcance y el
  tope como frase). Una vez por marca, no en cada local.
- `brandOnly`: una fila por marca con beneficio y **sin ningún local ubicable** (`brand-<id>`, o
  `kingui-brand-<id>` si la marca es de Tengui; `brandOnly: true`). Van aparte de `items`, que es lo
  que se dibuja: están en la lista, nunca en el mapa, ni en «cerca mío», ni en «esta zona», y no
  tienen ficha de local. Sólo las recibe quien las pide (`flattenForBanks(..., { brandOnly: true })`).
- `products`: el catálogo de productos de la fuente para los emisores pedidos.
- `today`: el día de Montevideo con que el servidor decidió la vigencia.

**Cuánto me toca** (`app/utils/discountOffers.ts`, `resolveOffers`). Cada nivel `{ products, pct }`
es una oferta aparte; se comparan productos, no se lee una frase:

- La tabla `SOURCE_PRODUCT_IDS` dice a qué productos de la fuente equivale cada producto que el
  visitante puede elegir (#884). Es explícita y a mano: sin fila, no hay equivalencia y el número
  queda como techo. Una fila **vacía** es una afirmación: la fuente no tiene ofertas propias para
  esa tarjeta (Itaú débito común), así que sólo le tocan las ofertas sin productos.
- El número es exacto sólo si la oferta de mayor porcentaje le toca seguro a su tarjeta, no hay otra
  con otro porcentaje (por día, por local) y el tipo de tarjeta está confirmado. Si no eligió
  producto, es exacto sólo cuando la oferta no nombra productos o nombra **todos** los del emisor.
  Lo demás es «hasta N%».
- La frase de Bankos del mismo par es **otro candidato**, no se mezcla: gana el mayor y las dos se
  leen en «Condiciones». Un par que sólo publica Tengui no suma su frase armada.
- Una oferta con alcance cuenta sólo en sus locales; una vencida no cuenta; `kind: unknown` se
  lista en crédito y en débito, nunca como exacta, y la fila lo dice. Sin días confirmados la fila
  dice «no confirma qué días rige»: nunca «todos los días».
- Itaú débito pasó a tener producto (Común, Volar, Personal Bank): Tengui publica ofertas sólo para
  Volar y Personal Bank, y los textos de Bankos nombran «Volar» (98 locales el 19/12/2026), que el
  lector de textos ahora reconoce como producto.

**Orden.** Además de «Mayor descuento»: «Mejor valorados (con opiniones)» por
`(nota × n + 4,3 × 50) / (n + 50)`, «Más opiniones» y «Nuevos» (`firstSeenAt`; la marca lleva la
etiqueta «Nuevo» 14 días). Sin cantidad de opiniones no hay puntaje pesado: esas van después.

**Condiciones y reportar un error** (`components/bankos/OfferConditionsDialog.vue`). Se piden al
abrir, de a una marca: `GET /api/bankos/offers/<brandId>` (`brandOffersDetail`). Cada emisor trae la
frase de Bankos y las ofertas de Tengui **por separado y con el nombre de la fuente y su fecha**;
las bases se enlazan sólo si son una dirección web. El reporte usa el buzón del sitio
(`/api/site-feedback`, tipo `bug`) con marca, emisor y oferta; no escribe en el catálogo.

**Logos.** El snapshot trae logo para ~1.400 marcas, todos alojados en un servicio gratuito del
autor de la otra aplicación. No se enlazan: `ownLogoUrl` sólo deja pasar una imagen de
`fotos.cambio-uruguay.com`. Mostrarlos pide antes copiarlos a nuestro bucket desde `currency-kingui`.

Lo que todavía lee sólo la frase: las páginas por banco, por rubro y «cerca de mí» (reciben los
pares nuevos con su texto armado, sin el detalle por producto) y los avisos de descuentos nuevos.

## Tarjetas emitidas en el exterior (`/descuentos-tarjetas-extranjeras-uruguay`)

Página aparte, a propósito: el buscador pregunta «¿qué tarjeta uruguaya tenés?» y acá lee un
visitante con la tarjeta de su país. Junta dos beneficios y no los mezcla:

- **IVA cero de temporada** a no residentes. Las operaciones y condiciones son del Decreto 279/024
  (`TOURIST_VAT` en `app/utils/foreignCards.ts`); las **fechas** salen de
  `IVA_RULES.seasonalWindows` (`app/utils/ivaStatus.ts`), la misma ventana que usa
  `/retirar-efectivo-uruguay`, así las dos páginas no pueden decir cosas distintas. Temporada
  2026/27: Decreto 271/026, del 15/11/2026 al 30/4/2027, leído en IMPO el 19/12/2026. Cada
  temporada es un decreto nuevo: se carga una ventana más, nunca se extiende la anterior.
- **Descuentos de bancos a clientes de otros países.** Quién entra y dónde están las bases lo lee
  una persona en el sitio del banco (`FOREIGN_CARD_PROGRAMS`, hoy Scotiabank para clientes de
  Chile, Perú y México, leído el 19/12/2026). La **lista de comercios** es el bloque
  `data.foreignProducts` del snapshot de Tengui, que el job guarda crudo;
  `normalizeForeignCards()` lo normaliza al servirlo (`/api/bankos/foreign-cards`).

Reglas del normalizador (precisión sobre recall, `app/tests/unit/foreignCards.test.ts`):

- Una oferta sin banco, con un porcentaje imposible o que no nombra un producto extranjero conocido
  no se publica. Una vencida tampoco.
- Días que la fuente no dice quedan en «No confirma qué días rige», nunca en «todos los días». Sin
  fecha de fin se dice «Sin fecha de fin publicada», nunca «sin vencimiento».
- El alcance de la oferta («Punta del Este») filtra los locales: una cadena con locales en todo el
  país muestra sólo los de la zona del beneficio. La fuente a veces deja la preposición pegada («del
  Punta del Este»); `cleanScope` saca sólo partículas en minúscula.
- Cada oferta es su propia fila de la tabla.
- Los enlaces de la fuente a cada comercio (Instagram, linktr.ee) no se publican.

Lo que la página no afirma: que el descuento del banco y el IVA cero se sumen. Ninguna de las dos
fuentes lo dice y la página lo declara.

Si el snapshot falta o venció, la página sigue en pie con la norma y el programa del banco, y dice
que no pudo leer la lista. Está en el menú (sección bancos), en el tema de tarjetas, en la barra
de familia de «Tarjetas de crédito» y enlazada desde la guía de IVA con tarjeta. Fila en
`docs/seo/experiments.json`: `descuentos-tarjetas-extranjeras-pagina-nueva`.

## Medido el 19/12/2026 (snapshot de las 04:05 UTC contra el catálogo vivo)

| | Bankos | con Tengui |
|---|---|---|
| marcas | 2.558 | 3.856 (388 sin coordenadas) |
| pares emisor+marca | 2.743 | 4.143 (1.835 en las dos) |
| locales | 4.946 | 7.276 |
| páginas de marca | 317 | 317 |

7.030 ofertas estructuradas; 117 sin tipo de tarjeta confirmado; 75 con alcance, 7 sin ubicar.
La fusión tarda ~150 ms y se hace una vez por catálogo de Bankos, por snapshot de Tengui y por día.

## Pruebas

`app/tests/unit/discountCatalog.test.ts` (la fusión), `discountCatalogServer.test.ts` (cargador,
listas por local, páginas de marca, filas de marca sin local, ofertas por nivel, condiciones por
fuente), `kinguiCatalog.test.ts` (el snapshot y su estado), `discountOffers.test.ts` (cuánto me
toca, puntaje pesado, fechas, tope, logos), `bankosAlertsLedger.test.ts` y
`alertDepartments.test.ts` (las alertas), `tests/e2e/bankos-offers.spec.ts` (la pantalla, con la
API simulada, a 360, 740 y 1280 px), `foreignCards.test.ts` (tarjetas del exterior) y
`tests/e2e/foreign-cards.spec.ts`. El local: `bankosLocationPlace.test.ts` (el enlace a Google Maps,
opiniones, ficha oficial). El job: `tests/kingui/native.test.ts`, `hours.test.ts` (horario en
períodos) y `official.test.ts` (ficha de Club El País y el contraste, con el caso de Alma Boutique).

## Qué es cada comercio nuevo (`currency-bankos-brands`)

Las marcas que sólo publica Tengui aparecen en el buscador con su rubro y nada más, igual que
pasaba con las de Bankos antes de ese job. Desde el 19/12/2026 el job las suma a su lista:

- **Sólo las que no tienen `bankosBrandId`.** Una marca que el cruce ató a Bankos ya se pregunta
  con el id de Bankos; preguntarla otra vez con el id de Tengui duplicaría el resumen.
- **Sólo con alguna oferta vigente**: una marca sin ofertas no se muestra.
- **Detrás de las de Bankos.** `dueAcrossSources` reparte el presupuesto de la corrida
  (`BANKOS_BRANDS_MAX`, 400): primero las de Bankos, nuevas y vencidas, y lo que sobra para las de
  Tengui. Sumar ~1.300 marcas no atrasa ninguna relectura de las que ya tienen página.
- **Si el snapshot de Tengui falta, no se lee o tiene más de 14 días**, la corrida sigue con
  Bankos solo y lo dice en el log.
- Una marca sin local con coordenadas se pregunta sin inventarle una cantidad de locales.

La ficha se guarda en la misma colección (`bankosbrandinfos`) con el id `kingui-*`, que es el que
lleva la marca en el catálogo unido: `/api/bankos/brand-info` la devuelve sin cambios. No nace
ninguna página: un local de Tengui sigue en `noindex` aunque su marca tenga resumen
(`locationPageIndexable`).
