# Avisos de Facebook vendidos: fuera de la lista, y avisarle a quien lo seguía

Pedido (2026-12-07): los avisos de Facebook Marketplace que ya se vendieron siguen en los directorios
días después. Que **desaparezcan de la lista** (pero el registro queda en la base, como información)
y que **se le avise a quien lo guardó o lo seguía**: al volver al sitio, siempre; y con un mensaje que
le llegue afuera (push o correo) si lo activó.

Orden permanente del dueño: spec y plan se auto-aprueban; se despliega al terminar.

## Qué se midió (7/12/2026, 485 fichas leídas por `currency-fb-photos`)

- 26 vendidas, reservadas o pausadas (5,4 %). **Las 26 ya habían salido de nuestra propia cosecha**:
  su `lastSeen` tenía 2 a 6 días. Los directorios muestran una fila de Facebook hasta 4–5 días
  después de la última vez que la vieron (`freshDays`), por si una corrida no la encuentra viva.
- La edad del `lastSeen` predice la venta, pero no la prueba:

  | visto por última vez | monopatines/bicis | cortadoras |
  |---|---|---|
  | hoy o ayer | 0 de 130 vendidas | 0 de 104 |
  | hace 2 días | 6 de 18 | 2 de 95 |
  | hace 3 días | — | 7 de 97 |
  | hace 5 días | 4 de 6 | — |

  Esconder por edad borraría avisos vivos (98 % de las cortadoras de hace 2 días lo están).
- El volumen está en directorios que la cola todavía no leyó: ~7.400 filas de equipar, ~2.500 de
  computadoras y ~2.400 de autos con `lastSeen` de 2 a 5 días.
- Sólo la ficha del aviso PRUEBA la venta (`is_sold`, `is_pending`, `is_live`, `is_hidden` en
  `classes/facebook/item.ts`). Hoy el job la lee una vez por aviso y la colapsa en `gone: true`, sin
  distinguir vendido de reservado o pausado, y un aviso `gone` no se vuelve a leer.

## Qué existe hoy

- **Guardados** («Guardar» de la vista rápida, `useDirectoryReview`): sólo en el navegador
  (`localStorage`, `cu_saved_v1:<feed>`, `app/utils/listingMarks.ts`), sin cuenta. Cada marca guarda
  `key`, título, precio, foto, una línea y, en catálogos sin ficha, `href` al aviso original.
- **Motor de alertas** (`docs/app/RENTAL_ALERTS.md`, `app/server/utils/rentalAlert*.ts`): suscripción
  con sesión (`uid`), canales push (FCM) y correo, outbox con reintentos, baja por enlace, leases.
  Atiende búsquedas (`rental-search`, `car-search`, `moto-search`, `sale-search`…): sus eventos salen
  de un índice de novedades por catálogo, no de un aviso puntual.
- **Cómo escribe cada directorio**:
  - `equiparlistings`, `movilidadlistings`, `cortacespedlistings`: upsert por fila de lo que la corrida
    vio + poda por `lastSeen`. Una fila que la corrida no vio queda como estaba.
  - `carcatalog`, `motocatalog`, `computercatalog`: catálogo público reemplazado ENTERO en cada
    reconstrucción (`replaceOne` + `deleteMany $nin`), desde colecciones privadas (`carlistings`,
    `motolistings`, `computerlistings`). Un campo escrito sobre una fila del catálogo se pierde en la
    reconstrucción siguiente.

## Objetivos

1. Un aviso que Facebook marca vendido, reservado o pausado **sale de la lista** de su directorio, y
   también de sus conteos, bandas de precio, facetas, oportunidades y sitemap — un solo veredicto
   para todo lo que la página dice.
2. **El registro queda en la base**: la ficha leída (`fbitemphotos`) con su estado y desde cuándo, y
   la fila privada del directorio.
3. **En el sitio**: quien guardó un aviso que se vendió lo ve marcado en su lista de guardados, y un
   aviso breve al entrar al directorio («2 de tus guardados se vendieron»). Sin cuenta.
4. **Afuera**: quien activó «Avisarme si se vende» recibe un push o un correo cuando se confirma.
5. La venta se detecta **a tiempo**: los avisos seguidos se releen cada día y los que la cosecha dejó
   de ver se leen primero.

## No objetivos

- Avisos de otros portales (Mercado Libre, tiendas): no hay una ficha que pruebe la venta.
- Bajas de precio de un aviso seguido (el motor ya las hace por búsqueda; por aviso, otro pedido).
- Esconder por edad del `lastSeen` sin leer la ficha.
- Alquileres (su Facebook va por `rentalfacebookdetails`, otro circuito).

## Anti-objetivos (falla aunque funcione)

- **Esconder un aviso vivo.** Sólo una ficha leída esconde; un reservado o pausado vuelve si al
  releerlo está vivo.
- **Que la lista y sus números no coincidan** («40 avisos» y se ven 37).
- **Notificar dos veces** el mismo hecho, o notificar a quien no lo pidió.
- **Gastar la sesión de Facebook** al punto de un checkpoint: las relecturas comparten el presupuesto
  de 40 por corrida y el corte por bloqueo (`ReadBreaker`).
- **Guardar en el servidor qué guardó cada visitante anónimo.** El chequeo en el sitio manda ids,
  nunca una identidad, y no se registra.

## Enfoques

- **A. Marcar en la fuente y avisar por el motor de alertas (elegido por el dueño).** El job marca la
  fila del directorio apenas confirma; cada publicador vuelve a aplicar la marca al reconstruir,
  leyendo los estados de `fbitemphotos`, así que una reescritura no lo resucita (el patrón del repo:
  la ficha leída aparte y la cosecha la reaplica, como `applyDetailPins` o `enrichMovilidadRow`).
  Lista, conteos y bandas salen del mismo veredicto. Toca los seis publicadores.
- **B. Filtrar al pedir.** Cada API excluye los ids vendidos con una consulta a `fbitemphotos`. Rápido,
  pero las bandas y conteos que calculan los jobs seguirían contando lo vendido. Descartado.
- **C. Un sistema de avisos aparte.** Duplica outbox, canales y bajas del motor existente; contra la
  regla de reutilizar. Descartado.

## Diseño

### 1. Estado del aviso en `fbitemphotos`

Campos nuevos (`classes/fbphotos/types.ts`, espejo en el modelo del app):

- `state: 'live' | 'sold' | 'reserved' | 'paused'` — de `isSold` → sold; `isPending` → reserved;
  `!isLive` o `isHidden` → paused; si no, live. `gone` se conserva (= state ≠ live) para no romper
  lectores.
- `stateSince: string` (ISO) — cuándo lo vimos pasar a ese estado; no cambia si una relectura lo
  confirma.
- `seenUnavailableAt: string | null` — primera vez que lo leímos no disponible.

Una ficha que no carga (`found: false`) **no cambia el estado**: una falla nunca esconde ni revive.

Las ~30 fichas `gone` anteriores no tienen `state`: se releen una vez (carril 3 de abajo) y mientras
tanto valen `paused` (escondidas, sin notificar: no sabemos si se vendió).

### 2. Relecturas en la cola (`classes/fbphotos/queue.ts`)

Hoy: pedidos por visitantes, nuevos, relectura mensual. Se agregan carriles, en este orden, dentro
de los mismos 40 por corrida:

1. **Seguidos** (hay una suscripción activa `listing-watch`): relectura cada 24 h.
2. **Pedidos** por un visitante (como hoy).
3. **Reservados y pausados**: relectura a los 3 días, **durante 30 días desde `stateSince`**; si
   está vivo vuelve (`state: live`). Pasados los 30 días queda escondido y no se relee más (un
   aviso que el vendedor borró también sale como pausado, y sin tope se comerían el presupuesto).
   **Vendido es definitivo**: no se relee.

**De dónde salen los candidatos.** Hoy la cola sólo ve lo que los directorios publican
(`loadListedItems`), y esconder un aviso es justamente sacarlo de esa lista. Así que la cola suma
dos entradas más: los ids con `state` ≠ live que están dentro de su ventana de relectura (carril 3)
y los ids seguidos (carril 1), leídos de `fbitemphotos` y de las suscripciones del motor por
`classes/appdb.ts`.

**Lo que se poda.** El registro de un aviso con `state` ≠ live, o con alguien siguiéndolo, **no se
borra nunca** (es el «registro en la base», y es lo que impide que un publicador lo resucite). A los
14 días fuera de la lista se borran sus **fotos de B2** como hoy y el documento queda con `photos: []`.
Un aviso vivo que salió de la lista se poda entero, como hoy.

**Las otras lecturas de Facebook escriben el mismo veredicto.** Autos (`classes/autos/facebookRun.ts`,
tarjeta y ficha), motos (`classes/motos/sources/facebook.ts`, tarjeta de `carfbcards`) y computadoras
(`computerfbdetails.gone`, ficha) ya retiran lo vendido por su cuenta, con su propia regla. Siguen
retirándolo igual, y además anotan lo que leyeron en `fbitemphotos` con un helper compartido
(`recordFacebookAvailability`), así el aviso entra al mapa, a la etiqueta de los guardados y a los
eventos de «Avisarme». Una **tarjeta** de búsqueda cuenta como prueba sólo para `is_sold` y
`is_pending` explícitos (es el mismo campo de Facebook que trae la ficha); un `!isLive` de tarjeta
no se anota, porque la tarjeta no distingue pausado de un error de lectura.
4. **Que la cosecha dejó de ver**: `lastSeen` de 2+ días y sin lectura en los últimos 3 días, primero
   los de mayor tramo de visibilidad (tier) y más viejos. Tope `FB_PHOTOS_RECHECK_MAX` (12 por
   corrida) para no frenar la cobertura de fotos.
5. Nuevos y relectura mensual (como hoy).

`ListedItem` lleva `lastSeen` (las fuentes ya lo proyectan). Una relectura de un aviso con fotos ya
copiadas no vuelve a copiarlas si no cambiaron (como hoy).

### 3. Esconder: un veredicto, aplicado en dos momentos

Módulo compartido `classes/fbphotos/unavailable.ts`:

- `loadFacebookUnavailable(): Promise<Map<string, { state, since }>>` — los ids con `state` ≠ live (unos
  miles a lo sumo; una consulta con proyección mínima e índice por `state`).
- `facebookIdOfRow(row)` — reusa `facebookItemIdOfRow` de `sources.ts`.

**a) Al confirmar** (job `currency-fb-photos`): apenas lee un aviso no disponible, `$set` de
`unavailable: { state, since }` en la(s) fila(s) de ese id en las **tres colecciones que guardan
filas** (`equiparlistings`, `movilidadlistings`, `cortacespedlistings`), y `$unset` cuando una
relectura lo encuentra vivo. Efecto en minutos. *(Ajustado al construir, 8/12/2026: este párrafo
decía «las seis colecciones públicas», con `carcatalog`, `motocatalog` y `computercatalog`. Esas tres
se reemplazan enteras en cada reconstrucción, así que un campo escrito sobre una fila se pierde en la
siguiente y no vale la pena marcarlas: el aviso sale de ellas en la reconstrucción horaria siguiente,
porque su publicador lo saca antes de armar el catálogo (b). Tampoco se marcan las filas privadas
crudas —`carlistings`, `motolistings`, `computerlistings`—: el «registro en la base» es
`fbitemphotos`.)*

**b) Al reconstruir** (cada publicador): antes de calcular bandas, conteos y filas, lee el mapa y:

- `equipar`/`movilidad`/`cortacesped` (filas que persisten): la fila se guarda con `unavailable`
  puesto y **queda fuera** de las bandas, los productos, los conteos y la canasta. Las filas vivas
  llevan `unavailable: null`.
- `autos`/`motos`/`computadoras` (catálogo reemplazado): la fila **no entra** al catálogo público ni a
  sus agregados; la fila privada (`carlistings`, `motolistings`, `computerlistings`) se marca con
  `unavailable` y se conserva (el «registro en la base»).

**c) Las APIs** de los seis directorios agregan `unavailable: null` a su filtro base (en Mongo `null`
también encuentra el campo ausente, así que las filas viejas no desaparecen). Lo mismo el sitemap y
las facetas. Una ficha propia de un aviso que ya no está en el catálogo (autos) responde como hoy
responde un aviso retirado.

Si `loadFacebookUnavailable` falla, el publicador **sigue sin marcar** (como si no hubiera
vendidos) y lo dice en el log: una lectura fallida no puede vaciar un directorio.

### 4. En el sitio: los guardados

- `GET /api/facebook/estado?ids=<id>,<id>` (≤ 60, el tope de guardados): devuelve sólo los no
  disponibles, `{ [id]: { state, since } }`. Sin cookies ni registro; caché 5 min en el borde. Ids
  validados con `FB_ITEM_ID`.
- `facebookItemIdOfMark(mark)` (app): el id sale de `key` (`fb-…`, `fb:…`) o de `href`.
- La lista de guardados (`app/components/directory/ReviewDialogs.vue` + `useDirectoryReview.ts`): cada guardado no disponible lleva una etiqueta («Se vendió en Facebook»,
  «Reservado», «Pausado») y va al final de la lista; no se borra solo (lo borra la persona).
- Al abrir un directorio con guardados, una sola consulta; si hay vendidos **que la persona no vio
  todavía**, un aviso breve («2 de tus guardados se vendieron») con un enlace a la lista. «Ya lo vio»
  se recuerda en `localStorage` por id+estado.
- La vista rápida ya dice «Facebook dice que este aviso ya se vendió o está pausado»; pasa a decir
  cuál de los tres.

### 5. Afuera: «Avisarme si se vende»

- **Quién**: personas con sesión (el motor es por `uid`). Sin sesión, el botón lleva al login con la
  vuelta al aviso. Canales: los de la cuenta en el motor (push y/o correo), elegidos al activar.
- **Dónde**: en la vista rápida de un aviso de Facebook, junto a «Guardar»: «Avisarme si se vende».
  Activarlo también lo guarda.
- **Qué se guarda**: una suscripción del motor existente con `kind: 'listing-watch'` y
  `filters: { item: '<id de Facebook>', feed: '<directorio>' }` más un recorte del aviso (título,
  precio, foto, enlace) para el mensaje. Tope propio de 60 por cuenta (el tope de 20 de `RENTAL_ALERT_LIMIT` pasa a contarse por tipo), aparte de las 20 alertas de
  búsqueda.
- **De dónde salen los eventos**: no del índice de novedades. Una fuente nueva para este tipo lee
  `fbitemphotos` por id: un `state` sold o reserved con `stateSince` posterior a `startsAt` de la
  suscripción es un evento, con identificador `<id>~<state>~<stateSince>`. Comparte outbox, canales,
  reintentos y baja con el resto del motor.
- **Qué dice**: «Se vendió: <título>» / «Lo reservaron: <título>», con el enlace al directorio. Pausado
  no notifica (puede volver mañana).
- **Después**: tras «vendido» la suscripción se desactiva sola. Tras «reservado» sigue activa: si
  después se vende, avisa otra vez; si vuelve a estar vivo, no avisa.
- La cuenta (`/cuenta`) lista los avisos seguidos con su estado y permite dejar de seguir.

### 6. Medición

El resumen del job suma `recheckRead`, `becameUnavailable` (por estado), `cameBack`, `rowsMarked`.
`npm run fb_unavailable_report` (sólo lectura) repite la tabla de arriba por directorio para ver si
el carril 4 alcanza. Clarity: los quickbacks desde «Ver en Facebook» deberían bajar.

## Lo que decidió el dueño

- Desaparece de la lista; el registro queda en la base.
- Avisar al volver al sitio y, si lo activó, con un mensaje afuera.
- Enfoque A.

## Llamadas mías (corregibles)

- Reservado y pausado también salen de la lista; se releen a los 3 días y vuelven si están vivos.
- Notificar vendido y reservado, no pausado.
- «Avisarme si se vende» exige sesión: el motor existente es por cuenta y un aviso seguido necesita
  a quién avisarle. Las alertas sin cuenta de #544 son de cotizaciones; extenderlas es otro pedido.
- El carril 4 (re-chequeo por edad) toma hasta 12 de los 40 por corrida.
- Reservado y pausado se releen hasta 30 días; después quedan escondidos sin más lecturas.
- El registro de un aviso no disponible o seguido no se borra nunca; sus fotos de B2, sí, a los 14
  días fuera de la lista.
- Un solo veredicto: autos, motos y computadoras conservan su regla de retiro y además anotan en
  `fbitemphotos`; la tarjeta prueba vendido/reservado explícitos, no «no está vivo».

## Lo que queda al constructor

- La forma exacta de la fuente de eventos `listing-watch` dentro de `rentalAlertRunner` (un índice
  propio o una rama por tipo), mientras comparta outbox, canales y bajas.
- El texto exacto de la etiqueta y del aviso, en es/en/pt.
- Índices: `state` en `fbitemphotos`; revisar con `explain` que `unavailable: null` no convierta en
  COLLSCAN las consultas de equipar (34.000 filas) — el filtro va junto a los que ya usan índice.
- Cómo se ve la etiqueta en el panel: con las primitivas existentes (`VChip`/`StateSwitch`), sin
  diseño nuevo.

## Pruebas

- `queue.test.ts`: carriles y su orden, el tope del carril 4, vendido no se relee, reservado a 3 días.
- `store.test.ts`: `state` desde la ficha; `found: false` no cambia el estado; `stateSince` estable.
- Cada publicador: una fila con id en el mapa sale de bandas/conteos/catálogo y queda marcada en la
  base; el mapa que falla no marca nada.
- APIs: `unavailable: null` en el filtro base (test estático por directorio, como los de paridad).
- App: `facebookItemIdOfMark`, el panel con un vendido, el aviso de una sola vez.
- Motor: un evento sold dispara un envío, uno repetido no; desactiva tras vendido; reservado sigue.
- e2e: ninguno nuevo obligatorio; la vista rápida existente sigue verde.

## Ajustes al construir (8/12/2026)

Lo que quedó distinto de lo escrito arriba; lo construido está en `docs/app/FB_FOTOS.md` y
`docs/app/RENTAL_ALERTS.md`.

- **§1**: no hay `seenUnavailableAt`; `stateSince` ya dice desde cuándo, y se agregó `title` (hasta 120
  caracteres) para nombrar el aviso en el mensaje a quien lo sigue.
- **§3a**: la marca inmediata sólo va en las tres colecciones de filas (ver arriba).
- **§3b**: los publicadores de equipar, movilidad y cortadoras sacan la fila del cálculo **antes** de
  armarlo (no la guardan «con `unavailable` puesto»). Después de guardar reafirman el veredicto: las
  filas guardadas pierden la marca (`$unset` en el upsert compartido) y las que sacaron se vuelven a
  marcar con el `{ state, since }` del mapa, así que una marca que el job de fotos no pudo escribir,
  o que escribió fuera de orden, se repara en la corrida siguiente en los dos sentidos. Las filas
  privadas de autos, motos y computadoras no se marcan.
- **§1**: `stateSince` se decide contra el documento guardado en el momento de escribir (escritura
  condicional), no contra la foto que la corrida cargó al empezar: un lector de tarjetas que anotó el
  mismo estado en el medio conserva su fecha y quien sigue el aviso recibe un solo aviso.
- **§3b, lectores**: motos no anota las tarjetas de `carfbcards` (las anota autos al leerlas; motos
  las relee cada hora con su fecha vieja).
- **§4**: la comparación de guardados nunca propone de entrada un aviso no disponible.
- **§3c**: el sitemap y `movilidad/[categoria]` no cambiaron (leen colecciones de resumen o no filtran
  `suspect`). Se sumó el filtro al sommier.
- **§4**: `/api/facebook/estado` responde `public, max-age=300` (caché de 5 min, como pide la restricción
  global).
- **§5**: la frecuencia de un aviso seguido es siempre `hourly`; el tope de 60 se cuenta aparte del de
  20 búsquedas; no hay enlace por aviso en el mensaje, sólo el botón al directorio (el push dice
  «Se vendió: <título>», como pide «Qué dice»); el botón va debajo
  del precio de la vista rápida y no junto a «Guardar» (el pie del teléfono es una grilla fija de
  cuatro botones), y al tocarlo guarda el aviso.
- **§6**: el resumen del job suma `watched`, `becameUnavailable`, `cameBack`, `rowsMarked`,
  `markFailures` y `photosDropped`; no hay `recheckRead` ni `npm run fb_unavailable_report`.
