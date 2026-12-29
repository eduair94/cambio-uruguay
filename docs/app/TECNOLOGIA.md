# Consolas, tablets, monitores, relojes, lectores y proyectores

Seis directorios de precios pedidos, nuevos y usados, sobre un solo job y un solo componente. Pedido del
dueño (28/12/2026): páginas para lo que se busca y no tenía directorio, con buscador de modelo y los
filtros de siempre.

| Página | `category` | Filtros propios |
|---|---|---|
| `/consolas-uruguay` | `consola` | consola, modelo, memoria |
| `/tablets-uruguay` | `tablet` | tipo, modelo, marca, pantalla, memoria, con chip |
| `/monitores-uruguay` | `monitor` | tipo, marca, modelo, pulgadas, resolución, Hz, panel, curvo |
| `/smartwatches-uruguay` | `smartwatch` | tipo, modelo, marca, con chip |
| `/lectores-de-libros-uruguay` | `ereader` | tipo, modelo, memoria |
| `/proyectores-uruguay` | `proyector` | tipo, modelo, marca |

Más estado, precio, departamento, tienda y texto, iguales en las seis. Las páginas de búsqueda
(`/consolas-uruguay/playstation-5`, `/tablets-uruguay/ipad`…) son el mismo directorio con un filtro puesto:
`docs/app/PAGINAS_DE_BUSQUEDA.md`. Los seis
directorios responden en todos los idiomas, como los demás del menú; las páginas de búsqueda, sólo en español.

## Piezas

| capa | archivo |
|---|---|
| job (pm2 `currency-tecnologia`, 14:09 UTC) | `sync_tecnologia.ts` |
| registro (6 categorías), vetos y tiendas | `classes/tecnologia/registry.ts` |
| modelo, marca y datos que dice el título | `classes/tecnologia/models.ts` |
| piso de precio, fila publicada, resumen | `classes/tecnologia/build.ts` |
| guardar y podar (compartido con cortadoras, solar y contenedores) | `classes/equipar/listingStore.ts` |
| modelos (APP DB) | `classes/models/Tecnologia{Listing,Meta}.ts` y sus espejos en `app/server/models/` |
| API | `app/server/api/tecnologia/index.get.ts` (`?categoria=`) |
| filtros, orden, facetas | `app/utils/tecnologia.ts`; textos en `app/utils/tecnologiaPages.ts` |
| páginas | `app/components/tecnologia/Page.vue` y `Directory.vue`; los archivos de `app/pages/` sólo eligen la categoría |

Es otro consumidor del registro inyectable de equipar: `harvestRetail`, `buildEquiparListings`,
`applyUnitGuard` y las bandas se usan tal cual. Ninguna categoría entra en `EQUIPAR_CATEGORIES`, así que
una consola nunca aparece en la canasta de la casa.

## Fuentes

Medido en el dry-run del 29/12/2026, sin Facebook: 4.671 avisos (consolas 536, tablets 977, monitores 1.642,
relojes 783, lectores 156, proyectores 577).

- **Mercado Libre** (puente :9656): búsquedas por modelo, la categoría de consolas, tablets y monitores, y
  **los usados hasta la última página** (`mlScans` con `condition=used`). Sin esa lectura las búsquedas,
  ordenadas por relevancia, traían 260 consolas usadas de 1.005. El job arranca a las :09 y corta a los 12
  minutos: a las :23 el puente es de sillas.
- **Facebook Marketplace** (Chrome del perfil): palabras por rubro; consolas además desde las capitales del
  interior.
- **Trece tiendas**: las de electrónica de `classes/retail/stores.ts` y las de PC del directorio de
  computadoras.

## Las reglas que costaron

- **Hay más accesorios que aparatos**, y todos nombran el aparato. Se descarta el título que ABRE con el
  accesorio («Funda para Kindle»), el que dice «para <aparato>», y en consolas el que no abre con la
  consola: «God of War Ps5» es un juego. Lo que igual pasa cae por un piso de precio por tipo
  (`TECNOLOGIA_FLOOR_USD`).
- **Un combo con el aparato adelante se queda**: «Ps5 Slim + 2 juegos» es una PS5.
- **«Monitor» también es de presión, de bebé y de estudio**; «proyector», de estrellas y de jardín. Los
  vetos miran sólo el título.
- **El modelo es precisión sobre recall.** Un título que no nombra un modelo conocido no tiene modelo, y se
  lo encuentra con el buscador. La memoria, el color y el tamaño no son el modelo: son filtros.
- **Nuevo y usado nunca se promedian.** Arriba de cada página, cada tipo muestra los dos precios.
- **Moneda de Marketplace**: `applyFacebookCurrency`, como en equipar. Una fila con moneda deducida no entra
  en las cifras.

## Lo que falta

- Página propia por modelo, y las de «vendidos» y «lo más visto» que tienen otros directorios.
- La ficha del aviso de Mercado Libre: los datos salen del título.

## Probarlo

`npx ts-node sync_tecnologia.ts --dry-run --no-facebook --json=.scratch/tec.json` y, en `app/`,
`TECNOLOGIA_PREVIEW_FILE=../.scratch/tec.json npm run dev`.
