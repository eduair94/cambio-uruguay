# Anunciantes y contactos comerciales de viviendas

Implementado el 2026-09-07. El usuario autorizó expresamente facilitar los contactos públicos de
los avisos y las inmobiliarias. Esta política sustituye **sólo para los campos explícitos siguientes**
la exclusión general previa de contactos; las descripciones siguen depuradas y las identidades
físicas, metadatos de sesión y objetos originales de los portales siguen siendo privados.

## Identidad y publicación

Cada oferta de alquiler y cada aviso de venta puede llevar:

- `agency`: versión 1, `key` compuesta por fuente y **ID nativo de la agencia**, nombre, perfil
  publicado por esa fuente, enlace a sus avisos si consta y `observedAt` propio.
- `publicContact`: versión 1, nombre comercial y canales explícitos `phone`, `whatsapp`, `email`,
  `website` o `profile`. Cada canal lleva su procedencia `sourceUrl` y fecha `observedAt`.
- `ownerDirect`: declaración expresa del anuncio o campo propio de la fuente, con procedencia y
  fecha. No equivale a verificar la titularidad registral.

No se crean agencias por similitud de nombre, teléfono o dominio. No se transfieren contactos
entre avisos agrupados. `particular` y «dueño directo declarado» son conceptos distintos: un
particular puede representar a otra persona. Una contradicción entre agencia, particular o
comisión impide marcar dueño directo. Una búsqueda de «busco dueño directo» tampoco es oferta.

`undefined` significa que ese campo no fue inspeccionado; `null`, que la inspección no lo sustenta
o lo retiró. La persistencia sólo conserva campos no inspeccionados del mismo aviso de la misma
fuente y con evidencia física compatible. Cambios explícitos de unidad, piso, dirección, zona,
tipo o especificaciones impiden heredar el contacto. El cambio de precio no prueba cambio de
vivienda. Un cambio de ID de agencia invalida su contacto anterior. La fecha original no se renueva
porque el inmueble se haya vuelto a leer o reagrupar.

Los límites públicos descartan URLs ejecutables, credenciales, destinos locales y parámetros de
sesión. Teléfonos uruguayos se normalizan a `+598…`; máscaras o números inválidos no se publican.
La proyección de ventas vuelve a aplicar la lista explícita de campos. Los contactos y declaraciones
expiran a los 21 días de su **propia** lectura en el backend; una descripción no recupera contactos
eliminados por el depurador.

### Ficha de inmobiliaria y sitemap

`/inmobiliarias-uruguay/<fuente>:<id>` es `index,follow` con **dos avisos vigentes o más y al menos
un departamento** (`agencyIndexable` en `app/utils/agencies.ts`), en los tres idiomas. La API de la
ficha y el sitemap leen esa misma función. Hasta el 20/10/2026 el sitemap no tenía ninguna: Bing
las informó como «páginas importantes fuera del sitemap» (725 indexables medidas ese día, sobre
788). Desde entonces van en su propio sitemap, `/__sitemap__/inmobiliarias.xml`, con es/en/pt y
sus alternativas, y un origen cacheado una hora (`/api/__sitemap__/agencies`) que tira error en
vez de devolver una lista vacía. Sin `lastmod`: ver un aviso de la inmobiliaria no prueba que su
ficha haya cambiado. La clave va cruda en el `<loc>` (`infocasas:13651`), igual que la canónica:
el módulo de sitemap codifica el camino y un `%3A` previo saldría `%253A`.

Las fichas de autos usados y las de venta fuera del piloto revisado quedan fuera del sitemap a
propósito: son `noindex`. El mismo reporte de Bing las incluía porque el `<head>` global también
decía `googlebot`/`bingbot: index, follow` en todas las páginas, y una ficha `noindex` le decía lo
contrario a Bingbot. Esas dos etiquetas se retiraron; `robots` habla a todos los rastreadores
(`app/tests/unit/robotsMetaContract.test.ts`).

## Fuentes comprobadas

### InfoCasas

La búsqueda pública ya publica `owner.id`, `owner.type`, `owner.particular`, `inmoLink` e
`inmoPropsLink`. Se exige tipo de agencia positivo, ID nativo y ruta cuyo ID coincida. Si la fuente
ofrece sólo su página de avisos se conserva ese enlace explícito; no se inventa un perfil.

La lectura del [perfil comercial de CASAGRANDE](https://www.infocasas.com.uy/inmobiliarias/perfil/268884-casagrande)
confirmó email impreso en `.subsidiary .info-inmob .emails span`. El lector comprueba el canonical
y `RealEstateAgent:<id>` para identidad y toma los canales únicamente del HTML comercial visible.
No toma contactos del JSON, de descripciones, formularios o pie de página.

El gesto público **Ver teléfono abre login**: se comprobó sin iniciar sesión, llamar ni enviar un
mensaje. Mientras no hubo sesión, `masked_phone`, `whatsapp_phone` y los teléfonos de `subsidiaries`
quedaron excluidos como fuentes.

### Con la sesión del dueño (desde el 2026-12-08)

El dueño autorizó el uso de **su cuenta** y dejó las cookies en `infocasas-cookies.json` (raíz,
gitignored, 600 en el VPS). Con sesión el gesto sí revela: "Whatsapp" navega a `wa.me/<número>` (el
número va en la URL) y "Llamar" lo escribe en el bloque de contacto. Sin sesión no revela nada,
aunque los botones se vean.

Lo medido: 25 avisos seguidos, 2 s entre uno y otro, **sin muro ni cupo**; 19 números, y las seis
fichas sin número eran cocheras donde el clic no respondió. La restricción es el reloj (~4 s por
aviso), no la cuenta.

`currency-property-contacts` (`sync_property_contacts.ts`, horario al minuto 4) guarda en la privada
**`propertycontacts`** un documento por aviso con `phone`, `origin` (`ui_whatsapp` | `ui_call` |
`page_json`; `ml_session` lo escribe `currency-ml-contacts`), `url`, agencia, operación y `observedAt`; poda a los 30 días del último `lastSeen` del
aviso. `page_json` es el respaldo del `owner.whatsapp_phone` del `__NEXT_DATA__`, que se lee aunque
no haya sesión pero **difiere del que sirve la UI en 3 de 8 avisos medidos**: por eso es respaldo y no
fuente, y queda marcado. El lector de la ficha pública no cambió: esto alimenta la vista de leads
y, desde el 2026-12-09, el botón «Ver teléfono» de cada aviso (abajo). El job también crea los
índices de la colección (`listingId`, `propertyKey`, `phone`; hasta ese día no había ninguno) y no
guarda un número cuya baja se pidió.

#### El teléfono de un aviso (desde el 2026-12-09)

El mismo modelo que autos (`AUTOS_CONTACTOS.md`): si tenemos el número del anunciante de UNA
vivienda, la ficha de alquiler y la de venta, la vista rápida de los dos directorios y los dos paneles
del mapa muestran «Contactar al anunciante» → «Ver teléfono del anunciante». El clic pide
`GET /api/property-contact/<rent|sale>/<key>` y recién ahí aparece el número, con «Llamar» (`tel:`),
WhatsApp sólo si es celular (con el título del aviso en el mensaje), de qué aviso salió y cuándo se
leyó, y la baja «¿Es tu número? Sacalo de este sitio». La mesa de contactos sigue siendo el producto
pago: muchos números juntos, filtros, descargas y avisos diarios; uno por clic es gratis, como en
autos.

- **Lo que se devuelve** lo rearma `server/utils/propertyContacts.ts` campo por campo: número (sólo
  celular, fijo uruguayo o 0800), forma de mostrarlo, si es celular, la URL del aviso VIGENTE (nunca la
  guardada), el portal, la fecha y la inmobiliaria si el portal la nombra. Un documento cuenta sólo si
  su aviso sigue publicado en esa vivienda (alquiler: oferta vista en los últimos `RENTAL_STALE_DAYS`;
  venta: la ficha del catálogo vigente), si el origen es del mismo portal del aviso (`ui_*`/`page_json`
  de InfoCasas, `ml_session` de Mercado Libre, `advert_text` de Marketplace), si tiene menos de 30 días (la misma poda del job, un
  test compara las dos) y si el número no está en la lista de bajas. Hasta cuatro números.
- **Igual que autos:** 30 pedidos cada 10 minutos por IP, `no-store`, `noindex`, `maxTimeMS` de 3 s,
  503 si falla la base y 404 si no hay nada.
- **Saber si hay botón:** la ficha trae sólo el booleano `hasContact` en su payload (y el panel del mapa
  de ventas, que pide la ficha). La vista rápida y el panel del mapa de alquileres no la traen:
  preguntan una vez por aviso a `GET …/exists` (`{ hasContact }`, nunca un número, caché de 10 min en
  Cloudflare). Las listas no llevan nada: serían N consultas por página.
- **No duplica:** si el contacto público de algún aviso ya muestra un teléfono o un WhatsApp
  (`AdvertiserContact`), el botón no se dibuja (`publicAdvertiserHasPhone`).
- **La baja** (`POST …/optout`) guarda el hash de cada número en la MISMA lista que autos
  (`carcontactoptouts`: un número es uno solo) y borra ese número de todos los documentos de
  `propertycontacts`, así tampoco lo muestra la mesa. Los dos jobs de contactos leen la lista.
- **GA4:** `contact_reveal` (`contact_vertical` alquiler/venta, `contact_source`), `contact_channel`
  (`channel` call/whatsapp) y `contact_optout`; nunca el número. Los de autos siguen con sus nombres.
- La pieza visual es `components/ContactReveal.vue`, la misma de autos (`cars/SellerPhone.vue` y
  `property/PhoneReveal.vue` sólo ponen el texto de cada vertical). Sólo en español, como la mesa.

La sesión caída se reconoce porque la cabecera vuelve a decir "Ingresar" (con sesión muestra el
nombre y Notificaciones) en tres avisos seguidos, y corta la corrida. Una página que no cargó no dice
nada de la sesión: ocho seguidas cortan la corrida como "portal inalcanzable", que recién sale con
error si dura más de 6 h (`classes/propertycontacts/sessionGuard.ts`). Rotar cookies = reemplazar el archivo.
`PROPERTY_CONTACTS_ENABLED=0` lo apaga.


El lector comprueba `robots.txt` antes de consultar perfiles con `CambioUruguayBot`; la política
del 2026-09-07 permite esas rutas y excluye los filtros combinados `*-y-*` del buscador. Una nueva
prohibición impide esa lectura. Una respuesta fallida no afirma retirada ni renueva fechas.

### Casasweb

La ficha pública propia presenta el nombre del anunciante en `h2#nombreInmo` y un enlace WhatsApp
visible en su bloque inmediato. Se verificó en CW229366 sin cuenta ni gesto de contacto. La URL
de WhatsApp se convierte en un número; su mensaje prellenado no se copia ni se envía.

El lector exige el ID en el título de página, una única referencia `Ref: CW<ID>`, el título del
inmueble y el bloque comercial exacto. Un aviso importado de Tokko conserva la referencia de ese
sistema (`TKA<ID>`) en el título y en `Ref:`, y se lee igual contra ella. Ventas guarda el número
solo (`casasweb:123`) y alquileres la referencia de la tarjeta (`casasweb:CW123`): hasta el
2026-10-08 el lector y la muestra rotativa sólo aceptaban la primera forma, así que ninguno de los
3.000 avisos de alquiler de Casasweb tuvo contacto mientras El País e InfoCasas sumaban ~2.400 y
~2.800. No lee contactos de las tarjetas recomendadas ni del pie
de página. Ese bloque da evidencia de inmobiliaria, pero no un ID nativo corroborado: se publica
el contacto **por aviso**, sin fabricar `agency.key`. Una tarjeta que sólo tiene un nombre conserva
tipo desconocido hasta contar con evidencia positiva. Ventas aprovecha sus fichas completas ya
leídas; alquileres consulta una pequeña muestra rotativa de fichas vigentes.

### Mercado Libre, El País y Facebook

Mercado Libre puede aportar declaración directa en el título propio; su filtro de vendedor
particular por sí solo no demuestra propiedad. El País conserva la declaración estructurada
`ownerDirect` y la contrasta con el texto propio; el nombre de empresa por sí solo ya no convierte
un anunciante desconocido en inmobiliaria. Sus contactos del JSON siguen excluidos. La ficha pública fue corroborada el 2026-09-07:
`a[data-funnel=contact-phone][data-listing-id]` publica el teléfono y el nombre comercial tiene
el mismo ID; se exige además canonical propio. Se copian únicamente esos controles visibles,
sin contactos de recomendaciones, formularios o JSON. La lectura HTML reutiliza los mismos encabezados identificados y autorizados del buscador de El País: desde el VPS, la UA genérica devuelve 403, mientras esa configuración devuelve 200 en la misma ficha pública. No abre un navegador ni una sesión para contactos. Una muestra rotativa lee hasta cinco
fichas en modo rápido y veinte en completo, con un minuto y tres fallos como límites. No se amplía el permiso de El País de alquileres
a ventas. No se adquieren datos de perfiles de Facebook mediante sesión. El teléfono que el vendedor
escribió en el texto de su propio aviso de Marketplace sí se muestra en esa vivienda desde el
23/12/2026, por pedido del dueño: `loadPropertyContactDocs` lo suma desde `advertcontacts`
([PRODUCT_LEADS.md](PRODUCT_LEADS.md), «El botón de cada aviso»).

## Actualización y límites

La adquisición se ejecuta en los jobs existentes, después de leer los anuncios:

```sh
# Novedades de alquiler: hasta 12 perfiles únicos, 8 fichas Casasweb y 5 de El País (además de los portales habituales).
RENTALS_CONTACTS_ENABLED=1 bash scripts/run-rentals.sh --fast

# Lectura completa: hasta 80 perfiles únicos / 3 minutos , 30 fichas Casasweb / 1 minuto y 20 de El País / 1 minuto.
RENTALS_CONTACTS_ENABLED=1 bash scripts/run-rentals.sh

# Ventas: perfiles compartidos con alquileres y contactos dentro de las fichas CW ya leídas.
RENTALS_CONTACTS_ENABLED=1 bash scripts/run-property-opportunities.sh
```

No ejecutar esas escrituras contra producción sin completar la revisión y el despliegue del
candidato. `--analyze-only` recalcula oportunidades; no recaptura identidades/contactos ausentes
de las lecturas históricas. No se puede rellenar el ID de agencia de un legacy buscando su nombre.

La caché `propertyagencycontactreads` vive en APP DB mediante `classes/appdb.ts`. Su `_id` es la
identidad nativa: se comparte entre alquiler y venta. Prioriza perfiles sin leer y los más antiguos,
refresca cada siete días, no reintenta un fallo antes de seis horas y conserva retirada explícita
sin que una respuesta anterior concurrente la sobrescriba. `--dry-run` no escribe esta caché.
`RENTALS_CONTACTS_ENABLED=0` apaga nuevas lecturas. `RENTALS_CONTACTS_MAX_PROFILES` limita las
lecturas de ventas; el máximo absoluto es 120. No hay crawling de webs externas, navegador
automatizado nuevo, envío de consultas, llamadas ni mensajes.

La cobertura de contacto es parcial por diseño y no una promesa de disponibilidad del inmueble.
Las pruebas ejercitan fuentes sintéticas, normalización, límites públicos, misma identidad,
retirada/expiración, caché y equivalencia de contratos app/backend. El diagnóstico con páginas
reales guardado en `.sdd-public-advertiser-real-probe.json` registra sólo tipos y conteos, sin
contactos ni datos de acceso.
