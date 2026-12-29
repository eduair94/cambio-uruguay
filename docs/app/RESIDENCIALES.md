# Residenciales para adultos mayores

`/residenciales-para-adultos-mayores-uruguay` (lista y mapa), doce páginas de zona y una página por
residencial (`…/residencial/<slug>`). Publicado el 26/12/2026. Por qué se hizo así:
`docs/superpowers/specs/2026-12-25-residenciales-design.md` (las listas) y
`2026-12-26-residenciales-fichas-design.md` (fichas, fotos, opiniones y mapa).

## De dónde sale

El job `currency-residenciales` (`sync_residenciales.ts`, lunes 08:21 UTC) lee tres listas oficiales y nada
más (`classes/residenciales/sources.ts`):

| Lista | Dónde | Leído el 26/12/2026 |
| --- | --- | --- |
| Habilitados (MSP) | Un PDF por edición, enlazado desde un comunicado | junio de 2026: 212; enero de 2026: 202; julio de 2024: 207 |
| Certificado social (MIDES) | Una página por departamento | 279, al 12/1/2026. El MIDES habla de 319 y sus páginas nombran 279 |
| Certificado de registro (MSP) | Planilla de datos abiertos | 852 filas, de julio de 2024. No se actualizó |

Unidas dan 757 fichas: 212 habilitados, 89 con certificado social, 35 que estuvieron habilitados y 421
que sólo están en el registro. Todo entra en un documento (`residencialessnapshots`, APP DB, `key: "uy"`),
que `GET /api/residenciales` filtra y pagina.

## Reglas

- **El estado es la lista más avanzada que nombra al establecimiento**, con las palabras del ministerio.
  «Estuvo habilitado» quiere decir que figuraba en una edición anterior y no en la vigente: puede haber
  vencido, cerrado o cambiado de nombre. La página lo explica y no elige.
- **Unir dos filas pide la dirección además del nombre o del teléfono** (`merge.ts`). Un teléfono solo no
  alcanza, porque las listas repiten el mismo en casas sin relación. Con dudas quedan separadas; repetir
  una ficha es menos grave que darle a uno la habilitación de otro.
- **Lo que no se puede saber no se publica.** Una fila que estuvo habilitada y se parece a una de la lista
  vigente puede ser la misma casa, mudada o renombrada: sale, también del registro.
- **En una misma puerta manda la lista más nueva.** Una fila vieja con otro nombre no se publica.
- **Una lista corta o vieja no pisa lo publicado** (`listsAreThin`, sale con 1). La misma edición puede
  bajar dos filas y una nueva hasta 10 %; una más vieja no entra. En la del MIDES, además, ningún
  departamento con varios certificados puede quedar vacío.
- **El barrio** se busca sólo para Montevideo, por la dirección y una vez por dirección (`barrio.ts`).
  396 de 412 direcciones lo tienen. Si el servicio no contesta, la ficha sale sin barrio.
- No se publican directores técnicos, correos ni nada de los residentes. Ocho filas del registro no traen
  nombre o traen a quien hizo el trámite: salen con el nombre entre paréntesis, si lo hay, o como «Residencial sin nombre comercial».
- No visitamos ninguno ni lo recomendamos. El puntaje que se muestra es el de Google Maps, nombrado como suyo.

`--dry-run` lee sin escribir; `--json=<archivo>` guarda el documento. pm2 corre el job al registrarlo.

## Lo que se averigua de cada uno

No sale de las listas y vive aparte, en la privada `residencialprofiles` (un documento por ficha,
`classes/residenciales/profiles.ts`), que se guarda apenas contesta cada fuente: una corrida cortada no
vuelve a pagar nada. Si algo de esto falla, o Google o el geocodificador no contestan, las listas se publican
igual con lo que ya se sabía y el job sale con 1.

| Qué | De dónde | Cada cuánto |
| --- | --- | --- |
| Ficha de Google Maps: punto, puntaje, cantidad de opiniones, sitio, si cerró | proxy de Google del sitio (`places.ts`). Entra si coinciden el teléfono, o el nombre y la puerta | 30 días; si no estaba, 180 |
| Punto de los que no están en Google | geocodificador, con la regla de sucursales del BCU, y adentro del departamento | 180 días |
| Sitio web: servicios, redes y fotos | HTTP directo, `robots.txt` respetado, hasta unas pocas páginas (`website.ts`) | 30 días |

Una lectura del sitio a medias (una página o una foto que no contestó) o vacía no reemplaza a la buena durante
120 días. Un servicio caído nunca se anota como «no está»: se vuelve a preguntar en la corrida siguiente.

Leído el 26/12/2026: 367 en Google (314 con puntaje, 15 cerrados), 658 con punto, 151 con sitio web, 123
con servicios y 64 con fotos.

- **`reviewed.json` es lo que miró una persona o un agente, y manda.** `places`: el `placeId` correcto,
  `null` si no estaba y `false` si Google devuelve otro lugar (Residencial Olimpo: las listas lo ponen en
  Canelones y Google en la calle Canelones). `sites`: sitios propios que Google no conoce.
- **`photos` es la lista completa de fotos que se pueden publicar.** Se miraron una por una: la mitad de
  las de estos sitios son modelos de un banco de imágenes o la cara de un residente. Una foto nueva NO se
  publica sola. Para sumarla: ver `site.photos` del perfil, mirar cada una, dejar sólo las de la casa sin
  residentes reconocibles y agregar la URL (la mejor primero). Se enlazan con «Foto: <sitio>», nunca se
  copian; si el sitio la borra, deja de salir. Tampoco van las de una red con varias casas.
- **Un servicio se publica con la frase del sitio que lo dice**, entre comillas y con la fecha. No cuentan una
  negación, una pregunta frecuente, una necesidad («requieren atención médica»), lo que dijo un familiar ni una
  frase con el nombre de una persona. Las 645 frases del 26/12/2026 se leyeron una por una: las que ninguna regla
  distingue están en `notServices` de `reviewed.json`, y en `notTheirs` los sitios de una red o de una mutualista,
  que hablan de otra cosa. Las reglas por servicio están en `services.ts`. El sitio de una cadena chica (12 sitios,
  de dos a cinco casas cada uno, el 26/12/2026) sí cuenta para todas sus casas, a propósito: la ficha avisa que es de
  una red, que no siempre dice cuál ofrece cada cosa, y nombra las otras.
- **Las opiniones y las fotos de Google se piden en vivo** al tocar el botón de la ficha
  (`/api/residenciales/google/<slug>`) y no se guardan: las condiciones de Places no lo permiten. De las
  fotos, sólo las que subió el propio negocio. Sin tope del sitio: sólo 30 por minuto por
  visitante, para un robot.
- **La dirección de una ficha no cambia** aunque una lista nueva escriba distinto el nombre o la puerta: el id se
  hereda si es la misma casa (`keepIds`, la regla que une las listas) y, con él, la página, lo revisado y lo pagado.
  La de una que ya no está queda en `retired` del documento y no se le da a otra.
  Entre la edición de enero y la de junio de 2026 les pasó a cuatro.

## La ficha y el mapa

- Se indexa la ficha que dice algo más que un renglón de la planilla (`residencialIndexable`): tiene
  dirección, no figura cerrada y está en una lista más avanzada que el registro, o tiene sitio web. Son 365
  de 757; las demás van `noindex, follow` y fuera del sitemap.
- El JSON-LD no lleva el puntaje: es de Google, no nuestro.
- El mapa (`?vista=mapa`) trae de una vez todos los de la búsqueda que tienen punto
  (`/api/residenciales/mapa`). Comparte con el de ventas `useMapSelection`, `MapFrame` y `MapResultsRail`.
  El punto de partida es una dirección escrita (`MapPlaceField`, el buscador del asesor de bicicletas: gratis
  salvo las esquinas, que resuelve Google), la ubicación propia o donde se arrastre; no se guarda ni va en el enlace.
- `RESIDENCIALES_PREVIEW_FILE=<json>` en `nuxt dev` dibuja las páginas sin base: `{ document, sites }`.

## Los precios

Ninguna ficha dice cuánto cobra esa casa, porque no lo sabemos: el 26/12/2026 se abrieron 124 de los 140 sitios
web del directorio (la portada y las páginas que hablan de precios o planes) y ninguno publica su tarifa. Se
muestran dos referencias (`PriceReference.vue`, cifras en `app/utils/residencialesContent.ts`):

- **Avisos**: los de «Residencias para Adultos» de Mercado Libre (`MLU9057`) y Facebook Marketplace, leídos a
  mano por título y precio. Entraron 21 (7 y 14): quedan afuera los precios simbólicos («1.111»), los repetidos,
  los de cuidadores, los que no se sabe qué ofrecen y uno para pacientes psiquiátricos. En miles de pesos: 19,
  24,5, 25 ×3, 28 ×2, 30 ×2, 32 ×2, 35 ×4, 38 ×2, 39, 40, 45, 65. No se leyó la descripción, así que no se sabe
  qué incluye cada uno.
- **Guía**: la Red de Residenciales, un sitio comercial que no dice de dónde saca sus cifras.

No se atribuye un aviso a una ficha ni se promedian las dos. Para actualizarlos se repiten las búsquedas
(«residencial adulto mayor», «casa de salud», «hogar de ancianos») y se cambian las constantes con su fecha.

## Pedidos de baja

Llegan por `/contacto`. El `id`, el nombre, el departamento, la localidad, el barrio, la dirección y los teléfonos de
la ficha publicada van tal cual a `RESIDENCIAL_OPT_OUT` (`classes/residenciales/build.ts`) y sale en la corrida
siguiente al deploy. Se reconoce por el id o con la regla que une las listas, así que sigue afuera aunque una edición
nueva lo escriba distinto. Antes de publicar, `--dry-run`: avisa si una baja anotada no sacó ninguna ficha. Para sacar sólo las fotos, se quitan de `photos` en `reviewed.json`.

## Las zonas

`RESIDENCIAL_ZONES` (`app/utils/residenciales.ts`), sólo en español. Se eligieron por búsquedas mensuales
en Uruguay (DataForSEO, 25/12/2026): residencial 2.900, residenciales Montevideo 1.300, geriátrico 590,
hogar de ancianos 480, Ciudad de la Costa 320, Las Piedras 260, Prado, Maldonado y Paysandú 140 cada una,
Carrasco 110, Salto 70, Colonia 50, Pocitos y Malvín 40. Con menos de 4 fichas una zona no se indexa.
Una búsqueda, un filtro o la página 2 van `noindex, follow`.

## Qué revisar

- **Cuando el MSP publique otra edición** el job la toma sola: se fija en la fecha del enlace. Si cambia la
  forma del PDF y no se reconoce, sale con 1 y queda la anterior.
- **Los textos fijos** (`app/utils/residencialesContent.ts`) dicen cuándo se verificaron: artículos del
  Decreto 356/016, teléfonos del MIDES y el MSP, cupo cama del BPS y precios de la Red de Residenciales
  (agosto de 2026). Los precios son lo que antes envejece.
- `classes/freshness/registry.ts` avisa si el documento pasa de 10 días.
