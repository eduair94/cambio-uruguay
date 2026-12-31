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
| `/oportunidades-compra-para-alquilar-uruguay` | ventas | `sales.ts` |
| `/apartamentos-en-pozo-uruguay` | ventas | `sales.ts` |
| `/alquileres-uruguay/<búsqueda>` | alquileres | `rentals.ts` |
| `/autos-usados-uruguay/en-<departamento>` | autos | `cars.ts` |
| `/motos-usadas-uruguay/motos-<búsqueda>` | motos | `motos.ts` |
| `/cortadoras-de-cesped-uruguay/<búsqueda>` | cortadoras | `mowers.ts` |
| `/celulares-uruguay/celulares-<búsqueda>` | celulares | `phones.ts` |
| `/{consolas,tablets,monitores,smartwatches,lectores-de-libros,cuatriciclos}-uruguay/<búsqueda>` | tecnología | `tecnologia.ts` |
| `/terrenos-en-venta/<zona>` | terrenos | `land.ts` |
| `/chacras-en-venta` y `/campos-en-venta` | terrenos | `land.ts` |

Las listas viven en `app/utils/searchLandings/`. `/laptops-usadas-uruguay`,
`/oportunidades-compra-para-alquilar-uruguay` y `/apartamentos-en-pozo-uruguay`, que están en el menú, responden en todos los idiomas; las demás, sólo en español (cada idioma es una ruta más en el build, y lo que se busca se busca en español).

## Cómo se comporta

- La página es el **mismo directorio** (`RentalsDirectory`, `PropertySalesDirectory`,
  `ComputadorasDirectory`, `CarsDirectory`, `MotosDirectory`, `CortacespedDirectory`, `PhonesDirectory`,
  `LandDirectory`, `TecnologiaPage`) con la propiedad `landing`. No hay otra grilla ni otros filtros.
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
- **«Residencial» (2.900 por mes)**: en Uruguay quiere decir hogar de ancianos y no sale de estos
  avisos. Tiene su propio directorio desde el 26/12/2026 (`RESIDENCIALES.md`).

## Terrenos (DataForSEO, Uruguay, 26/12/2026)

Entran las búsquedas con 50 o más por mes y 15 avisos o más. La columna de avisos es de ese día, con el
filtro puesto.

| Página | Por mes | Avisos |
| --- | --- | --- |
| `montevideo` | 590 | 904 |
| `maldonado` | 590 | 4.624 |
| `ciudad-de-la-costa` | 480 | 355 |
| `/chacras-en-venta` | 480 | 2.489 |
| `/campos-en-venta` | 390 | 755 |
| `punta-del-diablo` | 390 | 91 |
| `piriapolis` | 320 | 644 |
| `punta-negra` | 320 | 61 |
| `canelones` | 260 | 675 |
| `la-paloma` | 210 | 39 |
| `sauce-de-portezuelo` | 210 | 52 |
| `villa-serrana` | 210 | 52 |
| `rocha` | 170 | 404 |
| `punta-del-este` | 170 | 957 |
| `colonia-del-sacramento` | 170 | 150 |
| `balneario-buenos-aires` | 170 | 221 |
| `punta-colorada` | 170 | 92 |
| `la-esmeralda` | 170 | 15 |
| `financiados` | 170 | 727 |
| `el-pinar` | 140 | 29 |
| `playa-hermosa` | 140 | 50 |
| `baratos-en-maldonado` (hasta US$ 50.000) | 140 | 160 |
| `ocean-park` | 110 | 62 |
| `las-piedras` | 110 | 20 |
| `costa-de-oro` | 110 | 83 |
| `financiados-en-maldonado` | 110 | 362 |
| `paysandu` | 90 | 45 |
| `solymar` | 90 | 34 |
| `baratos` (hasta US$ 30.000) | 90 | 273 |
| `colonia` | 70 | 334 |
| `punta-ballena` | 70 | 945 |
| `pando` | 70 | 32 |
| `barros-blancos` | 70 | 29 |
| `san-carlos` | 70 | 21 |
| `san-luis` | 70 | 15 |
| `baratos-en-montevideo` (hasta US$ 100.000) | 70 | 57 |
| `jose-ignacio` | 50 | 698 |
| `la-pedrera` | 50 | 57 |

- Una zona es una clave del catálogo (`rocha/punta-del-diablo`, en `rows[].zones`) y trae los lugares que
  tiene adentro. «Costa de Oro» no existe en el catálogo: son doce balnearios, el máximo que acepta un
  filtro de lista. Cubre además los que se buscan solos y no llegan a 15 avisos (Jaureguiberry, Balneario
  Argentino, Neptunia, Santa Ana).
- **No se hicieron por falta de avisos**: Atlántida, Cuchilla Alta, Barra del Chuy, Salto, Tacuarembó,
  Rivera, Punta Rubia y Playa Verde. **Por falta de búsquedas**: La Barra, dueño directo y barrio privado.
- `/terrenos-en-venta` pelada no es una página: esa búsqueda la contesta el directorio.
- **Quedan para después** las chacras por departamento (Canelones, Maldonado y Montevideo tienen búsquedas
  y avisos): necesitan `/chacras-en-venta/[zona].vue`.

La bajada de cada una dice qué mirar en ese lugar. Lo que no se pudo comprobar va como pregunta para
hacer, no como dato, y ninguna dice que en un lote se puede construir.

## Computadoras, casas y autos (DataForSEO, Uruguay, 28/12/2026)

| Página | Por mes | Avisos |
| --- | --- | --- |
| `/computadoras-usadas-uruguay/all-in-one` | 9.900 | 89 |
| `/computadoras-usadas-uruguay/memorias-ram` | 1.300 | 312 |
| `/computadoras-usadas-uruguay/discos` | 1.000 | 208 |
| `/computadoras-usadas-uruguay/mini-pc` | 880 | 154 |
| `/computadoras-usadas-uruguay/mothers` | 720 | 130 |
| `/computadoras-usadas-uruguay/procesadores` | 590 | 206 |
| `/computadoras-usadas-uruguay/fuentes` | 260 | 57 |
| `/laptops-usadas-uruguay/samsung` | 110 | 31 |
| `/laptops-usadas-uruguay/acer` | 90 | 198 |
| `/laptops-usadas-uruguay/msi` | 30 | 67 |
| `/casas-en-venta/florida` | 70 | 31 |
| `/casas-en-venta/san-jose` | 70 | 20 |
| `/casas-en-venta/colonia` | 50 | 210 |
| `/autos-usados-uruguay/en-tacuarembo` | 90 | 175 |
| `/autos-usados-uruguay/en-paysandu` | 70 | 400 |
| `/autos-usados-uruguay/en-rivera` | 70 | 140 |
| `/autos-usados-uruguay/en-durazno` | 50 | 130 |
| `/autos-usados-uruguay/en-canelones` | 40 | 4.885 |

Las búsquedas de computadoras son genéricas («all in one» también es de quien quiere una nueva): el
volumen no es el de quien busca una usada.

## Motos, cortadoras y celulares (DataForSEO, Uruguay, 28/12/2026)

| Familia | Páginas | Más buscadas (por mes) |
| --- | --- | --- |
| Motos | 18 marcas, 8 tipos, 4 cilindradas, 10 departamentos y baratas | moto eléctrica 4.400; scooter 1.600; yumbo y zanella 880; bmw 720; honda 590 |
| Cortadoras | 14: tipo, motor, usadas y marca | tractor cortacésped y robot 170; a nafta y eléctrica 110; a batería 90 |
| Celulares | 5 marcas y baratos | iphone 18.100; samsung 2.900; honor 1.600; baratos 1.000; xiaomi 880; motorola 720 |

- El slug de motos y de celulares lleva el nombre adelante (`motos-honda`, `celulares-samsung`) porque
  `/motos-usadas-uruguay/<marca>-<modelo>` y `/celulares-uruguay/<marca>-<modelo>` ya son la página de un
  modelo.
- Los tres directorios tienen buscador de modelo y listas que aceptan varias opciones. En motos se puede
  elegir el modelo sin elegir antes la marca. En cortadoras el modelo se busca en el título del aviso: la
  base no lo guarda aparte.
- En celulares se filtra en el navegador (`utils/phoneDirectory.ts`): son unos 150 modelos que ya llegaron.
  Lo que cuenta para indexar son los precios (uno por vendedor de cada modelo), no los modelos.

## Tecnología (DataForSEO, Uruguay, 28/12/2026)

| Directorio | Páginas | Más buscadas (por mes) |
| --- | --- | --- |
| Consolas | PS5, PS4, PS3, Xbox, Nintendo Switch y usadas | play 5 9.900; nintendo switch 8.100; xbox 5.400; play 4 3.600 |
| Tablets | iPad, Samsung, Xiaomi, Lenovo y usadas | ipad 6.600; tablet 5.400; tablet samsung 2.400 |
| Monitores | gamer, 24 y 27 pulgadas, Samsung, curvos y usados | monitor 1.900; gamer 390; curvo 210 |
| Relojes | Apple Watch, Galaxy Watch y Garmin | apple watch 4.400; smartwatch 2.400 |
| Lectores | Kindle | kindle 4.400 |

Los seis directorios son nuevos: `docs/app/TECNOLOGIA.md`. Las 21 páginas tenían entre 33 y 972 avisos en
la primera lectura.

## El buscador del sitio

`app/utils/siteSearch.ts` contesta en los tres lugares donde se busca (la lupa, `/buscar` y la API que usan
los asistentes) con tres fuentes:

1. **Lo que está en el código** (`searchIndex.ts`): páginas, guías, herramientas y, desde el 28/12/2026,
   todas las páginas de búsqueda y las categorías para la casa (`searchListings.ts`). Una página de búsqueda
   nueva aparece sola; `keywords` son los otros nombres con que se la busca («minipc», «mini computadora»).
2. **Lo que sale de la base** (`searchPlaces.ts`): modelos de autos, motos y celulares, marcas con
   descuento, tiendas, dentistas, residenciales. El servidor los arma con las direcciones del sitemap, una
   vez por hora, y los sirve en `/api/site/suggest`. Una familia nueva se suma a `FAMILIES`.
3. **Los directorios** (`searchDirectories.ts`): las palabras se vuelven filtros. «auto automático en
   Paysandú» abre `?transmission=automatica&department=Paysandú`, y lo que no es filtro va en `?q=`, que en
   todos los directorios busca cada palabra por separado (`searchText.ts`).

Una palabra que nombra al directorio entero («motos») lo pone antes que a sus páginas de búsqueda («Motos
Honda usadas»); con «motos honda» gana la página.

«mini pc», «mini-pc» y «minipc» son lo mismo. Un parecido («¿Quisiste decir…?») no tapa a un directorio que
conoce la palabra. `tests/unit/siteSearchQueries.test.ts` guarda las búsquedas reales y qué tiene que abrir
cada una: una queja nueva se agrega ahí primero.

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
