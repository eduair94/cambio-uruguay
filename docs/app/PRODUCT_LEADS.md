# Contactos de productos (leads de Marketplace, motos y computadoras)

Desde el 22/12/2026, a pedido del dueño: «el número de contacto tiene valor para leads; almacenarlo y
darle trato acorde, como se hace para autos y viviendas». Es la tercera fuente de contactos, junto a
`carcontacts` ([AUTOS_CONTACTOS.md](AUTOS_CONTACTOS.md)) y `propertycontacts`
([PROPERTY_LEADS.md](PROPERTY_LEADS.md)).

## Por qué existe

Los limpiadores de texto público (`publicTitle` en `classes/publicText.ts`, `rentalDescription` en
`classes/rentals/details.ts`) sacan el teléfono que el vendedor escribió en su aviso. Eso está bien
para la página, pero hasta ese día el número se perdía: el 22/12 se limpiaron 113 títulos guardados
sin copiar antes su contacto.

**La regla: guardar antes de limpiar.** Quien lee el texto crudo de un aviso llama a
`saveAdvertContacts` antes de escribir la versión pública:

| Lector | Qué texto | Dónde |
|---|---|---|
| `currency-equipar`, `currency-movilidad`, `currency-cortacesped` | título de Marketplace | `recordTitleContacts` |
| `currency-fb-photos` | título y descripción de la ficha, de todos los directorios | `storeContact` |
| repaso de títulos guardados | título | `repairStoredFacebookTitles`: si no pudo guardar, no reescribe |
| `currency-advert-contacts` (:36) | textos que otros jobs guardan crudos | `STORED_TEXTS` |

## La colección `advertcontacts` (APP DB, privada)

Un documento por aviso (`advertId`: `fb:<id>` o `ml:<MLU…>`), con `phone` (el primero), `phones`
(hasta 3), `source`, `url`, `observedAt`, `vertical` y `listing` (título limpio, rubro, precio,
moneda, condición, tipo de vendedor, departamento y último día visto), que se copia del directorio que
publica el aviso (`classes/advertcontacts/directories.ts`). Si ninguno lo publica, lo dicen las dos
cosechas crudas, en este orden: las tarjetas de vehículos de Marketplace (`carfbcards`, no se
muestran) y las de computación (`computerlistings`), cuyo rubro decide el mismo lector del
directorio (`computerCategory`); lo que ese lector no reconoce es «Otros».

- Los números **se suman**: la tarjeta trae sólo el título y la ficha también la descripción, así que
  una lectura más pobre nunca borra lo que encontró otra (`mergedContact`).
- Sólo teléfonos uruguayos, con el extractor de autos (`phonesInText`, precisión antes que
  cobertura), después de pasar a dígitos los que se escriben con emojis o letras raras.
- **Vence** a los 30 días de la última vez que se vio el aviso.
- **Bajas**: la misma lista de autos y viviendas (`carcontactoptouts`). Un número dado de baja no se
  guarda, y la pasada horaria borra los avisos que lo tenían.
- WhatsApp: `currency-wa-check` consulta los números de los rubros de la mesa (`DESK_VERTICALS`).

Medido el 22/12/2026: 707 avisos con teléfono y 321 números distintos en 56.876 textos, 2,2 s.

## La mesa `/contactos-productos-uruguay`

La misma cáscara que las otras dos ([PROPERTY_LEADS.md](PROPERTY_LEADS.md)): números censurados por
la API salvo el plan Completo o la muestra gratis, descargas (por aviso, por anunciante y libreta
.vcf), popup de WhatsApp y aviso diario `lead-search`.

- `GET /api/product-leads` y `/export` (`server/utils/productLeadQuery.ts`). No cruza ninguna
  colección salvo WhatsApp: el `listing` ya viene copiado. Un aviso `pending` no tiene número y no
  sale. La respuesta trae `categories`, los rubros con contactos y su conteo, que son las opciones
  del filtro.
- Filtros (`components/leads/ProductFilters.vue`): rubro, estado, vendedor, departamento y sitio
  aceptan varias opciones; además precio, moneda, antigüedad de la lectura, WhatsApp y texto.
- `PRODUCT_LEAD_VERTICALS` (app) es espejo de `DESK_VERTICALS`; lo vigila
  `app/tests/unit/productLeads.test.ts`.
- **Baja propia**: sus avisos no tienen ficha donde pedirla, así que «¿Es tu número?» está en el
  popup de WhatsApp de cada fila (`POST /api/product-leads/<id>/optout`). Una baja pedida en
  cualquier parte del sitio borra el número también de acá (`server/utils/contactOptOut.ts`).

## El botón de cada aviso

Desde el 23/12/2026, a pedido del dueño («agregar botón para contactar por WhatsApp o llamar en las
páginas si el número está disponible»): el mismo modelo que autos y viviendas. Un número por clic es
gratis; la mesa, con muchos números juntos, filtros y descargas, sigue siendo el producto pago.

| Dónde | Pieza |
|---|---|
| Vista rápida de equipar, movilidad, cortadoras, motos, computadoras y repuestos | `directory/AdvertPhone.vue`, contenido por defecto de `ReviewQuickView.vue` |
| Fichas de motos y computadoras | `directory/AdvertPhone.vue` |
| Autos de Facebook: ficha y vista rápida | `cars/SellerPhone.vue` cae a `AdvertPhone` si el aviso no está en `carcontacts` |
| Alquileres de Facebook: ficha, vista rápida y mapa | `property/PhoneReveal.vue`: `propertyContactStore.ts` suma los avisos `facebook:<id>` de la vivienda |

- `GET /api/advert-contact/<id>/exists` dice si hay número y si es celular, nunca el número; sólo se
  pregunta por avisos de Marketplace y de `moto.mercadolibre.com.uy` (`advertContactId`), al abrir el
  aviso. `GET /api/advert-contact/<id>` lo devuelve con el clic: rearmado campo por campo
  (`server/utils/advertContacts.ts`), hasta 30 días desde su lectura, sin los dados de baja, con
  `no-store`, `noindex`, fuera de `robots.txt` y 30 pedidos cada 10 minutos por IP.
- Un aviso que Facebook da por vendido, reservado o pausado (`fbitemphotos`) no ofrece el número.
- La baja es la de siempre (`POST /api/product-leads/<id>/optout`), al lado del número.
- GA4: `contact_reveal`, `contact_channel` y `contact_optout` con `contact_vertical: producto`.
- Medido ese día: 352 avisos publicados con número (119 autos y 110 alquileres de Facebook, 61 motos,
  50 computadoras, 12 de los demás), 99 % celulares; 1,6 ms por consulta.

## Autos y alquileres de Facebook

Su número se muestra en **su propio aviso** (arriba) y, desde el 23/12/2026 por decisión del dueño, en
la mesa de su rubro (`/contactos-autos-uruguay`, `/contactos-inmobiliarios-uruguay`), con el origen
«Facebook Marketplace», que se puede filtrar. No pasan por `carcontacts` ni `propertycontacts`:
`facebookLeadUnion` (`server/utils/facebookLeads.ts`) los suma con `$unionWith` al principio de la
tubería de cada mesa, así la tabla, las descargas, los conteos y el aviso diario los cuentan igual.

- **Autos**: sólo los que siguen en el catálogo y con hasta 21 días, como el resto de la mesa.
- **Viviendas**: siempre alquiler. El cruce es por la clave de la vivienda, que
  `currency-advert-contacts` copia en `listing.propertyKey`. **Nunca cruzar por
  `offers.listingId` en un `$lookup`**: su índice tiene intercalación `es`, el cruce no lo usa y tardó
  27 s para 138 avisos (medido el 23/12/2026). Si el aviso ya salió del directorio, la fila muestra lo
  que el contacto recuerda de él.
- La búsqueda por inmobiliaria o automotora los deja afuera: no traen el nombre de una empresa.
- La baja se pide en su ficha o en el popup de WhatsApp de la fila.
- Al sumarlos, el inventario de los avisos diarios subió a `lead-search-v2`: el motor lo toma como
  nuevo punto de partida y no manda por correo, como novedad, lo que ya estaba guardado.

## Avisos pendientes

`pending: true` marca un aviso que tenía teléfono pero cuyo número no tenemos.
`currency-fb-photos` lee uno cada diez fichas (`spreadPending`), separados a propósito: muchos ya no
existen, y cuatro fichas seguidas sin aviso cortan la corrida. Se borra al leerlo, tenga número o no.
