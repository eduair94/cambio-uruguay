# Buscador de viviendas en venta

Página independiente `/venta-viviendas-uruguay`, con fichas en `/venta-viviendas-uruguay/<fuente>-<id>`. Extiende la experiencia de alquileres a compra: lista y mapa, filtros persistentes en móvil, favoritos locales y comparación de anuncios. La navegación, el buscador del sitio y los directorios de alquileres y oportunidades enlazan la nueva página.

Lo que el vendedor escribe en el texto (financiación, entrega, permuta y otros) sale de `classes/advertfacts/`: ver
`docs/app/DATOS_DEL_AVISO.md`.

## Qué representa un resultado

Un resultado es **un anuncio de venta de una fuente**, no una vivienda única certificada. Dos anuncios parecidos conservan su propia ficha; precio, fotos, texto o barrio compartidos no prueban que sean la misma unidad. No se reutilizan los grupos ni las direcciones de alquileres para crear fichas de venta.

Se muestran el precio pedido y la moneda original, salvo un precio en pesos que sólo puede ser en dólares (abajo, «Precios en pesos que son dólares»). Los gastos comunes son mensuales y aparecen aparte; no se suman al precio de adquisición. Un gasto desconocido no equivale a cero. El precio por metro cuadrado identifica la superficie utilizada, porque terreno, superficie construida y superficie total no son intercambiables.

Proyectos, inmuebles ocupados, reformas y gastos adicionales requieren etiquetas basadas en el aviso. Una fecha de última lectura demuestra que vimos la publicación; no certifica que siga disponible. No se publican teléfonos, correos ni la calle que el origen oculta.

## Datos y actualizaciones

El trabajo de oportunidades ya posee entradas de venta en APP DB; la nueva colección pública `propertysalecatalog` se construye con una proyección explícita. La colección privada `propertysalelistings` no se expone desde ninguna API. La metadata pública vive en `propertysalecatalogmetas` con clave `uy-sales`.

La publicación conserva la fecha propia de cada anuncio y elimina de la vista pública las lecturas vencidas. Las capturas parciales no permiten inferir que un anuncio desapareció. La cobertura cuenta identificadores de anuncios visibles por fuente, no el tamaño de la última tanda ni viviendas únicas. La aplicación no declara cobertura exhaustiva del mercado.

Fuentes iniciales: InfoCasas y Casasweb. Sus identificadores se guardan en espacios separados y las lecturas tienen presupuestos y controles propios. El permiso documentado de El País para alquileres no se extiende a ventas. Los anuncios cuyo origen declara expresamente que se retiraron se apartan por su identificador; una omisión en una página parcial no produce ese efecto.

En Casasweb una tarjeta sólo sirve para descubrir el anuncio. La publicación exige también haber leído su ficha propia completa y comprobar el precio, porque la tarjeta puede omitir cuotas, saldos hipotecarios o derechos parciales. La ampliación diaria prioriza fichas que todavía no tienen esa evidencia. Un texto anterior no se reutiliza para justificar un precio distinto ni recibe una fecha nueva sin volver a leerse.

Las fotografías y características provienen del mismo anuncio que el precio. Una ubicación aproximada conserva esa condición en el mapa; el punto se publica sólo si el portal lo dibuja en el mapa del propio aviso, y la calle que el portal oculta no se publica.

Los grupos de anuncios sin coordenada pueden abrir la búsqueda de un barrio de Montevideo. Sus centros proceden de los polígonos públicos de [CAT_Barrios_Mvd del MVOT](https://sit.mvot.gub.uy/arcgis/rest/services/03_CBASE/MAPA_BASE_VECTORIAL/MapServer/56), leídos el 2026-09-06, y son puntos de navegación de zona, nunca ubicaciones de viviendas. Sólo coinciden nombres completos normalizados: no se convierte Pocitos Nuevo en Pocitos ni una localidad de otro departamento en Centro de Montevideo.

La actualización usa el trabajo existente `currency-property-opportunities`; no agrega tareas al proceso API en clúster. Consultar `PROPERTY_OPPORTUNITIES.md` para horarios y bloqueo compartido. Se conserva el catálogo anterior ante una caída sustancial de las entradas.

## Precios en pesos que son dólares

Algunos avisos dicen pesos y son dólares: el portal publica «$ 1.136.000» por un apartamento de la Península.
Medido el 31/12/2026 sobre 22.010 ventas: 17 en pesos, todas de InfoCasas y ninguna de verdad en pesos. Son 16
viviendas de Punta del Este y un aviso de prueba del portal.

`classes/propertysales/currency.ts` compara el precio con lo que piden las viviendas del mismo departamento y tipo,
por metro cuadrado y en total (mismos dormitorios):

- **En pesos no alcanza**: menos de la mitad del 10 % más barato, en todas las medidas que haya.
- **En dólares es normal**: hasta cuatro veces el 10 % más caro.
- Si cumple las dos, se publica en dólares con `currencyInferred: true`. La tarjeta, la ficha y la vista rápida lo dicen.
- Si no tiene sentido en ninguna moneda, el aviso no se publica.
- Sin superficie hay una sola medida, y una vivienda barata de verdad se ve igual. Sólo se cambia si la misma
  inmobiliaria tiene otro aviso con el mismo error.
- Si el aviso pide pesos con sus palabras, no se toca.
- Un aviso cerrado se lee con la misma regla. La corrida anota cuántos cambió y cuántos retiró (`currencies`).
- Con menos de 20 ventas en dólares para comparar, queda como está.

Un precio con la moneda deducida no sirve de prueba: no entra en oportunidades, en los precios de las parecidas ni en
las series del mercado. En el panel, el dueño del aviso ve «El portal dice pesos. Hay que corregir la moneda.».

## API y búsqueda

El orden por defecto es «Mejor oportunidad» desde el 23/12/2026: ver [MEJOR_OPORTUNIDAD.md](MEJOR_OPORTUNIDAD.md).

- `GET /api/property-sales`: lista paginada, filtros, facetas y cobertura.
- `GET /api/property-sales/mapa`: puntos acotados, total de coincidencias y cantidad con ubicación.
- `GET /api/property-sales/ficha/<key>`: datos propios completos, calidad de la página y enlaces a otros anuncios de la zona.

Filtros: texto, departamento, localidad, barrio, tipo, dormitorios, baños, rango de precio y moneda, superficie y clase de superficie, garaje, muebles, servicios, anunciante, fotografías y antigüedad de lectura. Los favoritos guardan identificadores; sus precios se vuelven a consultar. Los enlaces compartidos preservan los filtros.

El catálogo de ventas y el motor de oportunidades tienen criterios distintos. Una vivienda puede ser útil en el directorio y no tener evidencia suficiente para una comparación de precio. Las oportunidades continúan calculándose a partir de cohortes previamente fijadas, con su nivel de evidencia y sus comparables visibles.

## Fichas y buscadores

Cada anuncio visible tiene una URL estable. La ficha presenta datos particulares y enlaces de exploración, no prosa inventada. Las variantes de búsqueda con filtros son `noindex,follow`. La publicación inicial en el sitemap limita las fichas a un conjunto revisado y exige también datos suficientes y lectura vigente; el resto sigue disponible para quien busca dentro del catálogo.

La misma función decide la indexabilidad de una ficha y su presencia en el sitemap. No se convierte la última lectura en `lastmod`, porque volver a encontrar un anuncio no prueba que su contenido haya cambiado. Las fichas en otros idiomas mantienen el tratamiento de la descripción original; no se inventan traducciones de los datos del vendedor ni se promete que Google indexe una página.

## Vista rápida y modo repaso (5/12/2026)

La foto de la tarjeta ya no abre un visor de fotos sino la vista rápida común
(`components/property-sales/QuickView.vue`, modelo en `utils/propertySaleQuickView.ts`): la galería
de la ficha cuando llega, el precio por m² de la superficie elegida, las condiciones arriba y el
aviso original. Guardar usa los favoritos de siempre. Ver `docs/app/MODO_REPASO.md`.

## Referencias revisadas

- [Apartamentos en venta de InfoCasas](https://www.infocasas.com.uy/venta/apartamentos) y [casas](https://www.infocasas.com.uy/venta/casas): precio, gastos, fotos y condiciones de compra publicados por cada anunciante.
- [Buscador público de venta de Casasweb](https://casasweb.com/venta/apartamentos/montevideo): operación explícita de venta, tipo y departamento.
- [Robots meta de Google](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag): controla indexación de variantes e incompletas.
- [Sitemaps de Google](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap): URLs canónicas y fechas de modificación reales.
- [RealEstateListing de Schema.org](https://schema.org/RealEstateListing): descripción semántica de la ficha, sin prometer un resultado enriquecido en Google.

La revisión de datos y de la experiencia móvil forma parte de cada ampliación del catálogo. Los resultados de pruebas y la muestra de fichas de este despliegue se documentan al concluir la validación.

## Revisión inicial, 2026-09-06

Se revisaron las descripciones completas de 50 candidatas para buscadores contra sus propios precios, dormitorios, baños, superficies y zonas. El piloto resultante contiene 18 fichas, enumeradas en `app/utils/propertySalesSeo.ts`; todas sus portadas respondieron con una imagen válida. La revisión no certifica el estado físico de una propiedad ni su disponibilidad. Se descartaron del piloto folletos genéricos de proyectos, zonas contradictorias y gastos sin respaldo claro.

La revisión descubrió casos que también debían salir de la búsqueda y de las comparaciones: anticipos más cuotas, precios por hectárea, terrenos publicados como casas, derechos parciales, paquetes de varias viviendas y descripciones con más baños en suite que el total declarado. No se resolvieron suponiendo un importe o una identidad. Los gastos comunes iguales a cero necesitan evidencia explícita del anuncio.

La interfaz se probó a 320, 390 y 1440 píxeles: sin desborde horizontal, filtros accesibles después de desplazarse, botones táctiles de al menos 44 píxeles, cancelación que recupera foco y posición, detalles del mapa visibles y fichas individuales que no montan otro catálogo detrás. Los recorridos de comparación, fotos, favoritos vacíos, almacenamiento bloqueado y datos estructurados tienen pruebas de navegador. La suite completa de la aplicación aprobó 5.432 pruebas al concluir la integración inicial.

La revisión previa a la publicación de las 09:33 UTC produjo 8.533 anuncios públicos: 8.382 de InfoCasas y 151 de Casasweb, desde 21.543 identificadores privados. De Casasweb se pudieron leer 237 fichas completas; 151 superaron los controles y 3.700 tarjetas permanecieron privadas hasta contar con esa lectura. El mismo cálculo produjo 13 oportunidades de compra y 40 de alquiler. Estas cifras describen esa captura, no una cobertura fija o exhaustiva del mercado.

## Comparada con lo que hay cerca (2026-10-03)

La ficha (alquiler y venta) pide aparte, desde el navegador, `/api/property-insight/<alquiler|venta>/<key>`
y muestra el bloque "Comparada con lo que hay cerca" (`components/property/PriceInsight.vue`,
trilingüe, `utils/propertyInsightMessages.ts`). La lógica es una sola función pura para las dos
operaciones, `utils/propertyInsight.ts#buildPropertyInsight`; los cargadores están en
`server/utils/propertyInsight.ts`. Spec: `docs/superpowers/specs/2026-10-03-propiedades-ficha-comparativa-design.md`.

- **Cerca** = distancia a la coordenada PROPIA del aviso. Alquiler usa `rentalDistanceStages` (la
  política de `rentalNearbyOrigin`, la misma de servicios cercanos y del orden por distancia); venta
  usa `geo.precision` exacta o aproximada. El radio es el menor de 1, 2, 3 o 5 km con 8 parecidas
  (mismo tipo y dormitorios). Sin coordenada propia: el barrio (o la localidad), sin distancias.
- **Veredicto** con ≥ 5 parecidas, bandas −15/−5/+5/+15 % contra la mediana. Sin dormitorios
  publicados no hay parecidas (medido: una pensión sin dormitorios se comparaba con todo el barrio);
  en alquiler sólo apartamentos y casas.
- **$/m²**: alquiler con `rentalPricePerM2`; venta con `utils/propertySalePricePerM2.ts` (superficie
  edificada, si no total, si no informada, nunca la del terreno; tope 100 + 80 × dormitorios; piso
  US$ 300/m² apto y US$ 150/m² casa; techo US$ 20.000/m²). Barata en total y cara por m² (o al
  revés) se explica con el tamaño.
- **Elecciones**: la más económica parecida, la más económica por m², con más dormitorios y la más
  grande por la misma plata (≤ 105 %), la parecida más cercana (±20 % de precio).
- Alquiler compara el alquiler sin gastos comunes; venta compara en dólares y deja afuera ocupadas,
  a reformar y en pozo.
- El bloque se pinta sólo después de montar: el servidor nunca lo renderiza y la petición ya está en
  curso durante la hidratación (sin la bandera, mismatch medido en dev).

## Rentabilidad para alquilar

Cada fila del catálogo puede llevar `rentability` (alquiler anual y enero de temporada estimados con las
viviendas parecidas, bruto): lo calcula el job de oportunidades al publicar y lo usan la ficha
(calculador), el selector «Rentabilidad por alquiler» del directorio (`rent=annual|season`, con su
piso `minYield` y sus órdenes por porcentaje y por dólares: `yield_desc`/`rent_desc`,
`season_desc`/`january_desc`), el bloque de cifras de cada tarjeta, la vista rápida, la comparación de
guardados y la sección «Rentabilidad por zona». Ver `PROPERTY_YIELD.md`, «En el directorio».

## El mapa, rehecho (2026-12-07)

Pedido del dueño: «lo más completo posible», con los filtros a mano y a la altura de los portales
que hacen lo mismo. Lo que había: 400 puntos mudos, ningún filtro desde el mapa, y el aviso
elegido se abría DEBAJO del mapa (a pantalla completa no se veía).

Lo que copia de los portales grandes (Zillow, Idealista, Airbnb, InfoCasas, Mercado Libre) y por
qué:

- **El punto dice su precio** (`propertySalePinLabel`: «U$S 173k», «$ 2,65M»). En un mapa de
  avisos lo que se compara es el precio; un punto mudo obliga a tocar cada uno.
- **Hasta 3.000 puntos livianos** (`SALE_MAP_MAX_POINTS`): cada uno trae sólo lo que el punto
  escribe y anuncia (precio, tipo, dormitorios, zona). La tarjeta del aviso se pide recién al
  abrirlo (`/api/property-sales/ficha/<id>`) o al listarlo (`/api/property-sales/tarjetas`, hasta
  24 por pedido, en el orden pedido, con el mismo filtro de vigencia que el catálogo).
- **«Buscar en esta zona»**: si la búsqueda tiene más avisos ubicados que puntos, el mapa lo dice
  arriba y, cuando alguien mueve la cámara, ofrece un botón abajo al centro. Un pedido por toque
  (`bbox` en `/api/property-sales/mapa`, que además cuenta `inArea`); arrastrar solo no pide
  nada. La zona pedida es un chip que se saca y se pierde al cambiar DÓNDE se busca. La regla está
  en `saleMapOffersSearch` (`app/utils/propertySalesMap.ts`) y tiene sus tests.
- **A pantalla completa, la barra de la página**: Filtros (el mismo panel, abierto encima del
  mapa), cuántos avisos se ven, los filtros puestos como chips y «Ver la lista». Aplicar un filtro
  no saca del mapa ni lo desmonta: los puntos nuevos reemplazan a los viejos y la cámara se queda,
  salvo que cambie el departamento, la localidad o el barrio.
- **A pantalla completa en escritorio (≥ 1.100 px), la lista al costado**: las tarjetas de lo que
  se ve, en el orden de la búsqueda; el cursor sobre una tarjeta resalta su punto y al revés; el
  aviso elegido se abre en esa columna, con «Volver a la lista del mapa».
- **El aviso elegido vive DENTRO del marco**: panel a la derecha en escritorio, hoja sobre el mapa
  en el teléfono (foto al costado, para que la tarjeta entre sin tapar el mapa). Atrás y Esc
  cierran primero el aviso y recién después la pantalla completa.
- **Los grupos por barrio** (avisos sin punto propio) se dibujan recién a zoom de ciudad
  (`zoneMinZoom` 11): a escala país tapaban los puntos reales.

Piezas compartidas que salieron de acá (DESIGN.md, «Find it before you write it»):
`components/directory/MapBar.vue` (la barra; alquileres pasó a usarla),
`components/map/DetailPanel.vue` (el marco del panel del punto elegido) y, en
`components/map/LocationsMap.vue`, el slot `aside`, `hoverId`, `zoneMinZoom`,
`view-change` y `getView()`.

**Pendiente, a propósito:** el panel de alquileres (`components/rentals/MapPropertyDetail.vue`)
sigue con su propio marco. Pasarlo a `MapDetailPanel` es mecánico, pero una docena de tests leen
su fuente y esta entrega no era de alquileres.

### «Fuentes y cobertura» es un popup

El enlace del encabezado llevaba a la sección del pie, que queda debajo de una lista que carga más
avisos mientras la página baja hacia ella: medido el 7/12/2026, después del toque la sección estaba
a 6.700 px y bajando, con 21 tarjetas nuevas cargadas, y nunca se llegaba a leer. Ahora abre
`DirectoryCoverageDialog` (total, una fila por fuente con su barra de proporción y su última
lectura, y las notas). El enlace conserva el `href` a la sección —sin JavaScript lleva a ella— y
quien llega con ese ancla en la URL ve el popup abierto. Lo usan todos los directorios de avisos
(`app/tests/unit/coveragePopup.test.ts` tiene la lista y exige el par enlace + popup en cada
uno).

### Los filtros puestos, en el teléfono

Hasta el 7/12/2026 las fichas de los filtros puestos iban en una sola fila que se deslizaba hacia
el costado (1.263 px dentro de 334 con cinco filtros): el lector veía una ficha y media y nada le
decía que había más. Ahora parten en renglones, como en alquileres. Partir solo no alcanzaba —con
el nombre del filtro delante entraba una ficha por renglón y siete filtros ocupaban 388 px antes
del primer aviso—, así que la ficha que se explica sola dice sólo su valor («Maldonado»,
«Apartamento», «2 dormitorios», «2+ baños») y en el teléfono mide 36 px con la cruz en un cuadrado
de 36: con los 8 px entre renglones, cada cruz queda a 44 px de la de arriba y la de abajo. Las
mismas etiquetas van a la barra del mapa a pantalla completa, cuya fila sí se desliza a propósito
(partida, la barra crecía sobre el mapa). Cada cruz se anuncia con lo que quita («Quitar filtro:
Punta del Este»).

En «Rentabilidad por alquiler», cuando el piso baja a su propio renglón quedan 20 px entre los
dos: su rótulo flota 9 px por encima del borde del campo y con 8 tocaba el selector de arriba.
