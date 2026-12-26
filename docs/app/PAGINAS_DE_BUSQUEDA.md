# Páginas de búsqueda

Un directorio del sitio con un filtro ya puesto, en una dirección propia: `/laptops-usadas-uruguay`,
`/casas-en-venta/pocitos`, `/alquileres-uruguay/salto`. Desde el 25/12/2026.

**Por qué.** Toda URL con filtros de un directorio es `noindex`: `?type=casa&neighborhood=Pocitos` es una
entre millones de combinaciones. Así, quien buscaba «casas en venta en Pocitos» no podía llegar. Estas
páginas publican sólo las combinaciones que la gente busca y que tienen avisos.

## Qué hay

| Dirección | Directorio | Lista |
| --- | --- | --- |
| `/laptops-usadas-uruguay` y `/laptops-usadas-uruguay/<búsqueda>` | computadoras | `computers.ts` |
| `/computadoras-usadas-uruguay/<búsqueda>` | computadoras | `computers.ts` |
| `/casas-en-venta` y `/casas-en-venta/<zona>` | ventas | `sales.ts` |
| `/apartamentos-en-venta` y `/apartamentos-en-venta/<zona>` | ventas | `sales.ts` |
| `/alquileres-uruguay/<búsqueda>` | alquileres | `rentals.ts` |
| `/autos-usados-uruguay/en-<departamento>` | autos | `cars.ts` |

Las listas viven en `app/utils/searchLandings/`. `/laptops-usadas-uruguay` responde en todos los idiomas;
las demás, sólo en español (cada idioma es una ruta más en el build, y lo que se busca se busca en español).

## Cómo se comporta

- La página es el **mismo directorio** (`RentalsDirectory`, `PropertySalesDirectory`,
  `ComputadorasDirectory`, `CarsDirectory`) con la propiedad `landing`. No hay otra grilla ni otros filtros.
- Mientras el filtro de la página sigue puesto, lo que se agrega va a la URL y se queda ahí
  (`/casas-en-venta/pocitos?bedrooms=3`). Si se cambia o se saca ese filtro, se va al directorio con toda
  la búsqueda (`landingLocation`).
- Se indexa sólo la dirección pelada y con 10 avisos o más (`landingIndexable`). Con otro filtro, en la
  página 2 o con menos avisos: `noindex, follow`.
- Título, H1, bajada y descripción propios; la descripción lleva la cantidad de avisos del momento.
- En viviendas, una tabla con lo que se pide por dormitorios o por barrio y las preguntas que esa tabla
  contesta: salen de `marketseries` por `/api/market-series/latest`. En laptops, el precio por marca del
  informe de notebooks. Sin dato no se dibujan.
- Si la lectura de avisos falla en el servidor, contesta 503: un buscador vuelve más tarde en vez de
  guardar una lista vacía.

## Cómo se eligieron (DataForSEO, Uruguay, 25/12/2026)

Tres condiciones: búsquedas mensuales, avisos suficientes ese día (15 o más) y que ninguna página del
sitio ya la conteste. Las de más volumen:

| Búsqueda | Por mes |
| --- | --- |
| alquileres montevideo | 12.100 |
| casas en venta montevideo; apartamentos en venta montevideo; apartamentos en alquiler montevideo | 3.600 cada una |
| casas en alquiler montevideo | 2.400 |
| alquileres maldonado | 1.900 |
| casas en venta ciudad de la costa | 1.600 |
| apartamentos en venta punta del este; alquileres salto; monoambientes en alquiler montevideo; residencia estudiantil montevideo | 1.300 cada una |
| casas en venta piriápolis; casas en venta punta del este; alquileres baratos montevideo; alquiler anual maldonado | 1.000 cada una |
| autos usados montevideo | 880 |
| laptop usada; macbook usada | 30 cada una |

Las laptops usadas se buscan poco con esas palabras: la página vale por el conjunto (marcas, gamer,
baratas) y porque la competencia son avisos sueltos, no por el volumen de una búsqueda.

Lo que **no** se hizo, y por qué:

- **Alquileres por barrio de Montevideo**: los contesta `/alquiler/<departamento>/<barrio>`.
- **Autos por presupuesto, por modelo o por requisito**: `/hasta-…`, `/precios/…` y `/preguntas/…`.
- **«Residencial» (2.900 por mes)**: en Uruguay quiere decir hogar de ancianos. El sitio no tiene esos
  datos; sería un directorio aparte, con su fuente. Residencias estudiantiles y pensiones sí tienen página.

## Zonas

«Punta del Este» o «Ciudad de la Costa» son varios barrios del catálogo. `app/utils/propertyMacroZones.ts`
los agrupa y ventas acepta `?zone=punta-del-este`. La zona fija su departamento y cede ante un barrio.

## Agregar una

1. Medí la demanda y contá los avisos con el filtro puesto en el directorio.
2. Sumala a la lista de su familia. `filters` se escribe **igual que lo escribe el directorio en la URL**
   (`tests/unit/searchLandings.test.ts` lo compara), con bajada propia: qué mirar en esa búsqueda.
3. Agregá su fila en `docs/seo/experiments.json`, en el mismo commit.

El sitemap, el enlazado entre hermanas (`SearchLandingsLinks`) y los 404 salen de la lista. Una familia
nueva necesita además su página, su patrón en `LANDING_DIRECTORIES` (`searchLandings/core.ts`), en
`SPANISH_ONLY_ROUTES` y en `DYNAMIC_ROUTE_KEYS`.
