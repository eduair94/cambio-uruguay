# Vendidos por rubro: la misma interfaz que lo publicado

Pedido del dueño (26/12/2026): los vendidos usan la misma interfaz que su directorio y cada rubro tiene su
página, con la misma información, los mismos filtros más los propios (cuánto tardó, cuándo se vendió, en qué
estado quedó) y acceso desde cada directorio. `/avisos-vendidos-uruguay` mezclaba todo en una lista propia,
con tarjetas sin fondo y cuatro datos por aviso.

## Enfoques

1. **Una lista única con más campos.** Barata, pero es lo que se pidió dejar: otra tarjeta y otros filtros.
2. **Marcar lo vendido dentro de cada catálogo vivo.** Un solo lugar, pero los catálogos los leen las bandas,
   las oportunidades, las alertas, los tasadores y el sitemap: cada lector tendría que acordarse de excluirlo.
3. **Una colección hermana por directorio con la misma fila** (elegido). El directorio se dibuja igual porque
   recibe lo mismo; nadie más la lee.

## Datos

Cada directorio tiene su colección `<rubro>closed`: la fila pública que tenía, entera, más `leftAt` y un
bloque `closed` que la vuelve publicable:

| Campo | Qué es |
|---|---|
| `state` | `sold`, `reserved`, `paused` (lo dijo quien publicó), `removed`, `unlisted` (sólo se sabe que salió) |
| `certain` | 2 vendido, 1 reservado o pausado, 0 el resto: el orden por defecto |
| `since` | el día en que lo vimos así |
| `listedSince`, `listedExact` | la fecha de publicación que da el portal; si no la da, el día que lo vimos por primera vez y `listedExact: false` |
| `days` | de `listedSince` a `since` |

- La copia la hace quien sabe armar la fila: `sync_rentals` (antes de borrar), `sync_computadoras`,
  `sync_autos` y `sync_motos` (la arman de lo crudo), y `sync_closed_listings` para equipar, movilidad,
  cortadoras, repuestos y viviendas, que la conservan.
- El bloque `closed` lo pone y lo saca sólo `sync_closed_listings`, con el mismo veredicto que hoy. Un aviso
  que vuelve pierde el bloque y sale de la página.

## API

`/api/<directorio>/vendidos`: el mismo cuerpo que la lista viva, con otra colección y una condición más.
`scopedModel(model, clause)` agrega la condición a cada `find`, `countDocuments` y `aggregate`, así las
facetas, los conteos y los órdenes son los del directorio sin tocarlos. Parámetros propios: `cierre`
(estados), `cerrado` (7, 30 o 60 días), `demora` (hasta 7, 8 a 30, 31 a 90, más de 90 días) y `ordenCierre`.

## Páginas

| Rubro | Dirección |
|---|---|
| Alquileres | `/alquileres-uruguay/alquilados` |
| Viviendas en venta | `/venta-viviendas-uruguay/vendidas` |
| Autos | `/autos-usados-uruguay/vendidos` |
| Motos | `/motos-usadas-uruguay/vendidas` |
| Computadoras | `/computadoras-usadas-uruguay/vendidas` |
| Cortadoras de césped | `/cortadoras-de-cesped-uruguay/vendidas` |
| Monopatines y bicicletas | `/monopatines-electricos-uruguay/vendidos`, `/bicicletas-electricas-uruguay/vendidas` |
| Equipar la casa | `/equipar-casa-uruguay/productos/vendidos` |
| Repuestos | `/repuestos-de-autos-uruguay/vendidos` |

Cada una monta el componente del directorio dentro de `ClosedPage`, que provee el modo «cerrado»
(`useClosedMode`): la tarjeta suma su etiqueta y «Se vendió en 12 días»; se apagan las alertas, las
oportunidades, los contactos y lo que sólo tiene sentido con un aviso vigente. La ficha de un aviso cerrado
es la misma del directorio con una nota arriba, `noindex`, y no pide el teléfono. `/avisos-vendidos-uruguay`
queda como portada: un cuadro por rubro con cuántos hay y cuánto tardan; `?rubro=` viejo redirige.

## Qué se afirma

- «Se vendió en N días» sólo con `state: sold` y fecha de publicación del portal. Con `listedExact: false`,
  «en N días o más». El resto dice «estuvo publicado N días».
- Nunca «vendido» por ausencia: las viviendas en venta y los autos de Mercado Libre dicen «ya no está
  publicado» (Mercado Libre vence los avisos a los 30 días).
- El precio es el que pedía.

## Entregas

1. Copia de alquileres y fotos (urgente: se borraban).
2. Colecciones y bloque `closed` de todos los rubros.
3. API y páginas.
