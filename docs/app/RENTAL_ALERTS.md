# Alertas de búsqueda (viviendas, autos, motos, repuestos, computadoras, productos)

El motor nació para alquileres y conserva sus nombres (`rentalAlert*`, colecciones `rentalalert*`):
desde el 2026-10-17 atiende varios tipos de suscripción en las mismas colecciones, la misma tarea y
los mismos leases (desde el 2026-12-08 también `listing-watch`, que sigue UN aviso en vez de una
búsqueda: ver «Avisos seguidos»; desde el 2026-12-28, siete directorios de cosas en venta: ver
«Computadoras, componentes y productos»). Renombrar colecciones con suscripciones vivas no compraba nada.
Diseño de la extensión: `docs/superpowers/specs/2026-10-17-alertas-de-busqueda-design.md`.

| tipo | página | identidad | catálogo leído | bajas |
|---|---|---|---|---|
| `rental-search` | `/alquileres-uruguay` | `rent:<fuente>:<id>` | `rentallistings` (meta `uy-rentals`) | sí |
| `rental-opportunity` | `/oportunidades-inmobiliarias-uruguay` | `rent:<fuente>:<id>` | `propertyopportunitysnapshots` | no |
| `car-search` | `/autos-usados-uruguay` | `car:<key>` | `carcatalog` (meta `uy-cars`) | sí |
| `moto-search` | `/motos-usadas-uruguay` | `moto:<key>` | `motocatalog` (meta `uy-motos`) | sí |
| `sale-search` | `/venta-viviendas-uruguay` | `sale:<key>` | `propertysalecatalog` (meta `uy-sales`) | sí |
| `part-search` | `/repuestos-de-autos-uruguay` y sus páginas de marca | `part:<listingId>` | `carpartlistings` (meta de repuestos) | no |
| `computer-search` | `/computadoras-usadas-uruguay` y `/oportunidades-computadoras-usadas-uruguay` | `pc:<slug>` | `computercatalog` | sí |
| `pcpart-search` | `/componentes-pc-uruguay` | `pcpart:<id>` | `computerpartoffers` | sí |
| `home-search` | `/equipar-casa-uruguay/productos` y sus categorías | `home:<listingId>` | `equiparlistings` | sí |
| `mobility-search` | `/monopatines-electricos-uruguay`, `/bicicletas-electricas-uruguay` | `mob:<listingId>` | `movilidadlistings` | sí |
| `mower-search` | `/cortadoras-de-cesped-uruguay` | `mower:<listingId>` | `cortacespedlistings` | sí |
| `tech-search` | las seis páginas de tecnología (`categoria` elige cuál) | `tech:<listingId>` | `tecnologialistings` | sí |
| `solar-search` | `/paneles-solares-uruguay/equipos` | `solar:<listingId>` | `solarlistings` | sí |
| `container-search` | las dos páginas de contenedores | `cont:<listingId>` | `contenedorlistings` | sí |
| `listing-watch` | la vista rápida de los siete directorios con avisos de Facebook | `<id>~<estado>~<stateSince>` | `fbitemphotos` | no |

Los filtros de autos, motos y ventas se normalizan con el normalizador y el serializador de la propia
página (`app/utils/listingAlerts.ts`) y se emparejan con su propio filtro de Mongo, ventana de
frescura incluida (`app/server/utils/listingAlertSources.ts`). Se descartan `sort`, `page`,
`perPage`, `view`, `keys` (favoritos), `sinceDays` (autos) y `recent` (ventas): una alerta sólo mira
lo nuevo. Una clave desconocida o un valor que la página descartaría rechaza el alta. El inventario de
estos catálogos se lee entre dos lecturas del `generatedAt` de su meta: los tres publicadores
escriben filas, podan y recién después actualizan la meta, así que un `generatedAt` que cambió durante
la lectura es una lectura mezclada y se descarta hasta la corrida siguiente. Las motos no tienen
ficha por aviso: el correo enlaza el aviso original sólo si es `https://…mercadolibre.com.uy/`, si no
la búsqueda.

## Bajas de precio

Opcionales por suscripción (`priceDrops`; las guardadas antes del 2026-10-17 no tienen el campo y
valen `false`; el diálogo la ofrece marcada; oportunidades nunca). El índice guarda por tipo y aviso
el último precio visto y el más bajo visto en esa moneda (`rentalalertprices`, sin TTL). Una baja es
un precio al menos 1 % por debajo del MÁS BAJO visto —no del anterior: subir 10 % y volver no es una
rebaja— y como mucho 50 % por debajo: una caída mayor se registra en silencio porque es mucho más
probable una moneda o un monto mal leído. Su espejo: un precio de más del DOBLE del más bajo también
reinicia en silencio, porque o el piso era un error de lectura (un dígito de menos) o lo es este; sin
esa regla un solo error dejaba al aviso sin bajas para siempre. Un cambio de moneda reinicia en
silencio, y los autos con moneda deducida (`currencyInferred`, Facebook) no entran al libro de
precios: una moneda deducida tampoco cuenta para las oportunidades. La baja es un evento más del libro `rentalalertevents`, con identificador
`<aviso>~drop~<moneda>~<precio>~<anterior>`, así que comparte cursor, base silenciosa, outbox y
reintentos con las novedades. Al enviar se exige que el aviso siga cumpliendo los filtros y que su
precio actual sea exactamente el de la baja; si en un mismo resumen el aviso es nuevo y bajó, va una
vez, como baja. El evento se escribe antes que el precio: un corte entre las dos escrituras vuelve a
detectar la baja en vez de perderla. Activar las bajas después guarda `priceDropsFrom` (la frontera
de ese momento) y sólo las bajas descubiertas después cuentan; el cursor no se toca, así que los
avisos nuevos todavía no leídos siguen llegando.

Cada tipo tiene su propio lock de índice (`index:<tipo>`): el evaluador recorre hasta cinco
catálogos cada 10 minutos y con un lock único cualquier alta de otro tipo esperaba o fallaba mientras
tanto.

**Filtros que la página ya no lee igual.** Si un directorio renombra o quita una opción (una
carrocería, un tramo de cilindrada, un departamento con tilde corregida), el normalizador la
descartaría en silencio y la alerta pasaría a mirar todo el catálogo. Antes de leer o enviar, el
evaluador comprueba que cada filtro guardado siga normalizándose a sí mismo
(`rentalAlertFiltersCurrent`); si no, la alerta no manda nada —tampoco lo pendiente— y la cuenta la
lista con lo guardado y un aviso para eliminarla y crearla de nuevo, en vez de fallar la lista entera.
Las claves que el normalizador agrega sólo pueden acotar y no cuentan.

**`filters` vacío.** Mongoose borra los objetos vacíos al guardar (`minimize`), así que una alerta sin
filtros quedaba guardada sin el campo, fallaba en cada corrida y rompía la lista de la cuenta (había
una así en producción el 2026-10-17). El esquema ahora usa `minimize: false` y la lectura trata un
campo ausente como `{}`.

## Repuestos (`part-search`, desde el 22/12/2026)

El botón «Avisarme» del directorio de repuestos guarda los filtros de la lista (marca, modelo, año,
pieza, lado, usado o nuevo, autos por partes). Tres diferencias con los demás directorios:

- **El correo enlaza al aviso original** (el sitio no tiene ficha de repuesto). Sólo salen direcciones
  de los vendedores conocidos (`PART_ADVERT` en `listingAlertSources.ts`): sumar una fuente al
  directorio obliga a sumar su dominio ahí, si no sus avisos no llegan a ninguna alerta.
- **«Precio a consultar» es un aviso válido**: una pieza sin precio publicado se avisa igual y no
  escribe un cero.
- **Un filtro que depende de otro se rechaza si falta el otro** (modelo sin marca, pieza fuera de su
  sistema): la alerta guardaría una búsqueda más ancha que la que la persona vio.

El índice de novedades corre cada 10 minutos y los repuestos se publican una vez por día (44.289 avisos
el 21/12/2026). `rentalAlertIndex.ts` no vuelve a leer un directorio mientras su última publicación
(`generatedAt`) sea la misma que ya leyó; vale para autos, motos, ventas y repuestos.

## Computadoras, componentes y productos (desde el 28/12/2026)

Siete tipos nuevos con la misma fábrica (`goods()` en `app/server/utils/listingAlertGoods.ts`): cada uno
declara su colección, su meta, el filtro de su página y los datos de la tarjeta. Lo común a todos los
directorios está en `listingAlertKit.ts`. Para sumar un directorio: el tipo en `utils/listingAlerts.ts`
(normalizador, serializador, dirección y chips), su entrada en `GOODS_ALERT_SOURCES`, los textos en
`rentalAlertMessages.ts` y `KIND_COPY`, y `<DirectorySearchAlert>` en la página.

- **Oportunidades**: no tienen un tipo propio. La página de oportunidades de computadoras guarda una
  `computer-search` con `oportunidad=1` (`computerDealSearch`) y la de autos una `car-search` con
  `opportunity=1`.
- **Una alerta siempre dice de qué es**: `mobility-search` exige `categoria` y `container-search` guarda
  siempre `ambito`, porque cada uno alimenta dos páginas. El filtro de precios dudosos (`precio`) se rechaza.
- **El botón** es `components/directory/SearchAlert.vue`: al lado del orden y, con `when-found`, en la
  lista vacía («Avisarme cuando aparezca»). La página monta un solo `RentalAlertDialogHost`
  (`DirectoryReviewDialogs` ya lo trae). En los listados de vendidos no aparece.
- **El enlace del correo** va a la ficha del sitio en computadoras y componentes, y al aviso original en el
  resto, sólo si es una dirección https.
- **Celulares y sillas quedan afuera**: son catálogos de modelos, no de avisos.

## Datos que se saben después (marcas, desde el 28/12/2026)

Un aviso se ve primero en la tarjeta de búsqueda; su ficha, sus fotos y la comparación con los demás se
leen horas después. Hasta entonces «una PC con RTX 3060» o «una oportunidad» no lo encuentran, y cuando
el dato aparece el aviso ya no es nuevo: antes nadie se enteraba.

- Cada tipo declara qué campos de su filtro pueden llegar tarde (`ListingAlertMark`: autos, motos,
  computadoras, componentes, equipar, movilidad). La colección `rentalalertmarks` guarda, por aviso, los
  que ya se vieron. No vence y nada se quita: un dato que se va y vuelve no se anuncia otra vez.
- Un dato nuevo en un aviso conocido es un evento más del libro, `<aviso>~mark~<campo>`. Sólo le llega a
  la búsqueda **cuyo propio filtro mira ese campo** (`listingAlertMarkUsed` lee los campos del `$match` de
  la página): quien sigue todas las computadoras no recibe el mismo aviso dos veces.
- Un aviso que la alerta ya mandó en los últimos 60 días no sale otra vez por un dato tardío
  (`withoutSentLate`): los jobs de fichas escriben en las filas vivas antes de que el índice las relea, y el
  resumen pudo usar ese dato.
- La primera lectura de un tipo y los datos que un aviso ya traía al aparecer se guardan en silencio, y
  antes que los eventos: un corte entre las dos escrituras no anuncia nada de más.
- El correo lo aclara: «Algún aviso puede tener unos días: recién ahora supimos que cumple tu búsqueda».
- Cambiar las marcas de un tipo cambia lo que su libro significa: subir su número en `VERSION`
  (`listingAlertSources.ts`) hace una nueva base silenciosa.

## Cuándo se lee cada directorio

- Un directorio con la misma `generatedAt` que la última lectura no se vuelve a leer. `sync_equipar.ts` y
  `sync_movilidad.ts` escriben la meta ANTES que los avisos: una lectura hecha dentro de los 15 minutos de
  esa fecha (`settleMs`) se repite en la corrida siguiente.
- **Precalentado** (`prewarmRentalAlertIndex`): al crear una alerta la persona espera la primera lectura
  de su directorio. Cada corrida lee, sin nadie esperando, un directorio que nadie sigue y que no se leyó en
  24 horas.
- Medido el 28/12/2026 con los volúmenes de producción en una base local: primera lectura de equipar
  (75.547 filas, 32.114 publicadas) 18 s y de autos (20.501) 13 s; la lectura siguiente 3,3 s y 1,9 s;
  sin publicación nueva, 6 ms.

## Avisos seguidos: «Avisarme si se vende» (`listing-watch`)

Desde el 2026-12-08, quien tiene sesión puede seguir UN aviso de Facebook Marketplace y recibir un
push o un correo cuando se confirma que se vendió o que lo reservaron. No es una búsqueda: no hay
novedades de catálogo, hay un aviso y su estado. Diseño: `docs/superpowers/specs/2026-12-07-avisos-vendidos-de-facebook-design.md`;
de dónde sale el estado: `docs/app/FB_FOTOS.md`. Comparte con los demás tipos la cuenta, los canales,
el outbox, los reintentos, la baja por enlace, los leases y el índice de eventos (`rentalalertevents`),
sin colecciones nuevas.

- **Filtros** (`app/utils/listingWatch.ts`): `{ item, feed, title, amount, currency, picture }`.
  `item` es el id del aviso de Facebook y tiene que ser un **string** de 6 a 20 dígitos (el job
  `currency-fb-photos` lo lee de `rentalalerts` para releerlo cada 24 h, y un número perdería
  precisión); `feed` es uno de los siete directorios (`autos`, `motos`, `computadoras`, `cortadoras`,
  `equipar`, `monopatines`, `bicicletas`); `title` es texto plano de hasta 120 caracteres; `amount`
  y `currency` (`UYU`/`USD`) son el precio que la persona vio al empezar a seguirlo, o vacíos; `picture`
  es la foto que vio, una URL https. Es lo que la notificación necesita para nombrar el aviso después de
  que el directorio lo soltó. Una clave desconocida o un `feed` ajeno rechaza el alta (`unsupported_filter`);
  un valor inválido, también (`invalid_alert`). La firma canónica usa sólo `item`: seguir dos veces el
  mismo aviso devuelve la misma suscripción.
- **Tope propio de 60 por cuenta** (`LISTING_WATCH_LIMIT`), aparte de las 20 búsquedas
  (`rentalAlertLimit(kind)`): la cuenta de búsquedas no cuenta avisos seguidos y viceversa. La
  frecuencia es siempre `hourly` (no se elige) y no hay bajas de precio.
- **De dónde salen los eventos**: no del índice de novedades de un catálogo. La fuente nueva
  (`app/server/utils/listingWatchSource.ts`, algoritmo `listing-watch-v1`) lee `fbitemphotos` y
  toma los avisos con `state` vendido o reservado cuyo `stateSince` es de los últimos 30 días: ese
  inventario queda acotado y no pierde nada, porque un cambio más viejo ya se observó o es anterior a
  toda suscripción. Cada cambio es un evento `<id>~<estado>~<stateSince>`, así que un mismo hecho
  nunca se anuncia dos veces y una venta posterior a una reserva es otro evento. **Sólo vendido y
  reservado**: pausado no avisa (puede volver mañana). Un inventario vacío es una respuesta válida
  (no se vendió nada últimamente), no una caída.
- **Base silenciosa**: lo que ya estaba vendido o reservado cuando la persona empezó a seguir el aviso
  forma parte de la frontera de activación y no se anuncia; sólo cuenta un cambio posterior. Es la
  misma regla que las novedades de los otros tipos, probada con el libro de eventos real.
- **Qué dice**: asunto «Se vendió un aviso que seguías» o «Reservaron un aviso que seguías» (si un
  mismo resumen trae las dos cosas del mismo aviso, sale una sola tarjeta, la de vendido), en es/en/pt.
  La tarjeta lleva el título, el estado y «Precio cuando empezaste a seguirlo». **No hay enlace por
  aviso**: un aviso vendido no tiene página propia y el directorio ya lo soltó; el correo y el push
  llevan sólo el botón al directorio («Ver avisos parecidos»). El título pasa por el mismo escapado
  que el resto del correo (viene del navegador). El **push nombra el aviso** («Se vendió: <título>» /
  «Lo reservaron: <título>», en/pt «Sold:», «Reserved:», «Vendido:», «Reservado:»; texto plano,
  hasta 120 caracteres, `listingWatchPushLine`): quien sigue hasta 60 avisos no tiene otra forma de
  saber cuál, porque el push abre el directorio. Con varios eventos nombra el vendido y suma «y N más».
- **Después de vendido se desactiva sola**: cuando el lote está completo y al menos un canal salió
  bien, `endListingWatchIfSold` deja `active: false` y sube la revisión, como una pausa. Corre sin
  volver a mirar el lease: la escritura ya está protegida por revisión y `active`, y un lease perdido
  entre completar el lote y desactivar dejaba el seguimiento activo para siempre
  (`tests/unit/listingWatchRunner.test.ts`). Tras
  «reservado» sigue activa: si después se vende, avisa otra vez; si vuelve a estar vivo, no avisa. En
  la cuenta, una suscripción terminada así figura como pausada.
- **El botón** (`components/directory/WatchSaleButton.vue`): en la vista rápida de un aviso de
  Facebook, debajo del precio, en los siete directorios (el `feed` sale del nombre con que cada página
  llama a su vista rápida). No aparece sin id de Facebook, en un directorio que no está en la lista o
  si el aviso ya no está disponible. Al tocarlo **también guarda el aviso** si no lo estaba (la marca
  local se hace al tocar, no después: el login recarga la página y la vista rápida ya no está cuando la
  alerta existe; si ya estaba guardado no hace nada, así que nunca lo des-guarda) y abre el diálogo de
  alertas de siempre (`begin('listing-watch', filtros)`): login, canales elegidos, sin premarcar.
- **La cuenta** (`/cuenta?tab=alerts`): las lista con el ícono de campana, el título, el precio y el
  directorio, y dos contadores separados: «n de 20» de búsquedas y «n de 60» de avisos seguidos (la
  lista pide hasta 80 filas; el `limit` de la respuesta sigue siendo 20, el de las búsquedas). Se
  pausan, reanudan y borran como las demás.

## Contactos nuevos de una mesa (`lead-search`, desde el 9/12/2026)

La búsqueda guardada de las mesas de contactos (`/contactos-inmobiliarios-uruguay`,
`/contactos-autos-uruguay`, `/contactos-productos-uruguay`): un correo por día con los contactos que la mesa no tenía, con los
números COMPLETOS. Por eso es del plan Completo del aporte o más (el Lector sólo quita anuncios):
sin él, el botón «Avisarme de contactos
nuevos» abre la oferta (slot GA4 `lead-desk-alert`) y la API contesta 403 `donation_required`.

- **Filtros**: `{ vertical: 'viviendas' | 'autos' | 'productos', ...los de la mesa }` (`utils/leadAlerts.ts`,
  `LEAD_FILTER_KEYS`); paginado, orden y `days` se descartan; un filtro de la otra mesa se rechaza.
- **Inventario** (`server/utils/leadAlertSource.ts`): contactos de viviendas vistos en 30 días y de
  autos dentro de su frescura (21) y los de productos guardados (vencen a los 30), un id por aviso:
  `v:<listingId>`, `a:<key>`, `p:<advertId>`. El cruce corre la
  MISMA tubería de la mesa (`leadPipeline`/`carLeadPipeline`/`productLeadPipeline` con `only`), así que el correo y la mesa
  nunca discrepan. Sin bajas de precio.
- **Siempre diaria** (como el aviso seguido es siempre horario). Tope propio, aparte de las 20
  búsquedas: 3 con el plan Completo, 20 con el plan Empresa (`LEAD_ALERT_LIMITS`); por debajo, 0.
- **Antes de cada envío se vuelve a mirar el aporte** (`server/utils/leadAlertAccess.ts`): si venció,
  el resumen se cancela (no llega un atraso el día que se renueva) y la búsqueda queda guardada; si no
  se pudo leer, queda pendiente para la corrida siguiente. Nunca se manda un número a ciegas.
- La tarjeta pone el número primero, quién publica y si tiene WhatsApp; el botón lleva al aviso
  original (https) y el del pie a la mesa filtrada. El correo pide contactar con respeto y una vez.

## Alquileres

La búsqueda `/alquileres-uruguay` permite crear una alerta con los filtros aplicados. Las búsquedas guardadas en el dispositivo también tienen una entrada «Avisarme». La operación alquiler de `/oportunidades-inmobiliarias-uruguay` permite suscribirse a sus propios filtros de comparación. Se administran en `/cuenta?tab=alerts`, separadas de las alertas de divisas y del newsletter.

## Consentimiento y alcance

Cada persona activa explícitamente email, push o ambos y elige como máximo un resumen por hora o por día. No se premarca ningún canal ni se solicita permiso de notificaciones al abrir la página. La cuenta debe ser recuperable, no una sesión anónima de invitado. El email es el de Firebase, verificado en servidor; no se admite un destinatario arbitrario en la petición. Los inicios de sesión por proveedor personalizado pueden utilizar push. El borrador conserva los filtros durante el login, pero no crea una suscripción automáticamente.

El plazo entre novedades depende de las lecturas del catálogo. «Nuevo» significa un identificador de aviso detectado por primera vez después de activar la suscripción; una relectura o un cambio de agrupación no es una novedad. Para oportunidades significa la primera inclusión del identificador del aviso en un análisis vigente. Un cambio de orden, mediana o fecha de cálculo no vuelve a anunciarlo. Cambiar el algoritmo establece una nueva base silenciosa.

Los filtros de alquiler se normalizan con las mismas funciones y se ejecutan con los mismos stages Mongo que lista y mapa, incluida la ventana pública `RENTAL_STALE_DAYS`. Se conservan barrios y garantías como alternativas, sedes/radio, superficie, moneda, dueño, mascotas, dormitorios mínimos/exactos y presupuestos satisfechos por una misma oferta. Los filtros de oportunidades conservan su semántica: dormitorios exactos y costo mensual analizado. No se recalcula una mediana a partir del presupuesto elegido por el usuario.

## API privada

- `GET /api/me/rental-alerts`: preferencias propias y disponibilidad de canales.
- `POST /api/me/rental-alerts`: tipo, filtros, canales, frecuencia, idioma y nombre opcional.
- `PATCH /api/me/rental-alerts/:id`: pausa/reanudación, canales, frecuencia o nombre.
- `DELETE /api/me/rental-alerts/:id`: elimina la suscripción y su historial privado de envíos.

Todas exigen un token Firebase, respetan su revocación, limitan las operaciones al UID autenticado y devuelven `no-store`. Los documentos se proyectan explícitamente: no aparecen UID, email de entrega, token de baja, cursor, firma ni estado interno del envío. Máximo veinte suscripciones de búsqueda por cuenta, sumando todos los tipos de búsqueda, y hasta sesenta avisos seguidos (`listing-watch`) aparte. La firma canónica impide crear otra alerta cambiando solamente el orden de barrios/garantías, la página o el ordenamiento. Un límite adicional acota la creación repetida a diez intentos por minuto.

El alta y la reanudación establecen su base sincrónicamente, antes de devolver éxito. Cambiar a otro canal también comienza desde una frontera nueva. Reducir consentimiento se permite aunque el otro canal esté temporalmente indisponible; conserva su trabajo pendiente. El enlace de baja anterior sigue siendo válido al modificar sólo push.

`GET /api/rental-alerts/unsubscribe?token=…` muestra una confirmación y no cambia datos: los escáneres de correo no cancelan preferencias. El `POST` cancela sólo el canal email, sin login, y es idempotente para los clientes de correo que implementan `List-Unsubscribe-Post`. Si era el único canal, la suscripción queda pausada. El token aleatorio de 32 bytes vive sólo en el documento privado y en los correos; las respuestas usan `no-store` y `no-referrer`.

## Persistencia y ejecución

La implementación vive completa en `app/` y usa su MongoDB, sin imports desde el backend raíz ni nuevas tareas en `currency-server`.

- `rentalalerts`: suscripciones, frontera de activación, cursor, revisión y secretos privados.
- `rentalalertevents`: identidad duradera de avisos observados; sobrevive a la poda del catálogo.
- `rentalalertindexes`: frontera del último inventario completado y versión del análisis.
- `rentalalertoutbox`: lotes con progreso independiente para email y push.
- `rentalalertleases`: exclusión entre los workers de Nuxt, con dueño y vencimiento.
- `rentalalertquotas`: límites efímeros de altas.
- `rentalalertprices`: último y menor precio visto por tipo y aviso, para las bajas.
- `rentalalertmarks`: datos filtrables ya vistos por tipo y aviso, para avisar de los que llegan tarde.
- `pushregistrations`: propiedad única de cada dispositivo por hash de token.

`listing-watch` no agrega colecciones. El app lee `fbitemphotos` (la escribe `currency-fb-photos`) y,
al revés, ese job lee `rentalalerts` (`kind: listing-watch`, activas, sólo `filters.item`) para saber
qué avisos releer cada día: por eso `item` tiene que seguir siendo un string de dígitos.

Nitro ejecuta `rentals:alerts` a los minutos 2, 12, 22, 32, 42 y 52 de cada hora. Los leases se comparten entre el evaluador, altas, modificaciones y bajas. El índice se lee con paginación y genera fechas UTC con precisión de milisegundos; no usa `firstSeen` diario como cursor. El mismo aviso conserva su evento cuando cambia la URL interna, se separa un grupo o reaparece.

El evaluador pagina eventos sin perder los que quedan después de un lote. Agrupa hasta 200 identificadores por lote y muestra hasta diez fichas en un correo, con enlace a la búsqueda. Vuelve a comprobar frescura, filtros y revisión antes de enviar. Las oportunidades también contrastan que el precio y los gastos del aviso no hayan cambiado desde el análisis. Una pausa, eliminación o revisión incompatible cancela el trabajo pendiente.

Cada canal guarda la intención antes del transporte y su resultado después. Un email exitoso no se repite si push falla. Los rechazos claros tienen reintentos acotados; una aceptación incierta no se reintenta automáticamente. SMTP no garantiza exactamente una entrega: un cierre de conexión después de aceptar el mensaje puede dejar ese resultado indeterminado. La interfaz no certifica recepción en una bandeja de entrada o dispositivo.

## Canales y operación

Email reutiliza `SMTP_HOST/PORT/SECURE/USER/PASS/FROM`, con HTML escapado, texto plano, `Message-ID` estable y enlace de baja. Push reutiliza Firebase Admin y `NUXT_PUBLIC_FCM_VAPID_KEY`; usa HTTP v1 por dispositivo, resultados individuales y un plazo acotado. Los tokens inválidos se retiran sin confundir un error del payload con un dispositivo inválido.

El único service worker Workbox recibe los mensajes. Los mensajes inmobiliarios llevan datos y se muestran una vez con enlace interno; los mensajes antiguos de tipo `notification` conservan la visualización automática de Firebase. Al salir se revoca el dispositivo; si esa operación falla, se conserva la sesión y se ofrece reintentar. Cambiar de cuenta transfiere explícitamente la propiedad del token al registrarlo de nuevo.

La ejecución real está deshabilitada en desarrollo, prerender y fuera de `NODE_ENV=production`. `RENTAL_ALERTS_ENABLED=0` o `NUXT_RENTAL_ALERTS_ENABLED=false` permiten detener entregas conservando la gestión de preferencias. `runRentalAlerts({dryRun:true})` utiliza el matcher real y no modifica índice, cursor, outbox ni llama a los transportes.

## Validación del 2026-09-06

La revisión incluye consentimiento/verificación, filtros compartidos, cursores y paginación, baseline silencioso, concurrencia de leases, cambios de cuenta, revocación de dispositivos, baja independiente de email y resultados inciertos. El proveedor SMTP aprobó autenticación y conexión mediante `verify()` sin enviar correos. FCM respondió a una validación HTTP v1 con token ficticio y sin entrega real; esto comprueba acceso al servicio, no recepción en un dispositivo.

La suite completa de la app pasó 5.567 pruebas (diez omitidas por sus condiciones existentes). Una base MongoDB local aislada validó ocho escenarios con 411 avisos, incluida paginación de 401 coincidencias sin duplicados, dos novedades en el mismo día, relecturas, separación de propiedades, gastos desconocidos/cero/en dólares, cambio de precio y exclusión entre workers. Esta prueba no creó envíos y la instancia local se detuvo al terminar.

Ocho escenarios de navegador validaron pantallas de 320 y 390 px, login con filtros intactos, verificación de correo, canales explícitos, gestión de cuenta, conservación de preferencias ante errores y oportunidades sólo de alquiler. Ocho pruebas adicionales del cliente cubren cambios de cuenta durante peticiones. El lint completo terminó sin errores; conserva siete advertencias previas de otras páginas. La ayuda de instalación para iPhone/iPad sigue el requisito de Web Push de [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
