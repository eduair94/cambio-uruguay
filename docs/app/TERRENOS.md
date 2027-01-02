# Terrenos en venta

`/terrenos-en-venta-uruguay` (lista, mapa y ficha) y `/oportunidades-terrenos-uruguay`. Diseño y nicho:
`docs/superpowers/specs/2026-12-26-terrenos-en-venta-design.md`.

Lo que el vendedor escribe en el texto (financiación, entrega, permuta y otros) sale de `classes/advertfacts/`: ver
`docs/app/DATOS_DEL_AVISO.md`.

## De dónde sale

`sync_terrenos.ts` (`currency-terrenos`, a los :32 de las 0, 8, 12, 16 y 20 UTC). Cada lista de cada portal (38 de
InfoCasas, 3 de Casasweb) se lee entera cuando pasaron 20 h desde la última vez; de las demás, sólo lo más nuevo.
Todas las corridas vuelven a comparar.

InfoCasas entero son ~530 páginas y desde el VPS cada una tarda unos 8 s: cerca de una hora y media, con tope de dos.
Por eso **cada lista se guarda apenas termina** y lleva su propia fecha (`landmetas`, `key: "sources"`): una corrida
cortada no pierde lo leído y la siguiente empieza por lo que falta, lo pedido hace más tiempo primero. Una lista que no
vino entera espera 10 h, así una página que siempre falla no cuesta la lista cinco veces por día. `sourceReadAt` del documento
público es la fecha de la lista más atrasada, y es lo que vigila `classes/freshness`.

| Archivo | Qué hace |
|---|---|
| `sources/infocasas.ts` | `/venta/terrenos` y `/venta/chacras-o-campos` por departamento, más nuevos primero (~530 páginas). El listado nacional no se usa: un nombre que el portal no conoce contesta con todo el país, así que cada página tiene que probar que es de su departamento |
| `sources/casasweb.ts` | las tres listas nacionales y la ficha de cada aviso; la tarjeta sola no se publica. Una ficha se relee a los 10 días (80 por corrida, la más vieja primero) y mientras tanto vale la anterior; una que no contesta o no dice nada descansa 3 días |
| `area.ts`, `price.ts` | superficie y precio juntos (`readLand`): el campo del portal no dice su unidad |
| `facts.ts` | lo que el vendedor escribe: servicios, frente, esquina, FOS, distancia al mar, condiciones del título |
| `project.ts` | la fila pública, campo por campo, o el motivo por el que el aviso no se publica |
| `zones.ts` | zona propia y la que la contiene (`zones`: buscar «Punta del Este» trae también «Golf»), punto compartido, título que nombra otro lugar, ancla de cada zona en el mapa |
| `compare.ts` | la comparación con lotes parecidos |
| `rent.ts`, `growth.ts`, `soil.ts` | construir y alquilar; censo y catastro; categoría de suelo e inundación |
| `verdict.ts` | qué es una oportunidad (`LAND_POLICY`, todos los límites juntos) y el orden |
| `catalog.ts` | arma el directorio entero, sin red ni base |
| `store.ts` | lo guardado: escribe sólo lo que cambió |

APP DB: `landlistings` (privada, el aviso crudo con sus precios), `landsoils` (privada, por punto),
`landcatalog` (pública, una fila por aviso) y `landmetas` (`uy-land` público, `sources` estado del job).

Como la superficie, el precio y los datos se resuelven al armar el directorio y no al leer, un lector mejor
se aplica a todo lo guardado sin volver a pedir nada (`--analyze-only`).

## Lo que se midió antes de creerle (InfoCasas entero, 10.567 avisos, 26/12/2026)

- **La superficie.** En terrenos el campo trae m², salvo cientos con hectáreas («3»), un «7.440» cortado
  en el punto (7) o un relleno (1). En rurales trae hectáreas, salvo las que alguien cargó en m². El texto
  del aviso lo confirma en 6.778; si lo contradice queda `conflict` y no se compara; si nada lo aclara, no hay
  superficie.
- **Los m² construidos** del formulario repiten los del lote en ~1.700 de 1.873 avisos: ahí no dicen nada
  (`builtSurface`). Creerles dejaba afuera a uno de cada cuatro lotes.
- **El precio.** 32 rurales publican el precio de una hectárea (se multiplica sólo si el texto da la
  superficie), 29 la entrega de un lote financiado y 102 un relleno.
- **La comparación.** Hasta 14 lotes de otros anunciantes (2 por anunciante, uno por terreno repetido), de
  la zona o la que la contiene, entre 1/2,5 y 2,5 veces la superficie, ajustados por tamaño (el doble de
  superficie pide 20 % menos por m²) y pesados por parecido y distancia. Cada lote se predijo con los de
  otros vendedores:

  | p75/p25 − 1 de los parecidos | Lotes | Error mediano |
  |---|---|---|
  | hasta 0,30 | 651 | 15 % |
  | hasta 0,45 | 1.362 | 17 % |
  | hasta 0,60 | 2.017 | 19 % |
  | hasta 0,80 | 2.574 | 21 % |
  | todos | 5.121 | 28 % |

  Por eso una oportunidad pide 0,60 como máximo y 20 % de diferencia como mínimo. En chacras el error es de
  27 % y se pide 30 %, siempre exploratoria. Un campo no se compara: su precio depende del suelo.
- **El título en otro lugar.** «Barra de Portezuelo» archivado en Punta Negra, «Villa Serrana» en Minas: la
  comparación con el barrio equivocado inventaba gangas. `titlePlace` lo dice y lo saca de comparaciones y
  oportunidades.

## Reglas que no se tocan sin volver a medir

- El motivo «la zona crece» no alcanza solo, y sólo cuenta el censo de la propia localidad, no el de la que la
  contiene. Montevideo es una sola localidad para el censo: ahí no hay dato.
- Un descenso de viviendas entre censos suele ser un límite redibujado: no se publica.
- El alquiler anual y el de enero son dos cifras y nunca se suman.
- `roomUsdM2: 1500` es un límite **propio**: no hay costo de construcción por m² oficial en Uruguay.
- **La ubicación de InfoCasas (28/12/2026).** `showAddress: false` esconde sólo la **calle**: el portal dibuja el mapa
  igual, con un círculo si `pointType` es `true` (zona aproximada) y con un marcador si es `false`. Hasta ese día se
  descartaba el punto entero y la ficha decía que el aviso no tenía ubicación. Ahora el punto se guarda siempre, con
  `geo.around` si es una zona, y la calle oculta no se guarda ni se publica nunca.
- `land/Location.vue` (ficha y vista rápida) dice qué es lo que dibuja (`landSpot`, `utils/landDetail.ts`): el punto
  del aviso, un círculo de 75 m si es aproximado, uno de 300 m si varios avisos repiten el mismo punto, o la zona si no
  hay punto. En la vista rápida la pantalla completa es otro diálogo: la del mapa queda debajo del popup.
  «Ver en el mapa con los demás» abre el mapa del buscador con `?vista=mapa&ver=<clave del aviso o de la zona>`.
- Sin punto propio, el mapa del directorio dibuja las zonas desde que abre: escondidas hasta el zoom
  8, faltaban 275 de las 352 oportunidades (26/12/2026). Una zona sin lugar para su número se suma
  al número o al grupo que la tapa (`utils/mapZones.ts`) y se separa al acercarse: el mapa cuenta siempre todo.
- Los mapas oficiales no cubren todo el país: sin respuesta es «sin dato». Se consultan 250 puntos por corrida y
  duran 180 días.
- Un aviso sale cuando falta en dos lecturas enteras seguidas **de su propia lista**, cuando el portal lo muestra
  vendido o a los 10 días sin verse. Una lista cortada, con una página caída, con un paginador que no se entiende, vacía o
  con menos de la mitad de lo guardado no da de baja a nadie.
- **Dólares escritos con el signo de pesos (28/12/2026).** Los 11 avisos más baratos en pesos eran todos eso (una chacra
  de 5 ha con casa de seis dormitorios a «$ 790.000») y encabezaban el orden por precio. Un aviso en pesos que pide 85 %
  o más por debajo de sus parecidos sale del directorio (`dollarsInPesos`, motivo `currency`); sin comparables, sólo una
  chacra o un campo de menos de US$ 10.000. No se corrige el precio: se retira el aviso.
- La fila pública no lleva teléfono ni correo: el permiso de `PROPERTY_ADVERTISERS.md` es para viviendas.
- El video del aviso (`videoId`, sólo un id de YouTube válido) se publica en la ficha y carga recién al tocarlo.
- Las condiciones («vende la posesión», «se inunda») son una afirmación sobre un terreno con nombre: ante una negación
  («no siendo un área inundable») no se dice nada. La única marca de inundación de la primera versión, sobre 10.379
  avisos, era justamente una negación.

## Datos del INE y de Catastro

`classes/terrenos/localities.json` (viviendas 2011 y 2023, padrones baldíos, superficie construida desde 2015, por
localidad) lo genera `scripts/oneoff/build_land_localities.py <carpeta> <AAAA-MM>` a partir del padrón urbano abierto
de Catastro y de los censos publicados por el MVOT. Se rehace una vez por año.

## Probar

- `npx vitest run tests/terrenos`.
- `npx ts-node sync_terrenos.ts --dry-run --light --no-soil --report=<archivo>`: lee y arma sin escribir
  (necesita `APP_MONGO_URI`). Otros: `--full`, `--analyze-only`, `--soil=<puntos>`.
- `TERRENOS_INFOCASAS_ENABLED=0` / `TERRENOS_CASASWEB_ENABLED=0` apagan una fuente.
