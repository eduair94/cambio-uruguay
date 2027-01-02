# Directorio de alquileres (`/alquileres-uruguay`)

Orden por defecto desde el 23/12/2026: «Mejor oportunidad», en [MEJOR_OPORTUNIDAD.md](MEJOR_OPORTUNIDAD.md).

Lo que el vendedor escribe en el texto (financiación, entrega, permuta y otros) sale de `classes/advertfacts/`: ver
`docs/app/DATOS_DEL_AVISO.md`.

## Lo que se firma por barrio, según el INE — 23 de diciembre de 2026

`/alquiler/montevideo/<barrio>` mostraba sólo lo que se pide. Ahora suma el promedio de los
contratos que empezaron en los últimos doce meses (INE, Indicadores de Actividad Inmobiliaria),
contra el promedio de la ciudad y contra un año antes.

- **Datos:** el job diario `currency-ine-rents` (`classes/inerents/`) lee dos planillas del INE
  (`BarriosAMPromedio.xlsx` y `BarriosAMCantidad.xlsx`) y escribe APP DB `inerentsnapshots`. Un mes
  nuevo aparece solo; la página dice el período. No guarda si las filas no suman el total, si un
  promedio se sale de escala, si la planilla es más vieja o si el INE renombra una zona.
- **Respaldo:** `app/utils/ineBarrioRentsData.json` (`npm run ine_rent_barrios`), que la página usa
  si la base no contesta o si trae algo más viejo (`app/server/utils/ineRents.ts`).
- **Barrio → zona del INE:** `app/utils/ineBarrioRents.ts`. El INE junta barrios («Parque Batlle y
  Villa Dolores») y la página lo aclara. Colón no lleva dato porque el INE lo parte en dos zonas.
- **No se resta de la tabla de avisos.** Una es un promedio de contratos de todos los tamaños y la
  otra una mediana de avisos por dormitorios: «se pide X % más de lo que se firma» sería falso.

## El registro de los avisos que se van — 22 de diciembre de 2026

Pedido del dueño: cuando una publicación desaparece, asumir que se alquiló y guardarlo para poder
hacer estadísticas. Hasta ese día no quedaba nada: la poda borra la propiedad a los 21 días de no
verse (~1.500 por día) y `marketpricelogs` olvida su precio a los 120.

`classes/rentals/departures.ts` guarda **un documento por aviso, sin vencimiento**, en la colección
privada `rentaldepartures` (APP DB; ninguna API la lee). Lo escribe la corrida completa antes de
guardar y de podar, a los **10 días** sin ver el aviso, los mismos con que el directorio lo oculta.
Si el registro falla, esa corrida no poda: nada se borra sin haber quedado anotado.

**«Se alquiló» es un supuesto, y el dato lo dice.** `outcome`:

| valor | qué significa |
|---|---|
| `assumed_rented` | se fue de un portal que se está leyendo bien y nadie lo volvió a publicar. Supuesto |
| `marked_rented` | su propio título ya decía «alquilado» o «reservado». La evidencia más fuerte |
| `republished` | el mismo anunciante volvió a publicar la misma vivienda (título, dormitorios y barrio iguales; sin nombre de anunciante, también el precio). No se alquiló |
| `unverified` | su portal falló o trajo menos de la mitad de lo suyo: la ausencia no prueba nada. Se revisa en la corrida siguiente. También un aviso de Facebook que Facebook da por retirado o pausado: no dice por qué |
| `returned` | el mismo aviso volvió a verse (`returnedAt`, `returns`). La horaria también lo detecta |

Medido el 22/12/2026 sobre los avisos con 3 o más días sin verse: tienen un gemelo posterior el 31 %
de los de Mercado Libre, el 40 % de los de El País, el 19 % de los de InfoCasas y el 8 % de los de
Facebook. Abiertas 25 fichas de cada portal, InfoCasas ya no tenía 21 y Casasweb 24; Mercado Libre
contestó con su muro de seguridad, así que ahí no se pudo comprobar. Simulado con los datos de
producción (93.649 propiedades, sin escribir): 7 s, 21.820 bajas, 16.661 supuestas alquiladas,
5.114 republicadas y 45 marcadas por su título.

Cada documento lleva zona, tipo, dormitorios, superficie, precio, gastos comunes, la serie de
precios que pidió, garantías, tipo de anunciante y fechas. El nombre sólo si es inmobiliaria; nunca
el de un particular, ni teléfonos.

Reglas para quien haga estadísticas con esto:

- **`daysListed` no es «días hasta alquilarse»**: es un piso de lo que estuvo publicado, y los avisos
  anteriores al inicio del seguimiento lo tienen cortado. En autos esa cuenta terminó midiendo el
  vencimiento de Mercado Libre a los 30 días (`classes/autos/saleSpeed.ts`).
- Contar sólo `assumed_rented` y `marked_rented`; publicar siempre «supuestos», nunca «alquilados».
- El precio es el **pedido**, no el del contrato.
- La historia empieza con lo que se vio por última vez desde el 1/12/2026. Lo anterior ya estaba borrado.
- La unidad es el aviso: la misma vivienda en dos portales son dos bajas.

## El mapa a pantalla completa con filtros — 5 de diciembre de 2026

Pedido del dueño: «en el mapa pantalla completa permitir selección de filtros». Medido antes en
producción a 390 px: a pantalla completa había mapa, zoom y «Salir», nada más. Para cambiar un
filtro había que salir, tocar Filtros, aplicar y volver a entrar; y tocar un punto no mostraba
nada, porque el panel del aviso vivía al lado del mapa y quedaba debajo de la capa de pantalla
completa (`z-index` 1003 contra 1900).

**Qué cambió.**

- **Una barra sobre el mapa** (`components/rentals/MapBar.vue`), sólo a pantalla completa: Filtros
  (con la cantidad puesta), cuántos avisos se dibujan («3.000 de 39.334»; la frase completa de
  cobertura va en el `title` y para el lector de pantalla), los filtros puestos como chips que se
  sacan ahí mismo, y «Ver la lista». Con el mapa embebido la página ya tiene todo eso arriba y la
  barra no aparece.
- **Los filtros son el panel de siempre** (`SearchFilters`), abierto encima del mapa: pantalla
  completa en el teléfono, cajón en la tablet y también en escritorio (ahí la columna de filtros
  queda debajo del mapa, así que `mobile` pasa a ser `smAndDown || mapFullscreen`).
- **Aplicar no saca de la pantalla completa.** El mapa recarga sus puntos en el lugar. Vuelve a
  encuadrar sólo si cambió DÓNDE se busca (departamento, barrios, sedes: `fit-key`); si cambió el
  precio o los dormitorios, la cámara queda donde estaba. Si el filtro deja el mapa sin puntos, el
  mapa se queda y la barra lo dice.
- **El panel del aviso va dentro del marco del mapa** (slot `overlay` de `LocationsMap`), así se ve
  también a pantalla completa: abajo en el teléfono, a la derecha en escritorio.
- **El precio va escrito en cada punto** (`label`), y los grupos van en un solo tono con su número.
  Un punto ya abierto queda atenuado, para ver cuáles faltan mirar.
- **Atrás y Esc cierran primero lo de arriba:** los filtros, después el panel del aviso, después la
  pantalla completa (`useOverlayHistory` dentro de `LocationsMap`, para todas las páginas con
  mapa). Una navegación que se queda en la página retira la entrada del historial y la repone al
  terminar, así el visitante sigue a pantalla completa y Atrás sigue saliendo de ella.

**Qué no cambió.** El tope de 3.000 puntos por búsqueda y su aviso. «Buscar en esta zona» (pedir
los puntos del encuadre) es el paso siguiente: necesita un parámetro nuevo en `/api/rentals/mapa`.

Pruebas: `tests/e2e/rentals.spec.ts` («full-screen map on a phone…» y «…on a desktop…») y
`tests/unit/rentalsMap.test.ts`.

### Medido en producción el mismo día: el encuadre y los chips

Con el cambio publicado y datos reales (Montevideo, 2 dormitorios, hasta $ 35.000) aparecieron dos
defectos que la prueba con dos puntos no podía mostrar:

- **Tres avisos de 2.387 arruinaban el encuadre.** Dicen «Montevideo» y traen el pin en Salto,
  Durazno y Treinta y Tres (mal puesto en el portal de origen). El mapa encuadraba sobre TODOS
  los marcadores, así que mostraba el país entero con un solo grupo de 2.384 sobre la capital.
  Ahora la página le pasa al mapa la caja de donde se busca (`fit-within`, de
  `utils/uruguayBounds.ts`: el departamento elegido o el país, con ~2 km de aire) y el encuadre sale
  sólo de los marcadores que caen adentro (`boundsWithin`, `utils/mapFit.ts`). Los de afuera se
  siguen dibujando: no se esconden ni se corrigen, sólo no deciden la cámara. Si ninguno cae
  adentro, encuadran todos, como antes. Las cajas son las de los límites administrativos de
  OpenStreetMap; son cajas y no polígonos, así que sirven para «esto está lejísimos» y no para
  decidir a qué departamento pertenece un punto.
- **Un chip largo salía en dos renglones.** La regla global de chips los deja partir el texto;
  «Presupuesto mensual máximo ($): 35.000» hacía crecer la barra sobre el mapa. El renglón de chips
  de la barra lleva `text-no-wrap` (la salida que esa regla prevé) y se desliza.

Queda para la cosecha (`classes/rentals`): rechazar una coordenada que cae fuera del departamento
que el aviso declara, en vez de publicarla. Con eso los tres avisos saldrían del mapa en lugar de
aparecer a 400 km.

Pruebas: `tests/unit/mapFit.test.ts`, `tests/unit/rentalsMap.test.ts` («el mapa encuadra donde se
busca») y `tests/e2e/rentals.spec.ts` («frames the map on the searched department…»).

### Y al verificar ese ajuste: el encuadre no seguía al tamaño del mapa

En escritorio el mapa de la página mide unos 300 px de ancho (entre la columna de filtros y los
anuncios) y a pantalla completa 1.280. El encuadre se hacía una sola vez, con el mapa chico, y
entrar a pantalla completa conservaba ese zoom: Montevideo quedaba como una mancha en el medio de
la pantalla, con un grupo de 2.357 avisos y ningún precio a la vista.

`LocationsMap` ahora recuerda sobre qué caja encuadró y dónde dejó la cámara (`framed`). Al entrar
o salir de pantalla completa, si la cámara sigue ahí (mismo zoom y el centro a menos de 12 px),
vuelve a encuadrar la misma caja en el lienzo nuevo, sin animación. **Si alguien ya movió el mapa
(arrastró, hizo zoom, tocó un grupo, eligió un punto), esa vista es suya y cambiar de tamaño la
conserva.** Vale para todos los mapas del sitio que encuadran sobre sus marcadores.

Lo que no se hizo, a propósito: re-encuadrar con cada cambio de tamaño del contenedor (el
`ResizeObserver` sigue llamando sólo a `invalidateSize`). Una columna que se acomoda mientras
carga la página movería la cámara sin que nadie lo pidiera; entrar y salir de pantalla completa es
un gesto de la persona, y es el único cambio de tamaño que justifica mover la cámara.

De paso, desde 1.280 px la barra del mapa llega a 720 px (antes 560): con tres filtros el tercero
quedaba cortado por 30 px habiendo media pantalla libre. Más angosto no: a menos de ~1.120 px una
barra de 720 se mete debajo del panel del aviso.

Pruebas: `tests/unit/rentalsMap.test.ts` («al cambiar de tamaño vuelve a encuadrar…») y
`tests/e2e/rentals.spec.ts` («reframes the map when it changes size…»), que mide el zoom real.

## Vista rápida — 4 de diciembre de 2026

Pedido del dueño: «replantear popup o desplegable para mostrar datos relevantes del alquiler, como
lo de la zona y otras cosas que se perdieron y ahora hay que ir a la ficha para ver (incómodo)». De
la tarjeta habían salido de verdad dos cosas en el #616: la comparación del barrio (`ZoneBars`) y
la lista de portales con el precio y el enlace de cada uno.

**Qué es.** Un popup compacto, sin URL propia, que se abre sobre la lista: en el teléfono a pantalla
completa con los pasos que siguen fijos abajo, en la computadora un diálogo de dos columnas (fotos
a la izquierda). No es una tarjeta que se despliega: eso empuja la lista y hace perder el lugar. No
lleva parámetro en la URL: un `?aviso=` cambiaría `route.query`, le pisaría el borrador al cajón de
filtros y sumaría variantes `noindex`; para compartir está el enlace de la ficha.

**Cómo se abre.** Tocando la foto de la tarjeta (abre en esa foto) o el botón «Vista rápida» del pie,
que reemplaza al enlace «Ver ficha, contacto y servicios» (la tarjeta entera ya es el enlace a la
ficha). Sobre la foto, Ctrl, Cmd, Shift o el botón del medio abren la ficha en otra pestaña. Flechas
(y ← → del teclado) pasan al aviso anterior o siguiente de la misma lista. Atrás, la cruz y Esc la
cierran; Atrás no saca de la lista (`composables/useOverlayHistory.ts`) y, con el visor de fotos
abierto encima, cierra sólo el visor. Al cerrar, el foco vuelve a la tarjeta del último aviso
mirado y la lista lo deja a la vista.

**Qué muestra y de dónde sale cada dato.**

| Bloque | Dato | Origen |
|---|---|---|
| Fotos | las de la tarjeta al instante; el resto de la galería | `galleryPreview` de la lista; **un** pedido a `GET /api/rentals/propiedad/<key>` sólo si `photoCount` supera lo que mandó la lista |
| Fotos | «Foto: <portal>» | el aviso dueño de cada foto (`rentalCardPhotoRefs`) |
| Título y lugar | título con mayúsculas de nombre, «Barrio, Departamento», distancia si hay punto | la lista |
| Precio | total mensual si el aviso publica gastos comunes; si no, el alquiler | `matchingOffer` de la lista (la regla de la tarjeta) |
| Nota del precio | alquiler · gastos comunes (y si salieron de la descripción) · cotización si hay dólares | la lista |
| Avisos | moneda deducida, «¿precio por noche?», alquiler de invierno | `currencyInferred`, `stayPriceSuspect`, `terms` |
| Comparación | baja de precio o, si no hubo, diferencia entre portales | `priceDrop`, `portalPriceGap` |
| Datos | tipo, dormitorios, baños, m², $/m², garantías publicadas, lo que el aviso dice (mascotas, garaje, muebles, dueño directo), plazo, antigüedad | la lista; lo que el aviso no dice no aparece |
| El barrio frente a los demás | `RentalsZoneBars`, el mismo bloque de la ficha | `GET /api/rentals/zone-scores`, una vez por página y compartido |
| Avisos de esta propiedad | un renglón por portal: alquiler, gastos comunes, total y enlace; «Informar posible alquiler» a la vista | `offers[]` de la lista |
| Pie | guardar, «Ver en <portal>», «Ver ficha completa» | — |

Todo menos la galería se arma sin pedir nada, en `app/utils/rentalQuickView.ts` (puro, con
`tests/unit/rentalQuickView.test.ts`).

**Qué queda en la ficha, y por qué.** Contacto del anunciante, servicios cercanos, luz, agua y
reclamos del barrio con su detalle, descripción, comodidades, mediana del barrio, parecidos, fotos
según la IA y videos. Cada uno es otro pedido (`/ficha/<key>` trae `similar[]`), y una vista rápida
que los cargara todos sería la ficha en un popup: más lenta y sin su URL. «Ver ficha completa» está
siempre a la vista en el pie y pasa por `openProperty(key)`, así «Volver» y Atrás dejan la lista en
ese aviso (un aviso al que se llegó con las flechas, fuera de pantalla, vuelve cerca del borde de
arriba: `listReturnAnchorTop`).

**Estados.** Mientras viaja la galería, el contador ya dice el total y la tira de miniaturas reserva
el lugar de las fotos que faltan (sin ruedita encima). Si el pedido falla, lo de la lista sigue a la
vista y la columna de fotos ofrece «Volver a intentar». Sin fotos, el recuadro lo dice. Sin zona
oficial o con datos que no alcanzan, el bloque del barrio lo dice en una línea. Con un solo portal,
la lista tiene un renglón.

**Piezas.**

- `app/components/directory/QuickView.vue`: la cáscara que comparte con autos. Sumó, todo opcional:
  ícono y texto de «sin foto», crédito por foto, total de fotos, foto de arranque, descarga
  apagable (las fotos son de terceros), `rel` del enlace externo, subtítulo, nombre del precio,
  ranuras `#actions` y `#media-note`, y los eventos `detail` y `closed`. Con `useOverlayHistory`
  adentro, autos ganó el mismo arreglo de Atrás y la devolución del foco.
- `app/components/rentals/QuickView.vue`: el adaptador, cargado aparte (`LazyRentalsQuickView`).
- `app/components/rentals/OfferList.vue`: la lista de portales.
- `app/composables/usePropertyGalleries.ts`: guarda la respuesta entera de `/propiedad/<key>`; el
  carrusel de la tarjeta y la vista rápida la piden una sola vez entre los dos.

**Cuidado con el chunk de la página.** La vista rápida se carga con `import()`. Un módulo que
importen a la vez la página (de forma estática) y la vista rápida, y nadie más, queda dentro del
chunk de la página y le saca su entrada del manifiesto: la página sale sin su CSS
(`app/modules/catalogue-prefetch/README.md`, «A chunk without a facade»). Por eso el panel del mapa
conserva su propia lista de portales en vez de compartir `OfferList`, y `rentalQuickView.ts` no se
importa desde la tarjeta. El build avisa con `has no chunk of its own`.

**Pruebas.** `app/tests/e2e/rentals-quick-view.spec.ts`, a 390 × 844 y 1280 × 900.

## Dólares que son pesos: medido y no construido — 20 de noviembre de 2026

El espejo de «Pesos que son dólares» (8/10): el portal mismo trae la moneda equivocada porque quien
publica eligió dólares para un alquiler en pesos. Un apartamento de un dormitorio y 40 m² en Tres
Cruces a "USD 19.800" no se alquila por $ 826.650 al mes, se alquila por $ 19.800. Esos precios
encabezaban "más caros" por encima de todo alquiler de lujo real, y algunos llegaban arriba de
"Más recientes" (eso último ya lo saca el orden nuevo de la misma fecha, que no mira el precio).

**Lo medido** (producción, sólo lectura). Candidatos: los 65 avisos en dólares cuya lectura en
dólares es ≥ 1,5× el p90 de su cohorte (barrio, o viviendas del departamento con los mismos
dormitorios) y en pesos cae entre 0,4× el p10 y 2× el p90; más los 23 avisos del historial
`marketpricelogs` donde el propio anunciante pasó el MISMO número de dólares a pesos, y una muestra
sembrada de 30 que una regla angosta conservaría (3–10× el p90): **118 filas marcadas a mano**. La
regla angosta (casa o apartamento, 0 a 2 dormitorios, m² declarados hasta 150, fuera de Maldonado y
Rocha, sin palabras de oficina, empresa o temporada, sin un signo de dólar en el texto propio, como
dólares ≥ 10× el p90 de su cohorte y como pesos un alquiler común de esa cohorte) corrige **14
viviendas distintas** (27 filas: el mismo apartamento está en dos, tres o cuatro portales), y las 14
son pesos en dos lecturas independientes. De los 11 alquileres
reales en dólares a 10× o más del p90 de su cohorte (edificios, pisos de oficinas, una casa para
empresas en Carrasco) **no toca ninguno**.

**Por qué no se construyó.** La vara del repo para un campo deducido es ≥ 95 % de acierto en ≥ 100
filas revisadas a mano, y esa población no existe: 14 viviendas en cuatro meses son todas las que
hay y angostar la regla no fabrica más. 14 de 14 tiene una cota inferior de Wilson (95 %) de 78 %.
Además, para que dos portales de la misma vivienda (uno con m², otro sin) no partieran la propiedad
y su URL al quedar a 41× de precio, había que tocar la identidad (`matchEvidence.ts`, `dedupe.ts`,
`reconcile.ts`), la parte más delicada del directorio, por el 0,02 % de él.

**Qué cambiaría la decisión.** Una población de 100 o más filas corregidas que se puedan revisar a
mano, o una forma de marcar el precio (fuera de "más caros", fuera de las medianas) sin cambiar la
moneda de la oferta y por lo tanto sin tocar la identidad. El trabajo hecho (la regla, sus tests y
la evaluación sobre las 118 filas) quedó guardado fuera del repo; no hay que volver a medirlo para
retomarlo, sí a recontar la población.

## La corrida completa se tiraba la mitad de los días — 20 de noviembre de 2026

**Qué pasaba.** El barrido diario se niega a guardar una corrida "derrumbada"
(`RENTALS_COLLAPSE_RATIO`, 50 %). La comparaba contra **todo lo almacenado**, y lo almacenado no es
lo que una corrida lee: Mercado Libre, InfoCasas y Facebook son parciales, sus avisos no vistos se
conservan hasta 21 días y las tandas horarias suman novedades todo el día. Medido el 20/11:
89.590 propiedades guardadas contra 42–54 mil avisos por corrida completa. Una corrida **sana** lee
entre el 47 % y el 61 % de lo guardado, así que el umbral caía de un lado u otro según cuánto
trajera Facebook ese día.

| corrida | propiedades | contra lo guardado | resultado | avisos contra la última completa guardada |
|---|---|---|---|---|
| 11/11 | 43.830 | 49,8 % de 87.999 | tirada | |
| 12/11 | 44.181 | 49,6 % de 89.054 | tirada | |
| 13/11 | (log rotado) | | guardada | |
| 14/11 | 42.163 | 48,1 % de 87.585 | tirada | |
| 15/11 | 48.239 | ≈ 55 % | guardada | |
| 16/11 | 48.279 | ≈ 56 % | guardada | |
| 17/11 | 54.488 | ≈ 63 % | guardada | |
| 18/11 | 49.628 | ≈ 57 % | guardada | |
| 19/11 | 44.088 | 49,8 % de 88.505 | tirada | 44.090 = 89 % de 49.630 |
| 20/11 | 42.199 | 47,1 % de 89.590 | tirada | 42.202 = 85 % de 49.630 |

(Las cifras salen del log de pm2 de cada día. En los días guardados el log no imprime el total
previo y el porcentaje es contra el total publicado al cierre. Del 13/11 sólo queda que no hubo
línea de error: el log de salida de ese día ya rotó.)

Cinco de las últimas diez corridas completas, enteras: una hora de lectura sin guardar, y ese día
sin poda, sin "bajó de precio", sin corrección de monedas y sin relectura de textos guardados. No
se notaba porque la negativa sale **antes** de escribir el resumen de la corrida (`rentalmetas`):
lo único que quedaba era una línea en el log de errores de pm2 y el código de salida 1.

**Qué cambió.** Dos varas (`classes/rentals/collapse.ts`, `rentalCollapseVerdict`):

1. **La última corrida completa que llegó a guardarse** — el documento `uy-rentals-last-full`,
   que ya existía —, aviso contra aviso: menos de la mitad es una caída. Sin Mercado Libre ni
   InfoCasas queda el 28 % y se rechaza.
2. **Un piso contra lo almacenado**, la mitad del umbral (25 %), que no se mueve con cada corrida.
   Hace falta porque la vara 1 se renueva sola: un día sin Mercado Libre trae el 56 % de la
   anterior y se guarda; al siguiente, también sin InfoCasas, trae el 50,01 % de **ésa** y pasaría
   por tres avisos; en tres días queda el 17 % sin una sola negativa. Contra lo almacenado ese
   segundo día es el 15,6 % y se rechaza. Las corridas sanas están entre el 47 % y el 61 %.

Sin el documento de la última corrida completa (base nueva) queda la regla anterior.

**Y avisa**, que era la otra mitad del problema:

- una negativa manda un **Telegram** (`notifyAdmin`), además de salir con 1; también cuando en la
  corrida completa no responde ningún portal, que sale antes de llegar a la guarda;
- el log nombra cada fuente de más de 1.000 avisos por corrida que trajo menos de la mitad de **su
  vara** (`rentalSourceDrops`). El 20/11 habría dicho: Facebook 1.884 contra 5.668 (cortado a dos
  búsquedas) y El País 1.899 contra 5.471 (lecturas incompletas);
- si la que cae es una fuente **grande** — 10.000 avisos o más por corrida: hoy Mercado Libre
  (21,6 mil) e InfoCasas (14 mil), que son parejas día a día — también va al Telegram. Facebook y
  El País (5,5 mil) varían solas y quedan en el log. Grande es por tamaño y no por parte de la
  corrida: el total lo mueve Facebook, y el 17/11 InfoCasas era el 25,7 % de una corrida de 54.488.

**La vara de cada fuente es la mediana de sus últimas siete corridas completas guardadas**, no lo
de ayer (`rentalSourceReference`; el resumen `uy-rentals-last-full` guarda `sources[].recent`, que
nunca se copia al resumen público). Contra lo de ayer una fuente que pierde el 40 % por día nunca
trae menos de la mitad que el día anterior (21.606 → 12.964 → 7.778 → …) y se desangra sin una
línea; contra la mediana se nombra el segundo día. Y un portal que no contesta (`ok: false`) se
nombra **cada día mientras siga caído**: su lectura fallida no entra en la historia, así que la
vara queda en su nivel sano. Una fuente que el job apaga a propósito (lectura real de cero) deja
de nombrarse cuando la mediana la alcanza, a los cuatro días. El umbral de esta comprobación es
fijo (la mitad): `RENTALS_COLLAPSE_RATIO=0` apaga la guarda, no el aviso.

**Lo que la guarda no cubre, a sabiendas.** Perder UNA fuente grande pasa: sin Mercado Libre queda
el 56 % de la corrida anterior y el 31 % de lo almacenado. Está bien que pase — las demás fuentes
se guardan frescas, y una corrida flaca guardada no da de baja nada por ausencia en las fuentes
parciales (`sourcesAllowingExpiry`) —, pero por eso el aviso: si la fuente sigue caída, sus
propiedades dejan de mostrarse a los 10 días (`RENTAL_STALE_DAYS`) y `pruneStaleRentals` las borra
a los 21, sea completa o no la fuente, y con ellas su `firstSeen`.

**La salida para una baja permanente y sabida** (un portal que se saca): `RENTALS_COLLAPSE_RATIO=0`
apaga las dos varas. Mientras una corrida se rechaza la vara 1 no se renueva, así que sin eso una
baja definitiva de más de la mitad se rechazaría todos los días.

De paso, `notifyAdmin` tiene plazo (15 s): se llama justo antes de salir y con el candado del job
tomado, y sin plazo un Telegram que no contesta lo dejaba colgado.

Tests: `tests/rentals/collapse.test.ts`, con los números de producción de esas corridas.

## Una búsqueda nueva tardaba 10–14 s: cinco conexiones a Mongo — 8 de noviembre de 2026

Cambiar un filtro, el orden o la página en Montevideo sin caché (`/api/rentals` sin la entrada del
memo de 5 min) tardaba **10–14 s** (página 25: 14,4 s; dormitorios + tope: 8,6 s), medido desde
afuera el 8/11. Las mismas tuberías, armadas con el código del sitio y corridas a mano contra la
base del VPS, cuestan ~3 s en paralelo (ítems 2,8 s, cantidad 1,5 s, departamentos 1,8 s, barrios
1,4 s, dimensiones 2,1 s) y 0,4 s la de dormitorios: lo que faltaba no era Mongo. Era el pool:
`server/utils/db.ts` abría **5 conexiones por worker** desde junio, cuando la app sólo guardaba
cuentas, y una sola búsqueda lanza ocho operaciones a la vez mientras cada SSR concurrente usa el
mismo pool, así que se hacían casi en fila (la suma serial, ~10 s, es lo que se veía). Ahora son 25
por worker (mongod local con ~50.000 libres). De paso, el índice de reportes de disponibilidad
buscaba sus avisos sin la intercalación del índice `rental_advert_id_es_v1` y leía las ~90.000
propiedades (335 ms) cada vez que había reportes activos: ahora usa `RENTAL_COLLATION` y lee los
seis que coinciden. Lo vigila `tests/unit/mongoPoolAndCollation.test.ts`.

Lo que queda caro de verdad es el pase de ítems de Montevideo (2,8 s): `$match` por departamento lee
las ~65.000 propiedades del departamento (3,5 KB de media) y les filtra las ofertas una por una. Bajar
de ahí pide una colección pública ya proyectada (sólo ofertas vigentes, sin evidencia), no un índice.

## Barrio de Casasweb, texto de Mercado Libre y gastos comunes de la descripción — 8 de noviembre de 2026

**Casasweb lee el barrio de su etiqueta.** Desde el 2026-11-03 las tarjetas llevan tipo y zona en
`<span class="badge-zona-resultado">Apartamento - Pocitos Nuevo</span>` (52 de 52 tarjetas de la
búsqueda de apartamentos de Montevideo; todas las de casas de Maldonado, garajes de Montevideo y
terrenos de Canelones medidas el 8/11) y dejaron las superficies donde estaba el barrio:
`<b>Edificados:</b> 40 m²<br><b>Area Total:</b> 40 m²`. El lector sacaba los `<b>` y publicaba
"40 m2 40 m2" como barrio: al menos 1.055 propiedades en Montevideo, 258 en Canelones y 69 en
Maldonado (las facetas cortan en 250 valores), todas sin superficie, cinco páginas de barrio
indexables (`/alquiler/montevideo/60-m2-60-m2`…) en el sitemap y en las medianas de cada barrio.
Ahora `readCasaswebCard` (`classes/rentals/sources/casasweb.ts`):

- El tipo es la **primera** parte de la etiqueta y el barrio la **última**: la zona puede traer su
  propio guion ("Casa - Punta del Este - Pinares" es una casa en Pinares). Los acentos llegan bien.
- La superficie es la **edificada**; si la tarjeta no la dice, el "Area Total", salvo en una casa,
  donde es el terreno (lo mismo que dice la ficha propia, `propertysales/casasweb.ts`) y la tarjeta
  queda sin superficie. Una cifra en hectáreas ("1 ha") no se convierte.
- La tarjeta vieja (`<b>Apartamento - <i>45m²</i></b><br>Nuevo París`) se sigue leyendo, y sólo si
  el barrio que da puede ser uno.
- **No es barrio** (`plausibleCasaswebNeighborhood`) un texto con una superficie en cualquier parte
  ("40 m2 40 m2", "60 mts"), sólo números, una cuenta de hectáreas ("4 H") o "Uruguay". "25 de Mayo"
  y "18 de Julio" sí lo son: empezar con un número no descalifica.
- **Guarda semántica** (`casaswebCardsUnrecognised`): una página de dos tarjetas o más cuyas
  tarjetas se leen pero menos de la mitad nombra un barrio plausible falla la búsqueda con «tarjetas
  irreconocibles» y no escribe ningún aviso de esa página. La nota de `rentalmetas` lo dice y la
  corrida no se declara completa, así que nada caduca por ausencia. La única guarda era "cuenta
  resultados y no hay tarjetas", y el cambio del 3/11 pasó cinco días sin un aviso. Una tarjeta sola
  no prueba nada del markup (una última página, un tipo cuya etiqueta no nombra zona) y se publica
  sin barrio.
- **«Tarjetas irreconocibles» no es una caída** (las dos guardas: la de barrio y la de "cuenta
  resultados y no hay tarjetas"): el portal contestó, y la misma página después de la pausa se lee
  igual. Esa búsqueda falla enseguida, **sin segunda lectura**, y **no cuenta** para el corte de tres
  fallas seguidas: lo reinicia, como cualquier respuesta. Contada, tres búsquedas vecinas con
  tarjetas raras (oficinas, locales y depósitos de un departamento) cortaban el barrido de todos los
  departamentos siguientes (revisión del 8/11). Un cambio de markup en todas las páginas sigue
  fallando todas las búsquedas, una lectura cada una (209 en la completa, menos de lo que lee una
  corrida normal; antes eran 6 y una pausa de un minuto), y la nota lo dice con el total.
- Las URLs ya acuñadas con el barrio basura (`montevideo-60-m2-60-m2-1ua7c8h`) conservan su clave y
  toman el barrio bueno en la próxima lectura; lo que ya no se ve caduca a los 4 días de una cosecha
  completa de Casasweb. Una tarjeta suelta sin barrio se publica sin barrio.
- **Ventas** (`classes/propertysales/casasweb.ts`) usa el mismo lector y la misma guarda (una página
  irreconocible cuenta como página fallida, no como vacía, y tampoco cuenta para su corte de tres
  páginas fallidas seguidas; con todas las páginas así, `casaswebHarvestRefusal` rechaza la cosecha
  por la proporción de páginas fallidas). Con la tarjeta nueva el tipo se leía
  "edificados:area total:" y se descartaba **toda** tarjeta: la fuente llevaba 12 días sin datos
  nuevos. La búsqueda de apartamentos en venta de Montevideo del 8/11 da 39 avisos con barrio y
  superficie.
- El filtro defensivo de barrios del lado del app (otro PR) tiene que rechazar y aceptar exactamente
  lo mismo que `plausibleCasaswebNeighborhood`. Rechaza: "40 m2 40 m2", "60 m² 60 m²", "10 m2",
  "45 mts", "45 mts.", "60 metros", "4 H", "4H", "1 ha", "2 has", "3 hectáreas", "120", "Uruguay",
  "". Acepta: "25 de Mayo", "18 de Julio", "Pocitos Nuevo", "Cordón", "Maldonado". La lista es la de
  `tests/rentals/newSources.test.ts`; las reglas: una superficie en cualquier parte
  (`\d[\d.,]*\s*(?:m2|m²|mts?\.?|metros?)` sin letra después), sólo dígitos, espacios, puntos y comas,
  una cuenta de hectáreas (`^\d+(?:[.,]\d+)?\s*(?:h|has?|hect[aá]reas?)\.?$`) o "uruguay" sin acentos
  ni mayúsculas.

**Mercado Libre: quién publica sale de la tarjeta de búsqueda (30/12/2026).** Se creía que la tarjeta
no nombraba a nadie. Sí nombra a la **tienda oficial**: el componente `seller` trae «REMAX FOCUS» con
la insignia `icon_cockade` (2.596 de los 14.623 apartamentos en alquiler ese día, sin un pedido más).
`mlCardStore` (`sources/mercadolibre.ts`) la toma sólo con esa insignia, porque el mismo componente
trae elogios («Excelente atención») con otro ícono, y la escribe como la escribe la ficha de ML
(`mlStoreName`). Valen las reglas de `officialStoreSeller` de acá abajo. Una inmobiliaria **sin**
tienda no aparece con su nombre en la búsqueda: ML sólo tiene el filtro `seller_type=real_estate_agency`.

- **La ficha ya no se puede leer.** Desde el 9/12/2026 ML contesta las de inmuebles
  (`apartamento.`, `casa.`, `inmueble.`) con un CAPTCHA y estado 200: 5 fichas en tres semanas, con cada
  corrida terminada en 0. Las de autos y motos siguen andando. No se intenta pasar el CAPTCHA. Desde
  hoy el job sale con 1 cuando hay 100 o más en cola y leyó menos de 50 en tres días
  (`mlDetailStalled`). Mientras dure, los avisos nuevos no tienen gastos comunes, pin ni fecha.
- **El mismo aviso en otro portal dice de quién es, y se midió** con los 2.811 avisos de tienda como
  respuesta conocida: mismo departamento, barrio, tipo, dormitorios, precio y título, con una sola
  inmobiliaria candidata en InfoCasas, El País o Casasweb, acertó 991 de 1.092 (90,8 %); 97 de los 101
  errores son tres parejas que se repiten (Housi con Yaencontre.uy 79, Kopel Sánchez con Ventura 11,
  Caldeyro Victorica con Casa Victorica 7). Alcanzaría a 6.183 de los 22.124 sin nombre. Es una
  deducción: no se escribe en `sellerName`.
- `departures.ts` compara los publicadores de ML aparte (`samePublisher`): un aviso guardado sin nombre
  y su republicación con la tienda siguen siendo el mismo, y no un alquiler.

**Mercado Libre: descripción, fecha de publicación y tienda oficial.** La ficha que
`currency-rentals-ml-detail` ya baja traía las tres cosas y no se guardaban: el 40 % de las fichas
decía "Todavía no tenemos una descripción", y como el aviso no tenía fecha, "Más recientes"
(`freshAt` = el día que lo vimos primero) subía avisos de hace un mes. En la página 1 por defecto,
24 de 24 tarjetas tenían `publishedAt` null. Ahora (`classes/rentals/mlDetail.ts`):

- `parseMlRentalDescription`: el bloque "Descripción" con el depurador de siempre (sin teléfonos,
  correos, enlaces ni markup; ver [PROPERTY_ADVERTISERS.md](PROPERTY_ADVERTISERS.md)), hasta 2.400
  caracteres. Sin bloque, null: no se guarda un vacío como si se hubiera leído.
- `parseMlRentalPublishedAgo`: "Publicado hace N días" (y horas o minutos) da `publishedAt` = día de
  la lectura − N. Semanas, meses y años **nunca** dan fecha: ML los redondea. De un aviso
  republicado es la edad de la republicación.
- `parseMlOfficialStore`: "Tienda oficial <nombre>" pasa a `sellerName`, sólo sobre el genérico
  "Mercado Libre" (nunca sobre "Particular"). El apodo de un vendedor no se toma, y el nombre no crea
  una inmobiliaria (`agency`) ni sube el tipo a "inmobiliaria". Pero la insignia es la palabra de ML
  de que publica un comercio (un particular no tiene tienda), así que **contradice** un "dueño
  directo" leído del título, y una contradicción veta la declaración ([PROPERTY_ADVERTISERS.md](PROPERTY_ADVERTISERS.md)):
  `officialStoreSeller` deja `ownerDirect: null` y un "particular" que sólo esa declaración hacía
  pasa a "desconocido". `null` y no ausente: con `undefined`, la retención
  (`advertiserRetention.ts`) volvía a poner la declaración de una lectura anterior. Sin esto la
  tarjeta decía "Dueño directo · Remax Único" (revisión del 8/11). La escritura inmediata
  (`writeMlDetailSeller`) hace lo mismo. Efecto a mirar: con anunciante, esos avisos pasan a poder
  ser comparables en `/oportunidades-inmobiliarias-uruguay` (`comparisonSample` descarta a los que
  no tienen) y cuentan para el tope por anunciante; ver [PROPERTY_OPPORTUNITIES.md](PROPERTY_OPPORTUNITIES.md).
- Las tres se guardan siempre en `rentalmldetails`. La fecha y la tienda se escriben enseguida en
  `rentallistings`, sólo en campos vacíos, y la cosecha las reaplica (`applyMlDetails`). La
  descripción va al aviso desde el 1/1/2027 (`RENTALS_ML_DETAIL_TEXT=0` la apaga), junto con las garantías que nombra;
  muebles, plazo y (con su bandera) gastos comunes la leen después, como la de cualquier portal.
- Las filas leídas antes no tienen estos campos y se releen **una vez** (`mlDetailIsCurrent`; los
  tres se escriben juntos y `publishedAt` los marca): ~28.000, unos 5 días a 240 por hora, sin
  pedidos de más y siempre después de los avisos nunca leídos. El avance se mide con
  `db.rentalmldetails.countDocuments({description:{$exists:true}})` (`withTextReadStored` en el log).
- **Guarda de relecturas** (`mlRereadRefusal`): cada relectura reemplaza su fila entera
  (`saveMlDetails`), así que si la página que ML le sirve a nuestra UA cambiara en medio de esas
  ~28.000, los gastos comunes, pines y fotos guardados se volverían null y la cosecha dejaría de
  ponerlos. Cada relectura lleva lo que su fila guardada decía (`MlDetailTarget.stated`, de la misma
  consulta que ya decide qué toca leer), y una corrida en la que **la mitad o más** de las relecturas
  que tenían un campo (con **20 como mínimo**) lo pierde no guarda nada —ni las relecturas ni las
  primeras lecturas, que vienen de la misma página cambiada y se vuelven a leer en la próxima— y
  sale con 1 ("nada guardado, la ficha de Mercado Libre cambió: …" en la nota). Lo que la corrida ya
  escribió en `rentallistings` sólo completó campos vacíos. Mientras dura la relectura conviene mirar
  igual que `withExpensesStored`, `withPinStored` y `withImagesStored` del log no bajen.

**Mercado Libre: el muro antibots de la ficha, y el puente de la casa (30 de diciembre de 2026).**
Desde esa fecha ML contesta a la IP del box con `/captcha/wall/web-risk-verification` y, si el pase
sale, con `/gz/account-verification`; la ficha llega recién después. Las dos capas dependen del
cliente que ganó el pase: con las cookies válidas del Chrome y su mismo UA, `curl` y `undici` desde
el box vuelven al muro (medido; el TLS no es el de Chrome). Por eso la lectura no se hace con
`fetch` sino con un Chrome real por CDP, como listaspam:

- `classes/rentals/mlBrowser.ts` conecta a `RENTALS_ML_CDP` (por defecto `http://127.0.0.1:9333`),
  pasa el muro una vez por corrida y lee cada ficha con `page.content()`. El muro blando
  (`web-risk-verification`) se pasa solo. El escalado `/captcha/wall` es un clic en la casilla de
  reCAPTCHA y en "Continuar"; si Google pide imágenes, la lectura devuelve null y la corrida corta a
  las cinco fallas seguidas, como siempre.
- El Chrome vive en el PC de la casa (`~/.claude/tools/ml-bridge`), con perfil propio, y llega al box
  por `ssh -R 127.0.0.1:9333`. La IP doméstica es la que ML deja pasar.
- El puerto del túnel es el de `mlBrowser.ts` por defecto; `RENTALS_ML_CDP=off` vuelve al fetch. Sin el
  túnel, la corrida falla con "muro de captcha sin pasar" y no escribe: no hay guardado a medias.
- El muro se detecta **por la página** (`abuse-captcha-container`, `captchaSiteKey`), no por la barra
  de direcciones: el 31/12 el 302 a veces no llegaba a la URL y la corrida tomaba el muro por ficha.
- Con la IP castigada el paso blando (`/gz/account-verification`) pide **ingresar a la cuenta** y no
  hay nada que cliquear: el perfil del Chrome tiene que quedar con una sesión de Mercado Libre
  iniciada (una vez, a mano). Con imágenes de reCAPTCHA, `RENTALS_ML_CAPTCHA_KEY` (2captcha).
- **La galería entera (31/12/2026).** El HTML de la ficha lista cinco fotos de N, también en un Chrome.
  Las demás llegan con el botón "21 Fotos", que pide `/vis-modals/gallery/<id>`. `readMlGallery` hace
  ese mismo pedido desde la pestaña, sólo si faltan fotos.
- **Cuándo se acepta:** `parseMlRentalGallery` exige tantas fotos como dice la pestaña y, entre ellas, las
  cinco de la ficha. Si no, quedan las cinco. Medido en tres avisos: 21, 13 y 21 fotos, de 0,4 a 3,8 s
  cada pedido. El log lo cuenta en `wholeGalleries`.
- **Una relectura que no abre la galería** no pisa las fotos guardadas con las cinco de la ficha
  (`mlPhotosToKeep`; el log lo cuenta en `galleriesKept`).
- **Ritmo:** la primera corrida que pasó el muro (04:35 UTC del 31/12) leyó 45 fichas en sus diez
  minutos, sin fallas. Unas 1.000 por día: la vuelta a todos los avisos lleva semanas.

**Gastos comunes que dice la descripción** (`classes/rentals/textFacts.ts`, `RENTALS_GC_FROM_TEXT=1`).
Entre el 21 % y el 40 % de los avisos de InfoCasas y El País sin gastos comunes del portal los dicen
en su texto ("Gastos comunes: $U11.000.-"), y sin ellos la tarjeta no tiene total, "Menor total
mensual" la pone última y el tope de total la saca. Se leen con el lector de las leyendas de video
(`captionAmounts`: rótulo pegado a la cifra, "sin / no paga gastos comunes" = 0, $U, U$S y USD,
teléfonos fuera) y **sólo** cuando el portal no dio nada:

- InfoCasas, El País, Casasweb y Mercado Libre, y sólo la descripción **publicada**
  (`details.description`): el rótulo de la página tiene que señalar una cifra que el lector encuentre.
- Se abstiene ante dos cifras distintas, "incluidos" (también "incluídos", "(incluidos en el precio)",
  "- incluidos", "incluidos los gastos comunes"), un total con ellos ("Precio total con GC $ 30.000",
  "Alquiler + GC: $ 33.000"), la cifra de un período que no es el mes (anual, bimestral,
  trimestral, semestral, "por trimestre", "cada 3 meses"), un número sin moneda junto a un alquiler
  en dólares, un "sin gastos comunes" condicional ("los primeros 6 meses") y cualquier cifra que las
  estadísticas de zona no aceptarían del mismo texto (`zoneOwnCommonExpenses`). "Sin gastos comunes
  elevados" (o altos, caros…) no es "sin gastos comunes": se saca antes de leer las cifras.
- La banda de ML, en pesos al dólar de la corrida: ≥ $ 200 y no más que el alquiler (US$ 8.500 de
  alquiler con $ 26.000 de gastos comunes es válido); una cifra **igual** al alquiler es el alquiler
  repetido, no un mes de gastos comunes.
- Medido en la revisión del 8/11 (sondas locales, sin base): las 26 redacciones difíciles de la
  revisión y 14 más dan lo esperado, y sobre los 44 fragmentos reales de las muestras de la auditoría
  lee 43 y se abstiene en 1 ("Muy razonables, $6.000"), lo mismo que antes de estas abstenciones.
- La oferta lleva `commonExpensesSource: "description"` y la página la rotula. Una cifra del portal
  nunca se pisa y siempre gana: la tabla de ML y la ficha de Casasweb se reaplican antes.
- La corrida completa la aplica también a lo guardado (`refreshStoredRentalTextFacts`, con el dólar
  de la corrida; `--reapply-text` usa el del último resumen). Con la bandera apagada, una cifra
  leída del texto se retira en la próxima completa.
- **Antes de prenderla**: `npm run rentals_gc_text_sample -- --n=150 > muestra.json` lista N avisos
  con la cifra que publicaría y el texto alrededor de cada rótulo, para marcar a mano cada uno
  (`correct`). Se prende con ≥ 95 % de aciertos sobre ≥ 100 avisos. `--all` agrega las abstenciones
  (lo que se pierde) y `--source=` filtra por portal. **Es sólo lectura**: el `.env` local apunta a
  la base de producción (`tests/rentals/gcTextSample.test.ts` lo vigila). Se espera recuperar del
  20 % al 40 %, no el 41–68 % de la primera muestra, que contaba el mismo aviso de El País varias
  veces.
- **Las oportunidades no la usan** (decidido el 8/11): `/oportunidades-inmobiliarias-uruguay` lee
  `commonExpenses` de la oferta (`classes/propertyopportunities/rentalAdapter.ts`), y una cifra
  leída de la descripción entraría al total comparado como si la hubiera dado el portal, con su
  control "los gastos comunes del texto concuerdan con el campo" comparando el texto contra sí
  mismo. El adaptador trata `commonExpensesSource: "description"` como sin cifra: la bandera no
  cambia nada de lo que el motor compara. Las estadísticas de zona sí la cuentan, porque
  `zoneOwnCommonExpenses` relee el mismo texto con sus reglas y sólo acepta lo que coincide.
- **Medido el 8/11/2026** (muestra de sólo lectura en el VPS, 1.080 avisos sorteados de los últimos
  10 días): 163 publicarían una cifra (117 "stated", 46 "none"; El País 74, InfoCasas 89; Casasweb y
  ML no tienen descripción publicada sin cifra del portal). Dos etiquetadores a ciegas (dos agentes de
  IA independientes, no personas) marcaron los 163 con el texto completo y coincidieron en todos:
  **161 correctos (98,8 %, cota inferior de Wilson al 95 % 95,6 %)**. Los dos errores eran "none" de
  InfoCasas: "Sin gastos comunes reportados" (no informarlos no es no tenerlos) y "gastos comunes
  mínimos" en el mismo texto que "Sin Gastos Comunes". Los dos se abstienen ahora (`GC_UNREPORTED`,
  `GC_SMALL` en `textFacts.ts`); sobre la muestra cambian sólo esos dos.

**Estado de las banderas (8/11/2026):** `RENTALS_GC_FROM_TEXT=1` en el `.env` raíz del VPS desde el
día del deploy de las fichas, como declara la fila `fichas-alquiler-calle-precio-total-y-miga-al-barrio`
de `docs/seo/experiments.json`. `RENTALS_ML_DETAIL_TEXT` **queda apagada hasta el 6/12** (cierre de
esa ventana): la relectura de las fichas de ML con texto arrancó el mismo 8/11 y llevaba 1.331 de
27.689 avisos vivos, así que prenderla ahora cambiaría las fichas de ML dentro de la ventana medida.
Se prendió el 1/1/2027 con su propia fila (`fichas-alquiler-texto-de-mercado-libre`): eran 31.114 avisos
sin texto en la ficha y 39.679 textos ya leídos en `rentalmldetails`. Medido el 9/11 a las 07:27 UTC: 4.623 fichas con
texto, ~210 por hora (la estimación del 8/11 de ~5 % por día era baja: la relectura termina hacia el
13/11).

**9/11/2026, primera corrida completa con la bandera:** 1.355 ofertas vivas con gastos comunes del
texto (InfoCasas 820, El País 535; de las 1.766 rotuladas, vivas o no, 610 son ceros de "sin gastos
comunes"); 10 vivas tomadas al azar y leídas por un agente de IA, 10 correctas. Esa corrida destapó
que `currency-property-opportunities` sí las usaba: ver «Datos y privacidad» en
[PROPERTY_OPPORTUNITIES.md](PROPERTY_OPPORTUNITIES.md).

## Opiniones de quienes lo usan — 19 de octubre de 2026

Al final de los resultados y de la ficha, «¿Encontraste lo que buscabas?» (Sí / En parte / No → qué
faltó → comentario) y «Dejar una sugerencia» en la misma tarjeta; la encuesta de cinco preguntas en
`/opinion-alquileres`, enlazada desde los correos de alertas de alquiler (con la zona de la alerta) y
desde el newsletter. Todo va a la colección `rentalfeedbacks` y se lee en `/opiniones-alquileres`
(privada). Detalle, reglas y cómo leerlas para iterar: [RENTAL_FEEDBACK.md](RENTAL_FEEDBACK.md).

## Facebook frena las listas de categoría aparte de las búsquedas — 15 de octubre de 2026

Desde las 05:2x del 15/10, en la completa y tras unas 7.000 tarjetas de categoría (las bandas de
Montevideo), **todas las listas de categoría** —bandas, dormitorios, pueblos con radio, la categoría
por más nuevos— se quedaron en su primera página (24 tarjetas) por el resto del día, mientras las
búsquedas de texto de las mismas corridas seguían cargando enteras (un barrio, ~1.000 tarjetas). Ya
pasaba a rachas el 13 y el 14 (las horarias alternaban horas trabadas y horas sanas). El daño era el
corte: dos listas trabadas seguidas terminaban la corrida, y la completa del 15 se detuvo en su lista
10 (5.689 avisos contra 13.779 la noche anterior) sin leer ninguna de sus ~25 búsquedas de texto.

Ahora `readMarketplaceSearches` cuenta las trabas **por tipo**: dos listas de categoría seguidas
saltean las categorías que quedan (`skipped`, "Facebook dejó de cargar las listas de categoría; N
salteadas") y la corrida sigue con las de texto; sólo dos búsquedas de texto trabadas la cortan. Lo
mismo en el lector de autos. Probado el mismo día: con la categoría trabada, «auto», «vendo auto»,
«camioneta» y «km» leían 360–456 tarjetas cada una. El `bringToFront()` de la víspera no era la causa
de las rachas (las horarias siguieron trabadas con la pestaña al frente), y una búsqueda de texto
ordenada por más nuevos NO reemplaza al feed (devuelve avisos de días: «auto» 0 de menos de 6 h).

## Facebook Marketplace ya está saturado por palabras, y herramientas que pasaban por viviendas — 14 de octubre de 2026

Medido con el lector de producción (30 rondas por lista) contra las 20.713 ofertas de Facebook
guardadas: «se alquila» 95 % ya guardado (31 nuevas), «alquilo» 97 % (17), «alquila» 95 % (35),
«alquiler invernal» 95 % (29), «deposito» 92 % (32), «sin garantia» 97 % (18); la categoría de
Canelones y la de Maldonado con radio, partidas en dos bandas de precio, 93–98 % (5–23 cada una); y
«alquiler» buscado desde Maldonado o Paysandú, 100 %: un ancla sin radio devuelve la lista nacional.
**No se agregó ninguna lista**: con 13.779 avisos por noche el plan ya cubre lo que Facebook muestra, y
lo poco nuevo es sobre todo Canelones (Pando, Paso Carrasco, Atlántida, Nicolich), que ya entra por la
rotación de pueblos con radio. Las búsquedas desde los otros anclas del final del plan nocturno no se
llegan a leer (el reloj de 150 minutos se agota hacia la lista 37 de 62) y, medido, no traerían nada.

Lo que sí apareció: alquileres de **cosas** publicados como viviendas tipo "otro" a $ 2.000–11.000 —
«Alquiler Martillo Demoledor 10kg», «Alquiler Generador Monofásico 2 Kw Grupo Electrógeno»,
«Alquiler Hormigonera 400 L», «Alquiler de trajes centro», «Alquiler de camiones», «Alquiler
maquinas de café para empresas», andamios, y en la sonda «Se alquila retroexcavadora». `NOT_A_PROPERTY`
(`normalize.ts`) suma herramientas, maquinaria de obra, generadores, camiones y trajes; y como un
taller, un predio o un local con metros también pueden nombrarlos, `NAMES_A_PROPERTY` suma taller,
predio y "N m2". Sobre las 89.314 ofertas guardadas el cambio saca exactamente esas 15 y ninguna
propiedad ("Se alquila taller de carpintería con herramientas", "Predio 930 m con playa para
camiones" y "1600 m2 con baños, vestuarios y entrada camiones" siguen). `dropRejectedStoredRentals` las
retira en la próxima corrida.

## Facebook Marketplace: corte por novedad, locales y oficinas, filtros en la rotación — 11 de octubre de 2026 (tarde)

La primera noche con 60 listas guardó **12.925 avisos únicos de Facebook** (eran 3.953), pero se
quedó sin reloj en la lista 35 de 60, sin que Facebook frenara la sesión. Tres cambios para que entre
más en el mismo tiempo, y otra tanda medida contra una base que ya tenía esa noche:

- **Corte por novedad** (`runNovelty`, `classes/facebook/search.ts`): una lista cuyas últimas 10
  rondas (~240 tarjetas) sumaron menos de 3 avisos que la corrida no tenía se deja de scrollear y el
  reloj pasa a la siguiente. Las «alquiler …» que se repiten entre sí son las que más se cortan. La
  nota dice cuántas se cortaron así, y el log de pm2 trae **una línea con lo que dio cada lista**
  (`[rentals] facebook por lista (tarjetas/nuevas)`, `rentalListsSummary`): con eso se reordena o se
  saca una lista midiendo, no adivinando.
- **Locales y oficinas** a la nocturna: «alquiler oficina» 83 % ya guardado (107 nuevos), «alquiler
  local comercial» 80 % (91). «alquiler garaje» 93 % (23) queda afuera.
- **Filtros de dormitorios y tipo, a la rotación horaria:** 1, 2 y 3+ dormitorios 81 % (~50 nuevos
  cada uno), apartamentos 78 % (61). Rinden menos que el precio. Quedan afuera: casas (88 %), una
  banda más fina ($ 18–20.000, 91 %: las bandas de la noche ya llegan), los últimos 7 días (87 %) y
  Maldonado partido por precio (80–89 %, casi todo Montevideo).
- **La horaria lee tres listas rotativas** (eran dos), cada una hasta 40 scrolls (`maxScrolls` por
  lista; las de más nuevos siguen en 15), con reloj de 12 minutos: 29 listas profundas, cada una
  unas tres veces por día.

## Facebook Marketplace: bandas de precio, pueblos con radio y barrios — 11 de octubre de 2026

Pedido: "tener en cuenta barrios, ubicaciones y otros parámetros". Medido igual que el 10/10
(captura-recaptura con el lector de producción, ~9.300 ofertas de Facebook guardadas):

- **Bandas de precio.** La categoría de Montevideo con el filtro de precio de Facebook (`minPrice` /
  `maxPrice`, pesos), 30 scrolls por banda: $ 1–15.000 35 % ya guardado (70 nuevos), 15–22.000 60 %
  (144), 22–32.000 41 % (192), 32–50.000 34 % (199), 50.000+ 18 % (163). Una lista es un ranking que
  Facebook corta en unos cientos de tarjetas; cada banda llega tan hondo como la categoría entera. La
  banda de arriba termina en $ 200.000: más arriba están las ventas archivadas como alquiler.
- **Ubicaciones: el radio.** Sin radio, un ancla casi no filtra (la categoría «desde Rivera» era
  Paysandú, Salto y Florida). Con `radius=40` es el pueblo: Salto 79 de 80 avisos nuevos en Salto,
  Tacuarembó 86/86, Colonia 60/60, Paysandú 40/40, Rivera 24/24, Rocha 23/23, y así en 12 capitales
  (`RENTAL_LOCAL_ANCHORS`; desde el 19/12/2026 la lista vive en `classes/facebook/anchors.ts` y la
  usan también las cortadoras de césped). Siete slugs no los resuelve Facebook y devuelven la lista nacional (melo,
  fray-bentos, mercedes, trinidad, florida, minas, ciudad-de-la-costa con radio): quedan afuera
  hasta encontrar su id. Un pueblo chico termina en su primera página, así que esas listas son
  `narrow` (`classes/facebook/search.ts`): no cuentan como «frenadas» y no cortan la corrida.
- **Barrios.** El barrio en las palabras sube los avisos que lo nombran: «alquiler pocitos» 82 % ya
  guardado (112 nuevos), «alquiler cordon» 88 % (81), «alquiler las piedras» 91 % (29), «alquiler
  punta del este» desde Maldonado 82 % (40). Van ocho barrios de Montevideo, al final del plan.
- **El plan completo** pasa a 60 listas en este orden: «alquiler», las 5 bandas, la categoría de
  las otras 5 anclas sin radio (cada una es otra tajada nacional), las palabras sin «alquiler», las
  12 capitales con radio, las «alquiler …», las búsquedas de las otras anclas y los barrios. Reloj de
  la completa: 100 → 150 minutos.
- **La horaria** suma, además de lo más nuevo, **dos listas rotativas** de las 25 profundas
  (bandas, capitales, barrios) en orden de Facebook, otro par cada hora (`rentalHourlyRotation`):
  cada una se lee una o dos veces por día y no sólo de noche. Reloj de la horaria: 8 → 10 minutos.

## Facebook Marketplace: la categoría y seis palabras más — 10 de octubre de 2026

Pedido: "iterar sobre las búsquedas de Facebook Marketplace y agregar términos que amplíen los
resultados". Se midió antes de agregar nada, con el mismo método del 5/10 (captura-recaptura):
cada lista candidata, 30 scrolls con el lector de producción y bajo el candado del perfil, filtrada
con `toRawRental` + `isPlausibleRent`, contra las 9.141 ofertas de Facebook guardadas. El control
(«alquiler», que la corrida ya lee) dio 99 % guardado: la vara mide bien.

| lista | válidos | ya guardados | nuevos |
|---|---|---|---|
| **categoría «Propiedades en alquiler»** desde Montevideo | 202 | 46 % | 110 |
| la misma categoría desde Maldonado | 102 | 9 % | 93 |
| la misma categoría desde Salto | 53 | 4 % | 51 |
| «departamento» | 611 | 73 % | 163 |
| «garantía» | 244 | 42 % | 142 |
| «monoambiente» | 503 | 77 % | 116 |
| «dormitorios» | 468 | 82 % | 85 |
| «porto seguro» | 196 | 78 % | 44 |
| «contrato» | 213 | 85 % | 32 |
| «renta» (afuera) | 453 | 83 % | 78 |
| «alquilar» (afuera) | 519 | 92 % | 39 |
| «apartamento» / «habitaciones» / «pieza» / «apto» / «baño» (afuera) | | 79–94 % | 23 / 21 / 7 / 4 / 2 |
| «inquilino» (afuera) | 0 | — | 0 |

- **La categoría no es una búsqueda.** `/marketplace/<ancla>/propertyrentals` lista lo que el
  vendedor archivó en «Propiedades en alquiler», no lo que Facebook rankea para unas palabras, y
  muestra otra tajada: desde Maldonado o Salto, más de 9 de cada 10 avisos válidos no estaban,
  sobre todo del interior (Colonia, Paysandú, Tacuarembó, Treinta y Tres, Cerro Largo, Rocha).
  El lector común (`classes/facebook/search.ts`) acepta ahora una lista con `category`
  (`marketplaceListUrl`); retail no la usa.
- **Las palabras que no dicen «alquiler».** «departamento» encuentra los títulos que genera el
  formulario de Facebook («2 habitaciones 1 baño Departamento/condominio»), que la categoría ya
  declara como alquiler; «garantía» y «porto seguro», a quien escribe de qué garantía acepta.
- **Afuera a propósito:** «renta» trae ventas que se venden por su rendimiento («Monoambiente con
  RENTA 6.1%»); «alquilar» trae volquetines y baños químicos — que además dejaron de pasar el
  filtro de «no es una vivienda» (`NOT_A_PROPERTY`).
- **Orden por lo que suma.** Facebook frena el scroll de una sesión que scrolleó mucho y dos listas
  seguidas sin pasar de la primera página cortan la corrida, así que primero va lo que nada más
  encuentra: «alquiler», la categoría desde las seis anclas, las palabras nuevas junto a
  «arriendo» y «apartamento para alquilar», después las «alquiler …» que se repiten entre sí y al
  final las otras anclas. **36 listas** (eran 24) y el reloj de la completa pasó de 60 a 100
  minutos (`RENTALS_FB_BROWSER_MINUTES`); la corrida termina ~40 min más tarde.
- **La horaria** suma la categoría de Montevideo ordenada por más nuevos: se queda en sus primeras
  24 tarjetas (no pagina), pero son las de hoy — 11 de 20 válidas no estaban, en 18 segundos.

## Todas las fotos: carrusel en la tarjeta y grilla en la ficha — 9 de octubre de 2026

Pedido: "incluir todas las imágenes, no únicamente una; carrusel en la plataforma y grilla en la
página de vivienda". Diseño en `docs/superpowers/specs/2026-10-09-property-photo-carousel-grid-design.md`.

- **La tarjeta es un carrusel** (`components/property/PhotoCarousel.vue`): una tira con
  `scroll-snap` que el dedo desliza nativo; con mouse, flechas al pasar por encima o con foco, y un
  contador "3 / 12". En la miniatura angosta de la tarjeta horizontal (menos de 200 px, por
  container query) no entran flechas ni contador y quedan puntos. Tocar una foto abre el visor **en
  esa foto**: carrusel, visor y ficha numeran igual porque todos usan `rentalPhotos` (el aviso que
  coincide con el filtro primero; tope por propiedad 24 → 60).
- **El panel de la propiedad en el mapa** usa el mismo carrusel y el mismo visor: la propiedad
  abierta ya llega con su galería entera (`/api/rentals/propiedad/<key>`), así que no pide nada más.
- **Las primeras 8 fotos viajan con la búsqueda, el resto se pide al acercarse al final.**
  `galleryPreview` (URL + aviso, para acreditar cada foto en el visor) y `photoCount` salen de una
  SEGUNDA consulta por las ~24 claves de la página, después de paginar
  (`server/utils/rentalGalleryPreview.ts`): la proyección compartida
  (`rentalPublicPropertyProjection`) no cambia, porque también la usan la búsqueda por hogar —cuyo
  catálogo estaba en 48 MB contra un tope de 64 el mismo día (#115)—, el presupuesto y las alertas.
  Cuesta unos 25 KB sin comprimir por página de 24. Una lectura fallida deja cada tarjeta con su
  portada. El resto de la galería se pide dos fotos antes del final con el mismo caché del visor
  (`composables/usePropertyGalleries.ts`): tarjeta y visor no la piden dos veces.
- **La ficha es una grilla** (`components/property/PhotoGrid.vue`, también en las fichas de venta):
  la principal 2×2 —la LCP, `fetchpriority="high"`— y cuatro más; con más fotos la quinta dice "+N"
  y "Ver las N fotos" despliega la grilla entera en la página. Grilla y no masonry: las fotos de
  inmuebles son casi todas horizontales y la masonry por columnas reordena la lectura. Teléfono: dos
  columnas con la principal a lo ancho. Cada foto abre el visor en esa foto y el foco vuelve a ella.
- **El País sirve una tarjeta de "sin foto" como si fuera foto.** Medido sobre 96 fotos de 8 avisos:
  todas las de 338×253 eran el MISMO archivo, byte a byte, con una URL distinta cada vez, y ninguna
  foto real tenía ese tamaño. La URL no lo delata, el tamaño sí: `utils/photoPlaceholders.ts` las
  reconoce al cargar y el carrusel, la grilla y el visor las sacan juntos (en un aviso de prueba, 12
  → 7 fotos reales).

## Todas las fotos de cada aviso — 9 de octubre de 2026

Medido ese día en producción (`offers[].details.images` por aviso): InfoCasas y El País llegaban
justo a 12 fotos, el tope de `rentalImages`, o sea que sus galerías se cortaban ahí; **Mercado Libre
y Casasweb guardaban cero fotos de galería**, sólo la portada de la tarjeta; Facebook, TikTok,
Instagram y Reels, también sólo la portada.

- **El tope** pasó a 40 por aviso (`RENTAL_IMAGES_PER_OFFER`, `classes/rentals/details.ts`): entra
  la galería más grande medida (29). La misma función la usan ventas y oportunidades
  (`classes/propertysales/`, `classes/propertyopportunities/`), que también guardan hasta 40; su API
  pública sigue recortando a 32.
- **Mercado Libre: cinco fotos, porque es lo que la ficha lista** (hasta el 31/12/2026, ver «La galería
  entera» en el puente de la casa). A nuestra UA declarada ML le sirve
  la versión estática para bots (`"isBot":true,"staticMarkup":true`) con un mosaico de cinco fotos
  rotuladas "Imagen 1 de N"; en tres fichas: 5 de 11, 5 de 13 y 5 de 29. La lista entera sólo está
  en el estado que se hidrata en un navegador, en la versión móvil (la cookie `device_force_view=mobile`
  que la propia página pone en ventanas de hasta 920 px: trae las 29, pero **no la tabla de
  especificaciones**, o sea ni gastos comunes ni dormitorios) y en la API de ítems, que contesta 403
  (`PolicyAgent`) sin OAuth. Pedir las dos versiones duplicaría los pedidos del job, así que se
  guardan las que lista la misma lectura de siempre. `parseMlRentalImages` (`mlDetail.ts`) toma sólo
  los ítems rotulados "Imagen k de N" —el mosaico y, si un día llega, el carrusel—, nunca el video ni
  un banner, y arma la URL a tamaño completo desde el id de la foto:
  `https://http2.mlstatic.com/D_NQ_NP_<id>-F.webp` (1200 px, los mismos bytes que el `-F-null.webp`
  del mosaico; `-O` es de 500 px).
- **Casasweb: la galería entera.** Cada foto es un `<a class="gallery-item2" href="/fotos/<n>.jpg">`
  dentro de `#lightGallery`, también las ocultas hasta abrir el visor (`parseCasaswebImages` en
  `casaswebDetail.ts`, sólo HTTPS de casasweb.com o static.tokkobroker.com; las miniaturas de
  "Propiedades similares" son de otros avisos y quedan afuera). En tres fichas: 15, 18 y 0. El 0 es
  un aviso importado de Tokko (`TKA…`), cuya ficha en Casasweb no dibuja galería.
- **La portada no se repite.** La portada de la tarjeta es la primera foto en chico y con otra URL
  (`…_2X_<id>-C.webp`, `/fotos/<n>s.jpg`), y la página arma la galería con `[image,
  ...details.images]` sacando repetidas por URL. Así que la portada se queda como `image` y
  `details.images` guarda las DEMÁS fotos (`galleryWithoutCover`, por id de foto, en
  `classes/rentals/detailImages.ts`). Fotos distintas en la ficha del sitio, antes → después, en las
  muestras: Mercado Libre 1 → 5 (las tres), Casasweb 1 → 15, 1 → 18 y 1 → 1 (Tokko).
  Donde la foto se ve grande —la grilla de la ficha y el visor— la portada chica de Casasweb
  (345×258, 20 KB) se cambia por su original (`/fotos/<n>.jpg`, ~1200 px, 290–420 KB;
  `app/utils/photoSizes.ts`): era la única foto borrosa de la grilla. La tarjeta sigue con la chica.
  La de Mercado Libre ya es de 800 px y no se toca.
- **Dónde se escribe.** La lista entera de la ficha va a `rentalmldetails.images` y
  `rentalcasaswebdetails.images` (privadas). En `rentallistings` el job la escribe en el acto
  (`writeOfferGallery`, compare-and-set sobre el propio aviso): un aviso sin `details` recibe uno
  entero armado con `rentalOfferDetails`, y uno con `details` sólo una lista más larga que la que
  tiene. La cosecha la reaplica (`applyMlDetails`, `applyCasaswebDetails`) porque cada hora vuelve a
  llegar la tarjeta sin galería y la oferta fresca reemplaza a la guardada.
- **La relectura.** Una fila guardada sin `images` es de antes de este cambio y se lee una vez más
  (`mlDetailIsCurrent`, `casaswebDetailIsCurrent`), la misma regla que cuando llegó el pin. Con el
  presupuesto de siempre (ML 240 fichas por hora, Casasweb 80) y una regla nueva: **los avisos nunca
  leídos van primero** (`reread`), para que la relectura no demore el primer total, el pin y las
  fotos de un aviso nuevo. Las ~29.000 fichas de ML quedan con fotos en unos 5 días (5.760 por día):
  las que el primer barrido, empezado el 8/10, todavía no había leído entran directamente con fotos,
  y el resto es la relectura. Las ~2.700 de Casasweb, en un día y medio (1.920 por día).
- **alquileres.uy**: si la ficha se leyó y tiene fotos, la portada (`image`) es su primera foto a
  tamaño completo y no la miniatura de 320 px de la tarjeta, que es la misma foto: la galería la
  mostraba dos veces.
- **Facebook queda afuera**: no hay en el repo ninguna ficha real de Marketplace guardada con una
  lista de fotos, y no se adivina un esquema.

## alquileres.uy, y las páginas del hilo de r/uruguay — 9 de octubre de 2026

El pedido: revisar que el directorio lea todas las páginas que recomienda el hilo de r/uruguay
[«Páginas para buscar alquileres»](https://www.reddit.com/r/uruguay/comments/qoou5v/paginas_para_buscar_alquileres/)
y sumar las que falten. La auditoría sitio por sitio, con sus mediciones, está en
[`rental-sources-reddit-thread-2026-10-09.md`](../research/rental-sources-reddit-thread-2026-10-09.md).
En corto: InfoCasas, Marketplace y Mercado Libre ya se leían; Gallito es hoy el catálogo de
Inmuebles El País; las webs de Remax, ACSA, Braglia, Kosak, Lars y Campiglia publican en los
portales que se leen (entre el 76 % y el 97 % de lo suyo ya estaba) y no dan número de puerta con
unidad, así que leerlas sólo duplicaría tarjetas; Dueño Directo es un archivo congelado (su aviso
más nuevo es de ~agosto de 2024 y nada vence); Baldovino no tiene sitio; la ANV no publica avisos.
**Lo que faltaba de verdad era alquileres.uy**, y desde ese día es la fuente `alquileresuy`
(`classes/rentals/sources/alquileresuy.ts`, tests en `tests/rentals/alquileresuy.test.ts`).

- **Una base, dos sitios.** alquileres.uy y www.buscandocasa.com corren el mismo buscador en ASP
  clásico (operador sasua) y contestan con las mismas referencias; alquileres.uy suma el campo
  oculto `idinmo=G10`, que amplía las inmobiliarias. Se lee sólo alquileres.uy.
- **Cómo se lee.** Una POST por categoría de alquiler anual (`ap ca lo of te ga ch`) a
  `http://alquileres.uy/0/0_ina_v30.asp?fav=0`, con los radios por defecto del formulario (sin ellos
  contesta cero) y `nresultados=500`: cada categoría entra entera en una página. El sitio sólo
  contesta por HTTP y en ISO-8859-1 (se lee con `fetchBuffer` y se decodifica `windows-1252`). La
  respuesta es `total||tarjetas||ref||[pines]`; una página sin total, o con total y sin tarjetas, es
  una búsqueda fallida, nunca una categoría vacía. Las clases de las tarjetas dependen de campos que
  no mandamos (en vivo `div_resultados_ap_0_`, en la captura del navegador `_0_0`): sólo el prefijo
  identifica una tarjeta.
- **La ficha** (`https://<ref>.ver.uy/`, la dirección que comparte el propio sitio): una por aviso
  aceptado, viviendas primero, con tope de cantidad y de reloj. Trae la descripción (los
  comentarios, saneados con `rentalDescription`), las **garantías aceptadas** como lista (90 de 99
  filas), las superficies edificada y de terreno y las comodidades tildadas: las que se llaman como
  las de InfoCasas entran solas a los filtros (Ascensor, Balcón, Aire Acondicionado, Jardín, Patio,
  Parrillero, Barbacoa). Un ✓ es una afirmación; un ✗ es el valor por defecto del formulario y no
  dice nada. "Amueblado" tildado va como `furnishedPortal`; "Traspaso" tildado, al título.
  Todos los subdominios salen del mismo servidor y se espacian juntos (`throttleKey: "ver.uy"`,
  nuevo en `net.ts`). "No existe" retira el aviso; una ficha de OTRO aviso (el `<title>` trae la
  referencia) no lo enriquece. El bloque de la inmobiliaria (teléfonos, correo, RUT) no se lee.
- **Frescura.** No hay estado ni vencimiento: la fecha de la tarjeta es la de la última
  actualización y había avisos de 2016. De los sorteados que nadie tocaba hacía más de 180 días, 1 de
  14 estaba en otro portal; de los actualizados en 90 días, 12 de 23. Un aviso sin actualizar en
  `RENTALS_AU_MAX_AGE_DAYS` (180) no se publica — la queja del hilo sobre Gallito. Esa fecha nunca es
  `publishedAt`.
- **Lo que no se inventa.** La tarjeta no tiene titular: el título dice sólo lo que ella dice
  ("Apartamento de 3 dormitorios en alquiler en La Blanqueada", "Monoambiente en alquiler en Barra
  Carrasco"). El número de puerta, sólo si la línea es una calle y una puerta de 3 a 5 dígitos
  ("CALLE 77" es una calle de Solymar, no la puerta 77): 5 de 99. "COSTA DE ORO" es un tramo de costa
  y el barrio nombra el balneario; "CD. DE LA COSTA", "LA PAZ" y "PIRIÁPOLIS" son localidades
  (`locality`). El vendedor es siempre una inmobiliaria: es una red de inmobiliarias. Un pin que
  comparten tres avisos es un pin por defecto y no se publica.
- **Completitud.** `complete: true` sólo si las siete categorías contestaron y cada una trajo tantas
  tarjetas como su total; entonces un aviso que dejó de verse —o que cruzó los 180 días— caduca. Si
  con 20 tarjetas o más se descarta todo, cambió la página: la fuente queda caída y se conserva lo
  anterior.
- **Sólo la corrida completa.** La horaria no pide nada ("sólo en la corrida completa"), como
  TikTok: estos avisos se mueven en semanas. `RENTALS_AU_ENABLED=0` la apaga sin desplegar.
- **Lectura en vivo, 9/10/2026** (sin escribir en la base): 364 s, 7 búsquedas, 191 avisos,
  **99 publicables** (73 sin actualizar hace más de 180 días, 19 reservados), 99 fichas leídas,
  `complete: true`. Canelones 54, Montevideo 34, Maldonado 11; 29 apartamentos, 53 casas, 17
  comerciales y terrenos; 30 con pin. De 40 sorteados el mismo día, 26 no estaban en el índice.

## Plazo (anual o invernal), con o sin muebles, y los que buscan — 9 de octubre de 2026

Un lector en r/uruguay: "vi gente que se ofrece para alquilar y aparece como alquiler" y "estaría
bueno separar por anuales, temporada, invernales, con y sin mueble". Medido ese día sobre las
63.193 viviendas vistas en diez días:

- **Los que buscan.** 12 avisos publicados eran de alguien BUSCANDO: "Busco Casa", "YO BUSCO UN
  MONOAMBIENTE", "Necesito urgente apartamento", "Hola buenas noches estoy buscando alquiler", una
  inmobiliaria que "busca casa con depósito". La regla vieja sólo frenaba "busco… alquil".
  `isWantedAdvert` (`classes/rentals/normalize.ts`): el verbo de búsqueda abriendo el título (después
  de un saludo) o, más adentro, en un título que no ofrece nada; "para quienes buscan" es el aviso de
  un dueño, "busco inquilino" y "necesito alquilar mi casa" también, y "se busca traspaso" ofrece el
  contrato. Lo guardado sale solo: `dropRejectedStoredRentals` relee los títulos en cada corrida.
- **Invernal se publica, temporada no.** Hasta ese día se descartaban las dos. El contrato invernal
  (marzo a diciembre en la costa) cobra un MES, así que entra marcado: `rentalPeriodEvidence` separa
  `stay` (por noche, quincena o temporada de verano: nunca se publica, su precio no es mensual) de
  `winter`; "temporada invernal" es invierno. `shortTerm` sigue incluyendo el invierno, así que
  comparativas, oportunidades, cohortes por zona y el salario mínimo siguen midiendo sólo alquileres
  de todo el año (y `rentalAdapter.ts` de oportunidades saca además el invierno solo).
- **Muebles, de las palabras del aviso.** `furnished` era sólo la facility de InfoCasas (2.156); los
  títulos decían "amueblado" en 2.551 más, las descripciones en 2.152 y "sin muebles" en 492.
  `furnishedFromText` (`classes/rentals/textFacts.ts`): manda el título, la descripción habla si el
  título calla, y un aviso que se contradice o ofrece las dos ("con o sin amoblar") no dice nada.
  "Cocina con muebles aéreos y bajo mesada" es una cocina, no un amueblado. Ahora `furnished` puede
  ser `false`; la facility de InfoCasas viaja aparte (`furnishedPortal`) para que releer el texto sea
  idempotente.
- **Dónde se aplica.** En cada aviso al leerlo (`applyRentalTextFacts` en `sources/index.ts`, igual
  para todos los portales) y sobre lo guardado en la corrida completa (`refreshStoredRentalTextFacts`,
  recorre las descripciones con cursor). Para aplicar una regla nueva sin esperar la completa:
  `node dist/sync_rentals.js --reapply-text`.
- **La página.** En "Qué buscás", siempre a la vista: **Plazo** (`plazo=anual|invernal`; "anual"
  incluye los avisos que no aclaran, que son el alquiler común) y **Muebles** (`furnished=1` o
  `sinMuebles=1`: sólo los avisos que lo DICEN). El checkbox "Amueblado" estaba dentro de "Más
  filtros" y el lector no lo encontró. La tarjeta muestra "Sin muebles" e "Invernal", la ficha suma
  la fila "Plazo", y las alertas aceptan los dos criterios.
- **Y en el resto (mismo día, MCP 0.3.1).** `search_rentals` acepta `furnished: true|false` (con o sin
  muebles) y `term: "anual"|"invernal"`, y cada resultado dice "sin muebles" / "invernal (marzo a
  diciembre)"; `get_rental` muestra lo que dice cada aviso; `rank_rentals_for_household` y
  `/alquiler-ideal-uruguay` piden "sin muebles" (`unfurnished` en `/api/rentals/fit`); las
  instrucciones del asistente y la skill avisan que la temporada de verano no está. En la página:
  atajo "Amueblados" sobre los resultados, y Muebles/Plazo en la comparación de guardadas.

## Precios que parecen por noche — 8 de octubre de 2026

Viviendas en dólares a US$ 195–400 en Punta del Este y José Ignacio. Leídas las descripciones, son
**tarifas por noche de temporada** publicadas en la categoría de alquiler mensual: "Costos por día
para 4 personas: DICIEMBRE U$S 270, ENERO U$S 310, FEBRERO U$S 240", "Disponible del 20 al 25 de
Enero", "Capacidad total: hasta 13 personas… ideal para vacaciones". El texto no sirve de regla: 37
de los 66 avisos baratos no tienen descripción (Mercado Libre), y "capacidad para 6 personas" o
"temporada" también están en alquileres reales de US$ 1.500.

**Regla (`rentStayPriceSuspect` en `classes/rentals/currency.ts`):** un precio EN DÓLARES de una vivienda
que, pasado a pesos, queda por debajo de la mitad del p10 de su zona (misma cohorte que la moneda
deducida), salvo que el propio aviso ofrezca una estadía larga ("alquiler anual", "mensual", "invernal",
"por mes", "todo el año"; "gastos anuales" no cuenta). Sólo dólares: en pesos la misma prueba marcaba
76 alquileres reales baratos de Maldonado ciudad y Carrasco Norte, todos falsos. Medido en seco: 59
avisos, todos de la costa salvo uno de Carmelo.

**Es una MARCA, no una baja**: un alquiler de invierno barato en Punta del Este es real. La tarjeta
dice "¿Precio por noche?" (con la explicación al pasar el mouse), la ficha lo explica, el filtro
`sinNoche=1` ("Ocultar posibles precios por noche", en "Total mensual y gastos comunes") los saca para
quien ordena por precio, y oportunidades inmobiliarias los deja afuera (una tarifa por noche sería la
"mejor oportunidad" del barrio). Cada corrida la pone en lo que lee y la recalcula sobre lo guardado
(`refreshStoredRentalStayFlags`), poniéndola y sacándola: el mercado de la zona se mueve. El MCP la
muestra con "⚠ ¿precio por noche?" y acepta `hidePerNightPrices`.

## Dormitorios, baños y metros de Facebook, de su descripción — 8 de octubre de 2026

La cosecha de Facebook ya lee dormitorios, baños y superficie del título y de la descripción que
dejó `currency-rentals-detail` (`toRawRental` → `parseAttributes`), pero **sólo cuando vuelve a ver el
aviso**. El job de detalle completaba descripción, barrio, departamento y coordenada, no esos tres:
de 4.964 avisos leídos, 761 propiedades tenían 936 campos que su descripción declara y seguían
vacíos (438 superficies, 266 dormitorios, 232 baños). Donde la propiedad ya tenía el dato, la
descripción coincidía en el 97 % (dormitorios), 98 % (baños) y 99,7 % (superficie).

- `facebookDetailUpdate` completa ahora esos tres campos VACÍOS (y la `identity` del aviso) con la
  misma regla que la cosecha: `parseAttributes([título, descripción])`.
- `node dist/sync_rentals_detail.js --reapply` vuelve a pasar todas las fichas guardadas por esa
  escritura sin abrir Facebook (compare-and-set, sólo campos vacíos). Se corrió una vez al desplegar.

## Casasweb en el mapa — 8 de octubre de 2026

La tarjeta de Casasweb no trae dirección ni coordenada: sus 2.696 propiedades vigentes tenían 0 % de
coordenadas. La ficha propia dibuja un mapa Leaflet con un marcador rotulado con la referencia del
aviso (`L.marker([lat, lng], …).bindTooltip('CW222638', …)`). `currency-rentals-casasweb-detail`
(`sync_rentals_casasweb_detail.ts`, `classes/rentals/casaswebDetail.ts`) lo lee: 80 fichas por hora a
los :25, sólo propiedades sin coordenada, primero viviendas de Montevideo, cada aviso una vez por mes.

- **Medido antes de creerle.** Sin dirección no hay contra qué geocodificar, así que se midió el
  barrio: en 60 fichas de Montevideo, 59 con marcador y 59 puntos distintos (no es el centroide del
  barrio), y el barrio que declara el aviso coincide con el mayoritario de sus 15 vecinos con
  coordenada de El País/InfoCasas en el **83 %**; esas mismas fuentes, contra sí mismas, dan 79 %. Los
  desacuerdos son nombres ("Puerto del Buceo" contra "Puerto Buceo") o bordes.
- **Identidad.** `parseCasaswebPin` exige que el `<title>` nombre la referencia del aviso (si no, no
  concluye nada y no guarda) y descarta un marcador rotulado con otra referencia.
- **Un aviso dado de baja no es una falla (10/10/2026).** Casasweb contesta un aviso borrado con un
  200 y su propia página de búsqueda del mismo tipo y zona ("Apartamentos en alquiler en Carrasco,
  Montevideo | Casasweb"), nunca con un 404. El job lo contaba como falla y no guardaba nada; como la
  tarjeta sigue siendo objetivo mientras el directorio la conserva (10 días desde que se vio), los
  mismos avisos muertos encabezaban la cola cada hora y sus cinco "fallas seguidas" cortaban la
  corrida: **desde el 9/10 a las 10:25 cada corrida leyó cero fichas** (los 8 primeros de la cola,
  medidos, eran avisos borrados). Ahora `casaswebAdvertGone` lo reconoce (el título termina en
  "| Casasweb" y no nombra la referencia; un desafío o un error de otro sitio no cumple eso y sigue
  siendo una falla), el job guarda `gone` con la fecha (`markCasaswebGone`) y `casaswebDetailTargets`
  no lo vuelve a pedir en 7 días (`CASASWEB_DETAIL_GONE_DAYS`). Una lectura entera posterior borra la
  marca. La fila guardada antes conserva sus datos: la cosecha sólo los reaplica a una tarjeta que
  todavía ve. La primera corrida con el arreglo (10/10, 02:25 UTC) leyó 49 fichas con 791 fotos y
  marcó 27 avisos borrados; otros 4 contestaron **404** en vez de la página de búsqueda y, contados
  como falla, iban a volver a encabezar la cola: desde entonces un 404 o un 410 también es "dado de
  baja" (`casaswebAnswerGone`). Un 403, un 429, un 5xx o un tiempo agotado siguen siendo fallas.
- **Compartido con ML.** Guarda en `rentalcasaswebdetails`; la escritura inmediata y la reaplicación
  en la cosecha (`applyDetailPins`, `classes/rentals/detailPins.ts`) son las mismas que las de
  Mercado Libre: sólo una coordenada vacía, después del dedupe. Si una propiedad tiene avisos de los
  dos portales, gana el pin de ML.
- **La `identity` del aviso también lleva el punto** (`placeProperty`). "La vida cerca de esta
  vivienda" sólo mide desde un punto que publicó un aviso de la propiedad (`rentalNearbyOrigin`), y
  las primeras 120 propiedades de ML ubicadas el 8/10 salían en el mapa pero decían "este aviso no
  publica una ubicación". Las coordenadas no prueban identidad en el dedupe: no cambia ninguna unión.
- Prueba en seco el 2026-10-08: 25 de 25 fichas con marcador.
- **Gastos comunes, baños y dormitorios de la misma ficha.** La lista de datos de la ficha publica
  `<li><b>Gastos Comunes : </b>$6.000</li>` y `<li title='Baños'>…<b>1</b> baño</li>`, que la tarjeta
  no trae: Casasweb tenía 1 % de propiedades con gastos comunes y 10 % con baños. El job los guarda
  en la misma lectura (`readCasaswebDetail`), completa sólo campos vacíos (los gastos comunes, con la
  misma plausibilidad que ML: ≥ $ 200 y no más que el alquiler; un "$0" no es "sin gastos comunes")
  y la cosecha los reaplica al aviso crudo (`applyCasaswebDetails`): ninguna propiedad de Casasweb
  estaba unida a otro portal, así que no mueve la deduplicación. Desde entonces el job lee TODAS las
  fichas, no sólo las sin coordenada, y las filas viejas sin estos campos se releen una vez. En seco:
  30 fichas, 25 con gastos comunes y 29 con baños.

## Monoambientes de Mercado Libre — 8 de octubre de 2026

La tira de atributos de la tarjeta de ML imprime "2 dormitorios" pero omite "0 dormitorios": los
monoambientes llegaban sin dormitorios y el filtro "Monoambiente" (`bedrooms=0`) no encontraba
ninguno. Medido el 2026-10-08: ML tenía **cero** propiedades con 0 dormitorios, y de las 2.271
viviendas de ML sin dormitorios, 1.740 decían "monoambiente" en el título. `toRawRental`
(`sources/mercadolibre.ts`, `studioFromTitle`) pone el 0 sólo si la tira no dijo nada, la propiedad
es apartamento o casa y el título dice "monoambiente" sin contar dormitorios ("monoambientes y
apartamentos de 1 dormitorio" son dos unidades). Va en el aviso crudo, antes del dedupe, porque ese
día ningún grupo multi-portal tenía un aviso de ML así: no separa ninguno.

## Mercado Libre en el mapa — 8 de octubre de 2026

Medido el 2026-10-08 sobre las propiedades vistas en los últimos 10 días: Mercado Libre, la fuente
más grande (28.899), tenía **0 %** de coordenadas (InfoCasas 50 %, El País 100 %, Facebook 13 %).
Sin punto, el mapa, "más cerca de", el radio alrededor de una sede, los servicios cercanos y la zona
oficial por coordenada no las veían. La tarjeta de búsqueda no trae ubicación; la ficha sí.

- **Qué se lee.** A nuestra UA (la del bot, sin disfrazar) ML le sirve la ficha **sin** el mapa
  interactivo, pero con su imagen estática: `<img data-testid="static-map" src="…staticmap?…&center=LAT%2CLNG">`.
  A un navegador le agrega `map_info.location`, con el mismo punto. `parseMlRentalPin` lee la imagen
  y, si no está, `map_info`. El `"APPROXIMATE"` que aparece en la página es `geo_information`, el
  centroide de Uruguay en TODAS las fichas, no el aviso.
- **Por qué se le cree.** El pin de Marketplace resultó ser una grilla de ~1 km
  (ver Facebook más abajo), así que antes de publicar éste se midió: contra 38
  direcciones con número geocodificadas por Google (ROOFTOP o interpolada), **mediana 0 m, p75 27 m,
  p90 161 m**; los lejanos son números que el vendedor redondea ("Andes 1200"). 40 avisos SIN
  dirección dieron 39 pines distintos: no cae al centroide del barrio. Dos errores de 1,4 y 14 km
  fueron de Google (resultado `APPROXIMATE`), no de ML.
- **Guardas.** Dentro de Uruguay (al sur de -34,3 nada al oeste de Colonia: Buenos Aires cae dentro
  del rectángulo), nunca el centroide del país, y un aviso de Montevideo con el pin dentro de
  Montevideo. La zona oficial por coordenada ya ignora un punto compartido por varias propiedades
  (`classes/propertyzones/assign.ts`), que es lo que pasa con varias unidades de un mismo edificio.
- **Dónde se escribe.** `currency-rentals-ml-detail` lo guarda en `rentalmldetails` (`latitude`/
  `longitude`) en la misma lectura que los gastos comunes y completa la coordenada de la propiedad
  sólo si está VACÍA: un punto de InfoCasas o El País nunca se mueve. Las filas leídas antes no
  tienen el campo y vuelven a leerse una vez. La cosecha lo reaplica (`applyDetailPins`, `detailPins.ts`) **después de la
  deduplicación** y no en el aviso crudo: en el aviso sumaría completitud y cambiaría cuál es el
  canónico de un grupo multi-portal. Con varios avisos de ML en una propiedad decide el de menor id.
- Prueba en seco el 2026-10-08 con la UA del bot: 20 de 20 fichas con pin. A 240 fichas por hora (desde el mismo 8/10), las
  ~29.000 de ML se cubren en unos 5 días.

## Gastos comunes de Mercado Libre — 8 de octubre de 2026

Los ~30.000 avisos de Mercado Libre (la mitad del directorio) no tenían gastos comunes: la tarjeta
de búsqueda no los publica, así que "Menor total mensual" y los topes de total y de gastos comunes los
dejaban afuera a todos. La ficha propia sí los publica, en la tabla de especificaciones ("Gastos
comunes | 19.500 UYU"). `currency-rentals-ml-detail` (`sync_rentals_ml_detail.ts`,
`classes/rentals/mlDetail.ts`) lee 240 fichas por hora (120 hasta el 8/10: tardaban ~4 min sin fallas), primero las viviendas de Montevideo, y cada
aviso una vez por mes.

- **Un cero no cuenta.** En una muestra de 20 fichas, 16 tenían la fila y 5 de ellas decían "0 UYU",
  que es lo que el formulario de ML guarda cuando nadie escribe un número. Como en ventas, un cero no
  es "sin gastos comunes".
- **Plausibilidad**: se descarta un monto menor a $ 200 o mayor que el alquiler (un cero de más, la
  cifra anual).
- Escribe `rentalmldetails` (privada) y completa sólo el `commonExpenses` vacío del mismo aviso. La
  cosecha lo reaplica, porque cada hora vuelve a llegar la tarjeta sin el dato.
- Prueba en seco el 2026-10-08 sobre 15 fichas de viviendas de Montevideo: 12 con gastos comunes,
  3 sin dato, 0 descartadas.
- **Dormitorios de la misma tabla.** La tira de atributos de la tarjeta a veces no trae los
  dormitorios: 531 viviendas de ML no los tenían sin ser monoambientes, y 10 de 12 fichas de esas
  los declaraban en la fila "Dormitorios". Donde la tarjeta sí los traía, la ficha coincidió en 30 de
  30. `parseMlRentalBedrooms` (0 a 10, un número solo) los guarda en la misma lectura, se completan
  sólo en viviendas con el campo vacío y `applyMlDetails` los reaplica en la cosecha (un solo grupo
  multi-portal con ML ese día). La "Superficie total" de la ficha NO se usa: es a menudo "1 m²" (el
  formulario) o el terreno de una casa, y el directorio publica superficie construida.

## Bajó de precio (`bajo=1`) — 8 de octubre de 2026

Cada cosecha ya escribía un punto de precio por aviso en `marketpricelogs`
(`classes/pricehistory/marketLog.ts`); el directorio no lo usaba. Medido el 2026-10-08: 2.469 avisos
cuyo último cambio en 14 días fue una baja, contra 415 subas. Ahora, después de registrar el punto,
`refreshRentalPriceDrops` (`classes/rentals/priceDrops.ts`) escribe en la propiedad `priceDrop`
`{ listingId, from, to, currency, at, pct }`: la mayor baja de los últimos 30 días entre sus avisos,
leída con la misma normalización que `/cambios-de-precio-uruguay` (`seriesFromMarketLog`: sólo la
cola en la moneda actual, y un salto de ×5 no es un cambio de precio). Tres condiciones más: el aviso
todavía pide el precio bajado, en la misma moneda (si se movió otra vez no es el precio que muestra
la tarjeta); la baja es de al menos 1 % (la tarjeta redondea y diría "Bajó 0 %") y de no más de la mitad (en la
prueba sobre las 62.283 propiedades vivas, las tres por encima eran errores de carga: "$ 16.080 →
$ 3.800" en Carrasco); y sólo se escribe lo
que cambió. Como `officialZone`, la escribe sólo ese paso y el store nunca la borra.

El filtro va por la fecha de la baja (`priceDrop.at` dentro de la ventana), así que una propiedad que
la última horaria no tocó deja de contar sola. El pipeline público la saca si el aviso que bajó no está
entre los que se muestran: ocultar un portal no deja "más barata" a una vivienda por ese portal. La
tarjeta lo dice en verde, como la diferencia entre portales: "Bajó 10 %: antes $ 30.000, desde el
03/10". Las alertas guardadas la rechazan: mandan avisos nuevos, no cambios de precio.

## Publicadas en los últimos N días (`dias=`) — 8 de octubre de 2026

`dias=1|3|7|14|30` (la URL acepta 1–90) filtra por `freshAt`, que es lo mismo que ordena "más
recientes": la fecha de publicación que da el portal o, si no la da, el día que vimos el aviso por
primera vez. `1` es "desde ayer": días enteros UTC, como los guarda el job, así que un aviso visto
anoche sigue siendo nuevo a la mañana. Medido el 2026-10-08 sobre 60.895 propiedades vigentes:
4.688 de los últimos 3 días y 10.910 de la última semana. Usa el índice `freshAt + key`, y el
pipeline público lo vuelve a aplicar después de recalcular `freshAt` con los avisos que conserva,
así que ocultar un portal no deja "nueva" a una vivienda sólo por ese portal. Las alertas guardadas
lo ignoran: ya mandan sólo avisos nuevos.

## Pesos que son dólares, temporada y cosas que no son inmuebles — 8 de octubre de 2026

Pedido: "hay alquileres en dólares que figuran en pesos en Facebook Marketplace y otros sitios"
(una vivienda en Carrasco a $ 2.500). Medido sobre los avisos públicos del 7/10: los precios
"irrisorios" en pesos eran casi todos de Facebook con tipo "otro" (piso de $ 2.000) y mezclaban
tres cosas distintas, que se arreglan por separado.

**1. Moneda deducida (`classes/rentals/currency.ts`, en `sync_rentals.ts` antes de unificar).** Un
umbral fijo no sirve en ninguna dirección: en Carmelo una casa se alquila de verdad a $ 6.500 (p10
de la zona $ 10.338), y el departamento no es un mercado (Maldonado mezcla Punta del Este, en
dólares, con Maldonado ciudad, en pesos: "Apartamento Centro Maldonado Alquiler Anual" a $ 15.000
es real). Se lee contra el mercado publicado de la misma zona —departamento, barrio y dormitorios,
la cohorte más específica con 8 viviendas o más— y las dos lecturas tienen que coincidir: en pesos,
menos de la mitad del p10; en dólares, entre la mitad del p10 y 1,5× el p90. Debajo de $ 5.000
decide cualquier cohorte; de $ 5.000 a $ 12.000 el departamento solo no alcanza, pero sí el barrio o
las viviendas del departamento con los mismos dormitorios ("4 habitaciones 2 baños - Casa" a $ 5.500
no es un precio en pesos en ningún lugar de Maldonado, cuyas casas de 3+ dormitorios arrancan en
$ 74.430), y en ese caso la lectura en dólares tiene que caer dentro de ese mercado (hasta su p90):
"1 habitación 2 baños Departamento" a US$ 5.400 queda como se publicó; desde $ 12.000 no se toca. Si
ninguna lectura es plausible ("Alquiler zona Centro 1 dormitorio" a $ 4.000) queda como se
publicó. Habitaciones y residencias nunca entran (una cama sí cuesta $ 7.000). Medido: 40
correcciones —Punta del Este, Maldonado anual, Carrasco, La Tahona, La Barra—, ninguna en el
interior. La oferta queda marcada `currencyInferred`, la tarjeta y la ficha lo dicen, y
oportunidades inmobiliarias la deja afuera (una comparación sobre nuestra corrección sólo mediría la
corrección).

**2. Temporada (`eligibility.ts`, espejo en el app).** "Por días" en plural, "la noche", "segunda
quincena de enero", "alquiler de verano", "alquiler enero" pasaban como alquiler mensual; Mercado
Libre e InfoCasas publicaban decenas de "Alquiler de verano" en Punta del Este a US$ 1.100–5.000 por
la temporada. Salen, salvo que el título ofrezca también una estadía larga ("6 meses o más", anual).

**3. No inmuebles (`looksLikeRentalAdvert`).** Castillos inflables, máquinas de depilación, food
truck, volquetas, salones "para cumpleaños": salen si el título no nombra un inmueble ("Oficinas con
sala de reuniones" y "Complejo de 3 edificios con salón de fiestas" se quedan). Las tres reglas
juntas sacan 108 avisos; leídos a mano, ninguno era una vivienda mensual.

**Y las residencias, en el tipo de origen.** Un título que ABRE con una residencia ("Residencia
Estudiantil En El Centro", "Hogar - Residencia Estudiantil") es `habitacion` aunque Mercado Libre
diga casa: eran casas de 8 a 15 dormitorios a $ 8.200–9.500 dentro de la mediana de las casas y de
sus oportunidades. Más adentro del título describe un uso ("Casa de 5 dormitorios | Cowork |
Residencia Estudiantil", $ 60.000) y no cambia nada. 24 de 24 correctas.

**Y lo ya guardado, en cada corrida (también la horaria).** Una corrida sólo reescribe los avisos que
sus portales le volvieron a mostrar, y el navegador de Facebook muestra una franja: la completa del
8/10 leyó 2.155 de los 7.025 avisos vigentes, así que "Carrasco 2 dormitorios" a $ 2.500 seguía en
pesos y la primera corrida con la regla corrigió sólo 5. Ahora, después de guardar,
`correctStoredRentalCurrencies` relee contra el mismo mercado las ofertas guardadas en pesos debajo
de $ 12.000 (41 propiedades el 8/10, todas costa este y Carrasco), y `dropRejectedStoredRentals`
saca las que el filtro de avisos de hoy rechaza (118 filas de un solo aviso: temporada, eventos,
inflables) en vez de dejarlas públicas hasta que venzan. Las dos son lecturas del propio aviso, no
de su ausencia, e idempotentes.

## Excluir: habitaciones y residencias, barrios, tipos, portales y palabras — 7 de octubre de 2026

Pedido: separar las habitaciones de residencias ("Residencia Amoblada En Belvedere") del resto,
poder excluir tipos y barrios, y otros atributos que valga la pena excluir. Todo vive en
`app/utils/rentals.ts` (`normalizeRentalQuery` → `buildRentalFilter`), así que la lista, el mapa,
las alertas guardadas y las búsquedas guardadas lo entienden igual.

| URL | Qué hace | Nivel |
|---|---|---|
| `residencias=ocultar\|solo` | habitaciones y residencias (`app/utils/rentalSharedLiving.ts`) | propiedad |
| `sinTipos=habitacion,local` | se resta de `types`; sin `types`, `$nin` | propiedad |
| `sinBarrios=Centro,Cordón` | `$nin` con la collation (acentos plegados); el facet de barrios no lo aplica, para poder volver a elegirlo | propiedad |
| `sinPortales=facebook` | se ignoran los AVISOS de ese portal; la vivienda queda si otro portal la publica | aviso |
| `sinPalabras=temporario,pension` | el título no puede contener la palabra donde empieza una palabra; sin acentos ni mayúsculas | propiedad |

**Habitaciones y residencias no es el tipo del portal.** Una residencia estudiantil de 15 cuartos se
publica como "casa" a $ 9.350 (el precio de una cama). La regla: el tipo `habitacion` entra siempre;
casa, apartamento y "otro" entran por el título, con dos listas — frases que sólo usa quien alquila
camas ("residencia estudiantil", "habitaciones individuales", "apartamento compartido", hasta
$ 30.000) y la palabra sola ("residencia", "pensión", "hostel", hasta $ 15.000), porque la mitad de
los 290 títulos con "residencia" eran casas de lujo. Medido sobre las 62.181 propiedades públicas:
`solo` 1.477 + `ocultar` 60.704 = 62.181; 53 entran por el título y 52 de ellas, leídas a mano, son
camas o cuartos (la otra es un precio mal leído). Misma regla en JS y en Mongo; 0 diferencias.

**El tipo `habitacion` estaba contaminado y se corrigió en el backend** (`inferPropertyType` en
`classes/rentals/normalize.ts`). Dos tercios de las 1.424 "habitaciones" públicas eran viviendas
enteras: Facebook titula solo "2 habitaciones 1 baño Casa" cuando el vendedor no escribe nada (624
filas, sólo 24 "Solo habitación"), y "Apartamento 1 dormitorio en Cordón" caía por "dormitorio en".
Ahora un CONTEO de cuartos describe una vivienda, el resumen de Facebook se lee por su último campo,
y un cuarto sólo es habitación si encabeza el título o si la vivienda se declara compartida
("cochera compartida" no cuenta). Sobre los 6.623 avisos de Facebook: 909 de 1.236 "habitaciones"
pasan a apartamento (589), casa (277) u "otro" (43); 7 entran a habitación ("Alquilo cuartos",
"Alquiler compartido") y ninguna vivienda pierde su tipo. Se aplica al volver a leer cada aviso:
la corrida completa diaria los relee y los que no vuelven a aparecer vencen a los 10 días.

## Instagram y Facebook Reels — 24 de setiembre de 2026

Séptima y octava fuente, pedidas junto con TikTok ("TikTok, Instagram reels, Facebook reels,
etc."). Lo que no depende de la red salió de `sources/tiktok/` a **`classes/rentals/sources/social/`**:
`caption.ts` (el parser de leyendas, sin cambios), `post.ts` (`SocialPost`: red, id, URL propia,
leyenda, fecha, autor, portada), `process.ts` (ventana, leyenda → hechos, esquina geocodificada una
vez por post, fila de memoria), `store.ts` (memoria por colección y reclamos), `copies.ts` (la
guarda de copias), `chrome.ts` (el Chrome headless) e `index.ts` (`harvestSocial`). Cada red tiene
su adaptador: `sources/tiktok/`, `social/instagram/`, `social/facebookreels/`. `harvestSocial` las
corre **en secuencia** (un Chrome a la vez en el VPS), aísla la que falla y devuelve un resultado por
red. Diseño completo en `docs/superpowers/specs/2026-09-24-rentals-social-design.md`.

**Lo medido antes de escribir código (desde esta máquina y desde el VPS):**

| red | descubrimiento sin sesión | de dónde sale la leyenda | medido |
|---|---|---|---|
| Instagram | **sólo cuentas**: `/explore/tags/…` redirige a login y `/api/v1/users/web_profile_info` da 429 hasta desde una IP residencial | la página del post, en un Chrome: el JSON embebido trae el nodo del post (`code`, `caption.text`, `taken_at`, `user`, `product_type`, `image_versions2`) **y los de otros posts de la cuenta**, así que se toma el nodo cuyo `code` es el pedido | 12 de 12 posts de una cuenta leídos desde la IP del VPS, ~6 s cada uno; por el proxy, error de red |
| Facebook Reels | la **búsqueda de videos** (`/watch/search/?q=…`) y `/hashtag/…`, detrás del cartel de login | la página misma: cada resultado trae su `Story` entero (`post_id`, `message.text`, `actors[0]`, `videoId`, `publish_time`, miniatura, `/reel/<id>/`) | 8 páginas en 80 s: 24 historias, 23 reels, 6 de los últimos 45 días, 4 con precio; aparecen avisos de República Dominicana y Colombia |
| YouTube | búsqueda y `/hashtag/…` con `yt-dlp` | una lectura por video | 49 videos: 3 de los últimos 45 días y **ninguno con precio**; los de inmobiliarias tienen 1–4 años. **No se construyó** |

Threads y X exigen sesión para buscar; Kwai no tiene presencia medible acá. La sesión del Chrome del
perfil de Facebook (`facebook_profile_browser`) está en error desde el 24/9 07:31 UTC
(`FB_PROFILE_BROWSER_MONITOR_INVALID_RESPONSE`): **ninguna de estas fuentes la usa**, cada una lanza
un Chrome headless propio y sin sesión. `robots.txt` de facebook.com e instagram.com dice
`User-agent: *` / `Disallow: /`; se leen páginas públicas porque lo pidió el dueño del sitio, como
TikTok, con un interruptor por red.

**La guarda de copias.** La misma inmobiliaria publica la misma vivienda en las tres redes, y en
Instagram varias veces: en la primera corrida real, "Marco Bruto y Rivera, 1 dormitorio, $26.000"
apareció **siete veces** (tres carruseles y tres reels de Instagram, con redacciones distintas, y un
video de TikTok). El directorio no puede unirlas (`dedupe.ts` exige dirección exacta), así que
`copies.ts` publica una y cuenta el resto en la nota de cada red. Dos claves dicen "misma vivienda":
los **hechos** (la primera esquina/dirección del texto con las calles ordenadas y sin prefijos —
"La Paz y Gaboto" = "Gaboto y La Paz", "Av. Italia" = "Italia" —, moneda, precio y dormitorios; si
falta uno de los cuatro, no hay clave) y el **gemelo de texto** (hash de la leyenda normalizada, en
cualquier red y bajo cualquier cuenta: la inmobiliaria pega la MISMA leyenda en TikTok e Instagram). Los avisos que comparten una clave se agrupan (unión de conjuntos: un carrusel gemelo
de un reel que comparte esquina con un video de TikTok es una sola vivienda). Y la elección es
**estable**: el primer aviso que publicó una clave la reclama en `rentalsocialclaims` **exactamente
mientras el directorio lo muestra**: 10 días desde la última vez que se lo vio (`SOCIAL_CLAIM_DAYS`,
igual a `RENTAL_STALE_DAYS` de `app/utils/rentals.ts`, y un test los ata), o 4 si su red leyó todo hoy
(`RENTALS_STALE_OFFER_DAYS`: una red `complete` caduca antes lo que dejó de ver). Si se lo ve hoy,
gana; si no se lo ve hoy, **ninguna copia lo reemplaza** mientras el reclamo viva; sin reclamo, gana
TikTok, después Instagram, después Facebook Reels, y dentro de la red el más viejo. Un dueño que se
ve hoy con **otra** leyenda (le cambiaron el precio: otra clave de hechos) sigue reclamando sus claves
viejas, porque su aviso sigue en el sitio. Sin la estabilidad, la copia publicada podría saltar de red
entre corridas y, como ninguna de estas fuentes es `complete`, la vieja no caducaría: la vivienda
aparecería dos veces. Con una ventana más larga que la del directorio (la revisión final encontró la
de poda, 21 días) la vivienda desaparecía de los días 11 al 21: el directorio ya ocultaba al dueño y
el reclamo todavía ocultaba a la copia. El precio de la regla: dos viviendas distintas en la misma
esquina, con el mismo precio y los mismos dormitorios, se tomarían por una; se oculta una, nunca se
publica un dato equivocado. Y si la guarda falla (un reclamo guardado ilegible), se publica sin ella:
una copia de más es menos daño que tumbar la sincronización de todos los portales.

**Instagram.** Sin descubrimiento, se leen **cuentas**: las semillas (`RENTALS_INSTAGRAM_ACCOUNTS`,
por defecto `inmobiliariaalquilar`) y, como **candidatas**, los handles del registro de TikTok. Un
handle de TikTok no es una cuenta de Instagram — `habitarte.inmobiliaria` es una inmobiliaria
mexicana ahí; `cap.propiedades` y `zamar.inmo` no existen —, así que cada candidata se juzga por lo
que publica: pasa a **`activa`** cuando un aviso suyo pasa el parser (con la evidencia de Uruguay
incluida), a **`descartada`** con tres posts evaluados o tres lecturas y ninguno aceptado (una cuenta
de posts viejos no da nada que juzgar y, sin el tope de lecturas, se leería en cada corrida), y a
**`no existe`** cuando el perfil dice "no está disponible"; esas dos se vuelven a mirar a los 30 días.
Una semilla o una cuenta `activa` **nunca** baja por una respuesta así (Instagram contesta lo mismo a
un visitante limitado): conserva su estado y lo dice en la nota. El perfil muestra sus **12 posts más
recientes**; sólo se lee la página de los códigos que la memoria no tiene o que se leyeron hace más de
`RENTALS_INSTAGRAM_REFRESH_DAYS` (3) — la relectura trae la portada nueva (las URL firmadas vencen) y
el "ALQUILADO" que la inmobiliaria edita en la leyenda —, y los demás se reconstruyen de
`rentalinstagramposts`, **los de fuera de la ventana incluidos**, así que una corrida en régimen lee
pocos posts.
Carruseles y reels cuentan igual (los dos son el mismo aviso) y la guarda deja uno.
`complete: false` siempre: doce posts no son el catálogo.

**Facebook Reels.** Doce búsquedas de video (`RENTALS_FBREELS_QUERIES`) y dos hashtags
(`RENTALS_FBREELS_TAGS`); de cada página, las historias **con video** (las fotos que mezclan las
páginas de hashtag no son reels). Unas cinco historias por página: el resto de la lista se carga al
hacer scroll, cosa que un visitante sin sesión no recibe. La búsqueda repite historias, y la
repetición puede traer sólo la primera línea y sin portada: gana la copia de leyenda más larga,
aparezca antes o después, y la portada que falta se toma de la otra. `complete: false` siempre.

**Lo que corrigió la revisión final** (además de la ventana de reclamos, arriba):

- **El título no lleva teléfono.** La primera línea de una leyenda suele terminar en el WhatsApp
  ("ALQUILER POCITOS … $25.000 - WhatsApp 099 …") y el título no se limpia más adelante: pasa por el
  mismo borrado que la descripción y pierde el "WhatsApp" colgado.
- **Un aviso de Buenos Aires no es de Montevideo por nombrar Palermo.** Palermo, Belgrano y Recoleta
  son barrios de las dos orillas, así que el lector de barrios publicaba "Palermo CABA $450.000" como
  vivienda montevideana. "CABA", "Capital Federal", "expensas", "N ambientes", "pesos argentinos",
  "GBA"/"AMBA" rechazan con `aviso de otro país`, salvo que la leyenda escriba algo uruguayo (hashtag,
  teléfono, garantía, "$U", "Montevideo"). "Buenos Aires" solo no cuenta: es una calle de Ciudad Vieja
  y un balneario de Maldonado. Medido sobre las 224 leyendas guardadas: cero avisos publicados
  cambiaron de veredicto.
- **Una esquina que nunca se geocodificó se intenta en la corrida siguiente** (hasta el 29/12/2026 había un tope por corrida).
  Antes, un post guardado nunca se volvía a geocodificar, aunque nunca se hubiera intentado.

**Y lo que encontró la primera corrida en producción** (24/9, 21:07 UTC; TikTok 45 avisos, Instagram
22, Facebook Reels 2, 19 copias ocultadas): el gemelo de texto llevaba la red en la clave, así que
nunca cruzaba redes, y una leyenda sin esquina no tiene clave de hechos. "¡MIRÁ ESTA OPORTUNIDAD EN
EUSKALERRIA! … $21.700", palabra por palabra y de la misma cuenta en TikTok e Instagram, salió en dos
tarjetas; lo mismo una casa de $21.000, y un tercer par tenía la misma leyenda bajo dos cuentas de
una inmobiliaria. La clave de texto ya no lleva red ni cuenta. La clave vieja (red + cuenta + hash)
se sigue emitiendo sólo para que los reclamos guardados con ella conserven su dueño hasta vencer.
Las dos copias que ya estaban publicadas no caducan por ausencia (ninguna red social es `complete`):
desaparecen solas a los 10 días de la última vez que se las vio.

**Segunda iteración (25/9): lo que se perdía, medido sobre lo guardado.** Tres cosas:

- **Las cuentas de TikTok nunca se habían leído.** Las 36 del registro volvían siempre con la lista
  vacía (`reads: 0`), así que todo TikTok salía de los hashtags, donde abundan los avisos de "renta"
  de Estados Unidos. La **inserción del creador** (`GET /embed/@<cuenta>`, `tiktok/embed.ts`)
  contesta por HTTP plano desde la IP del VPS, sin proxy ni Chrome: 36 de 36 cuentas, 265 videos
  de los últimos 45 días, con la leyenda entera en `desc` y la portada. No trae la fecha, pero el id
  la lleva: sus 32 bits altos son el segundo de publicación (coincide con el `createTime` guardado
  por segundos). Muestra los ~10 últimos videos, fijados incluidos, así que una cuenta cuenta como
  leída hasta el fin de la ventana sólo si muestra menos de 10 o al menos 4 son más viejos que la
  ventana (TikTok fija hasta 3). Una cuenta inexistente contesta 400 con `pageName: "error"` y
  queda anotada "no existe en TikTok" sin frenar la cobertura. Chrome queda sólo para los hashtags
  y los videos manuales que desafía el WAF.
- **Alquileres que nunca escriben "alquiler".** "Victor Haedo y Acevedo Diaz … $29.800 … Garantías:
  Aseguradoras … Contrato 2 años" se rechazaba "sin verbo de alquiler". Ahora cuentan como verbo una
  garantía de alquiler con nombre (aseguradora, Porto Seguro, CGN, Contaduría, ANDA) o un plazo de
  contrato en años. "anda" también es verbo ("anda bárbaro"): ANDA vale en mayúsculas o detrás de
  "garantía".
- **Montos sin etiqueta.** "✅ $34.700 … ✅ Cocheras disponibles: $3.500 a $4.000" era "precio
  ambiguo". Si todos los montos sin etiqueta van en una moneda y uno es al menos 4 veces cada uno de
  los demás, ese es el alquiler; lo que acompaña a un alquiler sin etiqueta (cochera, depósito,
  gastos viejos) siempre es mucho menor. Dos montos del mismo orden ("antes $30.000, ahora $27.000")
  o de dos monedas siguen absteniendo, y "$336.000 anual" nunca es el mensual.

- **El tipo que la leyenda no nombra.** Con las cuentas leídas, 45 de 188 avisos aceptados salían
  "otro" ("Alquiler - Cordón Mercedes y Tacuarembó 5 piso al frente … 2 dormitorios") y las
  estadísticas por zona sólo cuentan apartamento y casa. Dormitorios más una señal de edificio (un
  piso, gastos comunes, balcón, ascensor, portería, amenities, barbacoa) es apartamento; "casita" es
  casa; "sin gastos comunes" no cuenta como señal de edificio, y una oficina se nombra sola y queda
  afuera. Quedan "otro" 18 de 188.

Sobre las 347 leyendas guardadas, el parser nuevo cambia 7 veredictos: seis alquileres uruguayos
recuperados y uno de Caracas que sigue rechazado. Ningún aviso nuevo es falso. El presupuesto de
Instagram sube de 12 a 20 minutos: con 32 cuentas, 8 quedaban sin leer.

**Primera corrida real, desde el VPS, 24/9 19:14 UTC** (TikTok con 4 cuentas y 2 hashtags, Instagram
con 8 cuentas, Facebook con 8 páginas; 332 s en total):

| red | avisos aceptados | publicados tras la guarda | nota |
|---|---|---|---|
| TikTok | 23 de 53 videos | 22 | 1 copia |
| Instagram | 24 de 26 posts | 8 | 16 copias: la misma vivienda en carrusel, reel y TikTok; 2 cuentas nuevas `activa` encontradas por handle de TikTok (`alquiler.montevideo`, `alquilermontevideo`), 4 sin perfil |
| Facebook Reels | 1 de 27 reels | 1 | 20 fuera de la ventana de 45 días, 6 rechazados (temporarios, extranjeros) |

Los 10 pares copia/guardado revisados a mano eran, los 10, la misma vivienda.

## TikTok — 23 de setiembre de 2026

Sexta fuente: los alquileres que inmobiliarias y particulares publican como video corto, con
**toda la ficha en la leyenda** (precio, gastos comunes, dormitorios, esquina, barrio,
garantías, teléfono). El pedido llegó con un ejemplo, `https://vt.tiktok.com/ZSbJ6eN9S/` →
`@inmobiliariaalquilar`, video `7688511584326454549`: "🏠 ALQUILER 2 DORMITORIOS … 📍 Gaboto y La
Paz … $22.000 🔹 Gastos comunes $1.850 🔹 Garantías: Aseguradoras 🔹 Cordón / Aguada 📲 099 …".
Código en `classes/rentals/sources/tiktok/` (`caption.ts` parser puro, `post.ts` → `RawRental`,
`page.ts` HTTP plano de un video, `browser.ts` listas por navegador, `store.ts` memoria,
`index.ts` el harvester). Diseño y medición completa en
`docs/superpowers/specs/2026-09-23-rentals-tiktok-design.md`.

**Lo medido antes de escribir una línea:**

- `yt-dlp` lee un video (descripción, autor, fecha) pero **no lista** cuentas ni hashtags: la API
  firmada devuelve vacío y `tiktok:tag` está marcado `_WORKING = False`.
- La página de un video (`/@user/video/<id>`) responde por **HTTP plano** con UA de navegador,
  también desde el VPS: 450 KB con `__UNIVERSAL_DATA_FOR_REHYDRATION__` → `itemStruct` (leyenda,
  autor, `createTime`, cover, hashtags, `locationCreated: "UY"`). No hace falta yt-dlp. **Pero no
  es estable**: la misma tarde (14:20 UTC), la misma URL desde el VPS ya devolvía el desafío del
  WAF (1,4 KB) y por el proxy la página completa (423 KB). Por eso un video manual se intenta
  primero por HTTP plano y, si vuelve sin `itemStruct`, lo lee el navegador (`plan.videos`), que
  ya carga una página de video para calentar cookies y va por el proxy. Y si ni la redirección
  del enlace corto contesta (pasó en el barrido de las 14:15: "0 videos manuales, 1 sin leer" con
  el navegador ya desplegado), el enlace corto va tal cual al navegador, que sigue la
  redirección solo.
- La página de una cuenta (`/@user`) es un desafío del WAF (1,4 KB, "Please wait…"), y la de un
  hashtag (`/tag/<tag>`) trae 400 KB sin videos: la lista la pide el cliente a
  `/api/challenge/item_list/`. Hace falta un navegador.
- Chrome headless local con `--disable-blink-features=AutomationControlled` y UA sin
  `HeadlessChrome`: la cuenta devuelve sus 20 videos en 2 páginas. Sin la bandera: cuerpo vacío.
  El hashtag devuelve vacío en frío y **5 páginas × 30 videos** con las cookies calentadas en una
  página de video antes (25 cuentas distintas en 50 videos).
- **Desde la IP del VPS todo `item_list` vuelve vacío**, con el Chrome 117 del sistema headless y
  también con el Chrome del perfil de Facebook (CDP :9224). Con `--proxy-server=<proxy.txt>` y el
  mismo Chrome 117: lista completa. El bloqueo es por IP, no por navegador. Los Chrome 131/148 de
  puppeteer no arrancan en el VPS (`GLIBC_2.25 not found`).
- `robots.txt`: `User-agent: *` **permite `/tag`** y **prohíbe `/search?`**; `/@user` y
  `/@user/video/<id>` no están listados. La búsqueda no se usa en ningún camino del código.
- **Primera corrida real desde el VPS por el proxy (2026-09-23, 3 cuentas, 1 página de hashtag,
  1 video manual): 15 avisos de 31 videos en 60 s**, el video del ejemplo con precio, GC, 2
  dormitorios, 1 baño, Cordón y la esquina "Gaboto y La Paz" geocodificada y aceptada
  (−34,8974, −56,1820), 7 esquinas ubicadas y 1 descartada por contradecir el barrio nombrado.
  **Pero la lista de una CUENTA (`/api/post/item_list/`) vuelve con cuerpo vacío por este proxy**
  —dos cuentas, con y sin calentar cookies, 40 s de espera; el perfil renderiza su título y la
  lista no llega—, mientras que por el mismo proxy la lista del hashtag trae 30 por página y
  desde una IP residencial local la cuenta devuelve sus 20 videos. Es la IP del proxy, flaggeada
  para ese endpoint y no para el otro. Consecuencia hoy: la cobertura la dan los hashtags (hasta
  5 × 3 páginas × 30 videos por corrida), el registro de cuentas queda con `lista vacía` y
  `complete` es `false` (nada caduca por ausencia; los videos salen por la ventana de 45 días y
  la poda de 21). **Un proxy residencial en `RENTALS_TIKTOK_PROXY` habilita las cuentas** sin
  tocar código.
- El `thumbnail_url` del oEmbed es la misma URL firmada del cover: vence en ~36–48 h. No hay
  miniatura durable, así que la imagen se refresca cada vez que la cuenta se relee.

**Cómo corre.** Sólo la **corrida completa** (04:52 UTC): un Chrome por hora en el VPS es un riesgo
ya pagado y las leyendas no cambian de hora en hora; la horaria devuelve `ok: true, listings: []`,
"sólo en la corrida completa". Orden: (1) videos manuales (`RENTALS_TIKTOK_VIDEOS`, admite
`vt.tiktok.com/…`, HTTP plano, sin navegador); (2) el registro de cuentas (`rentaltiktokaccounts`:
las semilla más toda cuenta que ya publicó un aviso aceptado), nunca leídas primero y después la
más vieja, hasta `RENTALS_TIKTOK_MAX_ACCOUNTS`, cada una por HTTP plano desde su inserción del
creador (desde el 25/9; ver «Segunda iteración» arriba); (3) un Chrome por el proxy: calienta
cookies en una página de video y lee los hashtags, con presupuesto de tiempo y cierre en `finally`; (4) cada video una vez, del más nuevo al más viejo: leyenda → hechos → oferta, con la
esquina geocodificada **una sola vez** por video (`rentaltiktokposts` guarda la respuesta, aceptada
o no, y el motivo de cada rechazo, para medir el parser contra lo real sin volver a pedir nada);
(5) `complete: true` **sólo** si todas las cuentas que ya estaban registradas se leyeron hasta el
fin de la ventana o `hasMore: false` — recién entonces la ausencia de un video (borrado o editado
a "ALQUILADO") es evidencia y la oferta caduca por `RENTALS_STALE_OFFER_DAYS`. Las cuentas
descubiertas en la corrida no cuentan para eso: se leen en la siguiente.

**Ventana de vigencia.** Un video no se baja cuando el apartamento se alquila; a lo sumo la
inmobiliaria edita la leyenda. Por eso `RENTALS_TIKTOK_MAX_AGE_DAYS` (45) desde `createTime`, y
`alquilad[oa]`, `reservad[oa]`, `no disponible`, `traspaso`, `venta` sin `alquil`, `busco` y la
evidencia de temporal (`rentalPeriodEvidence`) rechazan. `‼️DISPONIBLE‼️` no rechaza.

**Reglas del parser (precisión sobre recall), todas contra leyendas reales
(`tests/rentals/fixtures/tiktok-captions.json`):**

- **Precio.** Primero se borran los teléfonos (`099 232 050`, `092345678`, `+598 99 …`, y toda
  tira desnuda de 7+ dígitos): TODAS las leyendas traen uno y `092345678` leído como `\d{4,6}`
  era "92.345", un alquiler verosímil (lo encontró la revisión, no la muestra). Después, montos
  con marca de moneda (`$`, `💲`, `$U`, `U$S`, `US$`, `USD`, `pesos`, `dólares`; `$` solo =
  pesos); un monto sin marca sólo vale con la etiqueta de precio o de gastos comunes PEGADA
  adelante (`PRECIO:42.000`, `Gastos comunes: 1.850`), así "casa de 120 m2 - Precio $38.000" no
  publica 120. **El rol lo decide la etiqueta más cercana ANTES del monto, en una ventana de 34
  caracteres que nunca alcanza más atrás que el monto anterior**: en "Contrato 2 años ✅ Alquiler
  $49.000" manda "Alquiler". Gastos comunes y los rubros ignorados (depósito, seña, comisión,
  cochera, luz, agua, internet, tributos) sólo etiquetan al monto ADYACENTE (`GC: $6.000`,
  `Cochera opcional: $3.500`) y nunca cuando son un atributo de la vivienda ("apartamento con
  cochera $32.000" es el alquiler; "GC bajos ✅ 2 dormitorios $22.000" también). Una etiqueta
  después del monto etiqueta al siguiente, así que "$30.000 GC $4.000" es alquiler 30.000 y GC
  4.000 — salvo que a la etiqueta no la siga ningún monto: "29.900 mensuales 4400 gastos comunes"
  (primer barrido real) es alquiler 29.900 y GC 4.400, porque `mensuales` etiqueta al número de
  ANTES (por eso no es etiqueta "antes") y un `gastos comunes` sin cifra después etiqueta al de
  antes; `Gastos C.` con el punto de la abreviatura también cuenta. Las unidades (`m2`, `años`,
  `meses`, `cuadras`) y `extra`/`de depósito` sí se leen después del monto. `Anda: $33.000`,
  `$24.000 con aseguradoras`, `$19.000 Porto Seguro` son
  **variantes por garantía** y se publica la MENOR. Sin etiqueta: es el precio sólo si es el
  ÚNICO monto sin etiqueta; con dos distintos, abstención ("precio ambiguo"). "Sin gastos
  comunes" / "no paga gastos comunes" = GC 0. Después, `isPlausibleRent` con la tasa de la
  corrida, como en toda fuente.
- **Departamento.** Nunca de una calle: "Emilio Frugoni entre Durazno y Maldonado", "Jackson y
  Canelones" y **"en Colonia 1234"** (nombre seguido de número de puerta o de conector de esquina)
  son calles de Montevideo. Sólo de un hashtag (`#montevideo`, `#alquilermontevideo`,
  `#montevideouruguay`) o de un nombre detrás de cue locativo ("en Maldonado"); dos departamentos
  distintos → vacío; y si la prosa nombra una localidad de OTRO departamento que el del hashtag
  ("en Las Piedras" con `#alquilermontevideo`, que las inmobiliarias ponen en todo su catálogo),
  los dos campos abstienen. **Barrio:** `neighborhoodFromText` sobre la PROSA (la leyenda trae sus
  hashtags inline y "#Palermo" le ganaba por largo al "Cordón" que la leyenda dice), y un hashtag
  de barrio (`#Pocitos`, `#alquilerpocitos`, `#pocitosmontevideo`) sólo cuando la prosa no nombra
  ninguno **y el hashtag es uno solo**: con `#pocitos #puntacarretas` y prosa muda se abstiene
  (6 de las 15 leyendas de la muestra taggean dos barrios vecinos). Un barrio único de
  Montevideo sin departamento nombra Montevideo (regla existente).
  "📍La Unión" es el barrio INE "Unión", que es la grafía sobre la que une el asignador de zonas.
  Y en el diccionario compartido con Facebook, un nombre detrás de palacio/estadio/shopping/
  hospital/club/liceo/escuela/colegio/sanatorio/terminal/feria/mercado es un hito, no el barrio:
  "Palacio Peñarol" nombraba Peñarol en un apartamento de Cordón.
- **Tipo.** "3 habitaciones" son dormitorios, no una habitación en alquiler: `habitacion` sólo con
  "habitación en/para", pensión, cuarto, pieza, coliving o "casa/apartamento/baño/cocina/cama
  compartida" — un "patio compartido" o un "lavadero compartido" es de una vivienda entera y
  antes la mandaba a `habitacion` (con piso de 3.000 en vez de 8.000); después el título
  (`inferPropertyType`), después las palabras de apartamento/casa en el texto; si nada, `otro`.
- **Título.** La primera línea sin emojis, viñetas ni hashtags; si la leyenda no tiene ninguna
  ("#alquiler #montevideo"), "Alquiler en TikTok (@cuenta)".
- **Esquina → coordenada.** `addressCandidates` de Facebook sobre la leyenda con las viñetas
  convertidas en saltos de línea y **cada 📍 abriendo su propia línea** (el partidor de segmentos
  se traga un 📍 que sigue a una palabra, y el ancla tiene que abrir el segmento). Geocodificada
  con `acceptGeocode` (sólo intersección con palabra en común o ROOFTOP con el número) y
  `pointContradictsBarrio`: un punto en otra área INE que el barrio nombrado se descarta; sin
  barrio nombrado, el área del punto lo nombra. Nunca `locationCreated` (es el país).
- **Evidencia de Uruguay.** El primer barrido real (95 videos) trajo avisos de Reading (PA),
  Newark (NJ) y México bajo los hashtags globales, en castellano, con "alquiler" y un precio
  dentro de la banda de verosimilitud. Sin departamento ni barrio nombrados, sin hashtag uruguayo
  (`#uruguay`, `#montevideo`, `#…uy`), sin teléfono uruguayo (`09x xxx xxx`, `+598`) y sin una
  palabra que sólo se escribe acá (Anda, CGN, Contaduría, Porto Seguro, aseguradoras, `$U`), la
  leyenda se rechaza: `sin evidencia de Uruguay`.
- **Lo que no se toma.** Contactos: el teléfono está en la leyenda y `rentalDescription` lo borra;
  la bio de la cuenta no se copia; `agency`/`publicContact` quedan sin inspeccionar. `sellerType`
  sólo de lo que el texto declara (`advertiserClassification`): "Inmobiliaria X" como nombre de
  cuenta no convierte a nadie en inmobiliaria. Mascotas, amueblado y cochera: `null`, como en
  Facebook (sólo dato estructurado). Unificación: sin dirección con número la fila queda
  separada; una esquina no es una dirección.

**Buenos modales.** Un Chrome por corrida, 2 s entre cargas, sin login, sin `/search`, sólo rutas
que robots permite o no lista; cabecera `x-cambio-uruguay-bot` en lo que sale de Node (la página
del video y la resolución del enlace corto). El proxy cambia la RED, no la identidad, como en
`classes/autos/sources/proxy.ts`. Los términos de TikTok restringen el acceso automatizado: la
decisión de leer igual la tomó el dueño del sitio el 2026-09-23, y `RENTALS_TIKTOK_ENABLED=0`
apaga la fuente sin desplegar.

**Medir el parser contra lo real:** `rentaltiktokposts` guarda cada video con `rejected` (motivo o
null), `price`, `department`, `neighborhood`, `candidates` y el resultado de la geocodificación.
`db.rentaltiktokposts.aggregate([{ $group: { _id: "$rejected", n: { $sum: 1 } } }])` dice qué
rechaza el parser y cuánto; una regla nueva se prueba contra `text` sin volver a pedir nada.

## Precio por m² y comodidades — 13 de septiembre de 2026

Pedido: ordenar por precio por m² y elegir si hay gimnasio u otros servicios. Diseño y mediciones
completas en [la spec](../superpowers/specs/2026-09-13-alquileres-precio-m2-comodidades-design.md).

**`sort=precio-m2` no es `precio / área`.** Así ordenado, los 20 primeros eran errores de carga
(un 1 dormitorio con 55.000 m², casas de balneario con el terreno como superficie). La regla vive
en `app/utils/rentalPricePerM2.ts` en dos formas —función para la tarjeta, expresión para Mongo—:
habitaciones nunca (precio por cama sobre toda la residencia), superficie de 15 a 1.000.000 m², y
en apartamentos y casas un tope de `100 + 80 × dormitorios` m² (400 sin dormitorios) y un piso de
$150/m² (apartamento) o $100/m² (casa). Lo que no pasa va al final del orden y la tarjeta no
muestra cifra: no se esconde. Sobre las 58.276 filas públicas la función y la expresión dieron el
mismo valor en todas; quedan rankeados 30.801 de 34.916 apartamentos y 7.200 de 9.665 casas.

**`comodidades=gimnasio,piscina` lee lo que ya está guardado.** Sólo InfoCasas publica comodidades
como dato (`offers[].details.amenities`, 13.341 propiedades); las de El País son generadas y se
excluyen, MercadoLibre no tiene filtro de gimnasio y Facebook y Casasweb no publican nada. Once
comodidades mapeadas a etiquetas enteras en `app/utils/rentalAmenities.ts` ("Terraza lavadero" no
es terraza, "Previsión A.A." no es aire). Exige TODAS, se evalúa a nivel propiedad y otra vez
después de descartar los avisos vencidos. Cada conteo del filtro coincidió con uno independiente
(gimnasio 2.214, piscina 1.678, las dos a la vez 859). Las alertas guardadas la aceptan y rechazan
claves desconocidas; el matcher por aviso no la mira porque la proyección pública no trae `details`.

Siguiente paso posible, no hecho: pasadas de MercadoLibre por `HAS_SWIMMING_POOL`, `HAS_LIFT`,
`HAS_AIR_CONDITIONING`, `HAS_TERRACE` y `HAS_GARDEN`, como la de mascotas. Compiten por el mismo
presupuesto de solicitudes.

## Antigüedad del aviso y brecha entre portales — 9 de septiembre de 2026

La tarjeta y la ficha muestran **cuánto lleva publicada** la vivienda, y —cuando corresponde— que
el mismo inmueble está más barato en otro portal. Los dos cálculos son puros y viven en
`app/utils/rentalPortals.ts`. La medición que descubrió que los inventarios son casi disjuntos
(una sola vivienda multiportal en 54.645), la comparativa pública que la explica y el endpoint
`GET /api/rentals/portales` están en [RENTAL_PORTALS.md](./RENTAL_PORTALS.md).

## Tipos múltiples y garajes — 7 de septiembre de 2026

El filtro permite seleccionar varios tipos con semántica **OR**. `type=oficina` sigue siendo
compatible con enlaces y búsquedas guardadas anteriores; una selección plural se guarda como
`types=garaje,oficina`, sin duplicados y con orden estable. `types` presente, incluso vacío,
tiene prioridad sobre el campo singular para que limpiar el selector no reactive un tipo viejo.
`vivienda` es un grupo de consulta (apartamento, casa y habitación), nunca una clasificación
almacenada: no incluye oficinas, locales, garajes, terrenos ni tipos desconocidos. Lista, mapa,
facetas, ficha contextual, biblioteca de búsquedas y alertas comparten la expansión de tipos.
La ordenación por punto elegido tiene su contrato separado en
[RENTAL_LOCATION_SEARCH.md](./RENTAL_LOCATION_SEARCH.md).

`garaje` pasa a ser un tipo real, distinto del equipamiento de estacionamiento de una vivienda.
La taxonomía propia de InfoCasas, Casasweb y El País tiene prioridad. Sin taxonomía, el título
debe identificar el garaje/cochera como objeto principal del alquiler. «Casa con garaje» sigue
siendo casa; «Garaje en edificio de apartamentos» es garaje. Mercado Libre conserva sus categorías
nativas y sólo refina `otros inmuebles` con esa evidencia textual inequívoca. El piso de $2.000
UYU es el mismo que tenían esos avisos bajo `otro`; no se relaja el piso de viviendas.

La lectura pública de `otro` encontró 656 fichas y 69 títulos de garaje independiente. Eso no
autoriza una reclasificación masiva: el plan histórico posterior, de **sólo lectura**, aprobó
35 fichas. Exige un único aviso, identidad propia versión 1 con tipo `otro`, ambos títulos
compatibles y ausencia de atributos o texto residencial/comercial contradictorio. Los demás
casos quedan para nuevas lecturas o revisión; no se fabrica identidad para avisos antiguos.

El helper `scripts/oneoff/backfill_rental_garages.ts` se ejecuta únicamente con
`scripts/oneoff/backfill-rental-garages.sh`. Comparte el `flock` real de los jobs y crea un plan
EJSON privado 0600 cuyo hash cubre el documento original y el resultado esperado. La aplicación
requiere ese hash, respalda antes de escribir y cambia sólo `propertyType` y
`offers.0.identity.propertyType`. No toca fechas, `updatedAt`, claves, enlaces ni contactos. El
CAS compara la lista completa de campos BSON: la igualdad directa con `$$ROOT` dispara un error
del optimizador del Mongo desplegado; `$objectToArray` fue comprobado en lectura contra las
35 filas del plan. Una reanudación reconoce filas exactamente aplicadas y se detiene ante otros
cambios. La aplicación del plan `dc2f6368e88ac9a09717f6c3c94913475dfe340eb2534371328f7703a589e5bc`
se completó el 7 de septiembre después del despliegue `eff45d0`: **35 fichas cambiadas y 35
verificadas contra su resultado esperado**, con cero cambios de fechas. El respaldo privado se
conserva junto al plan en el servidor.

Casasweb añade `g` al repaso horario de Montevideo, Canelones y Maldonado: tres páginas
adicionales por ejecución. La consulta pública de Montevideo del 7 de septiembre a las 18:18 UTC
entregó diez tarjetas de garaje en una página, con formulario/tipo/paginador correctos. Se
incorporan a través del flujo normal de lectura y conservación; el modo horario no caduca avisos
por ausencia.

## Auditoría de cobertura — 7 de septiembre de 2026

La auditoría por ID y los límites de cada fuente están documentados en
[`rental-coverage-2026-09-07.md`](../research/rental-coverage-2026-09-07.md).
Mercado Libre ya no usa la categoría de apartamentos como si contuviera todos los alquileres:
recorre categorías nativas separadas y subdivide las búsquedas grandes con los filtros que el
portal devuelve. Cada página debe conservar categoría, filtros y offset; cada tarjeta debe
corresponder a una categoría/dominio de alquiler aceptada. Los topes son globales además del
límite por consulta. La cobertura sigue siendo parcial.

Casasweb añade Chacras (`f`) a sus 19 departamentos y valida la búsqueda servida, la página y los IDs
únicos antes de declarar el barrido completo. El País también valida paginador, IDs y total
final. Marketplace añade Colonia del Sacramento después de corroborar tarjetas propias de
esa ciudad; nunca se atribuye la ciudad solicitada a una sugerencia sin ubicación publicada.
Las nuevas lecturas de Marketplace exigen evidencia de alquiler en el título: la consulta
por sí sola no prueba la operación. Las notas distinguen límites, descartes y consultas fallidas.

**El barrio de Marketplace sale del título, y el pin de su ficha no se publica** (medido
2026-09-22). La tarjeta trae sólo la ciudad ("Montevideo, Uruguay"): de 3.067 ofertas guardadas,
el 93 % no tenía barrio y el 100 % no tenía coordenada, mientras que el 46 % de los títulos
nombra un barrio o una localidad ("Alquiler de Apartamento en Buceo", "ALQUILER BUCEO", "Casa en
alquiler ZONA BUCEO"). La ficha del aviso sí trae `location.latitude/longitude`, pero no es el
inmueble: los valores saltan de a 0,010986° exactos (una grilla de ~1 km) y las cuatro muestras de
Montevideo cayeron a 3–6 km de la esquina que el vendedor escribe en la descripción (Maroñas →
Centro, Piedras Blancas → La Comercial, Cerrito de la Victoria → La Comercial), con
`is_map_eligible: false` en todas. Fuera de Montevideo el pin sí cae en la localidad (Las Piedras,
El Pinar), pero el título ya la nombra. Así que `classes/rentals/neighborhoods.ts` lee el barrio del
propio título contra un diccionario de los 62 barrios INE más los nombres que anuncian los otros
portales, con precisión por delante de la cobertura: sólo palabras enteras, gana el nombre más largo
("Pocitos Nuevo" y no "Pocitos"), una palabra genérica ("Centro", "Colón", "Unión", "Manga") sólo
detrás de "en"/"zona"/"barrio", un nombre seguido de "y <calle>" es una esquina, y un nombre que
sólo existe en OTRO departamento que el de la tarjeta se rechaza en vez de mudarse ("Paso Carrasco"
en una tarjeta de Montevideo). Sin departamento en la tarjeta, sólo una localidad única a un
departamento lo nombra. Sobre las 3.067 ofertas guardadas resuelve 1.364 (44 %): 1.277 llenan un barrio vacío, 53 afinan la ciudad de la tarjeta y 116 nombran un departamento que la tarjeta no traía. El título más
específico refina la ciudad de la tarjeta ("Ciudad De La Costa" + "Alquiler en Solymar Sur" →
Solymar). Lo ya guardado se completó una vez con
`scripts/oneoff/backfill-rental-fb-neighborhoods.sh` (sólo propiedades de un único aviso, sólo el
campo vacío, compare-and-set, sin renovar fechas); el asignador de zonas horario les pone
`officialZone` por nombre en la hora siguiente. Con barrio y sin coordenada la ficha entra al
filtro de barrio y a «Datos del barrio», pero no al mapa: un centroide no es una ubicación.

**La ficha de Marketplace: `currency-rentals-detail`** (`sync_rentals_detail.ts`, `15 * * * *`,
`scripts/run-rentals-detail.sh` con flock propio; diseño en
`docs/superpowers/specs/2026-09-22-rentals-facebook-detail-design.md`). Después del título quedaban
1.823 ofertas sin barrio, y la ficha del aviso trae lo que la tarjeta no: la DESCRIPCIÓN. Medido
sobre 100 fichas de esos avisos: 89 con descripción, 31 nombran un barrio, 17 traen una esquina
o una dirección; con esquina geocodificada y validada se ubican 36 (Montevideo 30 de 63). Nada
más del nodo aporta (`walk_score`/`transit_score` nulos, `nearby_*` vacíos, `home_address` dice
"Canelones", `external_url` cero). El job lee las fichas con puppeteer atado al Chrome de
`facebook_profile_browser` (CDP `:9224`, lo compartido con autos vive en `classes/facebook/`),
60 por corrida a 6 s (`RENTALS_FB_DETAIL_MAX`, `RENTALS_FB_DETAIL_MINUTES` 12), primero
Montevideo sin barrio y sin coordenada, cada aviso UNA vez (una ficha sin nodo se guarda igual con
`found: false`). **Arranca salvo que la sesión esté perdida de verdad** (`facebookSessionUsable`:
`invalid`, sin sesión o sin navegador): hasta el 2026-10-05 exigía `sessionStatus: "valid"`, y el
monitor del perfil pasó doce horas en `error` (no podía validar; `loginGates: 0`, las fallas eran
`FB_PROFILE_BROWSER_ID_MISMATCH` de otro uso del perfil) contestando 503, que el job además
descartaba sin leer el cuerpo — así que no leyó ninguna ficha mientras Marketplace respondía
normal. La página de login sigue cortando la corrida. Escribe la colección privada `rentalfacebookdetails` (descripción saneada con
`rentalDescription`, ciudad del pin, barrio y punto derivados, candidatos, consulta y respuesta
del geocodificador) y completa en `rentallistings` sólo los campos VACÍOS de propiedades con un
único aviso de Facebook: `details.description`, `identity.description`, barrio, departamento,
coordenada. Barrio: `neighborhoodFromText` sobre el título y después sobre la descripción.
Coordenada: `addressCandidates` saca esquinas ("Guillermo Rodríguez esquina San Martín") y
direcciones con número ("Felipe Argentó 467") sólo de segmentos con ancla locativa y sin
palabras de la vivienda; se geocodifican hasta dos por aviso contra el proxy de Google del sitio
(`RENTALS_GEOCODER_URL`, sin tope por corrida) y **se acepta sólo** una
intersección real ("&" en la dirección devuelta y una palabra en común con el texto) o un
ROOFTOP/RANGE con un número que estaba en el texto — sin esa regla Google devuelve el centroide
de UNA calle, hasta 10 km del inmueble ("Guillermo Rodríguez esq San Martín" → San Martín, CP
15000). Si el texto nombra un barrio INE y el punto cae en otro barrio INE, se conserva el nombre
y se descarta el punto. **La cosecha conserva lo aprendido**: `harvestFacebookMarketplace` carga
las fichas leídas de los avisos que vuelve a ver y `toRawRental` mezcla descripción, barrio,
coordenada, garantías por texto y dormitorios/baños/m² por texto; sin eso una re-cosecha
reconstruiría la identidad desde la tarjeta pelada. No se toman: nombre del vendedor, contactos,
`petsAllowed` (sólo dato estructurado), el pin como ubicación, `home_address`.

El último barrido guardado de alcance `full` se conserva en `rentalmetas`, clave
`uy-rentals-last-full`, separado del estado horario público. La auditoría de sólo lectura es
`npx ts-node scripts/oneoff/rentals_coverage_audit.ts`; permite cotejar una muestra con
`--ids-file=muestra.json`. No modifica avisos ni fechas.

## Auditoría de InfoCasas y alquileres económicos — 6 de septiembre de 2026

La búsqueda pública de casas/apartamentos hasta $13.000 permitió reproducir dos causas distintas de faltantes:

- **Profundidad aparente:** a las 00:00 UTC del 7 de septiembre, las páginas nacionales 600 y 850 de `?order=3` entregaron exactamente los mismos 21 IDs, todos de mayo de 2026. El paginador decía página 850/850, pero no estaba llegando a los avisos anteriores. No eran simplemente anuncios nuevos moviendo el listado. Se reemplaza el barrido nacional completo por cinco búsquedas públicas solapadas: hasta 13.000, 13.000–25.000, 25.000–40.000, 40.000–70.000 y desde 70.000 pesos. Cada una tenía menos de 9.000 resultados al comprobarla. Si crece, se divide antes de recorrerla. El repaso horario conserva el feed de novedades.
- **Piso de precio:** el mínimo de $8.000 para casas/apartamentos descartaba viviendas como los avisos `193952249`, `193666397`, `194116585` y `194137551` de Colonia, publicados a $6.500–$7.000. InfoCasas puede admitir desde $3.000 UYU con evidencia propia de alquiler residencial y sin contradicciones. El piso anterior permanece para fuentes sin ese contexto y para importes en USD de período incierto.

Ahora se validan el número de página efectivo, el paginador y los filtros recibidos; tres páginas sin IDs nuevos detienen una cola repetida. La nota distingue IDs observados, aceptados, descartados y lecturas repetidas. Los presupuestos son **globales**: 1.000 páginas y 45 minutos por defecto (900 y 40 hasta el 16/10/2026: el catálogo entero son ~895 páginas y tres noches de cinco se cortaron a pocas del final). El recorrido por franjas no constituye un snapshot transaccional: un aviso puede cambiar de precio durante la lectura. Por eso InfoCasas declara cobertura parcial incluso al terminar las franjas y **no permite caducar por ausencia**; se mantiene la conservación histórica y la frescura de cada oferta.

La consulta de ejemplo también contiene tarifas diarias, de fin de semana y avisos clasificados como apartamentos cuyo único uso permitido es depósito u oficina. Esos resultados no prueban que haya igual cantidad de viviendas mensuales. `classes/rentals/eligibility.ts` y su espejo puro `app/utils/rentalEligibility.ts` distinguen evidencia de período, uso residencial y contradicciones para la selección económica; no infieren tasaciones ni disponibilidad real. Se verifica la paridad entre paquetes con pruebas.

En oportunidades, el modo **Alquileres económicos** utiliza `/api/rentals/budget`, separado del análisis estadístico. Las franjas son disjuntas: hasta $10.000, más de $10.000 hasta $13.000, más de $13.000 hasta $16.000, más de $16.000 hasta $20.000 y más de $20.000 hasta $25.000. Se selecciona una oferta propia antes de asignar la franja. `rent` compara alquiler; `monthly` exige alquiler más gastos comunes conocidos del mismo aviso. El texto explícito puede corroborar cero gastos; ausencia, contradicción y moneda desconocida no se convierten en cero. No incluye cocheras, oficinas ni residencias compartidas como viviendas completas, ni promete que un precio bajo sea una oportunidad de inversión.

La garantía de arrendamiento identificada expresamente en la descripción o en el campo propio del aviso también demuestra el contexto de alquiler en UYU, aunque el título no use esa palabra. Esto recupera cinco avisos económicos adicionales frente a la primera selección (53→58 hasta $13.000). No se toma publicidad de la inmobiliaria ni garantías de construcción, ni se deduce un período mensual para USD por esa señal. Los traspasos sin un importe de alquiler mensual explícito se excluyen de la selección económica: la cifra podría corresponder a una cesión o derecho de llave.

La API filtra elegibilidad antes de contar/paginar, reutiliza frescura y reportes comunitarios y conserva enlace a ficha y origen. El catálogo acotado se cachea 60 segundos; los reportes se vuelven a aplicar a cada consulta. La proyección pública excluye identidad, descripciones privadas y contactos. Un universo que supere el límite de lectura devuelve indisponibilidad en vez de publicar una franja incompleta sin avisar.

La lectura real de comprobación del 7 de septiembre, 00:07–00:37 UTC, terminó las cinco franjas: **872 páginas y 17.663 IDs únicos**, de los cuales **14.272** pasan el parser y la plausibilidad (11.361 casas/apartamentos). Entre las viviendas publicadas en UYU hay 78 hasta $13.000; 58 cumplen también los criterios económicos estrictos. Los cuatro avisos de $6.500–$7.000 mencionados arriba están presentes y admitidos. Son cifras de la captura, no altas nuevas ni cobertura completa del portal.

La captura se incorporó a producción a las **01:16 UTC del 7 de septiembre**, bajo el mismo `flock` que los jobs y con respaldo previo de catálogo y metadatos. Agregó **5.534 anuncios**, incluidos **3.977 de casas/apartamentos**: 31.724 → 37.258 anuncios almacenados. Se conservaron intactos los 22.986 anuncios no observados, sin caducar por ausencia ni renovar sus fechas, y la comprobación final encontró cero pertenencias duplicadas. Una única URL cambió porque el título canónico antiguo no correspondía al anuncio y publicaba una dirección que la fuente oculta; no se heredó esa identidad incorrecta. Las cifras almacenadas incluyen históricos: no equivalen al total visible.

El aumento expuso un límite de la consulta general: ordenar documentos con galerías y descripciones antes de proyectarlos superaba los 100 MiB de Mongo (`code: 292`). Lista y mapa ahora descartan la evidencia rica antes de ordenar; la mediana proyecta únicamente `priceUyu`. La selección del aviso se mantiene antes de la proyección, y el mapa conserva internamente `priceUyu` y `freshAt` para sus órdenes. Una reproducción en Mongo aislado hace fallar las consultas anteriores y comprueba que la corrección conserva mediana par/impar, páginas profundas, selección de fuente y los cuatro órdenes sin habilitar uso de disco.

Validación de esta entrega: compilación Nuxt de producción y lint sin errores; 5.684 pruebas unitarias de app aprobadas y 11 omitidas; contratos económicos contrastados también contra Mongo aislado, incluyendo más de 400 resultados y gastos contradictorios. Cinco recorridos E2E pasan para filtros, borradores, navegación Atrás, compartir y costos del mismo aviso. Inspección visual ES/EN/PT en 320/390/1440 px, claro/oscuro: sin desbordamiento ni errores JS observados; panel lateral opaco, controles de 44 px y acceso fijo a filtros tras desplazarse.

## Ampliación de fichas y revisión de identidad — 2026-09-06

Verificación de producción a **04:54:57 UTC**: **28.758 resultados visibles** (Mercado Libre
7.455, InfoCasas 10.889, Facebook 1.860, Casasweb 2.647, El País 5.907), con coincidencia exacta
entre Mongo y la cobertura pública, incluso al filtrar la búsqueda. La lectura completa de
04:03:30–04:33:21 relevó **20.702 avisos**: 3.721 / 8.231 / 310 / 2.631 / 5.809 respectivamente.
El País consultó los 19 departamentos. Son lecturas e inventario distintos, no cobertura total
del mercado ni un recuento certificado de viviendas únicas.

La aplicación con respaldo previo conservó **31.510 IDs almacenados**, incluidos los 26.692
anteriores y 4.818 nuevos; 10.808 avisos no observados conservaron todas sus fechas y evidencia.
La revisión independiente encontró cero pertenencias duplicadas, cero grupos de varios avisos
y diez pares negativos históricos separados. Hay 14.040 detalles nuevos (8.231 de InfoCasas y
5.809 de El País); 3.749 direcciones ocultas mantienen calle y coordenadas vacías. Un único aviso
de Mercado Libre recibió una key propia al comprobar que su título/dirección canónicos anteriores
no eran atribuibles a su anuncio. Ninguna ausencia en esta captura eliminó avisos antiguos.

La inspección real detectó cuatro superficies de terreno cuyo número estaba expresado en
hectáreas en el texto, pero etiquetado como m² en el campo del portal. Esas superficies quedan
desconocidas, sin inventar una conversión. Para terrenos también se retira la cantidad de
hectáreas truncada/redondeada en área general/total; se conservan superficies construidas y
terrazas. `infocasas:194151603` deja de mostrar 4 m² frente a un texto de 4,2 ha;
`elpais:6a62b7176b973a2b79b201b6` conserva los 5.560 m² del local y retira el terreno de 5 m².

Validación pública: 56 controles de datos aprobados; once recorridos de navegador aprobados
para mapa, fichas, cobertura y filtros. El recorrido con avisos reales a 320/390/844 px abrió
filtros tras desplazarse 5.000 px y conservó exactamente esa posición al cerrar; sin errores JS
ni desbordamientos observados. Una ficha real a 320/390/1440 px cargó doce fotos y su descripción,
con ampliación, teclado, foco y contacto comprobados. Chrome y WebKit también aprobaron las
pruebas locales del panel lateral; esto no certifica cada dispositivo o navegador integrado.

Todas las tarjetas vigentes enlazan explícitamente a su ficha SSR existente. Los datos nuevos
de InfoCasas y El País conservan descripción original, fotografías y superficies disponibles
por aviso; InfoCasas también aporta instalaciones y texto de garantías. No se completan campos
ausentes ni se atribuyen características de una oferta a otra. Las descripciones pasan por
limpieza de HTML, enlaces y contactos, repetida al construir las propiedades para que una
captura anterior a una corrección también quede saneada al aplicarse.

La galería permite ampliar imágenes, recorrerlas con teclado y volver al control que la abrió.
Cada foto mantiene su portal y enlace original. Se conservan hasta doce imágenes por aviso y
se muestran hasta veinticuatro por ficha. La descripción pública se limita a 2.400 caracteres;
la evidencia privada de identidad conserva hasta 8.000. Los listados y las cohortes de comparación
siguen usando proyecciones compactas: los detalles se cargan al abrir una ficha o un punto del mapa.

Los filtros móviles ocupan la pantalla entera y suben desde abajo en el teléfono (< 600 px) y abren
un cajón lateral de 420 px desde el fin de línea en la tablet (600–959 px; desde el 4/12/2026, con
el panel de los directorios: `composables/useFilterDrawer.ts`), con encabezado y acciones fijas, desplazamiento
interno y cierre que descarta cambios sin aplicar. El acceso permanece disponible desde resultados
profundos, sin volver al comienzo de la página. Se conserva el panel lateral de escritorio.

La dirección se retira cuando el publicador la marca como oculta. El punto no (28/12/2026): InfoCasas lo dibuja igual en el
mapa público del aviso (23 de 81 avisos medidos), así que se guarda aparte, en `identity.publicPoint`, y ubica la vivienda en
el mapa, «La vida cerca», la distancia y el barrio oficial. `identity.latitude/longitude` siguen vacías: ese punto nunca une
ni separa avisos en el directorio, y la calle oculta no se guarda. Tampoco enseña alias de barrio
(`ListingLocation.approximate`): sitúa a su vivienda y no opina sobre qué zona es un nombre. Y en el
alquiler estimado, un mismo apartamento publicado en varios barrios vecinos cuenta una vez.
Para unir avisos distintos se exige dirección exacta y unidad explícita; fuera de Montevideo,
también localidad original coincidente. Las contradicciones de descripción y coordenadas distantes
pueden vetar una unión, pero nunca demostrarla. Ver la [auditoría completa de identidad](../research/rental-matches-2026-09-06.md).

El piloto SEO sigue acotado a las 93 keys revisadas. Su criterio ya no exige unir portales:
requiere foto, enlace original, tres atributos específicos, costo mensual publicado y dirección
o descripción propia suficiente. La ficha y el sitemap usan el mismo criterio. Una contradicción
detectada en los dormitorios o baños de la descripción también impide presentar la comparación
de precios y mantiene la ficha fuera del conjunto indexable, sin sobrescribir lo publicado.

## Fichas públicas SSR (`/alquileres/[key]`)

`GET /api/rentals/ficha/[key]` ignora filtros del directorio y devuelve una ficha canónica:
`{ property, usdUyu, canonicalPath, seo, market, similar }`. `property` usa la proyección pública
expandida del detalle del mapa; los hasta seis `similar` conservan la proyección compacta. El benchmark consulta sólo
IDs, títulos, características y precios; no carga todas las fotos ni vendedores de la cohorte.
Todas las rentas USD de la ficha y de sus comparables usan la misma cotización del fetch;
se reelige la oferta más barata con esa base. Gastos desconocidos siguen desconocidos.

`market` informa estado, muestra, mínimo de diez observaciones, mediana, cuartiles e intervalo
de comparación: mismo departamento, barrio, tipo y dormitorios, excluyendo la propia ficha.
Son alquileres anunciados sin gastos comunes, no precios de cierre ni tasaciones. Se excluyen
conflictos explícitos de datos e identidades compartidas. Una identidad ambigua también impide
publicar benchmark para la ficha consultada. Ausencia/caducidad devuelve 404; fallo de datos, 503.

El lanzamiento indexable es un catálogo fijo de **93 apartamentos de Montevideo**, tras revisar
100 candidatos y descartar siete casos dudosos. Sólo esas keys, mientras sigan vigentes y
calificadas, entran al sitemap español; las otras fichas útiles tienen noindex. EN/PT conservan
UI traducida y canonical propia por idioma, con noindex por ahora. No se afirma que Google haya
indexado estas páginas ni se agregan tres copias al sitemap. Se omite `lastmod` porque la última
lectura/escritura no prueba un cambio de contenido. La lista no se rellena automáticamente.

Ver [auditoría, umbrales, exclusiones y listado revisado](RENTAL_PAGES_AUDIT.md).

La verificación pública posterior al despliegue de `951f3fc` (run `33948376430`, ambos
despliegues terminados el **2026-09-05 a las 06:07:26 UTC**) obtuvo **93 fichas del piloto
disponibles y 91 indexables**, con coincidencia exacta de esas 91 URLs en el sitemap español.
Dos fichas tenían dormitorios desconocidos y quedaron correctamente en 200 con `noindex`,
fuera del sitemap y sin benchmark comparable. La muestra SSR verificó costos, contenido sin
JavaScript, canonical, idiomas y 404 reales; la API de las 93 fichas conservó la proyección
pública y la misma base de conversión monetaria. El 503 se verificó en pruebas automatizadas,
sin provocar una caída en producción. El primer intento tuvo demoras de hasta 30 segundos;
las lecturas del origen y el lote público posterior se recuperaron, sin causa confirmada ni
intervención correctiva. Son resultados de esa lectura, no una garantía de disponibilidad
futura ni de indexación por Google. Pasaron además doce recorridos de navegador en Chrome
y uno móvil nuevo en WebKit, junto con seis vistas de fichas reales entre 320 y 1.440 px,
ES/EN/PT y claro/oscuro, sin desbordamiento observado. Un caso Chrome requirió corregir una
expectativa obsoleta del test de enlaces; no cambió el runtime. La auditoría enlazada conserva
los detalles, los límites de la prueba y las dos keys.

Una fila por **propiedad** cuando existe evidencia suficiente para unir sus avisos. El mismo
apartamento puede reunir enlaces de varias inmobiliarias y portales; una coincidencia incierta
permanece como tarjetas separadas.

```
sync_rentals.ts ──> classes/rentals/sources/*  ──> dedupe.ts ──> store.ts ──> APP Mongo
   (pm2)              ML :9656 / InfoCasas /         │            (upsert)     rentallistings
                      FB :9657 / Casasweb          │                          rentalmetas
                                                      └── una propiedad = N ofertas
                                                                 │
app/pages/alquileres-uruguay.vue <── app/server/api/rentals <────┘
```

## Fuentes

| fuente | cómo se lee | qué trae | qué NO trae |
|---|---|---|---|
| **Mercado Libre** | bridge propio en `:9656` (`pm2 mercadolibre`), `?raw=true` | dirección con calle+número, barrio, dormitorios/baños/m², precio, foto | gastos comunes, fecha de publicación, lat/lon, nombre del vendedor |
| **InfoCasas** | `__NEXT_DATA__` de sus páginas de listado | todo lo anterior **más** lat/lon, gastos comunes, inmobiliaria y fecha de publicación | — |
| **Facebook Marketplace** | **el Chrome del perfil por CDP `:9224`** (`classes/rentals/sources/facebookBrowser.ts`): cada búsqueda se scrollea HASTA EL FONDO y las tarjetas salen del stream GraphQL de Facebook (con su categoría); el bridge `:9657` (`pm2 facebook_marketplace`) queda de respaldo si el navegador no lee nada; **`currency-rentals-detail` lee la ficha** de cada aviso (CDP al Chrome del perfil) | precio, título, ciudad, foto; el barrio cuando el título o la descripción lo nombran (`classes/rentals/neighborhoods.ts`); descripción, garantías por texto, m²/dormitorios por texto y **coordenada cuando el texto trae una esquina o dirección geocodificable** (`classes/rentals/facebookDetail.ts`) | dirección exacta, gastos comunes, fecha de publicación; el pin de la ficha no es el inmueble y no se publica |
| **Casasweb** | HTML público de sus páginas de búsqueda (`/alquiler/<tipo>/<departamento>`, desde el rediseño del 2026-10-07); paginación por los enlaces `?pag=N` de su propio paginador | mensualidad, moneda, departamento, barrio, tipo, dormitorios, m², garajes, inmobiliaria, foto | dirección separada, coordenadas, fecha de publicación; baños sólo cuando el título los declara |
| **Inmuebles El País** | los dos endpoints de su propio buscador: `POST /api/chat/init` (una búsqueda guardada por departamento) y `GET /api/chat/<id>/results?page&limit=500`; UA de navegador y cabecera `x-cambio-uruguay-bot`, con puppeteer de respaldo cuando Cloudflare desafía | dirección, barrio, lat/lon, dormitorios/baños/m², gastos comunes, inmobiliaria, foto y **la garantía como dato estructurado** | fecha de publicación original; teléfono y correo de la inmobiliaria (existen en la respuesta y **no se copian**); garaje y amueblado |
| **TikTok** | un Chrome real por corrida (puppeteer, **a través del proxy de `proxy.txt`**: desde la IP del VPS toda lista vuelve vacía) lee las páginas de hashtag (`/tag/...`) y de cuenta (`/@user`) capturando `item_list`; un video suelto se lee por HTTP plano de su propia página. Sólo la corrida completa | precio, gastos comunes, dormitorios/baños/m², tipo, barrio y departamento, garantías y **la fecha real de publicación**, todo leído de la LEYENDA (`classes/rentals/sources/tiktok/caption.ts`, precisión sobre recall); coordenada sólo de una esquina del propio texto geocodificada y aceptada | dirección exacta; el teléfono (está en la leyenda y se borra); unificación con otros portales; la foto es el cover firmado del video y vence en ~36–48 h, se refresca al releer la cuenta |
| **Instagram** | un Chrome headless propio, **sin sesión y sin proxy** (desde la IP del VPS contesta; por el proxy dio error de red): el perfil de cada cuenta del registro (12 posts) y la página de cada post que la memoria no tiene. Sólo la corrida completa | lo mismo que TikTok, leído de la LEYENDA; la fecha real (`taken_at`) y la portada | descubrimiento por hashtag (exige sesión); más de 12 posts por cuenta; el teléfono de la leyenda (se borra); la portada vence en días y se refresca al releer |
| **Facebook Reels** | un Chrome headless propio, **sin sesión** (nunca el del perfil de Marketplace): búsquedas de video y páginas de hashtag, cada resultado trae su historia entera. Sólo la corrida completa | lo mismo que TikTok, leído de la LEYENDA; `publish_time`, autor, `/reel/<id>/` y miniatura | más de ~5 resultados por página (el resto exige sesión); fotos (no son reels); el teléfono de la leyenda |
| **alquileres.uy** (red BuscandoCasa) | una POST por categoría de alquiler anual al buscador ASP del sitio (HTTP, ISO-8859-1, `nresultados=500`) y la ficha `https://<ref>.ver.uy/` de cada aviso aceptado. Sólo la corrida completa | precio, gastos comunes (o "NO"), barrio y localidad, dormitorios/baños/m² edificados y de terreno, garaje, inmobiliaria, pin en un tercio de los avisos, fotos por HTTPS (buscandocasa.com); de la ficha, descripción, **garantías aceptadas como lista**, comodidades tildadas y "Amueblado" | número de puerta (5 de 99); fecha de publicación (la de la tarjeta es la última actualización y sólo sirve para descartar lo de más de 180 días); estado del aviso (no hay: se usa la frescura); contactos (no se leen) |

Verificado localmente el **2026-09-04** con la UA propia: Gallito directo devolvió **403 Cloudflare** en
`https://www.gallito.com.uy/inmuebles/alquiler`; no se sortea esa protección. Su nuevo portal
[Inmuebles El País](https://inmuebles.elpais.com.uy/) entregó HTML público utilizable.
El sitemap enumeró 189 categorías de alquiler; se probaron tres, **sin barrer el catálogo**.
No consultamos `/api/`: lo excluye expresamente su
[robots.txt](https://inmuebles.elpais.com.uy/robots.txt). Tampoco usamos sus amenities generadas
por IA, `visualDescription`, gastos convertidos ni fechas internas de importación como fecha de
publicación. Esta fue una prueba histórica de acceso, no una autorización para reutilizar datos.

La revisión del **2026-09-05** encontró en los [términos oficiales](https://inmuebles.elpais.com.uy/terms)
la prohibición expresa de extracción automatizada. Se detuvo la investigación de listados y se
deshabilitó el adaptador, sin un override ambiental para reactivarlo. Ver [evidencia, condiciones y
contacto oficial](../research/rental-elpais-access-2026-09-05.md).

**Ese estado se levantó el mismo 2026-09-05, y no por un hallazgo técnico: lo autorizó el operador
del portal.** La restricción de los términos sigue escrita donde estaba; lo que cambió es que hay
un permiso, y el permiso es lo único que habilita esta importación. Queda fechado y con su alcance
en [la nota de autorización](../research/rental-elpais-authorized-2026-09-05.md), y
`RENTALS_ELPAIS_ENABLED=0` devuelve el adaptador a **consulta externa** sin desplegar el día que se
retire. Lo que **no** cambió: no se toma el enriquecimiento por IA (`visualDescription`,
`keywordsOfProperty`, `contentTags`, los `*Score`), ni los gastos convertidos, ni las fechas de
importación como fecha de publicación — y **ningún dato de contacto**. Cada fila trae
`contact.phone` y `sourceAgency.emails`; sólo cruza el **nombre público** de la inmobiliaria.

No se lee su HTML: las páginas de categoría dan **403 de Cloudflare** a nuestra UA y su HTML sólo
traía las **primeras 24 filas** (`?page=2` se ignora). Se leen los dos endpoints que usa su propio
frontend, que convierte una URL de categoría en una búsqueda guardada. **Los identificadores de esas
búsquedas se reutilizan entre corridas** (`RENTALS_EP_CHATS_FILE`): abrirlas es una llamada de IA
del lado del portal —contesta "Encontré 24 propiedades en Colonia"— y abrir 19 por día más 3 por
hora serían 91 llamadas diarias al modelo de otro para volver a derivar un identificador que no
cambia. Comprobado que el identificador apunta a una **consulta viva** y no a una foto: una búsqueda
de Canelones de 30 minutos antes y otra recién abierta devolvieron los mismos 422 avisos.

El barrido de comprobación del **2026-09-05** leyó los 19 departamentos: **4.788** avisos en
Montevideo, **1.081** en Maldonado, **422** en Canelones y **65** repartidos en el resto; cuatro
departamentos con cero. El **92 %** del catálogo está en los tres primeros, que son los que repasa
la corrida horaria. Son avisos leídos, no un incremento neto publicado. **Verificado en producción** sobre el `dist` desplegado en el VPS, con el caché de búsquedas
vacío: **19 de 19 departamentos, 5.835 avisos, `complete: true`, 453 segundos**, y las 19 búsquedas
abiertas por HTTP plano sin levantar navegador. 2.281 de esos avisos (39 %) traen garantía.

**Abrir búsquedas lo limita Cloudflare, no una tasa**: tres o cuatro `POST /api/chat/init` pasan
desde Node y el siguiente vuelve **403 `Just a moment...`** con `ratelimit-remaining` en 7 —lejos
del tope y sin cabeceras de límite—, mientras los `GET` de `results` siguen en 200 todo el
episodio.

Lo resuelve **un navegador de verdad, sin falsificar nada**: se levanta el Chrome que el repo ya
trae (`puppeteer`, el mismo de `cambio_regul.ts`), se carga el portal como cualquier visitante y
**desde dentro de la página** se emite el mismo `POST` que emite su propio frontend. No hay replay
de cookie, ni huella TLS suplantada, ni parches de sigilo: el navegador contesta el desafío porque
es un navegador. Lleva además cabecera propia (`x-cambio-uruguay-bot`) para que el operador
encuentre nuestro tráfico en sus registros. Medido: 6 aperturas seguidas desde la página, las 6 en
201, con Node recibiendo 403 en el mismo momento; y la cosecha completa con caché vacío abrió
**19 de 19 departamentos**, 18 por navegador.

Orden: **primero HTTP plano** (cuando funciona no cuesta ni Chrome ni memoria) y a las 3 negativas
seguidas el resto va al navegador **en una sola tanda, un solo Chrome** — incluidas esas 3, que no
fueron rechazadas sino desafiadas. Con el caché tibio no se lanza navegador ninguno. Dos frenos,
porque un Chrome colgado en este VPS no es un job lento sino una caída: cierre en `finally` pase lo
que pase y presupuesto duro de 6 min para toda la fase. `RENTALS_EP_BROWSER=0` la apaga.

Los departamentos van **ordenados por volumen y no alfabéticamente**: si algo falla y entran pocas
aperturas, tienen que ser Montevideo, Maldonado y Canelones, no Artigas (1 aviso) y Cerro Largo
(ninguno). `complete` sigue en `false` hasta tenerlos todos, así que ninguna ausencia caduca nada
mientras tanto.

[Casasweb](https://casasweb.com/alquiler/casas/montevideo) entrega tarjetas HTML y un paginador
de enlaces (`?pag=N`, la página actual marcada `aria-current`; una búsqueda de una sola página
no trae paginador). **El 2026-10-07 el portal se rediseñó** y la fuente pasó de 240 avisos por
hora a cero: primero `resultados.aspx?n=A&t=..&x=..` contestó 404 (01:48–18:48 UTC) y después
301 a las rutas nuevas (`/alquiler/<tipo>/<departamento>`, `/venta/...`), donde los enlaces de
las tarjetas empiezan con `/` (`/ALQUILER__…`), la foto pasó del `style` al `src`, la moneda y
el período van en dos `<small>` (`$` y `MES`) y el formulario ASP.NET de paginación (`btnP`) se
reemplazó por los enlaces. Desde entonces se piden directamente las rutas canónicas —la
redirección vieja ya faltó una vez—, con la tabla tipo/departamento → ruta en
`classes/rentals/sources/casasweb.ts` (medida contra los 301 del portal), y la corrida dice
`tarjetas irreconocibles` cuando una página cuenta resultados pero no trae ninguna tarjeta
legible: la página rediseñada conservó el contador y los `select`, y durante la rotura la nota
sólo decía "0 avisos únicos". Las fichas propias también cambiaron (la referencia pasó al final
del `<title>`: "… - CW123 | Casasweb"), lo que rompía de paso el contacto comercial y la
confirmación de ventas (`docs/app/PROPERTY_SALES_BACKEND.md`).
El barrido completo recorre los 19 departamentos y diez tipos (apartamentos, casas, oficinas,
locales comerciales/industriales, depósitos, terrenos, containers, edificios y garajes). El
repaso horario toma sólo la primera página de casas/apartamentos en Montevideo, Canelones y
Maldonado. Se lee exclusivamente el bloque **ALQUILER / MES**: una misma tarjeta puede incluir
también precio de venta o temporal. Se excluyen avisos reservados y mensualidades inverosímiles:
la muestra real incluyó un alquiler de USD 120.000.000.

Las fuentes habilitadas admiten degradación independiente. Sólo la marca interna **`complete: true`**
permite expirar ofertas por ausencia; ML y Facebook declaran cobertura parcial por sus límites
de búsqueda, y el modo horario aplica esa misma protección a todas las fuentes. InfoCasas también
conserva cobertura parcial por la inestabilidad del paginador (auditoría del 6 de septiembre);
Casasweb exige terminar sin cortes ni fallas. El 2026-09-21 a las 10:48 UTC un corte breve se
llevó las tres únicas búsquedas de Montevideo del repaso horario, disparó el corte por tres fallas
seguidas y la fuente quedó marcada caída una hora (1 de 130 horarias de esa semana; ninguna diaria).
Desde entonces hay tres escalones: cada pedido tiene los reintentos por defecto de `net.ts` (antes
`retries: 0`); cada búsqueda que igual falla tiene **una** segunda lectura, después de **una sola
pausa por corrida** (`RENTALS_CW_PAUSE_MS`, 60 s), que llega apenas fallan tres seguidas o al final
del barrido para las aisladas; y sólo tres fallas seguidas **después** de la pausa detienen el
barrido. Una búsqueda recuperada cuenta como leída entera, así que no le quita `complete` a la
corrida. La nota dice cuántas se leyeron tras la pausa y por qué falló cada una de las que no
(`3 búsquedas fallidas: HTTP 503 ×3`, `tiempo agotado (25000 ms)`, `página irreconocible`,
`tarjetas irreconocibles`, `búsqueda distinta a la pedida`), para separar un portal que no contesta de uno que cambió la
página. El aviso del directorio ("No pudimos actualizar … desde …") ya no sale por una sola
horaria perdida: `staleRentalSources` (`app/utils/rentals.ts`) espera 90 min sin lectura buena,
medidos contra el `generatedAt` de la corrida y no contra el reloj (SSR e hidratación coinciden),
porque la horaria nunca caduca avisos y la página muestra los de la lectura anterior. El País sólo se declara completo si abrió
las 19 búsquedas y leyó todas sus páginas: una búsqueda que no abrió es un **agujero del barrido**,
no un departamento vacío, y con el interruptor apagado vuelve a `access: external_only` sin red.
No se cambia la guarda global de colapso ni la poda de propiedades después de 21 días sin verse.

Prueba de integración **sin DB** del 2026-09-04: seis páginas de Casasweb aportaron **232 avisos
válidos** en Montevideo, Canelones y Maldonado; tres categorías de El País aportaron **61**. Son
avisos leídos en la prueba, no un incremento neto publicado: la unificación contra el índice
completo ocurre al sincronizar las fuentes habilitadas. Las muestras de El País no se importaron
ni forman parte de una sincronización pendiente.

El primer barrido desplegado terminó el **2026-09-05 a las 00:52 UTC**, con salida 0, en
**30 minutos y 24 segundos**. InfoCasas recorrió 868 páginas y aportó 8.107 avisos; Casasweb
recorrió 237 páginas en los 19 departamentos y aportó **2.632 avisos**, correspondientes a
**2.189 propiedades visibles**. La API pasó de 14.712 a **16.517 propiedades visibles** con las
mismas reglas de vigencia (**+1.805 netas**); este incremento es del directorio completo, no
una atribución exclusiva a Casasweb. La comparación anterior al cambio de vigencia era 15.053.

**Resultado histórico del primer barrido, 2026-09-05 00:52 UTC:** El País no quedó activo en
producción; informó cero avisos. La comprobación acotada desde
el VPS, con la misma UA, obtuvo `robots.txt` 200 y el
[sitemap de categorías](https://inmuebles.elpais.com.uy/sitemaps/categories.xml) **403 Cloudflare**
(`Just a moment...`). Se respetó el rechazo. En esa versión el diagnóstico distinguía un
sitemap no disponible de otro leído sin categorías, sin inventar un código HTTP que `fetchText`
no devolvía. El estado actual `external_only` sustituyó ese fallo de red tras la revisión de
las condiciones; los resultados de las demás fuentes se conservan.

Los nuevos atributos `parkingSpaces` y `furnished` se guardan tanto en la propiedad como por
oferta. InfoCasas aporta `garage` positivo y facility 69 `Amueblada` (ausencia = `null`); Casasweb
aporta `Garaje(N)` explícito. Un `garage: 0` de InfoCasas es un valor por defecto y **no demuestra
que no haya garaje**. Dos cantidades publicadas de garajes distintas impiden unir los avisos.
Los gastos comunes explícitos de cero se conservan. El parser de El País, por tratar un catálogo
importado de terceros, exige además la declaración «sin gastos comunes» para distinguirlos de un
posible valor por defecto. Su `featureIds` **parece** el garaje/amueblado estructurado que falta y
no lo es: de los 481 avisos de Montevideo del 2026-09-05, sólo 68 de los 81 `GARAGE` y 19 de los 30
`FURNISHED` lo dicen en su propio texto (84 % y 63 %), y no trae cantidad. Su `petsAllowed` sí es
estructurado —publica el `false`, cosa que ninguna etiqueta inferida hace— y aun así el `false` se
guarda como desconocido. Un importe sin moneda no adquiere la moneda del
alquiler por suposición.

### Candidatos revisados el 2026-09-05 (sin integrar)

Comprobación local con la UA propia, peticiones ordinarias y separación entre lecturas. No se
ejecutó una sincronización ni se escribió en MongoDB. Un `robots.txt` 404 indica que no se
publicaron reglas allí; no demuestra un permiso contractual ni garantiza acceso desde el VPS.

| candidato | evidencia pública | utilidad y condición pendiente |
|---|---|---|
| [BuscandoCasa](https://www.buscandocasa.com/) | Inicio, [40 apartamentos](https://www.buscandocasa.com/bc/0_promocion.asp?promo=1) y [40 casas](https://www.buscandocasa.com/bc/0_promocion.asp?promo=2): HTTP 200; robots 404. Las tarjetas incluyen referencia, operación, moneda, precio, ubicación, dormitorios, baños, superficie y una fecha. Una [ficha enlazada](https://885caa866.ver.uy/) respondió 200 y conserva referencia e inmobiliaria. | Candidato útil para investigar cobertura independiente. La página de apartamentos llega hasta septiembre de 2025 y la de casas hasta abril de 2026; sólo 7 de las 80 fechas son del 26 de agosto en adelante. La fecha de tarjeta no certifica disponibilidad. Antes de integrar: validar significado de esa fecha, circuito de bajas, paginación/búsqueda pública y aporte neto contra el índice; estos listados de últimos 40 sólo permitirían cobertura parcial. **Resuelto el 2026-10-09:** la fecha es la de la última actualización, no hay bajas (se usa la frescura), la búsqueda completa es la de alquileres.uy (misma base) y 26 de 40 sorteados no estaban: es la fuente `alquileresuy` (sección de arriba). |
| [Inmuebles.com.uy](https://www.inmuebles.com.uy/) | Inicio y [detalle 254656](https://www.inmuebles.com.uy/detalle.aspx?id=254656): HTTP 200; robots 404. El detalle enlaza fotos, «Nosotros» y marca de Casasweb; referencia 254656. Ofrece campos estructurados adicionales de baños, superficie y gastos. | Evidencia de catálogo compartido con Casasweb, no prueba de una fuente independiente. No añadir otra etiqueta de portal ni contar su espejo como aumento del índice. Explorar eventualmente esos metadatos bajo la fuente existente, verificando antes que los ceros y negativos no sean valores por defecto. |

No se almacenan las descripciones ni se convierten sus afirmaciones comerciales en textos
originales del sitio. La auditoría de candidatos identificó que faltaba conservar por oferta los
campos físicos originales. El código actual incorpora `identity.version: 1` para las nuevas
lecturas; el contrato y los límites de los registros anteriores se describen abajo.

### La trampa de Mercado Libre

La respuesta **recortada** del bridge (la que usa el directorio de sillas) deja afuera justo lo que
un alquiler necesita: dirección, dormitorios y metros. Esos datos sólo están en la respuesta
**cruda**, dentro del layout de "polycards" de la búsqueda de ML: 20 tarjetas por request pase lo
que pase el `limit`. De ahí que el harvester pida `raw=true`, camine el árbol buscando `polycard` y
lea `attributes_list` (`"2 dormitorios | 1 baño | 40 m² cubiertos"`) y `location`
(`"Av. Garzón 1975 Bis, Colón, Montevideo"`).

### Buenos modales

- UA propia e identificable (`CambioUruguayBot/1.0 (+https://cambio-uruguay.com/alquileres-uruguay)`).
  Las comprobaciones fechadas arriba conservan sus resultados de acceso. **El País es la excepción,
  y por una razón medida:** desde el VPS, en el mismo segundo y contra la misma ruta, nuestra UA
  recibe **403 de Cloudflare** y una UA de navegador recibe **404 `Chat not found`**, o sea que
  llega a la aplicación. Anunciarnos en la UA ahí no nos hace honestos, nos hace invisibles: la
  fuente lee cero avisos y el operador que **pidió** la importación no recibe nada. La
  identificación se muda a la cabecera `x-cambio-uruguay-bot`, que viaja en cada petición —también
  en las que emite el navegador desde dentro de la página—, se puede allowlistear, y la UA se puede
  cambiar con `RENTALS_EP_USER_AGENT`.
- Un request por host a la vez, con 1,2 s de separación (`RENTALS_HOST_GAP_MS`). El barrido completo
  de InfoCasas son ~900 páginas contra un solo host: va a las 04:52 UTC (01:52 de Montevideo).
- `robots.txt` de InfoCasas prohíbe `/alquiler/*-y-*`. Construimos `/alquiler/pagina<N>` y franjas simples `desde-<N>/hasta-<N>/pesos`, y
  `assertAllowed()` rechaza cualquier ruta con `-y-` para que un futuro slug tipo
  `treinta-y-tres` no se cuele.
- Casasweb permite las rutas públicas de búsqueda para nuestra UA. En El País, `robots.txt` excluye
  `/api/` y los términos prohíben la extracción automatizada: se leen igual porque **el operador del
  portal lo autorizó**, que es la única cosa que puede levantar cualquiera de las dos. Un
  `robots.txt` no otorga ni quita ese permiso, y sin él el adaptador vuelve a no pedir nada.
  Ritmo: `/api/chat/init` publica `ratelimit-policy: 10;w=60`, así que los 19 departamentos van
  separados 7 s (`RENTALS_EP_INIT_GAP_MS`); `results` admite 15.000 cada 15 min y usa el ritmo
  común del host.
- Gallito publica `Content-Signal: search=yes, ai-train=no, use=reference`, pero esa señal no
  habilita sortear su respuesta 403. Se indexan únicamente las fuentes accesibles, con enlaces
  de vuelta y sin entrenamiento de modelos.
- Conservamos metadatos, enlaces y descripciones propias saneadas de HTML/contactos; las fichas muestran el extracto público y la identidad interna queda fuera de las APIs.

## Cómo se unifica (lo importante)

`classes/rentals/dedupe.ts` y `matchEvidence.ts`. Reglas del código actualizado el **2026-09-05**:

| vía de unión | evidencia exigida | límites |
|---|---|---|
| unidad identificada: única vía de unión entre avisos | misma dirección exacta y el mismo identificador explícito de apartamento/unidad, con al menos dormitorios, baños o superficie publicados por ambos | torre, piso, orientación y demás identificadores publicados no pueden contradecirse; una torre indicada en un solo aviso no identifica la unidad del otro |
| sin unión | falta la dirección exacta, el identificador explícito de unidad o la compatibilidad exigida | barrio, coordenadas, precio, foto compartida, título o distribución de un edificio no identifican por sí solos una vivienda |

Se rechazan contradicciones de tipo, dormitorios, baños, garaje, barrio publicado
o identificadores de unidad, incluso entre el título y los campos estructurados de un aviso.
Se exige razón de precios mínimo/máximo ≥0,93 y de superficies ≥0,95 cuando ambas existen;
estas tolerancias sólo descartan incompatibilidades, **no son prueba de identidad**. Rangos,
esquinas y direcciones aproximadas no cuentan como dirección exacta. Todos los pares del grupo
deben cumplir las reglas: un aviso intermedio no une dos unidades incompatibles. Los avisos sin
dirección suficiente permanecen separados, también en Marketplace.

La reproducción sobre la captura original de dos apartamentos de **San Luis** identificó la
causa real de su unión: el parser interpretaba `1 dor` y `1-2 dor` como unidad **1**, al no
reconocer esa abreviatura y el rango de dormitorios. Eran el segundo y el cuarto de un conjunto
de cuatro; sus títulos y URLs de fotos eran distintos. La corrección debe impedir que una
cantidad o rango de dormitorios se convierta en identificador de apartamento. La revisión
también detectó un falso identificador `O` extraído de `Apto.` al aceptar antes la alternativa
corta `apt`; esa letra tampoco demuestra una unidad.

La vía alternativa de foto original, título específico, dirección y atributos completos se
retira como decisión preventiva; **no fue la causa demostrada del caso de San Luis**. La
identificación explícita de la unidad es obligatoria para unir avisos diferentes. Es una
limitación deliberada: una vivienda realmente repetida puede quedar en varias tarjetas cuando
faltan pruebas; no se oculta una oferta ni se le prestan datos de otra para aparentar una
coincidencia.

Cada lectura nueva guarda `RentalOffer.identity.version: 1` con los datos físicos originales de
esa oferta: tipo, departamento, barrio, dirección/calle/número, dormitorios, baños, superficie y
coordenadas. Es evidencia interna para comparar y reconstruir; la proyección explícita de las
APIs públicas la excluye, también en lista, mapa, ficha y similares. No se agrega una identidad
ficticia a una oferta antigua tomando campos canónicos de la propiedad.

`mergeOffers` conserva los avisos vigentes; una diferencia de precio o identidad provoca
**separación**, no descarte. `partitionRentalOffers` vuelve a comprobar los grupos usando los
datos originales por oferta. Una oferta legacy sin identidad no puede probar una unión y se
separa sin heredar la ubicación de una agrupación antigua. Sólo puede conservarse la
presentación de un singleton anterior atribuible al mismo aviso, con título concordante y sin
contradicciones explícitas; eso no certifica su ubicación ni crea `identity` retroactivamente.
La reconstrucción conserva fechas de observación/publicación y reexpresa los precios originales
con una sola cotización disponible; no rejuvenece avisos por haberlos separado.

El plan de escritura se calcula y comprueba antes de escribir. Una key de separación que ya
pertenece a otro aviso aborta el plan. Después de guardar los nuevos dueños,
`dropReassignedOffers` retira copias de sus filas anteriores **en ambos modos**: actúa sobre
asignaciones positivas, no sobre ausencias. Al cambiar los avisos de una fila se reconstruye su
presentación para no conservar el título o la dirección de una oferta retirada. La caducidad
por ausencia requiere una fuente exitosa con `complete: true` **y modo full**; la poda histórica
de propiedades a 21 días sigue siendo una operación separada, sólo del barrido completo.

### La misma vivienda por sus fotos, en sombra — 31 de diciembre de 2026

El caso: una casa de Patria e Ibiray salía en seis tarjetas, dos de InfoCasas y cuatro de Mercado
Libre (dos ya reemplazadas). La misma inmobiliaria la publicó con dos barrios, dos referencias
internas y dos pines a 500 m.

La regla de arriba no la une porque ningún aviso dice puerta ni unidad.
Medido el 30/12: 71.047 avisos vigentes, 71.045 viviendas, 2 con más de un aviso.

`classes/rentals/twins.ts` compara las fotos. **No cambia nada de lo que se ve:** el job
`currency-rental-twins` escribe sólo `rentalphotoprints`, `rentaltwingroups` y `rentaltwinmetas`.

| paso | regla |
|---|---|
| mismos datos | departamento, tipo, dormitorios, moneda y precio exactos; baños sin contradicción; superficie ≥ 0,95 |
| pista | título, anunciante, calle, pin a ≤ 0,7 km o títulos muy parecidos |
| veto de unidad | números de unidad, piso, torre o puerta que se contradicen, o cualquier número del título o la dirección que no sea cantidad, medida ni precio ("casa 3" y "casa 4") |
| veto de edificio | en la misma puerta, esquina o pin hay otra unidad publicada, o el aviso ofrece varias |
| veto de fechas | no son casas, no nombran unidad y nunca se publicaron a la vez: puede ser la unidad siguiente |
| foto del edificio | la foto que aparece en dos unidades distintas, o en más de 25 avisos, no prueba nada |
| galería | ≥ 5 fotos propias iguales y ≥ 80 % de la galería más chica |
| galería, mismo portal y anunciante | ≥ 8 y ≥ 90 %. Si no es una casa, además el mismo número de unidad en los dos |
| portada, sólo casas | otro portal, título propio idéntico, y la portada está en la otra galería |
| republicado, sólo casas | mismo portal, mismo título y foto, y el viejo dejó de verse cuando apareció el nuevo |
| testigos | hasta 10 avisos parecidos por par probado que no sea una casa suelta: se bajan sus fotos, por si muestran que eran del edificio |
| grupo | dos avisos con galería entran juntos sólo si están probados entre sí. El que coincide con dos no probados queda solo. Dos galerías iguales pero cortas no se separan |

Ante la duda el par queda en «posible» y no se une. Una sola foto no prueba un apartamento: la portada
suele ser la fachada, y la inmobiliaria la usa otra vez para la unidad siguiente. Barrio, referencia
interna y pin no separan: en el caso eran distintos y la casa era una.

**Por qué la foto sola no alcanza** (muestra del 30/12, chica y con mucho peso de un solo edificio):

- 12 pares de unidades distintas con los mismos datos compartían hasta el 67 % de la galería.
- 33 pares a otro precio: 4 compartían el 80 % o más. Por eso el precio es exacto.
- 90 pares con los mismos datos: comparten el 80 % o más 33 de 45 entre portales distintos y 13 de 45
  dentro del mismo portal. El origen distinto pesa a favor.

**Volumen** (catálogo del 30/12, medido en un PC con carga): 52.282 avisos con datos suficientes y
51.797 pares con los mismos datos. Una foto puede probar 9.162: sólo se bajan las 104.418 fotos de ésos.
Los testigos de una cuarta parte de esos pares suman 62.174 fotos más.

Armar los pares llevó 45 s, los vetos 12 s, los testigos 4 s y buscar 140.000 huellas repetidas 10 s. A
4.000 fotos cada dos horas la primera vuelta lleva de tres a cinco días. Después baja sólo lo nuevo.

**Descarga** (`twinDownload.ts`): hasta tres fotos a la vez por servidor. Una foto borrada queda como
ilegible. Una que falla se reintenta a los dos días, hasta tres veces, después de las nuevas.

A las veinte fallas seguidas se pide una foto ya leída del mismo servidor. Si contesta, las fallas son
de las fotos (InfoCasas da 403 por una borrada) y se sigue. Si no contesta, se deja ese servidor y la
corrida termina en error.

**Límite conocido:** la mayoría de los apartamentos repetidos queda en «posible». Es el costo de no
unir dos unidades de un edificio. Casi la mitad de los avisos de Mercado Libre tiene sólo la portada.

**Para publicarlo:** esperar a que `rentaltwinmetas` diga `settled: true`. Antes, una foto del edificio
puede no haberse visto todavía. Eso baja el riesgo y no lo elimina: un edificio sin otra unidad publicada
no tiene quien lo delate.

Después, revisar a mano unos 300 pares de `rentaltwingroups` de los tres
motivos, con cero uniones falsas. Recién ahí se decide cómo se muestra y qué pasa con las URLs de las
fichas repetidas.

### Reparación aplicada el 2026-09-05 y cierre pendiente

La operación usó como base la captura fechada el **2026-09-05 a las 07:19:18 UTC**, con
**14.583 lecturas de cuatro fuentes**. El País no aportó lecturas ni se importaron sus muestras.
Se conservaron respaldos y manifiestos de auditoría antes de las escrituras; los artefactos
operativos de datos permanecen fuera de los archivos públicos del repositorio.

Los controles posteriores a las etapas ya aplicadas registraron **25.050 identificadores de
aviso conservados** y **cero identificadores repetidos en varias propiedades**. La reparación
seleccionada inicial separó **9 pares incorrectos en 7 grupos**; posteriormente se separaron
**923 agrupaciones legacy con varias ofertas**, sin atribuir a sus avisos la ubicación de otra
unidad. La investigación original y los criterios de revisión están en la
[auditoría de agrupaciones](../research/rental-matches-2026-09-05.md).

Estos son controles de conservación de avisos y pertenencia al índice, no una afirmación de
que cada vivienda del mercado esté incluida ni de que nunca haya dos tarjetas para el mismo
inmueble. La separación conserva las fechas reales de observación y publicación: no crea
anuncios nuevos ni refresca artificialmente los que no se volvieron a leer.

**Cierre posterior a las 08:00 UTC:** la aplicación final verificó **10 pares incompatibles
en 8 grupos**, incluidos los dos apartamentos de San Luis. Conservó los **25.050 IDs**,
con cero pertenencias duplicadas y cero grupos multioferta sin identidad individual. La
comparación posterior de todos los campos previstos pasó. El catálogo almacenado terminó
con 25.050 filas, incluido el histórico: no equivale a 25.050 viviendas disponibles distintas.
Malvín también quedó separado por carecer de unidad explícita, sin clasificarlo como un
conflicto confirmado. No se aplicó caducidad por ausencia ni poda durante estas reparaciones.

Los tres respaldos completos previos y los informes de cada etapa se conservaron. El cierre
usó el mismo instante real de lectura de las 07:19:18 UTC; separar avisos no generó una lectura
nueva. Se mantuvo el bloqueo compartido mientras se cerraba la reparación y su despliegue.

La suite raíz final aprobó **1.721 pruebas**, con una omitida. Pasaron además doce recorridos
Chrome y tres WebKit del frontend publicado, incluidos mapa y filtros accesibles desde el final
de resultados a 320 y 390 px. Ocho pruebas Mongo con documentos sintéticos verificaron la
proyección pública sin escrituras. Las capturas móviles reales comprobaron cobertura, unidad
canónica, ausencia de desbordamiento y apertura de filtros desde la sección de fuentes.

### Identidad y URLs de fichas (auditoría 2026-09-05)

Una key histórica sólo puede heredarse si el grupo contiene el **único aviso atribuible al
título canónico anterior**. Si esa atribución es ambigua o ese aviso falta, la key queda
reservada: no la gana otra unidad porque ordene primero. Entre las keys elegibles se conserva
la que reúne más ofertas conocidas, con empate lexicográfico; cada key sólo se reclama una
vez por corrida. Completar una dirección no exige cambiar una URL cuya atribución sigue
vigente, pero compartir una URL previa no demuestra que los avisos sean el mismo inmueble.
No hay colección de alias ni redirecciones históricas. `dropReassignedOffers`
elimina una fila que queda sin ofertas y la poda borra filas después de 21 días sin verse; una URL
extinguida debe responder 404, nunca redirigir a un inmueble parecido.

La auditoría reprodujo una colisión que sí cambiaba el inmueble bajo una URL viva: dos unidades
con igual dirección y superficie pero precios 32.000 y 55.000 se agrupaban correctamente por
separado; el aviso nuevo, si ordenaba antes, calculaba y reclamaba la key del antiguo. Ahora se
reservan todas las keys del historial antes de generar nuevas, incluidas las de propiedades que
no aparecen en una corrida parcial. Además del vínculo anterior se exige la atribución canónica
descrita arriba para heredar una key; los
sufijos también se comprueban contra las reservas. Un repost desconocido no demuestra identidad
y puede recibir una URL nueva. Esto protege el historial conservado, no recupera identidades ya
podadas ni garantiza permanencia tras una unión o división.

Lectura agregada de producción del **2026-09-05 a las 05:28:38 UTC**: 25.011 identificadores de aviso distintos;
411 figuraban en más de una propiedad almacenada y 293 en más de una propiedad visible bajo la
regla pública de 10 días (máximo 5 dueños). Son duplicados residuales del almacenamiento, no un
recuento de fuentes nuevas. Por eso una ficha indexable necesita evidencia consistente además
de una key, y no se deben crear redirecciones por parecido de título o dirección.

Al leer ese historial, la oferta se vincula a su observación más reciente (`offers.lastSeen`),
no al último documento devuelto por MongoDB. En empate conserva la propiedad con `firstSeen`
documentado más antiguo; si sigue el empate, decide la key. Las fechas faltantes o inválidas
siguen siendo desconocidas, y la primera observación del aviso conserva la menor fecha válida
entre sus copias. Esto hace la elección reproducible; no certifica que una unión histórica sea
correcta ni sustituye la exclusión de duplicados del piloto indexable.

### Los tres falsos positivos que encontró la auditoría del 2026-09-03

Medidos sobre las 3.503 propiedades con más de un aviso que había vivas ese día:

| defecto | qué unía | cuántas | arreglo aplicado entonces |
|---|---|---|---|
| `casa` y `apartamento` eran la misma familia | "ALQUILER CASA CARRASCO 3 DORMITORIOS, GRAN JARDÍN" con "Alquiler Apartamento Carrasco Norte 3 Dormitorios" | 225 filas mezclaban las dos palabras en sus títulos | familias separadas en `TYPE_FAMILY` |
| sin barrio, el balde era el DEPARTAMENTO entero | una fila con nueve ofertas cuyos títulos nombraban Malvín, La Unión y Buceo | 269 propiedades unidas sin calle ni barrio | sin calle y sin barrio el balde queda por aviso: no hay dónde comparar |
| una unión no volvía a ganarse nunca | Av. Ing. Luis Ponce publicaba [21.000, 41.000, 41.000] como un solo alquiler | 176 filas (5,0 %) con extremos más separados que la propia tolerancia; 55 ofertas a soltar | `mergeOffers` suelta lo guardado que se despegó del precio de la corrida de hoy |

El tercero es el que más costó ver: `sameUnit` nunca habría unido esos precios, y el agrupamiento no
es transitivo. La unión venía de antes y sobrevivía porque `mergeOffers` sólo preguntaba si el
portal había corrido y si el aviso estaba vencido por días — nunca si **seguía siendo la misma
propiedad**. La solución de aquella fecha retenía el grupo de precios más numeroso. La versión
actual reemplaza ese descarte por separación conservando todos los avisos vigentes.

### Los dos que aparecieron al medir el arreglo (2026-09-03/04)

Arreglar el agrupamiento no alcanzó, y sólo se supo por volver a medir:

| defecto | cómo se vio | arreglo aplicado entonces |
|---|---|---|
| un aviso vivía en varias filas | **2.707 listingIds en más de una fila** después de la primera corrida arreglada | `dropReassignedOffers` barre la colección entera tras una corrida COMPLETA y saca cada aviso de toda fila que no sea su dueña de hoy; la que queda sin ofertas se borra |
| la tolerancia se encadenaba | quince "1 dormitorio en Tres Cruces" —piso 10, piso 9, PB, con garaje— en una fila: con ancla 26.900, tanto 26.500 como 28.800 pasan, y entre ellos hay 8 % | `mergeOffers` mide contra los DOS extremos; sin avisos frescos gana la ventana coherente más numerosa |

El primero explica por qué limpiar sólo las filas que la corrida escribe no alcanza: cuando una
unión se parte, la fila vieja puede no volver a producirse nunca más, así que nadie la toca.

### Resultado histórico de esa medición (2026-09-03/04)

| métrica | antes | tras el agrupamiento | tras el barrido |
|---|---|---|---|
| propiedades con 2+ ofertas | 3.503 | 3.402 | 2.939 |
| filas con extremos fuera de la tolerancia | 176 | 97 | **36** |
| filas con más de 8 % de dispersión | 104 | 56 | **26** |
| avisos presentes en dos filas | — | 2.707 | **706** |
| filas cuyo conjunto FRESCO ya es incoherente | — | 9 | **0** |

Las 706 restantes en esa medición eran avisos que la corrida no había visto. Este cuadro no
representa el estado actual del índice ni prueba que se haya aplicado la nueva reparación.

La limitación de entonces era que `RentalOffer` no conservaba dormitorios, m² ni baños por
portal. `identity.version: 1` corrige esa carencia para lecturas nuevas; el histórico sin esa
evidencia sigue siendo legacy, no se completa copiando los atributos de la propiedad agrupada.

Antes de comparar, todo pasa por `normalize.ts`:

- **El número de puerta es el último, no el primero.** Media Montevideo son calles que empiezan con
  número (18 de Julio, 25 de Mayo, 8 de Octubre, 33 Orientales). Leer el primero dejaba esas
  direcciones sin nombre de calle y partía un edificio en dos propiedades.
- Abreviaturas expandidas (`Av.` → `avenida`, `Cno.` → `camino`, `Dr.` → `doctor`), rangos sin
  número exacto (`1500 - 1800` conserva la aproximación) y puertas BIS diferenciadas, Plus Codes
  de Google descartados, esquinas cortadas en la primera calle (`Sena esq. 20 de Febrero` → `sena`).
  Los números de dormitorios, baños y superficie se leen junto a su atributo, sin confundirlos
  con el número de apartamento. Esta normalización sirve para ordenar candidatos;
  `exactRentalAddress` vuelve al texto original y rechaza rangos, esquinas y aproximaciones
  como evidencia de una dirección exacta.
- Un barrio que repite el departamento (`Montevideo, Montevideo`) no es un barrio: dejarlo partía la
  misma oficina de 25 de Mayo 500 en dos filas.
- Precios: **manda el último separador**. `$ 4.500` es 4500, nunca 4,50.
- Se descartan ventas, avisos de quien busca (`isWantedAdvert`), alquileres por día/temporada y cualquier precio que no
  pueda ser una mensualidad (`isPlausibleRent`: pisos por tipo, hasta $900.000; la excepción residencial
  de InfoCasas admite desde $3.000 UYU sólo con contexto propio validado).
- Un contrato invernal tiene precio mensual: se publica marcado (`terms: ["invernal"]`, desde el
  9/10/2026; antes se descartaba). Se reconoce en el título o como «alquiler invernal» en la
  descripción. «Jardín de invierno» o ropa de cama no son plazos. Una descripción con opciones anual
  e invernal lleva los dos plazos y no prueba qué precio corresponde a cada uno.

Todo en pesos con **una sola** cotización por corrida (mediana de venta de las casas de cambio, ni
BCU ni interbancario): dos harvesters con dos dólares distintos discreparían sobre el mismo aviso.

## Corridas

| pm2 | cron (UTC) | qué hace |
|---|---|---|
| `currency-rentals` | `52 4 * * *` | barrido diario de las cinco fuentes habilitadas, con cobertura completa o parcial declarada; El País abre una búsqueda por departamento y las pagina enteras; poda histórica de propiedades no vistas en 21 días, después de anotar las bajas en `rentaldepartures` |
| `currency-rentals-hourly` | `47 * * * *` | novedades de InfoCasas/ML, muestra de Marketplace, seis búsquedas de Casasweb y la primera página de El País ordenada por `sort=newest` en Montevideo, Canelones y Maldonado. **Nunca poda propiedades ni expira ofertas por ausencia**; sí limpia copias tras confirmar un nuevo dueño |

Tres propiedades que el job mantiene:

1. Un portal que falla **degrada** la corrida, no la voltea: la página dice cuál falta y las filas de
   ese portal se conservan en vez de borrarse como "ya no está".
2. Se niega a publicar un directorio derrumbado sobre uno sano (`RENTALS_COLLAPSE_RATIO`, 50 %):
   menos de la mitad de los avisos de la **última corrida completa guardada**, o menos de un cuarto
   de lo almacenado, y avisa por Telegram (hasta el 20/11/2026 comparaba sólo contra todo lo
   almacenado y tiraba la mitad de las corridas sanas; ver arriba).
3. `mergeOffers` conserva las ofertas que una fuente parcial o la corrida horaria no vio. Sólo
   una cosecha full exitosa marcada explícitamente `complete: true` puede aplicar la caducidad de
   ofertas por ausencia; la poda histórica de propiedades sigue teniendo su ventana separada.
   Un aviso incompatible se separa; no se descarta por haber dejado de pertenecer al grupo.

Los dos jobs de pm2 entran por `scripts/run-rentals.sh` con intérprete Bash en el servidor Linux.
Comparten un `flock`: el repaso horario usa **modo no bloqueante** y, si otra corrida tiene el
bloqueo, escribe un mensaje y sale correctamente sin ejecutar el sync. El barrido diario
**espera hasta una hora**: así una rápida de las 04:47 que tarde más de cinco minutos no cancela
el barrido de las 04:52. Si vence esa espera, sale con código 75 y un error visible; no se
presenta como una corrida correcta. El descriptor 9 permanece abierto durante
`exec node`, y el kernel lo libera al terminar el proceso, incluso ante un crash. Un error al
crear o adquirir el bloqueo falla la ejecución; no se interpreta como una corrida ocupada.
No hay scheduler ni bloqueo dentro del proceso API ni en MongoDB. Para desarrollo siguen
disponibles `node dist/sync_rentals.js` y el entrypoint TypeScript directo.

El deploy migra los dos registros existentes de pm2 cuando difieren el script o el intérprete,
además de la comparación de cron que ya tenía. Antes de recrearlos espera que **ambos** terminen;
si siguen activos después de una hora, aborta la migración y conserva los procesos en curso.
No se mata una sincronización para instalar el wrapper. Los cambios del wrapper activan el
filtro de despliegue del backend. `tests/sync/rentals_lock.test.ts` comprueba el contrato y, en
Linux con `flock`, la exclusión real y la liberación después de matar un proceso de prueba
aislado que no importa el sync ni consulta DB.

### Cuando una corrida falla — 12 de septiembre de 2026

**Primero la meta; los logs, después.** Hasta ese día, `/root/cleanup_tmp_files.sh` (crontab de
root, `0 * * * *`) corría `pm2 flush` a cada hora en punto y el barrido de las 04:52 quedaba borrado
antes de terminar. Se sacó el mismo día (ahora sólo borra logs huérfanos de más de 30 días; ver
AGENTS.md) y pm2-logrotate guarda cinco rotados diarios, pero la fuente de verdad sigue siendo la
meta en APP DB `rentalmetas`: `uy-rentals` (última corrida, horaria o completa) y
`uy-rentals-last-full` (último barrido completo). Cada `sources[]` trae `ok`, `listings`, `note` y:

- `lastOkAt`: la última corrida en que esa fuente volvió `ok`, arrastrada entre fallas;
- `failingSince`: la primera corrida de la racha de fallas actual; no está mientras la fuente anda.

La nota dice **por qué** falló, no sólo que falló. `classes/rentals/net.ts` informa el motivo del
`null` (`HTTP 403`, `tiempo agotado (40000 ms)`, `error de red ECONNREFUSED`, `cuerpo ilegible`) y
nunca el mensaje del error, que trae la dirección del host: la nota se publica tal cual en la página.
InfoCasas distingue `sin respuesta del portal (…)`, `página sin datos de búsqueda` (desafío o
mantenimiento), `formato de búsqueda distinto`, `respuesta de otra búsqueda` y `página vacía a mitad
de la búsqueda`; El País nombra departamento, página y causa de cada lectura incompleta; Facebook
agrega el motivo a `sin respuesta del servicio`.

Lo que pasó ese día, y lo que cambió por eso:

- **InfoCasas.** A las 04:52 las cinco franjas fallaron en la página 1 y la corrida publicó 0 avisos
  con la nota "respuesta incompleta o distinta", la misma que habría dejado un cambio de formato. A
  la tarde las mismas URLs parseaban perfecto: el portal no había contestado, y 14.480 avisos
  quedaron un día sin leerse. Ahora una franja que no contestó (sin respuesta, o sin
  `__NEXT_DATA__`) se **reintenta al final**, a los 2 y a los 6 minutos, retomando en la página que
  falló y con lo que ya había leído. Lo que contestó otra cosa no se reintenta: esperar no arregla
  un formato nuevo. El reintento respeta el presupuesto de 40 minutos y no alarga el job, que lo
  marca Mercado Libre. La horaria no reintenta.
- **Mercado Libre, mascotas.** 602 avisos marcados a la mañana y 20 a la tarde, con el mismo código.
  La reserva del enriquecimiento cuidaba solicitudes (se usaron 1.420 de 1.600) pero no tiempo: con
  el puente lento, el catálogo gastó los 40 minutos y a la pasada de mascotas le quedó una sola
  solicitud. Ahora el catálogo cierra con la misma proporción del reloj que de solicitudes
  reservadas (100/1.600, o sea 2,5 minutos) y lo que queda se reparte entre particulares y mascotas
  igual que las solicitudes. Lo ya guardado no se perdía: `store.ts` conserva un `true` anterior.
- **Facebook.** El puente (:9657, repo trustpilot) estuvo caído del 2026-09-11 23:48 al 2026-09-12
  16:16 UTC. En este repo no había nada que corregir más allá del motivo en la nota.
- **Facebook, cobertura (2026-10-05).** Un aviso compartido por el usuario («Alquiler Monoambiente
  Tres Cruces», ítem `4537809589822735`) no estaba en el directorio: ninguna de las 2.615 propiedades
  de Facebook guardadas, y ninguna búsqueda del puente lo devolvía — ni siquiera «monoambiente tres
  cruces». La causa no era un filtro: el puente scrollea tres pantallas y lee la grilla visible, así
  que cada búsqueda daba 20–26 tarjetas (la corrida completa juntaba 270 en total). Dos hechos
  medidos: la grilla está **virtualizada** (el DOM nunca tiene más de ~45 enlaces, contar anclas se
  frena mientras el GraphQL sigue mandando) y scrollear una pantalla **no dispara la carga**; hay que
  ir al fondo. Scrolleadas hasta que Facebook deja de mandar, siete búsquedas de Montevideo dieron
  **2.355 avisos distintos en 13 minutos** («alquiler» sola, 864, y el aviso entre ellos). Cada
  redacción sigue sumando cientos que las otras no muestran: una búsqueda es un ranking, no la
  categoría, y por eso `complete` sigue en `false`. La categoría «Propiedades en alquiler»
  (`1468271819871448`) cuenta como declaración del vendedor, igual que la palabra en el título —
  Facebook genera títulos como «Monoambiente 1 baño Departamento/condominio»—, pero un título de
  venta sin palabra de alquiler sigue absteniéndose. La horaria lee sólo lo nuevo
  (`sortBy=creation_time_descend`: quince scrolls de «alquiler» cubren ~66 h). El navegador NO se
  condiciona al `sessionStatus` del monitor del perfil (estaba en `error` con la sesión andando); la
  verdad es la redirección a login, que corta la lectura. **Facebook frena el scroll infinito de una
  sesión que scrolleó mucho**: después de una hora de sondeos, la misma búsqueda que había dado 864
  tarjetas se quedó en las primeras 24, con cualquier script. Por eso la completa no barre seis
  ciudades por siete redacciones: Montevideo con las siete y las otras cinco anclas con las tres más
  amplias (cada ancla ordena primero su zona: Maldonado sumó 494 avisos que Montevideo no mostraba),
  15 s entre búsquedas, y **dos búsquedas seguidas que no pasan de la primera página cortan la
  corrida** con lo leído hasta ahí. **Cobertura medida esa noche** (captura-recaptura: 13 búsquedas
  que la corrida no hace, otras ciudades y redacciones, contra la base recién escrita): 87 % de
  1.143 avisos válidos ya estaban; las búsquedas con «alquiler» daban 97–99 %, y lo que faltaba
  venía de otras palabras — «apartamento para alquilar» 77 %, «arriendo» 58 % —, que pasaron a
  la lista de Montevideo. Las anclas de ciudad casi no filtran: «rivera» o «mercedes» devuelven
  sobre todo Montevideo y Maldonado. La detención por "sin novedades" se mide por búsqueda, no por la
  unión de la corrida.
- **Un lector a la vez sobre el perfil** (desde 2026-10-09). El lector de búsquedas ahora es común
  (`classes/facebook/search.ts`) y lo usan también sillas, equipar y movilidad, y autos usa el mismo
  scroll. Para que dos jobs nunca scrolleen la misma sesión a la vez, cada uno toma un candado
  (`classes/facebook/lock.ts`, un directorio en `/tmp` con el pid del dueño; se recupera solo si el
  proceso murió). La completa espera hasta 30 min, la horaria 10; si no lo consigue, Facebook queda
  fuera de esa corrida con `ok: false` (se conservan los avisos guardados) y **no** cae al puente,
  que maneja el mismo Chrome.

## Variables de entorno

| var | default | para qué |
|---|---|---|
| `APP_MONGO_URI` | — | **obligatoria**: sin ella el job se niega a correr (escribiría la DB equivocada) |
| `RENTALS_IC_MAX_PAGES` / `RENTALS_IC_FAST_PAGES` | 1000 / 10 | presupuesto global de páginas de InfoCasas |
| `RENTALS_IC_MAX_DURATION_MS` | 2700000 | presupuesto global de 45 minutos; un corte conserva avisos anteriores |
| `RENTALS_ML_MAX_PAGES` / `RENTALS_ML_FAST_PAGES` | 120 / 12 | tope de páginas por consulta en ML |
| `RENTALS_ML_REQUEST_BUDGET` | 1600 / 100 | solicitudes globales en full / fast, incluidos reintentos y enriquecimiento |
| `RENTALS_ML_TIME_BUDGET_MS` | 2400000 / 240000 | tiempo global de ML en full / fast; conserva los avisos aceptados al cortar |
| `RENTALS_CW_MAX_PAGES` | 60 | tope de páginas por departamento/tipo en Casasweb; la rápida toma una página por búsqueda |
| `RENTALS_CW_PAUSE_MS` | 60000 | pausa única por corrida antes de la segunda lectura de las búsquedas de Casasweb que fallaron |
| `RENTALS_ML_DETAIL_TEXT` | prendida | el aviso lleva la descripción de su ficha de Mercado Libre (y las garantías que nombra); `0` la apaga. Se guarda en `rentalmldetails` igual; la fecha de publicación y la tienda oficial se publican siempre |
| `RENTALS_GC_FROM_TEXT` | — | `1` publica los gastos comunes que dice la descripción cuando el portal no los da, rotulados `commonExpensesSource: "description"`. Sólo con ≥ 95 % de aciertos medidos con `npm run rentals_gc_text_sample`. Prendida en el VPS desde el 8/11/2026 (161 de 163) |
| `RENTALS_FB_ENABLED` | — | `0` apaga Marketplace |
| `RENTALS_FB_BROWSER` | — | `0` vuelve al puente `:9657` (20–26 tarjetas por búsqueda) |
| `RENTALS_FB_BROWSER_MINUTES` | 150 / 12 | tope de reloj del lector por navegador en full / fast; al cortar conserva lo leído |
| `RENTALS_FB_LOCATIONS` | montevideo,ciudad-de-la-costa,maldonado,salto,paysandu,colonia-del-sacramento | anclas de búsqueda en Marketplace; las sugerencias pueden estar en otras zonas |
| `RENTALS_HOST_GAP_MS` | 1200 | separación mínima entre dos requests al mismo host |
| `RENTALS_LOCK_FILE` | `/tmp/cambio-uruguay-rentals-sync.lock` | archivo de bloqueo del wrapper Linux; ambos jobs deben compartir el mismo valor |
| `RENTALS_FULL_LOCK_WAIT_SECONDS` | 3600 | espera máxima del barrido diario por el bloqueo; la corrida horaria nunca espera |
| `RENTALS_PRUNE_DAYS` | 21 | días sin publicarse antes de salir del directorio |
| `RENTALS_STALE_OFFER_DAYS` | 4 | caducidad por ausencia sólo cuando el portal terminó una cosecha completa y exitosa; no aplica a fuentes parciales ni al modo horario |
| `RENTALS_USD_UYU` | — | fija la cotización (útil para probar) |

El País vuelve a tener variables propias, ahora que importa:

| variable | por defecto | qué hace |
|---|---|---|
| `RENTALS_ELPAIS_ENABLED` | `1` | `0` devuelve el adaptador a `external_only`: cero peticiones, cero filas, la tarjeta de "consulta externa" en la página. Es el interruptor para el día que se retire el permiso |
| `RENTALS_EP_PAGE_SIZE` | 500 | avisos por página de `results`; el portal acepta ese tope |
| `RENTALS_EP_MAX_PAGES` | 40 | presupuesto por departamento (~13× el más grande). Si un departamento lo agota, la corrida deja de declararse completa |
| `RENTALS_EP_FAST_PAGES` | 1 | páginas por departamento en el repaso horario |
| `RENTALS_EP_INIT_GAP_MS` | 7000 | separación entre búsquedas **que hay que abrir**. Una corrida que reutiliza todos los identificadores no espera nada |
| `RENTALS_EP_CHATS_FILE` | `<temp>/cambio-uruguay-elpais-chats.json` | dónde se guardan los identificadores de las búsquedas entre corridas. Si falta o está corrupto, la corrida las abre de nuevo; se puede **sembrar a mano** con identificadores abiertos desde un navegador |
| `RENTALS_EP_USER_AGENT` | UA de Chrome | la UA con la que se habla con el portal. **Es la única fuente que no manda `CambioUruguayBot/1.0`**: desde el VPS esa cadena cobra 403 y una de navegador llega a la app. La identificación va en la cabecera `x-cambio-uruguay-bot` |
| `RENTALS_EP_BROWSER` | `1` | `0` deja la fuente en HTTP plano: se abren las 3 búsquedas que Cloudflare deja pasar y nada más |
| `RENTALS_EP_CHROME` | — | ruta al Chrome a usar. Se prueban esta, `PUPPETEER_EXECUTABLE_PATH`, `/usr/bin/google-chrome-stable` y por último el Chromium propio de puppeteer |
| `RENTALS_EP_BROWSER_BUDGET_MS` | 360000 | techo duro de toda la fase de navegador. Un Chrome colgado en este VPS no es un job lento, es una caída |

alquileres.uy (sólo la corrida completa; ver la sección "alquileres.uy" arriba):

| variable | por defecto | qué hace |
|---|---|---|
| `RENTALS_AU_ENABLED` | `1` | `0` apaga la fuente: cero peticiones, cero filas |
| `RENTALS_AU_MAX_AGE_DAYS` | 180 | un aviso sin actualizar en más días que esto no se publica (y, con `complete`, caduca) |
| `RENTALS_AU_MAX_DETAILS` | 250 | fichas `<ref>.ver.uy` por corrida; las que no se leen publican la tarjeta sola |
| `RENTALS_AU_DETAIL_MINUTES` | 12 | tope de reloj para leer fichas |

TikTok (sólo la corrida completa; ver la sección "TikTok" arriba):

| variable | por defecto | qué hace |
|---|---|---|
| `RENTALS_TIKTOK_ENABLED` | `1` | `0` apaga la fuente: cero peticiones, cero filas |
| `RENTALS_TIKTOK_PROXY` | primera línea de `proxy.txt` | proxy (`host:port` o URL `http://`/`socks5://`) para el navegador. **Sin proxy TikTok no lista nada desde la IP del VPS** y la nota de la corrida lo dice |
| `RENTALS_TIKTOK_TAGS` | `alquilermontevideo,alquileruruguay,alquileresmontevideo,alquilermvd,alquileresuruguay` | hashtags de descubrimiento (`/tag/<tag>`, permitido por robots) |
| `RENTALS_TIKTOK_ACCOUNTS` | `inmobiliariaalquilar` | cuentas semilla; se suman al registro `rentaltiktokaccounts` |
| `RENTALS_TIKTOK_VIDEOS` | — | videos sueltos separados por coma (`vt.tiktok.com/…` o la URL canónica), leídos por HTTP plano sin navegador; sus autores entran al registro |
| `RENTALS_TIKTOK_MAX_ACCOUNTS` | 60 | cuentas leídas por corrida, nunca leídas primero y después la más vieja; si el registro supera el tope la corrida no es `complete` |
| `RENTALS_TIKTOK_TAG_PAGES` | 3 | páginas de 30 por hashtag, en Chrome por el proxy |
| `RENTALS_TIKTOK_EMBED_GAP_MS` / `RENTALS_TIKTOK_EMBED_BUDGET_MS` | 2000 / 360000 | pausa entre cuentas y techo de la lectura de cuentas por la inserción del creador (6 min); cinco fallas de red seguidas la cortan |
| `RENTALS_TIKTOK_MAX_AGE_DAYS` | 45 | ventana desde `createTime`: un video más viejo no se publica (los videos no se bajan cuando la vivienda se alquila) |
| `RENTALS_TIKTOK_GAP_MS` | 2000 | separación entre cargas de página en el navegador |
| `RENTALS_TIKTOK_BROWSER_BUDGET_MS` | 900000 | techo duro de la fase de navegador (15 min), lanzamiento incluido; al vencer se cierra Chrome con lo leído y la corrida no es `complete` |
| `RENTALS_TIKTOK_CHROME` | — | ruta al Chrome; se prueban esta, `RENTALS_EP_CHROME`, `PUPPETEER_EXECUTABLE_PATH`, `/usr/bin/google-chrome-stable`, `/usr/bin/google-chrome` y por último el Chromium de puppeteer (que en el VPS no arranca: `GLIBC_2.25`) |
| `RENTALS_TIKTOK_USER_AGENT` | UA de Chrome | la UA de las peticiones HTTP planas (página de video, enlace corto); la identificación viaja en `x-cambio-uruguay-bot` |

Instagram y Facebook Reels (sólo la corrida completa; ver la sección "Instagram y Facebook Reels" arriba):

| variable | por defecto | qué hace |
|---|---|---|
| `RENTALS_INSTAGRAM_ENABLED` / `RENTALS_FBREELS_ENABLED` | `1` | `0` apaga la red: cero peticiones, cero filas |
| `RENTALS_INSTAGRAM_ACCOUNTS` | `inmobiliariaalquilar` | cuentas semilla; los handles del registro de TikTok entran solos como candidatas |
| `RENTALS_INSTAGRAM_MAX_ACCOUNTS` | 40 | cuentas por corrida: semillas y activas primero (la leída hace más tiempo), después candidatas |
| `RENTALS_INSTAGRAM_MAX_NEW_POSTS` | 12 | posts nuevos leídos por cuenta (un perfil muestra 12) |
| `RENTALS_INSTAGRAM_REFRESH_DAYS` | 3 | un post conocido se vuelve a leer pasados estos días (portada nueva, "ALQUILADO") |
| `RENTALS_SOCIAL_CLAIM_DAYS` | 10 | vida de un reclamo de la guarda de copias desde la última vez que se vio al dueño; igual a `RENTAL_STALE_DAYS` del app |
| `RENTALS_INSTAGRAM_GAP_MS` / `RENTALS_INSTAGRAM_BUDGET_MS` | 2500 / 1200000 | pausa entre páginas y techo de la fase de navegador (20 min) |
| `RENTALS_INSTAGRAM_PROXY` / `RENTALS_FBREELS_PROXY` | — | proxy del Chrome; sin él, la IP del VPS (medido: contesta) |
| `RENTALS_INSTAGRAM_MAX_AGE_DAYS` / `RENTALS_FBREELS_MAX_AGE_DAYS` | 45 / 45 | ventana desde la fecha del post |
| `RENTALS_FBREELS_QUERIES` | doce búsquedas (alquiler montevideo, … alquiler punta del este) | búsquedas de video (`/watch/search/?q=…`) |
| `RENTALS_FBREELS_TAGS` | `alquilermontevideo,alquileruruguay` | páginas de hashtag |
| `RENTALS_FBREELS_GAP_MS` / `RENTALS_FBREELS_BUDGET_MS` | 2500 / 360000 | pausa entre páginas y techo de la fase de navegador (6 min) |
| `RENTALS_SOCIAL_CHROME` | — | ruta al Chrome de las tres redes (antes que `RENTALS_TIKTOK_CHROME`/`RENTALS_EP_CHROME`) |

## La página

`app/pages/alquileres-uruguay.vue` + `app/server/api/rentals/index.get.ts`.

Desde 960 px, los filtros se presentan en una barra lateral izquierda de 304 px, junto al
encabezado y los resultados. La barra acompaña el desplazamiento dentro del catálogo; su
contenido tiene scroll propio y Buscar/Limpiar permanecen fuera de ese scroll. Los grupos
avanzados están siempre disponibles y hay un único formulario y una única acción de búsqueda.
Aplicar o limpiar desde la barra lateral lleva el foco al inicio de los resultados renovados.
En pantallas más pequeñas se conserva el botón fijo inferior y el panel de pantalla completa:
editar sigue siendo un borrador, cancelar conserva la posición y aplicar actualiza la búsqueda.
La barra de escritorio queda oculta por CSS en móvil también antes de la hidratación.

El mapa conserva un máximo de 3000 puntos livianos; al seleccionar uno solicita sólo esa
propiedad a `GET /api/rentals/propiedad/[key]`, con los mismos filtros de la búsqueda. La ficha
Vue muestra foto, dirección, características, alquiler, gastos comunes, total mensual,
publicador, última lectura y enlaces con precios por portal. Cada costo y condición pertenece
al `matchingOffer`; un gasto desconocido no se presenta como cero. Permite guardar con el
mismo sistema de favoritos de la lista. En escritorio se ubica sobre el lateral del mapa;
en móvil es una ficha inferior con scroll propio, por encima del botón fijo de filtros.
Cierre y enlace al aviso quedan siempre accesibles. Cerrar devuelve el foco al marcador
cuando sigue visible, sin recentrar el mapa. Al abrir la ficha, el punto seleccionado se desplaza
al área que queda visible, conservando el zoom. No repetimos el título como dirección cuando
el portal usó el mismo texto en ambos campos. Cambiar de propiedad cancela la lectura anterior;
cambiar la búsqueda o salir del mapa cierra la ficha. El endpoint aplica visibilidad de 10 días,
proyecta sólo campos públicos (también dentro de ofertas), devuelve 404 si ya no coincide y
503 ante un fallo de lectura. Nunca incorpora los registros completos a todos los puntos.

**Fuentes y cobertura** usa `coverage` de la respuesta pública, calculada sobre todas las
propiedades visibles y sus ofertas vigentes, sin los filtros de la búsqueda. Cada propiedad
cuenta una vez por fuente; la suma puede superar el total único. `computedAt` fecha el conteo.
`meta.sources[].listings` conserva otro significado: avisos leídos en el último repaso full/fast,
no inventario acumulado. No se usa como cifra de cobertura. Si falla el cálculo, `coverage` es
`null` y la página indica que no está disponible; cero sólo aparece tras un conteo válido.
Los fallos de lectura de cada fuente se informan aparte, sin prometer avisos guardados inexistentes.
`meta.sources[].access: external_only` identifica una consulta externa: sustituye el contador
por su etiqueta, conserva el enlace y no participa en la alerta de fuentes caídas ni en el
encabezado de portales activos. No se interpreta el cero técnico del adaptador como inventario
del portal externo.

A diferencia de `/api/chairs` —unos cientos de filas que viajan enteras y se filtran en el
navegador—, acá son decenas de miles: **todo** el filtrado, el orden, las facetas y la mediana se
resuelven en Mongo contra los índices compuestos del modelo. Las filas cuyos avisos dejaron de
aparecer se excluyen por `lastSeen` (10 días) aunque el documento siga existiendo.

Las búsquedas con filtro y las páginas 2+ salen `noindex, follow`: las facetas se multiplican en
millones de URLs y cada una es una copia delgada de la misma página.

## Probarlo

### Experiencia de la ficha individual (2026-09-05)

La tarjeta del directorio, el panel del mapa y el comparador de favoritos enlazan a
`/alquileres/[key]`. La ficha se renderiza en el servidor y conserva un enlace de regreso a la
búsqueda mediante `sessionStorage`, validado contra la ruta del directorio y sus filtros conocidos.
Compartir copia una URL canónica sin esos parámetros. Los enlaces a los portales siguen disponibles.

Cada oferta conserva su precio, gastos comunes, anunciante, condiciones y fechas. Cambiar de aviso
actualiza el resumen, el contacto y el planificador sin mezclar alquiler y gastos de portales
distintos. Las portadas se atribuyen a sus fuentes; si una falla se intenta la siguiente. La ficha
incluye las fotografías disponibles en la lectura; el contacto permanece en el portal original. Cuando hay contradicciones detectadas o una
identidad compartida, la ficha lo advierte antes de presentar los datos.

El planificador permite estimar servicios, gastos comunes ausentes, extras de entrada y presupuesto
mensual en pesos. No presupone comisiones ni garantías obligatorias, no trata valores ausentes como
cero y no guarda ni envía lo escrito. La lista para la visita permite marcar lo confirmado y copiar
una consulta para pegar voluntariamente en el contacto del aviso; no envía mensajes. El contacto y
el favorito permanecen visibles al pie en móvil. Hay traducciones de interfaz ES/EN/PT.

Validación local del lanzamiento de fichas `951f3fc`: 5.258 pruebas de app aprobadas y ocho pruebas Mongo opcionales omitidas en la
suite local; los pipelines nuevos además se ejecutaron contra Mongo real sin escrituras. Backend:
1.526 aprobadas, una omitida. Revisión visual/interactiva en Chrome, 320/390/1440 px, claro/oscuro y
tres idiomas: sin desbordamiento ni errores JS. Se probaron números editados, cambio de oferta,
GC desconocidos, todas las fotos caídas, tasa ausente, regreso saneado y acciones táctiles de 44 px.
Las pruebas E2E del directorio incorporan el recorrido hasta la ficha y de vuelta, así como el
presupuesto y el contacto fijo móvil. La comprobación pública de ese lanzamiento está fechada
al inicio de este documento; no valida todavía los cambios posteriores de agrupación.

```bash
npx ts-node scripts/oneoff/rentals_probe.ts   # lectura real: revisar los presupuestos antes de ejecutarlo
npx vitest run tests/rentals/                 # parsers con fixtures + dedupe + retención + store
cd app && npx vitest run tests/unit/rentals.test.ts
```

El probe existente limita InfoCasas y ML a tres páginas por consulta; Casasweb usa
`RENTALS_CW_MAX_PAGES`; El País, `RENTALS_EP_MAX_PAGES`. Casasweb recorre las
combinaciones de
departamento/tipo del barrido completo, aun con una página por combinación. El probe no escribe
en DB; las pruebas con fixtures no realizan peticiones de red.

El build raíz necesita `sheet_key.json`, archivo ignorado y exclusivo del entorno del servidor
que importa `sync_sheet.ts`. Si falta localmente, `npm run build` reporta ese módulo ausente;
no se crean credenciales falsas ni se modifica el build para ocultarlo.


## Contacto comercial y dueño directo — 2026-09-07

El usuario autorizó incorporar contactos publicados explícitamente por el anunciante y perfiles
comerciales de inmobiliarias. Esta excepción se limita a `agency`, `publicContact` y `ownerDirect`
por **oferta propia**, con URL de procedencia y fecha real. Las descripciones siguen depuradas;
los datos de contacto ocultos en JSON, contactos de perfiles privados y datos de sesión siguen
excluidos. No se contacta automáticamente a ninguna persona.

InfoCasas identifica agencias por ID nativo y publica email comercial visible en su perfil;
Ver teléfono requiere login y no se usa. Casasweb publica WhatsApp en su bloque comercial propio.
El País publica `tel:` con el ID del aviso en el HTML de la ficha: se exige coincidencia de
canonical e ID, sin copiar `contact.phone` ni `sourceAgency.emails` del JSON del buscador.
La clasificación particular no certifica dueño: hace falta declaración propia explícita, sin
contradicciones con intermediación. Datos sin inspeccionar pueden conservarse sólo para el mismo
aviso compatible, sin cambiar su fecha; una retirada explícita los limpia.

Contrato completo, límites de frescura, fuentes corroboradas y comandos de actualización:
[PROPERTY_ADVERTISERS.md](./PROPERTY_ADVERTISERS.md).

## Higiene del índice — 22 de setiembre de 2026

**Lo medido.** Las fichas `/alquileres/<slug>` son `index, follow` y 9.647 de ellas estaban en el
sitemap, mientras Search Console mostraba ~40 con alguna impresión en 28 días. Es inflar el índice:
Google reparte su presupuesto de rastreo entre miles de páginas que nadie busca, y el hub
`/alquileres-uruguay` compite contra sus propias hijas vacías. La regla de corte ya estaba escrita
en el plan de directorios (`docs/seo/2026-09-16-directorios-de-producto-plan.md` §8): a las 8
semanas, una ficha con menos de 5 impresiones pasa a `noindex` y el hub se conserva.

**La regla, exacta.** Una ficha con **56 o más días** desde que NOSOTROS la vimos por primera vez
(`firstSeen` de la propiedad, no la fecha de publicación del portal: mide cuánto tiempo tuvo Google
para rastrearla en este sitio) y con **menos de 5 impresiones en los últimos 56 días** (datos
finales de Search Console) responde `noindex, follow`, conserva su canónica y sale del sitemap. Las
fichas jóvenes no se juzgan: a menos de 8 semanas sus impresiones miden la cola del rastreo, no la
demanda. El hub no se toca.

**La lista la escribe el backend.** `currency-gsc` (`classes/gsc/indexAllowlist.ts`) hace una
consulta más a Search Analytics —dimensión `page`, filtro `contains /alquileres/`, ventana de 56
días, hasta 25.000 filas— y guarda UN documento en la APP DB `seoindexallowlists`
(`{ family: 'alquileres', asOf, windowDays: 56, minImpressions: 5, urls, rowCount, complete }`):
las rutas que SÍ tienen demanda. Los espejos `/en` y `/pt` que Search Console todavía recuerde se
pliegan a la ruta española (el sujeto es la vivienda). Modelo en los dos lados
(`classes/models/SeoIndexAllowlist.ts`, `app/server/models/SeoIndexAllowlist.ts`), con paridad
vigilada por `tests/gsc/index_allowlist.test.ts`.

**La ausencia nunca es un veredicto.** Cero filas, un error de la API, una respuesta que llegó al
tope de filas (`complete: false`) o una lista que se achicó a menos del 30 % de la guardada (la
misma guarda de "snapshot flaco" del panel) **no escriben nada** y conservan el documento anterior.
Del lado del app (`app/utils/rentalIndexHygiene.ts`, `rentalListingIndexable`), un documento
ausente, incompleto o con más de 14 días (`asOf`) vale "sin cambio": todo queda indexable, que es
exactamente lo que había antes. La única forma de que una ficha baje a `noindex` es que sea vieja Y
que una lista fresca y completa no la nombre. Una fecha de alta ilegible tampoco condena.

**Una sola función para la página y el sitemap.** `GET /api/rentals/ficha/[key]` aplica
`withRentalIndexHygiene` sobre la ficha ya armada (`seo.indexable = false` y
`seo.reasons` suma `no_search_demand`; la página lo convierte en la meta robots como cualquier otra
razón) y `loadRentalSitemapUrls` corta con la MISMA regla antes de armar el dossier. El app relee la
lista una vez por hora por proceso (`app/server/utils/rentalIndexAllowlist.ts`), memorizando también
el `null`.

**Qué esperar.** Con la lista fresca, el sitemap de alquileres baja del orden de los 9.600 a las
fichas jóvenes más las que Search Console vio; una ficha vieja sin impresiones responde
`<meta name="robots" content="noindex, follow">` con su canónica intacta. Se mide por cobertura en
Search Console (páginas indexadas de la familia), no por clics: por eso no lleva fila en
`docs/seo/experiments.json`.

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


## Ficha: snippet, ficha caída, copias y frescura — 8 de noviembre de 2026

Medido antes del cambio (auditoría del 8/11):
- Títulos de 72 a 109 caracteres con el precio después del carácter ~60, el barrio en las
  mayúsculas del portal («POCITOS») y una descripción que repetía el título sin gastos comunes ni
  total.
- Las búsquedas por dirección son la intención declarada más grande del grupo (posición ~9, CTR
  0,7 %).
- 119 de 931 vistas uruguayas de fichas (12,8 %) caían en «ya no está» sin nada para seguir.
- «Otras propiedades para comparar» listaba copias del mismo apartamento.

Se mide como experimento `fichas-alquiler-calle-precio-total-y-miga-al-barrio` en
`docs/seo/experiments.json` (rutas `/alquileres/` y `/alquiler/`).

- **Título y descripción** (`utils/rentalPageSnippet.ts`).
  - El título es el primer candidato de ≤ 60 caracteres, en este orden: calle + barrio con «en
    alquiler», calle + barrio, barrio + departamento, barrio con «en alquiler», barrio.
  - La calle nunca va sin el barrio, y sólo con un número de puerta de 2 a 5 dígitos que el aviso
    publica: nunca un Plus Code, una esquina, «18 de Julio», «km», «al 1300» ni un código postal.
  - La ficha deja sin el sufijo « | Cambio Uruguay» (`titleTemplate: '%s'`) sólo el título que arma
    este módulo; una ficha caída lo conserva.
  - La descripción (≤ 155 caracteres) dice alquiler + gastos comunes = total cuando se conocen: un
    0 publicado es «sin gastos comunes», y si no hay dato dice «gastos comunes no informados».
- **Nombres de lugar** (`utils/rentalDisplayPlace.ts`).
  - Sólo para mostrar: «Pocitos», «Punta del Este», nunca «POCITOS» ni «60 m2 60 m2».
  - `property.neighborhood` sigue siendo la clave de filtros, zona oficial y enlace al barrio.
  - La miga y el BreadcrumbList enlazan la página del barrio cuando es indexable.
- **Barrios basura fuera** (`utils/rentalBarrioName.ts`). Es copia a mano de
  `plausibleCasaswebNeighborhood` (`classes/rentals/sources/casasweb.ts`), y
  `tests/unit/rentalBarrioNameParity.test.ts` las compara corriendo las dos: se cambian juntas. Como
  `casasweb.ts` y `normalize.ts` están en `appContracts` de `deploy.yml`, una edición sólo de backend
  corre también la suite del app.
- **Direcciones fuera de los selectores** (`utils/rentalBarrioOption.ts`). Es una regla sólo del
  app y **no** entra en el contrato de paridad de arriba.
  - Qué hace: dejan de ofrecer direcciones guardadas como barrio los cuatro selectores de barrio de
    los alquileres:
    - el del directorio (`facets.neighborhoods` de `/api/rentals`);
    - el de zonas (`components/rentals/zones/Explorer.vue`, en el directorio, `/alquiler-ideal-uruguay`
      y `/barrios-alquileres-uruguay`);
    - el de `/oportunidades-inmobiliarias-uruguay` por presupuesto (`BudgetRentals.vue`);
    - el del estimador que tuvo `/analisis-alquileres-uruguay` hasta el 30/12/2026.
  - El de zonas no filtraba nada antes, así que además deja de ofrecer superficies y "Uruguay", la
    regla de las páginas de barrio. En todo el país (apartamentos) pasa de 1.025 zonas a 426, y en
    Montevideo de 547 a 127. Una zona ya elegida sigue en la lista mientras el selector está abierto.
  - Por qué pasaba: la tarjeta de Mercado Libre trae "<calle>, <barrio>, <departamento>" y en el
    interior suele saltear el barrio, así que "Sarandí 888, Maldonado" guardaba "Sarandí 888".
  - Medido el 8/11: eran 153 de los 647 nombres que ofrecía el selector del directorio (68 de 205 en
    Maldonado, 40 de 55 en Paysandú). Leyendo fuente por fuente, Montevideo tenía 77 más.
  - Precisión antes que cobertura:
    - Quedan la calle pelada ("Leandro Gómez") y la esquina sin marca ("Ituzaingó y Sarandí").
    - Los lugares reales con forma de dirección se exceptúan por nombre: localidades del árbol de
      Mercado Libre como "Ruta 37 Y 9" y "Kilometro 18", y barrios de la IM como "Km 16 Cno.
      Maldonado".
    - El nombre de un asentamiento ("Barrio 2000", "Villa La Ruta", "Fracc. Cno. Andaluz Y R.84")
      puede llevar un tipo de vía o un número; las demás marcas de una dirección valen igual.
    - Un nombre con la codificación rota (el "Malvín Norte" que llegó con "Ã") no se ofrece.
    - Validado contra los 1.850 nombres distintos del árbol de Mercado Libre, las 595 localidades
      del INE (con sus otros nombres) y 2.703 lugares de OpenStreetMap. Sólo esconde "Otras",
      "Uruguay", manzanas, códigos de relevamiento y dos plazas.
  - Alcance: sólo los selectores. La ficha nombra la calle a propósito (experimento
    `fichas-alquiler-calle-precio-total-y-miga-al-barrio`, hasta el 6/12) y las páginas de barrio
    siguen con `utils/rentalBarrioName.ts`. Una URL que ya filtra por una dirección sigue andando. Al
    cerrar el experimento, decidir si la ficha también la usa.
  - El selector del directorio lee los 5.000 barrios con más avisos, filtra y recién ahí corta en
    250. Antes el corte iba primero, y lo descartado ocupaba lugares de lo leído (con empates por
    orden alfabético, una superficie va antes que cualquier barrio con los mismos avisos):
    - leyendo 250, Montevideo terminaba en los barrios con 4 avisos;
    - leyendo 1.000 (#276), en los de 2, porque las superficies de Casasweb solas pasaban de 1.000
      nombres distintos; Retiro y Chacarita, con un aviso cada uno, seguían afuera.
- **«Avisos recientes» del barrio** (`/alquiler/<departamento>/<barrio>`).
  - Lee las 80 filas más recientes por `freshAt`, forzando el índice
    `{department, neighborhood, priceUyu}`.
  - Cada tarjeta pasa el mismo control de calidad que la ficha indexable.
  - Una tarjeta por vivienda; dos propiedades que comparten un aviso no ganan tarjeta.
- **Ficha caída** (404, noindex, follow).
  - La API responde el 404 con `{gone, lookalike, similar ≤ 6, barrioLink}` en el cuerpo, sin
    lanzarlo, porque Nitro fuerza `no-cache` en un 404 lanzado.
  - Se cachea 5 min sólo el 404 que trae alternativas (`s-maxage=300`). Un 404 pelado dura 30 s y un
    503 nunca se guarda.
  - Cada lectura está topada en 3 s (`RENTAL_GONE_QUERY_MAX_MS`); si una falla, sale el 404 simple.
  - Orden en pantalla: «Dejó de verse el…», la copia viva («Puede ser la misma vivienda…»), los
    enlaces al barrio y las parecidas.
  - Una clave ya podada busca el prefijo `<departamento>-<barrio>` más largo entre todos los barrios
    conocidos, y sólo enlaza el barrio si es indexable.
- **Copias en las listas de recomendación** (`utils/rentalLookalike.ts`).
  - SÓLO para mostrar: nunca identidad, unión ni alertas.
  - Regla: título plegado de 60 caracteres + dormitorios + baños + precio y moneda exactos, con
    superficie a ±10 % (o ±5 % obligatoria si el título es genérico).
  - Las coordenadas sólo vetan, entre puntos de InfoCasas/El País a más de 300 m; los pines de ML
    pueden estar a ~1 km.
  - Segunda regla: mismo anunciante + misma coordenada + mismo precio, dormitorios y baños (la
    inmobiliaria que publica una unidad en tres barrios).
- **Frescura** (`utils/rentalSeenLabel.ts`).
  - Los días se cuentan en UTC contra `renderedAt`, así servidor y cliente dicen lo mismo.
  - Hoy y ayer: «Visto hoy/ayer en <portal>».
  - De 2 a 4 días: «No lo volvimos a ver desde hace N días».
  - 5 o más: tono de aviso.
- **Condiciones no declaradas.** Los filtros de mascotas, dueño directo y garantías avisan que sólo
  cuentan los avisos que lo declaran. En la ficha, «El aviso no lo dice: preguntale al anunciante».
- **Estafas.** En avisos de Facebook, TikTok, Instagram o dueño directo, «Antes de coordinar la
  visita» suma tres líneas (no pagar seña antes de ver y firmar, pedir título o autorización, un
  precio muy bajo es señal) con enlace a `/alquilar-en-uruguay#estafas`.
- **Compartir** (`utils/rentalShareText.ts`). `navigator.share` lleva título, texto con alquiler +
  gastos comunes = total, y la URL canónica.
- **Medición.**
  - `LINK_AREAS`: `rental_gone`, `rental_similar`, `rental_insight`, `rental_breadcrumb`,
    `rental_barrio`.
  - Más valores fijos de `data-cta` en los botones de ficha y directorio, que
    `tests/unit/rentalMeasurement.test.ts` controla.
  - La dimensión `cta` tiene que estar registrada en GA4 (lo hace el dueño, no es retroactivo).
- **Gastos comunes del texto.** `offers[].commonExpensesSource: 'description'` viaja en la
  proyección pública y se etiqueta «según la descripción del aviso». Queda inerte hasta
  `RENTALS_GC_FROM_TEXT=1` (ver «Variables de entorno»).

## «Alquileres económicos» salía vacío — 7 de diciembre de 2026

No estaba vacío: tardaba. `/api/rentals/budget` arma el universo entero de alquileres baratos
(hasta 25.000 viviendas con su descripción) y lo guardaba 60 s; medido en producción ese día,
rearmarlo llevaba 11,6–12,9 s, así que casi toda visita pagaba el rearmado. Y la pestaña esperaba
la respuesta con un `await` antes de dibujar nada: entre 5 y 15 s de lugar en blanco, que se leían
como «no hay avisos».

Dos arreglos, uno por causa:

- **El servidor ya no hace esperar** (`app/server/utils/staleWhileRefresh.ts`): el catálogo vale
  cinco minutos y, pasado eso, se sirve como está mientras UN rearmado corre atrás (hasta seis
  horas; la cosecha que lo cambia es horaria). El vencimiento por `lastSeen` y los reportes de
  disponibilidad se aplican por pedido, nunca se guardan. Un rearmado de fondo que falla conserva el
  valor anterior y lo reintenta el pedido siguiente.
- **La pestaña se dibuja ya** (`lazy: true` en `components/rentals/BudgetRentals.vue`): el
  servidor sigue esperando la respuesta (el HTML sale con sus avisos), pero llegando por la pestaña
  se ve el esqueleto de las tarjetas mientras llega.
