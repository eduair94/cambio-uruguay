# El texto del vendedor en las fichas

Cada ficha y cada vista rápida muestra lo que escribió quien publica el aviso, tal cual: mismas palabras, mayúsculas,
emojis y renglones. Pedido del dueño, 1/1/2027. Antes sólo lo mostraban alquileres (sin Mercado Libre), ventas,
terrenos y la vista rápida de los avisos de Facebook.

## Qué se saca y por qué

Sólo los datos de contacto: teléfonos, correos, enlaces y usuarios de redes (`rentalDescription` en
`classes/rentals/details.ts`), también los que se escriben sin «http» (`automotora.com.uy`, `linktr.ee/x`). El teléfono se pide con un botón, con límite por visitante
([PRODUCT_LEADS.md](PRODUCT_LEADS.md)). En el texto quedaría a la vista de cualquier robot.

- **Primero se guarda el número, después se limpia el texto.** `advertdescriptions` se escribe al final de
  `currency-advert-contacts`. Las cosechas de tiendas lo escriben después de `recordTitleContacts`.
- **Excepción**: el teléfono del texto de una tienda o de Casasweb se saca sin guardarlo. Es el número comercial que el
  negocio ya muestra en su web, y en la mesa de contactos taparía a los particulares.
- `classes/phoneText.ts` (`withoutPhones`) decide qué es un teléfono. El limpiador anterior borraba también años,
  kilómetros y precios. Medido el 1/1/2027 sobre 18.832 textos de autos, motos y computadoras: 1.560 cambian, 1.423
  cifras que no eran teléfonos se conservan, y el extractor de contactos no encuentra ningún número en el resultado.
- Un texto limpio queda igual si se limpia otra vez: algunos se limpian al leerlos y al guardarlos. Lo que el limpiador
  saca y lo que `phonesInText` guarda parten de la misma lectura (`joinedPhones`).
- Un teléfono escrito como un precio («99.123.456») sale del texto y queda en el contacto del aviso, con el mismo botón,
  la misma consulta de WhatsApp y las mismas bajas que los demás (`docs/app/AUTOS_CONTACTOS.md`, «Extracción»).
- El tope es de 8.000 caracteres (`ADVERT_TEXT_MAX`). Antes cortaba en 2.000 o 2.400.

## Dónde está cada texto

| Directorio | Colección pública | La escribe |
|---|---|---|
| Autos, 0 km, motos | `advertdescriptions` | `currency-advert-contacts`, desde las fichas ya leídas |
| Hogar y movilidad, Mercado Libre | `advertdescriptions` | la misma pasada, desde `equiparspecs` y `movilidadspecs` |
| Tiendas (hogar, movilidad, cortadoras, tecnología, solar) | `advertdescriptions` | cada cosecha, `recordStoreDescriptions` |
| Cualquier aviso de Facebook | `fbitemphotos` | `currency-fb-photos` |
| Alquileres, ventas, terrenos | su propia fila | su cosecha y sus jobs de ficha |
| Depósitos | `depositolistings.original` | `currency-depositos`; `description` sigue filtrada, para la lista y el buscador |

`advertdescriptions` tiene un documento por aviso: `{ id, text, hash, seenAt }`. El `id` es el de `equiparlistings`
(`ml:MLU1`, `store:tyt:9`) o la clave del catálogo (`julio-12`). `advertDescriptionId` unifica `ml-MLU1` con `ml:MLU1`.

Sólo se escribe lo que cambió, y sólo eso se limpia: `hash` es el del texto crudo más `CLEANER_VERSION`. Si cambia el
limpiador, se sube esa versión y todos los textos se rehacen una vez. Un texto que era sólo un contacto queda vacío. `seenAt` se mueve cada 3 días como mucho, y un texto vence 30 días después de que su
aviso dejó de publicarse.

## Cómo llega a la página

- **Fichas** de autos, motos y computadoras: la API de la ficha manda `description`. Una lectura lenta nunca esconde el
  aviso: a los 1,5 s la ficha sale sin el texto.
- **Vista rápida**: `GET /api/avisos/descripcion?rubro=&id=&aviso=` al abrirla (`useAdvertDescription`). La lista no lo
  trae, porque 24 textos enteros pesan más que los avisos. Mientras llega se ve su lugar, y el botón del teléfono no se
  corre.
- Donde se sabe que no hay texto, no se pide (`descriptionExpected`).
- **MCP**: `get_car`, `get_used_computer` y la ficha de alquiler lo devuelven recortado a 1.200 caracteres.
  `get_site_data` tiene `texto-del-aviso` para los demás.
- Un aviso que su dueño retiró (`closed.state: "removed"`) no muestra lo que había escrito, y su texto se borra de
  `advertdescriptions` en la pasada siguiente.
- En la vista rápida el teléfono va antes que el texto (slot `contact`): lo que llega después no corre el botón.

`components/listing/Description.vue` es el único componente que lo dibuja.

Un texto largo se recorta con CSS y se
abre con «Leer todo»: el HTML lo lleva entero. Va con `lang="es"` y `data-notranslate`: traducir las palabras de otra
persona las cambia. En la ficha, una línea dice de dónde sale el texto y qué se sacó.

## Qué avisos no lo tienen

- Computadoras usadas de Mercado Libre: su ficha redirige al login y el puente no la da.
- La mayoría de los productos nuevos de Mercado Libre: sólo se lee la ficha de heladeras, lavarropas, televisores,
  aires, monopatines y bicicletas.
- Siete webs de automotoras que no publican un texto, y los repuestos.

Ahí la sección no aparece.
