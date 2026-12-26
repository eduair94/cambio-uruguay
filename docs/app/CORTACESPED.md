# Cortadoras de césped y tractores (`/cortadoras-de-cesped-uruguay`)

Directorio de tractores cortacésped, cortadoras de empuje y robots, nuevos y usados, con el precio
típico de cada tipo y motor. Publicado el 4/12/2026.

## Piezas

| capa | archivo |
|---|---|
| job (pm2 `currency-cortacesped`, 19:31 UTC) | `sync_cortacesped.ts` |
| registro (3 categorías) | `classes/cortacesped/registry.ts` |
| lo que dice el aviso (motor, HP, corte, extras, marca) | `classes/cortacesped/specs.ts` |
| fila publicada, piso de precio, resumen | `classes/cortacesped/build.ts` |
| modelos (APP DB) | `classes/models/CortacespedListing.ts`, `CortacespedMeta.ts` y sus espejos en `app/server/models/` |
| adaptador de Sodimac (HTTP → FlareSolverr) | `classes/retail/sources/sodimac.ts` |
| API | `app/server/api/cortacesped/index.get.ts` (cuerpo en `server/utils/cortacespedList.ts`) |
| filtros, orden, facetas, textos | `app/utils/cortacesped.ts` |
| página | `app/pages/cortadoras-de-cesped-uruguay/index.vue`, `app/components/cortacesped/` (la lista en `Directory.vue`) |

Es el **cuarto consumidor del registro inyectable de equipar** (después de equipar, movilidad y
productos que te cambian la vida): `harvestRetail`, `buildEquiparListings`, `applyUnitGuard` y
`bandOf` se usan tal cual, con `CORTACESPED_CATEGORIES` como registro. Las tres categorías son
régimen `commodity` y la variante de cada una es el motor (nafta, batería, eléctrica, manual; giro
cero en tractores), así las bandas del resumen nunca mezclan una cortadora a nafta con una eléctrica.

## Vista rápida y modo repaso (5/12/2026)

Tocar la foto abre la vista rápida común (`utils/cortacespedQuickView.ts`). Como el directorio no
tiene ficha propia, su botón principal es el aviso original, y cada guardado lleva ahí (`href` de
la marca, en otra pestaña con `nofollow`). Ver `docs/app/MODO_REPASO.md`.

## Fuentes

Medido en el dry-run del 4/12/2026 desde el VPS (1.094 publicables de 1.266 leídos, 12 min):

| fuente | avisos | nota |
|---|---|---|
| Mercado Libre | ~875 | 4 categorías (3 de cortadoras, 1 de tractores) + búsquedas por marca y estado |
| Facebook Marketplace | ~330 | 34 listas (cada frase + 2 bandas de precio por tipo + la primera frase de tractor y de cortadora desde 12 capitales del interior), casi todo usado |
| Sodimac | 18 | 403 de Cloudflare desde el VPS: FlareSolverr para el resto de la corrida |
| Equus | 20 | sitemap |
| Kroser | 13 | sitemap |
| Elsue | 5 | |
| Grupo Dos | 4 | sitemap |

Hyundai Herramientas se midió y quedó afuera: no muestra precios sin cuenta.

## Las reglas que costaron

- **Un repuesto se titula como la máquina.** «Tractor corta césped polea», «Corta césped tapón de
  nafta», «Cuchilla para cortadora 46 cm». Antes de los vetos la mediana de las cortadoras a nafta
  usadas daba US$ 35 y había tractores a $ 8. Se descartan por la pieza nombrada en CUALQUIER lugar
  del título (`PIEZA_EN_EL_TITULO`), por medidas de juguete (`MEDIDA_DE_JUGUETE`) y por un piso de
  precio en dólares por tipo y motor (`CORTACESPED_FLOOR_USD`: tractor 500, robot 150, nafta 60,
  batería 40, eléctrica 30, manual 20).
- **Los vetos miran sólo el título** (`titleExclude`): la descripción de una tienda dice «service
  oficial y repuestos garantizados» de una máquina real.
- **Marketplace archiva cada tarjeta bajo la búsqueda que la encontró**, y «cortacésped» está en el
  título de todo tractor: la categoría de cortadoras rechaza los títulos de tractor y de robot, y la
  de tractores los de robot. Sin eso un «Tractor Cortacésped» de $ 2.500 de la búsqueda «cortadora
  de pasto» entraba como cortadora y esquivaba el piso del tractor.
- **«Tractor» solo es un tractor de campo.** Hace falta una palabra de césped al lado, una potencia
  que un tractor de campo no tiene (≤ 30 HP) o un plato de corte de tractor (38–59 pulgadas).
- **El motor se deduce con cuidado.** Una «Honda HRN» o una «autopropulsada» sin palabra de batería
  ni de vatios es a nafta (`NAFTA_IMPLIED`); un robot es siempre a batería; un tractor sin motor
  declarado, a nafta. El título manda y la descripción sólo llena un hueco.
- **El resumen sale de las filas publicadas**, después del piso y de la banda: si no, lo que la
  página descarta igual movería el precio típico que imprime.
- **Marketplace dice pesos y el tractor usado se vende en dólares** (19/12/2026). «Tractor
  cortacésped Poulan Pro 42”» a «$U 2 900» se leía como US$ 68, caía bajo el piso del tractor y no
  aparecía: el 18/12 había 79 tractores de Mercado Libre publicados y 5 de Facebook. La corrida pasa
  ahora por `applyFacebookCurrency` (`classes/retail/fbCurrency.ts`, la de equipar y movilidad): un
  título que dice dólares es dólares, y un monto absurdo en pesos y normal en dólares contra la
  mediana de ML de la misma categoría se lee en dólares, marcado `currencyInferred`. La tarjeta y la
  vista rápida lo dicen, y esas filas no entran en las bandas ni en el resumen.
- **Todo Uruguay, no sólo Montevideo** (19/12/2026). Las 10 listas de Marketplace estaban ancladas
  en Montevideo: de los 171 avisos de Facebook publicados ese día, ninguno era de Salto, Paysandú,
  Rivera, Tacuarembó, Colonia ni Rocha. Tractor y cortadora leen ahora su primera frase además desde
  las 12 capitales que alquileres midió (`classes/facebook/anchors.ts`, `UY_INTERIOR_ANCHORS`), con el
  radio medido de 40 km (más grande nunca se midió, y Colonia está a ~50 km de Buenos Aires) y como
  listas `narrow`, que pueden terminar en su primera página. El robot no: se vende nuevo, en tiendas.
  Son 34 listas y 45 minutos de tope; los departamentos cuyo slug Facebook no resuelve (Melo,
  Mercedes, Florida…) siguen llegando sólo por las listas de Montevideo. El mismo día se extendió a
  autos, computadoras, equipar (heladera, lavarropas, cocina) y movilidad; alquileres ya lo hacía.

## Lo que la página NO dice

- Que una máquina anda. Son precios pedidos en avisos, con su fecha.
- Motor, potencia y corte verificados: son lo que dice el aviso, y uno que no lo declara no entra en
  ese filtro.
- El nombre ni el teléfono del vendedor particular: la tarjeta enlaza al aviso original
  (`nofollow`, otra pestaña). No hay ficha propia.

## Probar

```bash
# en el VPS (el .env local es producción y el job escribe la APP DB)
node dist/sync_cortacesped.js --dry-run --json=/tmp/cc.json   # no conecta a la base
node dist/sync_cortacesped.js --dry-run --no-facebook          # sin el Chrome del perfil
# el app lee ese JSON en dev
CORTACESPED_PREVIEW_FILE=/ruta/cc.json npx nuxt dev
```

Tests: `tests/cortacesped/` (clasificación con títulos reales, vetos, motor, piso, resumen) y
`tests/appdb/schema_parity.test.ts` (campos y colecciones iguales en los dos lados).
