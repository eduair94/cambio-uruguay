# Repuestos de autos

`/repuestos-de-autos-uruguay` junta en una lista las piezas usadas y nuevas que se venden en Uruguay, y
los autos que se venden por partes, identificadas con el mismo diccionario que `/autos-usados-uruguay`.
Diseño y etapas: `docs/superpowers/specs/2026-12-21-directorio-repuestos-design.md`.

No confundir con `currency-autos-parts` (`classes/autos/repuestos.ts`), que cotiza trece piezas nuevas por
modelo para decir si los repuestos de un auto son fáciles y económicos. Ese job califica; éste publica avisos.

## El job

`sync_repuestos.ts` → `currency-repuestos`, `11 6 * * *`. Las fuentes corren a la vez (son sitios distintos):

| Fuente | Módulo | Qué lee |
|---|---|---|
| Autopartes Gil | `sources/gil.ts` | 330 páginas por día de su listado público, a 2,5 s. La primera corrida lee todo. |
| Grupo Aler, Diego Radiadores | `sources/woo.ts` | El catálogo entero por la Store API pública. |
| Mercado Libre | `sources/mercadolibre.ts` | Usados de MLU1748 por marca, puente :9656, hasta 9 min desde :11. |
| Vehículos por partes | `sources/vehicles.ts` | Avisos ya guardados por `currency-autos`. Ningún pedido. |

- **La API de Autopartes Gil contesta 403 y no se usa.** Su `robots.txt` deja abierto `/productos/` y las
  fichas, cierra los filtros y pide cuidado con la carga. No bajar `REPUESTOS_GIL_GAP_MS` de 2,5 s.
- El puente :9656 es compartido: si la corrida no arranca entre :11 y :13 (un deploy la relanza a
  cualquier hora), Mercado Libre se saltea y las demás siguen.
- `carpartmetas` guarda por dónde sigue Gil (`gilNextPage`) y Mercado Libre (`mlCursor`).

## Qué se publica

- **El auto**: `matchPartModels` (`classes/autos/catalog/match.ts`) devuelve todos los modelos que nombra el
  título («Uno/Palio/Siena»). `classes/repuestos/dictionary.ts` agrega los que ya no se venden usados
  (Xantia, Lanos, Lifan 520). Lo que no nombra una marca de auto no se publica: así caen las herramientas.
- **La pieza**: `classes/repuestos/pieces.ts`. Gana la que el título nombra primero; un soporte, una moldura
  o una tapa no son la pieza que sostienen y quedan sólo con su sistema.
- **El precio**: uno de relleno (1, 111, 12.345, menos de $ 120 en un particular) es «A consultar». Un
  vehículo por partes nunca muestra precio.
- **La frescura**: `freshUntil` (Gil 8 días, Mercado Libre 5, las tiendas 4, Facebook 10). Una fuente caída no
  borra nada. Los vehículos cuentan desde que `currency-autos` los vio (`seenAt`), no desde esta corrida.
- **Los autos por partes de Facebook** entran a `currency-fb-photos` (tramo 1): sus fotos se copian, así la
  tarjeta no pierde la suya a los cuatro días, y al venderse, reservarse o pausarse la fila recibe
  `unavailable` y sale de la lista en minutos. Ver `docs/app/FB_FOTOS.md`.
- Nunca un teléfono (`cleanPartTitle`) ni el nombre de un particular.

Medido el 21/12/2026 sobre 981 avisos reales: con modelo, Gil 238 de 239, Diego 303 de 342, Aler 297 de
375 (el resto sólo dice la marca), Mercado Libre 26 de 29; con pieza, 225, 329, 220 y 17.

## La página

`/repuestos-de-autos-uruguay` y una por marca (`/repuestos-de-autos-uruguay/chevrolet`). La marca es ruta
porque «repuestos chevrolet» es lo que se busca; modelo, año, pieza, estado, precio y vendedor son filtros en
la query (`noindex, follow`). `?marca=` en la general redirige a la página de la marca. Una marca con menos de
60 avisos funciona pero no va al sitemap ni al índice; una que no existe es 404. Las URLs con filtros están
cerradas a los rastreadores de IA (`PARTS_FILTERS_DISALLOW` en `nuxt.config.ts`) y la tabla de precios enlaza
cada pieza con `nofollow`: el día del estreno pidieron 1.240 en 19 minutos.

**Mismo diseño que `/autos-usados-uruguay`.** Encabezado con «Fuentes y cobertura» y «Guardados», filtros y
grilla enseguida, y debajo de la lista las marcas, los precios por pieza (en la página de cada marca) y los
textos. `components/repuestos/Directory.vue` tiene varias raíces a propósito: dentro de un `<div>` el layout
cortaba la grilla a 1224 px y en 2560 quedaban 800 vacíos a la derecha (`wideDirectories.test.ts`).

**Selección múltiple.** `modelo`, `sistema`, `pieza`, `estado`, `lado`, `posicion` y `vendedor`
(`CAR_PARTS_MULTI_KEYS`) aceptan varias opciones: viajan en un texto separado por comas y en orden fijo
(`pieza=capot,puerta`), con las mismas funciones que computadoras (`app/utils/multiFilter.ts`) y el mismo
control (`components/directory/ManySelect.vue`). Con partes del auto elegidas sólo valen las piezas de esas
partes. La marca es una sola porque es la ruta. Con varios modelos el resumen suma sus piezas y no enlaza a
los autos en venta, que se filtran de a un modelo.

| Qué | Dónde |
|---|---|
| Filtros, textos y búsqueda (única definición) | `app/utils/carPartsDirectory.ts` |
| Sistemas y piezas, espejo de `pieces.ts` | `app/utils/carPartsTaxonomy.ts` (test de paridad) |
| Lista y facetas | `/api/repuestos` |
| Precio típico por pieza de una marca, modelo y año | `/api/repuestos/resumen` |
| Componentes | `app/components/repuestos/` |
| «Repuestos en venta» en la ficha, la vista rápida y la página de precios de un auto | `app/components/cars/PartsForSale.vue` |

- **Buscar por año** trae los avisos cuyo rango lo cubre, los «desde 2012» (`yearTo: null`) y los que no
  declaran años, que la tarjeta marca.
- **«Más recientes»** muestra antes los avisos con precio (`priced`): el 21/12/2026, el 3 % sin precio de
  Autopartes Gil ocupaba toda la primera página, porque la primera vuelta termina en sus avisos más viejos.
- **La palabra del mostrador**: `CAR_PARTS_SEARCH_ALIASES`. «Óptica» no aparece en los títulos (dicen
  «Semióptica» o «Faro»), así que la palabra encuentra además la pieza clasificada.
- **Usado y nuevo nunca se promedian**, y con menos de cinco precios no se publica una cifra.
- Los nombres y teléfonos de particulares no se guardan; cada tarjeta lleva al aviso original.
- `REPUESTOS_PREVIEW_FILE=<json>` hace que la API lea un archivo en desarrollo, sin base.

Con 17.650 avisos (21/12/2026, base de producción): las ocho facetas en paralelo 212 ms sin filtro y 13 ms
en Chevrolet, conteo 71 ms, una página de 24 en 8 ms (la número 100, 67 ms) y el resumen de Chevrolet 17 ms.

## Avisarme y pieza usada en la ficha del auto (22/12/2026)

- **«Avisarme»** al lado del orden de la lista: tipo `part-search` del motor de alertas
  (`docs/app/RENTAL_ALERTS.md`, «Repuestos»).
- **«Usada, desde»** en la tabla de repuestos de cada auto (`components/cars/Parts.vue`): el aviso
  usado vigente más barato de esa pieza para ese modelo y año, con la cantidad de avisos y el enlace a
  la lista ya filtrada. Es un mínimo y no una mediana a propósito: con la muestra del 21/12/2026,
  exigir tres avisos dejaba el dato en 2.457 de 20.776 autos. La correspondencia entre las piezas
  medidas y las del directorio es `CAR_PARTS_USED_SEARCH` (`utils/carParts.ts`); si no hay avisos, la
  columna no aparece.

## Probar

`tests/e2e/repuestos.spec.ts` (API simulada, 360/740/1440 px en claro y oscuro):
`gh workflow run e2e.yml --ref <rama> -f spec=tests/e2e/repuestos.spec.ts -f shots=true`.


`node dist/sync_repuestos.js --dry-run --pages=5` lee cinco páginas de cada fuente, imprime una muestra y no
escribe. Necesita `APP_MONGO_URI` para el diccionario.
