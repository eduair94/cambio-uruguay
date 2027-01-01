# Talleres mecánicos y services oficiales de autos

Publicado el 1/1/2027. Son dos directorios que se cruzan:

- `/services-oficiales-de-autos-uruguay`: los talleres que **cada marca nombra como suyos**. Una portada
  por marca y una página por marca, con mapa, teléfono y filtro por departamento.
- `/negocios-uruguay/talleres-mecanicos`: **todos** los talleres con ficha en Google Maps. Es un rubro
  más del directorio de negocios (`NEGOCIOS.md`). El que además es oficial lo dice en la tarjeta, en la
  ficha y en la vista rápida. Un filtro los separa por marca («Service oficial de»).

## Qué quiere decir «oficial»

Que la marca lo nombra como taller, service o posventa en su sitio de Uruguay, o en el de su importador.
No es una recomendación ni una verificación nuestra. Quedan afuera:

- el local que la marca nombra sólo como punto de venta
- la marca que no dice cuáles son talleres (Kia): la portada enlaza dónde se pide hora
- el taller que se llama «oficial» a sí mismo y la marca no nombra

Un taller que hace sólo chapa y pintura va aparte, al final de la página. No hace el service.

## De dónde sale

`app/server/data/servicesOficiales.json` (sólo del servidor) tiene las marcas y los locales. Un local que
atiende cinco marcas es un solo punto con cinco entradas. Cada entrada guarda la página que lo nombra y la
dirección tal como la escribe la marca. Relevado el 31/12/2026: 52 marcas con taller, 388 locales, 300 con
ficha de Google Maps y 51 con la dirección ubicada en el mapa.

El navegador recibe sólo `app/utils/officialServiceBrands.json`: los nombres de las marcas con página. Un
test comprueba que las dos listas coincidan, y otro, la copia del MCP.

### Cargar o releer una marca

1. Leé su página de talleres y escribí un JSON por marca: `name`, `slug`, `site`, `booking`, `readAt` y
   `points` (`name`, `address`, `locality`, `department`, `phones`, `url`, `work`).
2. `node scripts/oneoff/services_oficiales.mjs <archivos> --write`. Une los locales repetidos, busca la
   ficha de Google (misma puerta o mismo teléfono) y prueba si cada página se puede volver a leer sola.
   Necesita **todas** las marcas en la misma corrida: escribe los dos archivos enteros.
3. Mirá a ojo los cruces nuevos. Un cruce malo se agrega a `ANOTHER_BUSINESS`.
4. Actualizá `OFFICIAL_SERVICE_BRANDS` en `mcp/src/directories/registry.ts` si cambió la lista de marcas.

## La revisión semanal

`currency-negocios` (`classes/negocios/officialCheck.ts`) pide `GET /api/services-oficiales/fuentes` y:

1. Trae al rubro de talleres las fichas de Google de esos locales. No hace falta que el nombre diga «taller».
2. Vuelve a leer, una vez por semana y por marca, las páginas que se leen sin navegador.

Un local que su marca no nombró en **dos lecturas seguidas** deja de mostrarse para esa marca. Una falta
cuenta sólo si contestaron todas las páginas de la marca y nombraron al menos a uno: un sitio caído o
rediseñado no borra a nadie. El resultado va a `officialservicechecks` (APP DB, un documento) y cada tarjeta
dice qué día la marca lo nombraba.

Audi, Chevrolet, Citroën, Fiat, Ford, Jeep, Nissan, Renault y Volvo no se pueden leer solas, y de Peugeot,
Opel y Subaru sólo una parte. Ésas conservan la fecha de la lectura a mano: las relee una
persona. `currency-data-freshness` avisa por Telegram cuando la más vieja pasa de 120 días (`byHandAt`).

La revisión tiene 10 minutos por corrida. Una marca que no alcanzó a leerse entera queda para el día siguiente.

## Garantía

La página cita el artículo 23 de la Ley 17.250 (la garantía va por escrito, con sus condiciones de
validez). No encontramos una norma uruguaya que diga si se pierde por hacer el service en otro taller: la
página manda a leer el manual y a pedir la respuesta por escrito. No escribir otra cosa sin una fuente.

## Desde dónde se llega

- La ficha de cada aviso de autos: costos y «antes de señar»
- La página de cada marca y de cada modelo
- Autos 0 km, repuestos, el menú y los directorios

Todo sale de `officialServicesLink(slug)`: si la marca
no tiene página, lleva a la portada. En el MCP es el directorio `services`.
