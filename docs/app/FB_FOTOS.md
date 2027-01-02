# Fotos y texto de los avisos de Facebook Marketplace

Job `currency-fb-photos` (`sync_fb_photos.ts`, cada 15 minutos) → APP DB `fbitemphotos` → `GET /api/facebook/aviso/<id>` → la vista rápida de todos los directorios (`app/components/directory/QuickView.vue`), las fichas de autos, motos y computadoras (#745) y, desde el 10/12/2026, la ficha y la vista rápida de alquileres (ver «Alquileres»). Desde el 8/12/2026 el mismo registro dice también **si el aviso sigue a la venta**: ver «El estado de un aviso».

## Por qué

La tarjeta de búsqueda de Marketplace trae **una** foto recortada a 261×261 y nada más. Medido el 7/12/2026 sobre un tractor (aviso 1329047755356899): la ficha del aviso trae todas las fotos a 960 px de lado largo, la descripción del vendedor, el estado («Usado - Como nuevo») y la marca. La vista rápida mostraba una foto borrosa y ningún texto, y la única salida era Facebook, que pide iniciar sesión.

## Las fotos se copian, no se enlazan

Las URLs de las fotos de Facebook están firmadas (`oh=`) y vencen en unos cuatro días (`oe=`). Un directorio que muestra un aviso durante semanas no puede enlazarlas. Por eso el job las copia una vez al bucket B2 `cambio-uruguay-fotos`, y el sitio las sirve desde:

```
https://fotos.cambio-uruguay.com/fb/<id del aviso>/<sha1 de 16>.jpg
```

- Cloudflare tiene dos reglas: una reescribe la ruta a `/file/cambio-uruguay-fotos/<nombre>` del host de B2, y la otra guarda en caché las respuestas 200 en el borde. B2 cobra cero de salida hacia Cloudflare.
- El nombre lleva el hash del contenido, así que un nombre nunca cambia de bytes y se puede cachear para siempre. Una relectura que encuentra la misma foto no sube nada.
- Las fotos se guardan como vienen (JPEG de 960 px, entre 60 y 200 KB), sin recodificar. El VPS es CentOS 7, `sharp` no carga ahí, y recodificar con `jpeg-js` sólo las empeoraría.
- Sólo se descarga desde `*.fbcdn.net` por https, sin seguir redirecciones. Hasta 12 fotos por aviso, cada una entre 2 KB y 6 MB, con la firma de bytes de JPEG, PNG o WebP.

### Claves

- La clave del `.env` del VPS (`FB_PHOTOS_B2_KEY_ID`, `FB_PHOTOS_B2_APP_KEY`, `FB_PHOTOS_B2_BUCKET_ID`, `FB_PHOTOS_B2_BUCKET`) sólo puede tocar ese bucket: listar, leer, escribir y borrar.
- La clave maestra de la cuenta B2 nunca sale de la máquina del dueño.
- Sin esas cuatro variables, el job sale sin hacer nada.

## La cola

`classes/fbphotos/queue.ts` lee una ficha por pedido con la sesión de Facebook que comparten otros cuatro jobs, en este orden (desde el 8/12/2026 son seis carriles; hasta ese día eran tres):

1. **Avisos seguidos** («Avisarme si se vende», ver `docs/app/RENTAL_ALERTS.md`): relectura cada 24 h (`FB_PHOTOS_WATCH_HOURS`). El «se vendió» llega tan rápido como esta relectura. Los ids salen de `rentalalerts` (`kind: listing-watch`, activas) con `loadWatchedItemIds`; si esa lectura falla, es «nadie sigue nada» por esa corrida, con una línea en el log (sólo el nombre del error).
2. **Lo que un visitante abrió en la vista rápida en los últimos 7 días.**
   - El app escribe `requestedAt` al pedir `/api/facebook/aviso/<id>`.
   - Sólo cuenta si algún directorio publica el aviso: cualquiera puede pedir cualquier id.
   - Desde el 25/12/2026 también vuelve a la cola uno ya leído, si la visita es posterior a la lectura y ésta tiene un día o más (`FB_PHOTOS_VISIT_REREAD_DAYS`): lo que alguien mira es lo que más importa que siga a la venta.
3. **Reservados y pausados**: relectura a los 3 días (`FB_PHOTOS_UNAVAILABLE_RECHECK_DAYS`) **durante los 30 días siguientes al cambio** (`FB_PHOTOS_UNAVAILABLE_WINDOW_DAYS`, contados desde `stateSince`). Si al releerlo está vivo, vuelve (`state: live`) y el directorio lo vuelve a publicar. Pasados los 30 días queda escondido y no se relee más: un aviso que el vendedor borró también se lee como pausado, y sin tope se comería el presupuesto. Entra a la cola aunque ningún directorio lo publique (esconderlo es justamente sacarlo de esa lista).
4. **Avisos que la cosecha dejó de ver**: publicados, con `lastSeen` de 2 o más días (`FB_PHOTOS_STALE_SEEN_DAYS`) y sin lectura en los últimos 3 días. Medido el 7/12/2026 sobre 485 fichas: 26 estaban vendidas, reservadas o pausadas y las 26 ya habían salido de nuestra propia cosecha; la edad del `lastSeen` predice la venta pero no la prueba (0 de 130 vendidas entre lo visto hoy o ayer, 4 de 6 entre lo visto hace 5 días en monopatines y bicis), así que se lee la ficha. Los de tramo más chico y más viejos primero, y **a lo sumo 20 de las 40 lecturas por corrida** (`FB_PHOTOS_RECHECK_MAX`; eran 12 hasta el 25/12/2026) para que no frene la cobertura de fotos; lo que no entra cae en el carril que le tocaba sin este.
5. **Avisos nunca leídos**, por tramo y después del más nuevo al más viejo.
   - Tramo 1: cortadoras, monopatines y bicis, motos, y los autos por partes de repuestos (~300, desde el 21/12/2026).
   - Tramo 2: computadoras.
   - Tramo 3: autos, equipar y alquileres.
   - Medido el 7/12: unos 23.000 avisos de Facebook publicados, 13.555 de ellos en equipar. El 10/12 se sumaron 21.745 avisos de alquiler (ninguno con fotos copiadas hasta ese día).
6. **Relecturas**, una vez por mes, la más vieja primero.

Reglas que valen para toda la cola:

- **Un aviso vendido se abre a lo sumo una vez más** (desde el 26/12/2026, hasta 8 por corrida, los vendidos más nuevos primero): si no tiene fotos copiadas, su ficha todavía las muestra y las páginas de vendidos las usan. `soldReadAt` anota esa lectura; si para entonces el anunciante lo borró, sigue **vendido**, no pasa a retirado. Uno reservado o pausado se relee a los 3 días durante 30 (carril 3). Hasta el 7/12/2026 los tres quedaban `gone` y ninguno se releía.
- Uno **retirado** se confirma una sola vez, a los 7 días (`FB_PHOTOS_REMOVED_CONFIRM_DAYS`), y no se relee más.
- Una lectura fallida espera 1, 3 y 7 días, y después 30.
- Una página sin el aviso cuenta como falla, y también un aviso vivo del que no se pudo copiar ninguna foto. Una falla nunca borra lo que guardó una lectura anterior.

Presupuesto por corrida:

- Cada 15 minutos (`11-59/15`), 40 fichas por corrida (`FB_PHOTOS_MAX`), separadas por 4 s (`FB_PHOTOS_GAP_MS`): hasta 160 por hora. Hasta el 7/12 era una vez por hora, y a 40 por hora los 24.734 avisos de la primera corrida tardaban ~26 días.
- Tope de 11 minutos (`FB_PHOTOS_MINUTES`) que incluye la última copia y la poda: pm2 mata en el tic siguiente la corrida que sigue viva. Se dejan de abrir fichas un minuto antes del tope; la poda que no entra queda para la corrida siguiente.
- La copia al bucket de un aviso corre mientras carga la ficha siguiente (no toca Facebook). Medido el 7/12, cada aviso llevaba ~21 s en fila: carga, 6 s de espera, la copia de sus fotos y 4 s de pausa.
- **Corte por bloqueo** (`ReadBreaker`, `classes/fbphotos/queue.ts`): una de cada veinte fichas vuelve sin el aviso, así que una falla suelta no dice nada; cuatro seguidas cortan la corrida y pausan las siguientes 2 horas. Una sesión perdida (login o checkpoint) las pausa 6 horas. La pausa vive en `fbitemphotometas` (`key: state`, `pausedUntil`) y el resumen del log la muestra. Seguir leyendo durante un freno blando es lo que lo convierte en checkpoint, y la sesión de respaldo es el perfil del dueño.
- **Una cuenta perdida no para el job** (desde el 31/12/2026): se pausa esa cuenta y la corrida siguiente lee con otra. El job espera 6 horas sólo si no queda ninguna cuenta libre (`facebookFreeSessionLeft`).
- **Lo leído que no se puede guardar en la base termina la corrida con 1**, y Sentry abre el aviso. Una foto que el bucket no acepta sólo se cuenta (`photoFailures`). El 30 y el 31/12/2026 casi todas las corridas se cortaron tras pocas lecturas: un registro que crea el sitio (alguien abrió un aviso sin leer) no tiene `photos`, y el primero ya vendido o reservado daba `TypeError` y volvía a la cabeza de la cola. `loadQueueDocs` completa ahora esos campos (`withQueueDefaults`).
- Si falla guardar (bucket o base), deja de leer: una ficha leída y no guardada es una lectura de Facebook gastada.
- Usa primero la sesión de **respaldo**. Abre fichas sueltas sin el candado de listas, como `currency-rentals-detail`.

Las fuentes de la lista están en `classes/fbphotos/sources.ts`:

- `equiparlistings`, `movilidadlistings` y `cortacespedlistings` guardan filas que la página ya no muestra, así que cuentan sólo las vistas en los últimos días.
- Los catálogos (`carcatalog`, `computercatalog`, `motocatalog`) tienen sólo lo publicado.

## Poda

**El registro de un aviso no vivo, o de uno que alguien sigue, no se borra nunca** (desde el 8/12/2026): es el «registro en la base» del pedido del dueño, y es lo que impide que un publicador vuelva a servirlo. De él se borran sólo las **fotos** del bucket (`photos` queda en `[]`): 14 días después de que salió de la lista, o **75 días para un aviso no vivo** (`FB_PHOTOS_KEEP_CLOSED_DAYS`, desde el 26/12/2026: las páginas de vendidos lo muestran 60), que se cuentan desde `stateSince`, porque desde la última lectura no se cumplirían nunca (se relee cada 3 días). Un aviso vivo que ningún directorio publica y nadie sigue se borra entero, fotos y documento, como siempre, cuando nadie lo pidió ni lo leyó en 14 días. La poda corre sólo si se cumplen las dos condiciones:

- contestaron todas las colecciones;
- la lista no cayó más del 40 % respecto de la corrida anterior (`fbitemphotometas`, `key: state`).

Un tropiezo de la base no se lee como «ya no se publica nada».

Una relectura que reemplaza fotos borra las viejas.

## Qué se guarda y qué no

- **Se guardan:**
  - las fotos;
  - la descripción, saneada con `rentalDescription`: sin teléfonos, correos, enlaces ni usuarios, hasta 8.000 caracteres (2.000 hasta el 1/1/2027; ver [DESCRIPCIONES.md](DESCRIPCIONES.md));
  - el estado de conservación, con la clave de Facebook y el texto que imprime («Usado - Como nuevo»);
  - la marca (atributo «Marca»);
  - si el aviso sigue a la venta (`state`, `stateSince`, `gone`) y su título, hasta 120 caracteres, para nombrarlo en el aviso a quien lo sigue después de que el directorio lo soltó.
- **Nunca se guarda:**
  - el vendedor ni su perfil;
  - el pin del mapa;
  - un contacto.

La ficha se lee con `classes/facebook/item.ts`, que es el mismo lector de nodo de aviso que usan alquileres (`classes/rentals/facebookDetail.ts`), computadoras y armadores. Antes del 7/12 cada uno tenía su propia prueba de «éste es el nodo del aviso».

## El estado de un aviso

Desde el 8/12/2026 cada lectura de la ficha guarda en `fbitemphotos` si el aviso sigue a la venta:

| campo | qué |
|---|---|
| `state` | `live`, `sold`, `reserved`, `paused` o `removed`. De la ficha: si Facebook contestó que la publicación ya no está disponible → retirado (ver abajo); `isSold` → vendido; si no, `isPending` → reservado; si no, `!isLive` o `isHidden` → pausado; si no, vivo (`facebookItemState`, `classes/facebook/item.ts`). |
| `stateSince` | cuándo lo vimos pasar a ese estado (ISO). Sólo cambia cuando cambia el `state` **guardado**: el estado se escribe con una actualización condicional (`saveRead`, sólo si lo guardado es otro), así que una relectura que lo confirma lo deja como está, y si un lector de tarjetas anotó el mismo estado mientras la corrida leía, la fecha que puso él se queda (una sola fecha = un solo aviso a quien lo sigue). |
| `gone` | se conserva (= `state` distinto de `live`) para los lectores de antes. |
| `title` | el título del aviso, hasta 120 caracteres (cortado por carácter, no por unidad UTF-16, para no partir un emoji). |

Reglas:

- Una ficha que no carga (`found: false`) **nunca cambia el estado**: una falla no esconde ni revive nada.
- Los ~30 documentos `gone` de antes no tienen `state`: valen `paused` (escondidos y sin avisar a nadie: no sabemos si se vendió) hasta que el carril 3 los relee una vez (`effectiveState`, `classes/fbphotos/state.ts`).
- Una **tarjeta** de búsqueda cuenta como prueba sólo para `is_sold` (vendido) e `is_pending` (reservado) explícitos; un `!isLive` de tarjeta no se anota, porque la tarjeta no distingue «pausado» de una lectura mala.
- Índice por `state` en el modelo. El resumen del log suma `watched`, `becameUnavailable` (por estado), `cameBack`, `rowsMarked`, `markFailures` y `photosDropped`.

### Retirado: «Esta publicación ya no está disponible»

Desde el 25/12/2026. Facebook no contesta con un error cuando un aviso ya no existe: manda la ficha a `…/marketplace/<id>/?unavailable_product=1` y dice «Es posible que se haya vendido o que haya caducado» (`facebookItemRemovedUrl`). Hasta ese día esa página contaba como falla de lectura, con dos consecuencias:

- el aviso seguía publicado hasta vencer, porque una falla nunca cambia el estado;
- cuatro seguidas disparaban el corte por bloqueo. El 25/12 trabajaron 14 de unas 75 corridas; las demás esperaban la pausa de 2 horas.

Ahora es un estado, `removed`, y significa sólo eso: Facebook no dice si se vendió, se borró o venció, y el sitio tampoco. Medido ese día: de 135 avisos así que un directorio todavía publicaba, ninguna cosecha posterior volvió a ver uno. Conserva el título, el texto y las fotos que se habían leído.

No cuenta como falla para el corte, pero tampoco lo reinicia: una sesión bloqueada podría contestar lo mismo de todo. Por eso el job **retiene** esas lecturas hasta que la misma sesión sirve un aviso después (el siguiente de la cola, o uno de control: los que la cosecha vio hace menos). Con seis retenidas sin prueba abre hasta tres de control, y si ninguno carga corta la corrida y no guarda ninguna (`removedUnproven` en el resumen). Un control que cargó se vuelve a usar (`SessionProof`): sin eso, una corrida llena de retirados gastaba los seis y se pausaba sola. La confirmación de los 7 días va de a seis por corrida (`FB_PHOTOS_CONFIRM_MAX`), porque vencen de a cientos el mismo día.

### Vendidos por lista

Un aviso vendido deja de salir en las búsquedas de los directorios, y releer ficha por ficha ~52.000 avisos a 40 por corrida tarda días. Marketplace tiene un filtro para lo contrario: `availability=out of stock` convierte cualquier búsqueda en la lista de lo que **se vendió**. Medido el 25/12/2026, 12 desplazamientos cada una (~23 s): «pc gamer» 157 vendidos, 37 todavía publicados acá; «heladera» 70 y 18; la categoría de vehículos 205 y 14.

`currency-fb-sold` (`sync_fb_sold.ts`, a los :13 de las horas pares) lee en cada corrida hasta 22 de esas listas, 9 minutos como mucho:

- El plan (`classes/fbphotos/soldPlan.ts`) son las búsquedas de todos los directorios sin repetir, con el filtro y por más nuevas: ninguna lista propia que mantener. Las categorías que ignoran el filtro (computadoras, electrónica, alquileres) se leen por palabras; la de vehículos lo respeta y conserva sus bandas de precio y año.
- El orden: primero las nunca leídas, después por horas desde la última lectura, con más peso las que sacaron algo. La memoria está en `fbitemphotometas` (`key: sold-sweep`).
- Sólo anota `sold` y sólo de avisos que algún directorio publica (`recordFacebookAvailability`), así que las filas se marcan al instante y los catálogos lo sacan en su reconstrucción.
- Espera el navegador 3 minutos y si no hay ninguno libre se saltea: la lectura de un directorio importa más. `--dry-run` lee dos listas sin escribir; `FB_SOLD_ENABLED=0` lo apaga.

### Se esconde al instante

Apenas la lectura ve que un aviso cambió de estado, el job marca **las filas de ese aviso en las cuatro colecciones que guardan filas**: `$set` de `unavailable: { state, since }` en `equiparlistings`, `movilidadlistings` y `cortacespedlistings` (`listingId: "fb:<id>"`, `markListingRows` en `classes/fbphotos/store.ts`), y `$unset` si una relectura lo encuentra vivo de nuevo. Se marca cuando el estado cambia, no cuando se repite. La marca se decide contra el documento como estaba al escribir, no contra la foto que la corrida cargó al empezar. Si marcar falla se cuenta (`markFailures`) y la corrida sigue: **la próxima corrida de cada publicador la repara** (ver abajo), en los dos sentidos.

Las tres colecciones de catálogo (`carcatalog`, `motocatalog`, `computercatalog`) **no se marcan**: se reemplazan enteras en cada reconstrucción y un campo escrito sobre una fila se perdería en la siguiente. El aviso sale de ellas en la reconstrucción horaria siguiente (autos :29, motos :44, computadoras :03). Las filas privadas desde las que se arman (`carlistings`, `motolistings`, `computerlistings`) tampoco se marcan: el registro del aviso es `fbitemphotos`. Cortadoras se reconstruye una vez por día, así que ahí la marca inmediata es la que cuenta.

### Un solo veredicto

`classes/fbphotos/unavailable.ts` es el único lugar donde se decide qué es «no disponible», y lo usan los ocho publicadores y los dos lectores:

- `loadFacebookUnavailable()`: mapa id → `{ state, since }` de todo lo que no es `live` (los `gone` sin `state` valen `paused`). **Una lectura fallida es un mapa vacío** y una línea en el log con el nombre del error: nunca un directorio vacío.
- `dropUnavailableFacebook(rows, map, idOf?)`: saca las filas cuyo id está en el mapa; lo que no es un aviso de Facebook se queda siempre.
- `availabilityFromCard` y `recordFacebookAvailability(id, state, "card" | "page", at)`: lo que un lector vio, anotado en `fbitemphotos` y, si cambió el estado, marcado en las cuatro colecciones de filas. Nunca lanza: un lector no se rompe porque no pudo anotar.

Los **ocho publicadores** (`sync_equipar`, `sync_movilidad`, `sync_cortacesped`, `sync_autos`, `sync_motos`, `sync_computadoras`, `sync_repuestos` y, desde el 25/12/2026, `sync_rentals`) leen el mapa una vez por corrida y sacan lo no disponible **antes de calcular nada** (la guarda de unidad, las cohortes, las bandas, los conteos, las oportunidades, el catálogo, el historial de precios): lista, números y bandas salen del mismo veredicto. Las filas privadas de autos, motos y computadoras siguen guardadas; sólo no entran al catálogo público ni a sus agregados. En computadoras, los precios de piezas usadas de los últimos 30 días siguen contando una máquina vendida (fue un precio real). `tests/fbphotos/publishers.test.ts` vigila que cada publicador cargue el mapa, lo aplique antes de armar el catálogo y lo diga en el log.

**Alquileres** además limpia lo guardado, porque una propiedad vive 10 días sin volver a verse: en cada corrida anota la baja en `rentaldepartures` (vendido y reservado son `marked_rented`, retirado y pausado `unverified`) y después saca ese aviso de su propiedad; la que queda sin avisos se borra. El 25/12/2026 eran 569 propiedades publicadas con un aviso que ya sabíamos vendido o reservado.

En las tres colecciones de filas que sobreviven a una cosecha (equipar, movilidad, cortadoras) el publicador además **reafirma el veredicto en cada corrida**: guardar una fila le saca la marca (`$unset: { unavailable: "" }` en `equiparListingUpsert`, que usan las tres; la fila pasó el filtro, así que está viva o sin veredicto) y, después de guardar, las filas que sacó vuelven a marcarse con el `{ state, since }` del mapa (`markDroppedFacebookRows`, una escritura en lote por colección, nunca lanza). `carpartlistings` (repuestos) es la cuarta colección de filas y hace lo mismo con su propio guardado (`partUpsert`); sus filas se llaman `fb-<id>` y no `fb:<id>`, y las marcas buscan las dos formas. Así una marca que el job de fotos no pudo escribir, o que escribió fuera de orden con un lector de tarjetas, se arregla sola en la corrida siguiente: un aviso vivo no queda escondido hasta su próximo cambio de estado. No corre en `--dry-run` (las dos que lo tienen salen antes de guardar).

Los **dos lectores** anotan lo que ya veían, sin cambiar su propia regla de retiro: autos (tarjeta y ficha, `classes/autos/facebookRun.ts`) y computadoras (la ficha, `readFacebookDetails`). Ninguno anota en un `--dry-run`. Motos no anota: relee cada hora las tarjetas de `carfbcards` que autos ya anotó al leerlas, y volver a anotarlas repetiría observaciones viejas; sólo saca lo no disponible antes de armar su catálogo.

Del lado del app, las APIs de equipar y movilidad (`equiparProductosMatch`), de cortadoras (`cortacespedMatch`) y el sommier suman `unavailable: null` a su filtro base (en Mongo `null` encuentra también el campo ausente, así que las filas viejas no desaparecen); `app/tests/unit/unavailableFilter.test.ts` falla si una lectura de esas colecciones se escribe sin él. Los catálogos de autos, motos y computadoras no lo necesitan: el aviso ya no está.

### En el sitio

- La vista rápida dice cuál de los cuatro es: «Facebook dice que este aviso ya se vendió», «…está reservado», «El vendedor lo pausó o lo sacó de Marketplace» o «…ya no está disponible» (`/api/facebook/aviso/<id>` proyecta `state`).
- **La portada en las listas** (desde el 22/12/2026): `withFacebookCovers` (`app/server/utils/facebookCovers.ts`) cambia el recorte de 261 × 261 por la primera foto copiada en las respuestas de autos, motos, computadoras y sus oportunidades, cortadoras, repuestos y los dos directorios de productos (equipar, movilidad); desde el 27/12/2026, también en los parecidos y comparables de cada ficha, los tasadores de autos y motos y «Lo más barato» de monopatines y bicicletas. Una lectura por página, por el índice `id`, 1,5 s como mucho contando la espera de conexión; sin copia, si falla o si el aviso fue retirado, queda la foto que venía. La lista muestra la foto a todo el ancho del teléfono y el recorte se veía borroso.
- Las listas de guardados marcan lo que se vendió y avisan una vez al entrar al directorio, sin cuenta: `GET /api/facebook/estado?ids=<id>,<id>` (hasta 60 ids de `^\d{6,20}$`, sin cookies, sin registrar los ids, `public, max-age=300`, `x-robots-tag: noindex`; devuelve sólo los no disponibles). Ver `docs/app/MODO_REPASO.md`.
- «Avisarme si se vende» (con cuenta, afuera del sitio): `docs/app/RENTAL_ALERTS.md`, tipo `listing-watch`. Avisa por vendido y reservado; un retirado no se avisa, porque no sabemos que se haya vendido.

## La vista rápida

La vista rápida pide `/api/facebook/aviso/<id>` cuando el aviso es de Facebook (lo detecta por la URL de `externalHref`). Muestra:

- todas las fotos, con flechas y contador (en escritorio, también miniaturas);
- «Lo que dice el vendedor»;
- el estado y la marca;
- cuándo se publicó (ver abajo).

Mientras el aviso no se leyó, la vista rápida muestra lo que trae la tarjeta, y el pedido pone el aviso primero en la cola de la corrida siguiente.

### Las fichas de autos, motos y computadoras

Desde el 24/12/2026 las fotos copiadas viajan con el aviso: `/api/cars/ficha/<key>`, `/api/motos/aviso/<key>` y `/api/computadoras/aviso/<slug>` traen `facebook` (`facebookItemForFicha`, `app/server/utils/facebookItem.ts`: una lectura más por el índice `id`, en paralelo con las otras opcionales, 1,5 s como mucho) y la página se lo pasa a `useFacebookItem`. La galería sale entera en el HTML. Antes las pedía el navegador después de hidratar, y la tira de miniaturas empujaba el resto de la ficha al llegar.

- Un aviso **leído** no se vuelve a pedir desde el navegador.
- Uno **sin leer** (`pending`), o una lectura que falló o tardó (`null`), se pide como siempre: ese pedido, y no la lectura del servidor, es el que lo pone primero en la cola, así un crawler que recorre fichas no la llena.
- La ficha de alquiler NO cambió: ver «Alquileres».

### Lo que el texto dice y la tarjeta no

Desde el 7/12/2026 la vista rápida lee la descripción contra el precio de la tarjeta (`cardPrice` del modelo, `app/utils/sellerText.ts`) y CITA al vendedor en un aviso debajo del precio (arriba hasta el 22/12/2026: llega después de abrir y en el teléfono empujaba el precio fuera de la pantalla):

- **otro precio**: un monto con moneda escrita que no coincide con la tarjeta, ni en la misma moneda (±3 %) ni en la otra (entre 30 y 50 pesos por dólar). «Precio $28000 no bajo» con la tarjeta a $ 26.000;
- **«para repuesto»** o «se vende por partes»;
- **«no prende»**, «no funciona», «a reparar»;
- **«VENDIDO»** o «ya está vendido» en el texto, si Facebook todavía no lo marcó.

Precisión sobre recall, como el riesgo declarado de autos: lo negado o condicional no cuenta («no le falla nada», «no vendo partes», «si no funciona te devuelvo», «el más vendido»). Y el precio de otra cosa tampoco: en la primera medición, sobre 88 fichas, tres de cuatro «otro precio» eran precios de compra o de lista («$37.000 me valió», «vale 850 dólares», «su valor en el mercado es de 990USD. Pido 25 mil»). Con esas guardas quedaron dos hallazgos y los dos eran reales. Cualquier monto, con moneda o sin ella, que coincide con la tarjeta cuenta como acuerdo.

Se calcula en el navegador sobre la descripción que ya se sirve: no hay campo nuevo en la base y vale para lo ya leído.

## Cuándo se publicó (24/12/2026)

Facebook dice en cada tarjeta de búsqueda y en cada ficha el instante en que el aviso se publicó (`creation_time`). Hasta el 24/12 sólo lo guardaban autos y computadoras, y ninguna pantalla lo mostraba. Un precio que nadie tomó en once semanas se negocia distinto que uno de hoy.

- **Quién lo escribe:** todos los lectores de Marketplace. `searchMarketplace` (equipar, movilidad, cortadoras, alquileres), la cosecha de autos y motos (`classes/autos/facebookRun.ts`), la de computadoras y la lectura de fichas (`sync_fb_photos.ts`) llaman a `recordFacebookDates` (`classes/fbphotos/dates.ts`). Lee primero y escribe sólo lo nuevo o lo cambiado; una fecha futura se descarta; las fichas ya guardadas de computadoras sólo completan lo que falta (`stored`); un error nunca corta la cosecha. La corrida horaria de autos es la que más mira: 11.776 tarjetas de cuatro días, leídas por id en 0,2 s (medido en producción el 24/12/2026).
- **Dónde:** APP DB `fbitemdates` (`id`, `publishedAt`, `seenAt`), aparte de `fbitemphotos` porque aquélla es además la cola de lectura: una fila por tarjeta vista la llenaría de avisos que nadie publica. Se borra sola a los 90 días de la última vez que un lector la confirmó.
- **Dónde se ve:** `GET /api/facebook/aviso/<id>` trae `publishedAt` también si la ficha todavía no se leyó. La vista rápida de todos los directorios y las fichas de autos, motos, computadoras, alquileres y sillas muestran «Publicado: hace 11 semanas · 5 oct 2026» (`app/utils/publishedAgo.ts`, `usePublishedText`: el servidor imprime el día y el navegador agrega el tiempo, para que una página en caché no diga una antigüedad vieja).
- **No es «Visto por primera vez»:** ese día es el de nuestra primera lectura. Si falta la fecha de Facebook no se reemplaza por aquél.

## Comandos

- `node dist/sync_fb_photos.js --dry-run` lee 5 fichas y muestra qué guardaría, sin tocar el bucket ni la base.

## Alquileres

Desde el 10/12/2026. Hasta ese día la vista rápida de `/alquileres-uruguay` no consultaba las fotos copiadas y la ficha `/alquileres/<key>` tampoco, y aunque lo hubieran hecho no había nada: `rentallistings` no estaba entre las fuentes del job, así que el carril 2 (lo que un visitante abrió) nunca leía un aviso de alquiler. Una propiedad de Facebook mostraba para siempre la foto de su tarjeta, una sola y recortada a 261 px, que además vence a los ~4 días.

- **La fuente** (`classes/fbphotos/sources.ts`): `rentallistings` guarda propiedades y los avisos van en `offers[]`, así que la fuente lleva `offers: true`. Cada oferta de Facebook es un aviso, vigente por su propio `lastSeen` durante 10 días (`RENTAL_STALE_DAYS`, lo que el directorio sigue mostrando); una propiedad puede traer también un aviso de InfoCasas, o uno de Facebook que la cosecha dejó de ver hace semanas, y ésos no cuentan. La consulta filtra además por el `lastSeen` de la propiedad (nunca más viejo que el de su oferta más nueva) para usar el índice `lastSeen_-1_priceUyu_1`: medido el 10/12, 21.745 avisos en 0,85 s, contra un COLLSCAN de las 91.000 propiedades.
- **Las vistas**: `withFacebookPhotos` (`app/utils/facebookItem.ts`) pone las copiadas de cada aviso de Facebook en el lugar de su recorte, con la regla de `facebookGallery` (sólo si hay al menos tantas), y las de un aviso cuya foto de tarjeta ya venció las agrega al final, porque las copiadas no vencen. La usan `components/rentals/PropertyGallery.vue` (la grilla y el visor de la ficha) y `components/rentals/QuickView.vue`, con `useFacebookItems`, que pide la ficha de cada aviso de Marketplace de la propiedad. Pedirlas es lo que pone el aviso en el carril 2.
- **El HTML de la ficha no cambia**: las fotos las pide el navegador después de hidratar (las de autos, motos y computadoras viajan con el aviso desde el 24/12/2026). La ficha está dentro de ventanas de medición (`docs/seo/experiments.json`), y un cambio del HTML las ensuciaría.
- **No se escriben en `rentallistings`**: el registro de `fbitemphotos` es la única copia, así que la poda de fotos (14 días fuera de toda lista) no deja enlaces rotos en ninguna ficha.
- El carrusel de la tarjeta de la lista sigue con el recorte: el lugar es de ~170 px de alto, y una foto copiada pesa 60–200 KB contra ~15 KB.
