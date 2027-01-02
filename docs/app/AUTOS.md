# Autos usados: directorio y oportunidades

Páginas: `/autos-usados-uruguay` (directorio), `/autos-usados-uruguay/<fuente>-<id>` (ficha,
`noindex`), `/autos-usados-uruguay/precios/<marca>-<modelo>` (los avisos y
precios del modelo, indexable con ≥ 10 avisos), `/autos-usados-uruguay/precios` (todos los modelos, por
marca) y `/oportunidades-autos-usados-uruguay`. Diseño y mediciones:
`docs/superpowers/specs/2026-09-16-autos-usados-directorio-y-oportunidades-design.md` (v1, sólo ML) y
`docs/superpowers/specs/2026-09-17-autos-fuentes-adicionales-design.md` (fuentes, catálogo, guía).

Lo que el vendedor escribe en el texto (financiación, entrega, permuta y otros) sale de `classes/advertfacts/`: ver
`docs/app/DATOS_DEL_AVISO.md`.

## Fuentes

| fuente | clave | contrato | usados (17/9) | lectura |
|---|---|---|---|---|
| Mercado Libre | `ml-` | puente `:9656`, `MLU1744` marca → modelo | ~16.300 | completa por marca |
| Facebook Marketplace | `fb-` | GraphQL de la página, Chrome con sesión (CDP) | ~50 nuevos/h | siempre parcial |
| Clasiautos | `clasiautos-` | `/wp-json/wp/v2/listings` (tema Listivo) | 218 | completa |
| Julio Automóviles | `julio-` | `/wp-json/wp/v2/cars` + taxonomía de años (Vehica) | 138 | completa |
| Shopping de Autos | `sda-` | `/wp-json/wc/store/v1/products` | 121 | completa |
| Carper | `carper-` | ídem en `usados.carper.com.uy` (precios en centavos) | 378 | completa |
| Usados Fidocar | `fidocar-` | sitemap + microdatos de cada ficha (Fenicio) | 105 | completa |
| Car One | `carone-` | HTML del listado con `carone_estado=96` | 218 | parcial (el orden cambia entre páginas) |
| Motorlider | `motorlider-` | sitemap + ficha (Fenicio, igual que Fidocar) | 50 | completa |
| Dueño Directo | `duenodirecto-` | listado paginado + ficha de cada aviso | 22 | parcial (hay avisos sin ficha propia) |

Descartadas y por qué: Gallito (el permiso de El País cubre sólo inmuebles), AG Automóviles y Go Select
(el mismo stock que publican en ML), clasificados.st (spam), heiwork y Trovit (agregadores),
Autodata/URUTAX (pago).

**Motorlider vende la seña, no el auto.** Su vidriera Fenicio publica como producto la reserva: el
`itemprop="price"` de los microdatos dice USD 500 en las 77 fichas y el precio del auto (USD 13.990)
sólo está en la ficha técnica (`data-codigo="precio-ficha"`) y en el precio tachado. El lector Fenicio
usa la ficha cuando existe y descarta cualquier auto por debajo de USD 1.000 / $U 40.000, que es una
seña y no un usado. También vende motos (10 de 77): sus marcas —KTM, Bajaj, Aprilia, Kymco, Piaggio—
no están en el diccionario de autos de ML, así que no se identifican y no entran.

Medido en la primera corrida (2026-09-18): de los 50 usados de Motorlider, **41 ya estaban en ML** y
quedan 9 propios; de los 22 de Dueño Directo, **ninguno** repite. Es la diferencia entre una
automotora y un clasificado de particulares, y es la razón de sumar el segundo.

**Dueño Directo** es el otro extremo: avisos de particulares, `sellerType: "private"`. Su paginador
sigue contestando pasado el último aviso (la página 5 y la 6 devuelven tarjetas repetidas), así que la
barrida corta cuando una página no agrega nada nuevo. Las tarjetas cuyo enlace no tiene slug —el sitio
las renderiza sin ficha propia— se cuentan en la nota y se descartan: sin permalink no hay fila
publicable. El host es IDN y todas las URLs, las suyas y las nuestras, van en punycode
(`vehiculos.xn--dueodirecto-3db.com.uy`); los nombres de sus fotos traen espacios y se guardan
codificados.

**Está apagada desde diciembre de 2026.** Su certificado TLS venció el 20/11/2026 y el sitio no lo renovó;
el 17/12 fue la última lectura buena y el 31/12 el host ya no aceptaba conexiones por https (el dominio
principal sigue, pero ahí `/vehiculos` es 404). El job verifica siempre el certificado, sin excepciones:
OpenSSL informa un solo error por cadena, así que «vencido» no prueba que lo demás esté bien. La nota de la
corrida dice por qué falló. Cuando el sitio vuelva con un certificado válido, la fuente vuelve sola.

Todas las fuentes que no son ML se **identifican contra el diccionario** (`classes/autos/catalog/`):
marcas y modelos con los ids de ML, así un auto de Clasiautos cae en la misma cohorte que los de ML.
Con los 16.301 títulos de ML, el reconocedor coincide con el modelo de ML en 91 % y deja sin
identificar 5 %. Un modelo que ML no conoce se publica con id `x-…` y no forma cohorte. Los 0 km se
descartan en todas las fuentes. Las webs se leen con la UA honesta de autos
(`AUTOS_USER_AGENT`); Car One sólo se pagina con su filtro de usados porque su robots.txt no permite
otra cosa.

### Mercado Libre

**El barrido es secuencial, con 1,5 s entre pedidos.** Medido el 2026-09-17: con 4 pedidos en
paralelo, a los 6 minutos Mercado Libre le contestó 429 al puente, y el puente
(`trustpilot/dist/classes/MercadoLibre.js`, `mobileGet`) pasa entonces **10 minutos** buscando por su
proxy residencial —para todos los jobs que lo usan: alquileres, sillas, equipar— con hasta 12 intentos
por pedido; el proxy devolvió 502 y se perdieron 700 de 1.517 páginas. Por eso el cosechador no
reintenta dentro de `fetchJson`, y cuando el puente falla 3 veces seguidas espera 11 minutos una sola
vez y relee lo perdido (`CAR_HARVEST_RETRY`, hasta 3 intentos por página). `AUTOS_ML_GAP_MS` y
`AUTOS_ML_CONCURRENCY` ajustan el ritmo. La ficha propia (`auto.mercadolibre.com.uy/MLU-…`) se lee
sólo para candidatas a oportunidad.

### Facebook Marketplace

- Se conecta por CDP al Chrome del perfil (`AUTOS_FB_CDP_URL`, `http://127.0.0.1:9224`), después de
  confirmar `sessionStatus: "valid"` en `AUTOS_FB_HEALTH_URL` (`:9246/health`). Abre sus pestañas, las
  cierra y se desconecta **sin cerrar el navegador** (es el de `facebook_profile_browser`, el mismo que
  usan alquileres, sillas, equipar y movilidad).
- Lee el feed de Vehículos por más nuevo con el scroll compartido (`scrollFacebookList`: al fondo de
  la lista, tarjetas del stream GraphQL): la diaria hasta que Facebook deja de mandar (tope 150
  páginas) y las 20 marcas con más avisos hasta 20 páginas cada una; la horaria hasta que el feed
  llega a **6 h atrás** (10 tarjetas más viejas que eso; tope 40). El feed carga de a ~9 tarjetas y
  sólo si la página se mueve: cada ronda sube 600 px y vuelve al fondo (16 rondas: 78 tarjetas y 7 h
  sin el rebote, 128 y 14 h con él), y recién 10 rondas quietas lo dan por terminado. Antes eran 80/15 pantallas fijas y
  4 por marca: medido en `carfbcards` el 2026-10-08, la diaria encontró 188 autos de las 72 h previas
  que ninguna horaria había visto, y el 35 % de los nuevos aparecía más de 2 h tarde. Dos listas
  seguidas con la primera página llena que no crece (el freno de Facebook) cortan las búsquedas, no
  las fichas. Toma el candado del perfil (`classes/facebook/lock.ts`: 30 min de espera la diaria,
  10 la horaria; si no, Facebook queda fuera de esa corrida). Fichas: hasta 120 por diaria y 15 por horaria,
  6 s entre una y otra, primero las que el análisis pidió (`uy-cars-fb-wanted`), después las **nunca
  leídas** (antes las que no dicen año o km en el título) y recién al final las re-lecturas de fichas
  leídas hace más de 3 días, la más vieja primero. Entre las nunca leídas **se turnan la más nueva y
  la más vieja**: hasta el 25/11/2026 era "la más nueva primero" y cada ficha leída volvía cada 3
  días, y con ~400 fichas por día contra 150–880 autos nuevos por día el atraso no se leía nunca — en
  los 3 días medidos, 1.257 fichas y ninguna de una tarjeta de más de 10 días; 9.980 de 20.614 autos
  de Marketplace publicados sin descripción, o sea sin km ni riesgo declarado
  (`fb-963318253481029`, visto a diario desde el 30/9: "16 mil km … Airbag rotos"). Una ficha que
  se abrió y no trajo el aviso guarda `itemMissedAt` y espera 3 días como una leída, para que no
  encabece el turno de las viejas cada hora. Un login o checkpoint corta Facebook por el resto de la
  corrida.
- **Listas profundas (desde 2026-10-11, sólo la diaria):** el feed por más nuevos nunca llega a un
  auto publicado hace un mes. Entre el feed y las marcas, la diaria lee 11 listas más, hasta 40
  rondas cada una (`FB_VEHICLE_LISTS`; reloj de Facebook de 45 a 75 min). Medido antes, 30 rondas
  cada lista contra las 30.309 tarjetas guardadas (el feed mismo: 89 % ya guardado):

  | lista | ya guardado | nuevos |
  |---|---|---|
  | categoría Vehículos por relevancia | 37 % | 141 |
  | la categoría con el filtro de precio de Facebook: 1–8.000 / 8.000–15.000 / 15.000–30.000 / 30.000+ | 41 / 31 / 40 / 32 % | 209 / 182 / 221 / 207 |
  | la categoría desde Rivera / Salto / Maldonado / Colonia | 13 / 40 / 53 / 52 % | 150 / 185 / 119 / 118 |
  | «camioneta» / «auto» | 33 / 38 % | 228 / 130 |

  Al día siguiente, contra una base que ya tenía esas listas: el **filtro de año** de Facebook parte
  igual de bien (hasta 2005 70 % ya guardado, 109 nuevos; 2006–2012 68 %, 133; 2013–2018 67 %, 137;
  2019 en adelante 49 %, 139), y «pick up» 67 % (67), «utilitario» 73 % (72), «vendo auto» 63 % (63)
  y «furgon» 80 % (57). Entraron todas: 19 listas, reloj de 90 minutos. Un **radio no vuelve local**
  la categoría de vehículos (Tacuarembó, Paysandú, Durazno y Rocha a 60 km eran sobre todo
  Montevideo), así que el interior sigue siendo cuatro anclas sin radio. Y las listas profundas y las
  búsquedas por marca se cortan cuando sus últimas 10 rondas sumaron menos de 3 vehículos nuevos para
  la corrida (`runNovelty`; el feed nunca): el 11/10 la pasada de Facebook usó 72 de sus 75 minutos.
  Esa mañana la diaria leyó las 32 listas y publicó 2.653 autos de Facebook (2.106 el día anterior).
  Las anclas del interior traen sobre todo autos del interior; la partición por precio funciona aunque
  el monto de Facebook diga "UYU" con dólares adentro, porque parte el ranking por el número que
  Facebook guarda.
- **Las capitales del interior como pueblo (desde 2026-12-19, sólo la diaria):** las cuatro anclas de
  arriba van sin radio, así que cada una es un corte nacional y no la ciudad; las demás capitales no
  tenían lista propia, y el 19/12 el 72 % de las tarjetas de los últimos tres días eran de Montevideo
  o Canelones, donde vive el 55 % de la gente. Siete listas (`FB_INTERIOR_LISTS`: Tacuarembó,
  Paysandú, Rocha, San José, Durazno, Treinta y Tres, Artigas) buscan «auto» desde cada capital con
  el radio que midió alquileres (40 km, `classes/facebook/anchors.ts`). **Búsqueda de texto y no la
  categoría**, porque la categoría con radio volvía Montevideo (arriba) y una búsqueda con radio
  vuelve el pueblo (cortadoras, el mismo día). Canelones queda afuera: a 40 km es el borde de
  Montevideo. Van después de los modelos y antes de las marcas, y son `narrow`: una lista de pueblo
  que termina en su primera página **no cuenta como frenada** (el lector de autos no lo respetaba, y
  dos seguidas habrían cortado la corrida como si Facebook la estuviera frenando).
- **Búsquedas por modelo (desde 2026-10-14, sólo la diaria):** el vendedor titula "Gol g5 2011",
  "Onix 2021", "Kwid 2019" — sin la marca que buscan las búsquedas por marca — y las listas profundas
  se cortan antes de llegar a ellos. Once búsquedas (`FB_MODEL_LISTS`), después de las listas
  profundas y antes de las marcas, reloj de Facebook de 90 a 115 minutos (el 14/10 la pasada usó 81 de
  90, con las 120 fichas, que van al final contra el mismo reloj). Medido con el diccionario de
  producción, 30 rondas cada una, autos que no estaban publicados (ninguna tarjeta de los últimos
  4 días): kwid 146, onix 137, sandero 105, gol 84, hb20 75, saveiro 72, celerio 63, «peugeot 208» 63,
  strada 48, corsa 40, clio 37 — unos 880, con 3.529 autos de Facebook publicados. «fiesta» trajo 26
  y 160 vehículos entre 841 vestidos de fiesta: afuera. Un número solo no nombra nada: 208 va con la
  marca.
- **Un feed trabado ya no corta las búsquedas (desde 2026-10-15).** Facebook frena las listas de
  categoría (el feed, la categoría Vehículos y sus bandas) aparte de las búsquedas de texto: el 15/10 la
  diaria leyó el feed y la primera lista en su primera página y se cortó con 22 tarjetas, sin las once
  búsquedas por modelo ni las veinte por marca, que sí habrían cargado. El feed horario vive trabado a
  rachas (la mayoría de las horas del 14 y el 15 leyó 15–20 tarjetas). Ahora dos listas de categoría
  trabadas seguidas saltean las categorías que quedan y la corrida sigue con las de texto (ver
  `docs/app/RENTALS.md`, 15 de octubre).
- **El diccionario borraba a Chevrolet Onix (hasta 2026-10-14).** La regla que saca los "modelos" que
  en realidad son la versión de un hermano ("Active", "Privilége", que el vendedor de ML elige como
  modelo) miraba también las versiones que `trims.ts` mina de los títulos, y el minero lee "onix" en
  cada "Chevrolet Onix Plus". Así desaparecieron Chevrolet Onix (566 avisos de ML, el modelo más
  publicado), Suzuki Swift (273), Chevrolet Corsa (146), Nissan Frontier (131), Suzuki Alto (122),
  Renault Stepway y Toyota RAV4: "Chevrolet Onix 2024 ls mt" no nombraba nada, Facebook publicaba 16
  Onix contra 1.152 de ML y un Corsa sin marca caía en Opel Corsa. Ahora la regla usa sólo las
  versiones oficiales de ML (`buildCarDictionary(…, mlVocabularies)`) y las minadas siguen sirviendo
  para reconocer la versión. Medido sobre lo guardado: tarjetas de Facebook de 4 días identificadas
  con año 5.130 → 5.501 (25 cambian de modelo, todas hacia el nombre que el título dice primero:
  "Frontier NP300" es Frontier, "Chevrolet 2" pasa a Corsa u Onix); webs de automotoras +23, ninguna
  cambia ni se pierde.
- **Un modelo flaco con nombre de «hermano + versión» es esa versión (2026-12-11).** El vendedor de ML
  también elige «Saveiro Cross» como MODELO: el diccionario tenía un «Saveiro Cross» de 11 avisos al
  lado de Saveiro con 556, y todo «Saveiro Cross» de Facebook caía en el flaco, sin cohorte de año: sin
  carrocería, tamaño, medidas, estrellas ni oferta de automotora. `foldThinVersionModels` lo saca si
  tiene menos de 20 avisos de ML (`FOLD_MAX_LISTINGS`), el hermano es al menos 3 veces más grande
  (`FOLD_MIN_RATIO`) y cada palabra que sobra es palabra de una versión del hermano (acá cuentan las
  minadas: los títulos de Saveiro dicen «Cross»). Onix Plus (108 contra 844) y Corolla Cross (57 contra
  129) quedan como modelos. Sólo cambia a qué modelo va un aviso que no es de ML; los de ML conservan
  su id.
- En Uruguay **todos los campos `vehicle_*` vienen vacíos** y la moneda es siempre "UYU" aunque el
  monto sea en dólares. El auto sale del título y la descripción; la moneda se lee **pegada al monto**
  ("U$S 4.000", "4 mil dólares" — "debe 52 mil pesos" no cuenta) y si no está escrita se deduce: de
  US$ y $U, la única que cae entre ×0,4 y ×2,5 de la mediana propia de ese modelo y año (si no, el
  promedio de la guía de ML). Si caen las dos o ninguna, el aviso no se publica. Una moneda deducida
  se muestra como "moneda estimada" y **nunca** cuenta para oportunidades.
- Nunca se guarda el nombre del vendedor; su id queda privado (tope de 2 comparables por vendedor).
  El teléfono tampoco: Facebook nunca aporta números a la base de contactos ([AUTOS_CONTACTOS.md](AUTOS_CONTACTOS.md)).
  Las tarjetas viven en `carfbcards`; sólo las que nombran un auto con año pasan a `carlistings`.
- Nunca se retira por ausencia: sale de la ventana pública de 4 días si no se la vuelve a ver. Una
  ficha vendida o no disponible la retira.
- `AUTOS_FB_ENABLED=0` lo apaga sin desplegar.

## Bloqueos desde el VPS (2026-09-17)

Dos webs contestan distinto según desde dónde se pida. Medido el mismo minuto desde la máquina de
desarrollo (anda) y desde el 104 (no):

- **Clasiautos**: 503 de Wordfence con "Access from your area has been temporarily limited for
  security reasons" en `/wp-json/…`; la home sigue en 200. Es por IP, no por UA (con UA de
  navegador también da 503).
- **Car One**: 405 a cualquier pedido, incluso a la home.

Las dos permiten esas rutas en su `robots.txt` y las dos contestan 200 desde otra red, así que el
bloqueo es de la IP del datacenter, no una decisión sobre nosotros. Esas dos fuentes —y sólo esas—
salen por proxy (`classes/autos/sources/proxy.ts`): **cambia la red, nunca la identidad**. Viaja el
mismo `CambioUruguayBot` con el contacto, una página cada 1,5 s, y sólo las rutas que robots permite.

- `AUTOS_PROXY_SOURCES` (default `clasiautos,carone`) decide quién usa proxy; vaciarlo lo apaga.
- Proxy: `AUTOS_PROXY_LIST` (los alquilados, `host:port` separados por comas, credenciales en
  `AUTOS_PROXY_AUTH=usuario:clave`, ambos en el `.env` del servidor) → `AUTOS_PROXY_URL` (uno fijo) →
  el pool de proxyscrape que ya usan los scrapers de casas (`PROXYSCRAPE_API_TOKEN`).
- El proxy que funciona se conserva para el resto de la corrida; se rota ante un 403/405/429/503 o un
  error de red, nunca ante un 404 (eso es la respuesta del sitio). En el log va `host:port`, jamás la
  clave.

**Si un sitio nos bloquea a nosotros** —por UA, por una regla que nos nombre o porque lo pidan— la
fuente sale (`AUTOS_<FUENTE>_ENABLED=0`) y no se insiste.

## Duplicados entre fuentes

Las automotoras publican el mismo auto en su web, en ML y en Facebook (multiaviso lo hace en un clic).
Mismo modelo y año, km a ±max(500, 1 %) y precio en dólares a ±3 % ⇒ queda una sola fila: ML, después
las webs, después Facebook. Los descartes se cuentan por fuente en `carcatalogmetas.meta.sources`.

**Copias de un mismo vendedor (2026-12-11).** Un vendedor vuelve a publicar el mismo auto (Marketplace
sube lo nuevo) y la copia vieja sigue viva: un Saveiro Cross aparecía tres veces y contaba tres veces
en su cohorte. `advertCopies` (`classes/autos/dedupe.ts`) une dentro de una misma fuente, antes del
dedupe entre fuentes:

- **Mismo vendedor, mismo modelo y año y el mismo kilometraje exacto** (lectura real, no de relleno,
  ≥ 1.000): el mismo auto aunque cambien el precio o el título (9 de las 32 copias de Facebook tenían
  otro precio). Exacto y no ±1 %: en la web de una automotora todos los autos tienen el mismo
  "vendedor", y a ±1 % un Onix LT azul y un Onix Premier gris eran "un auto". Medido sobre lo publicado:
  32 copias en Facebook, 109 en Mercado Libre, 1 en Julio, ninguna en las otras webs.
- **Facebook sin kilometraje**: el mismo título palabra por palabra, el mismo precio y moneda, el mismo
  departamento (y barrio si los dos lo dicen), un título de tres palabras o más («Peugeot 208» lo
  escriben también desconocidos). Mismo vendedor solo no alcanza: una automotora tiene un Saveiro a
  10.990 y un Saveiro Cross a 15.490, los dos 2018.
- **El mismo texto desde otra cuenta de Facebook**: la automotora publica también desde los perfiles
  de sus vendedores (el mismo teléfono en el texto de cuatro cuentas; 452 grupos de 2 a 8 cuentas el
  11/12/2026). Sólo si el título dice tres palabras propias además del año, la marca y el modelo:
  «Kia Picanto 2017» a 7.500 desde dos cuentas pueden ser dos Picanto, «Saveiro Cross vendo permuto
  financio» a 15.490 es uno. Con kilometrajes distintos, nunca.
- Dos versiones distintas son dos autos, coincida lo que coincida.

Queda la copia más vieja entre las que se vieron el último día (su enlace es el que ya circula), con la
primera vez que se vio el grupo: volver a publicar no hace nuevo a un auto. Las copias se cuentan
como descartes de su fuente en la misma cobertura.

## Guía de precios de Mercado Libre

`currency-autos-guide` (05:13 UTC, 40 min, 1,5 s entre páginas) lee
`/precios-autos/<marca>/<modelo>/<año>/` sólo para los modelo-año que el directorio tiene: primero los
nunca leídos, después los de más de 7 días. 404 o redirección = `missing` (se reintenta a los 30 días);
tres fallas seguidas cortan la corrida. **No es una referencia independiente**: su precio es la
mediana de los mismos avisos de ML (Hilux 2018 DX = US$ 32.990 en los dos lados). Se usa como
catálogo de versiones, como segunda opinión donde la muestra propia no alcanza (ficha:
`reference`, por versión si coincide, si no el promedio del año; página del modelo: tabla por año) y
como último recurso para deducir la moneda de Facebook.

## Jobs

- `currency-autos` (07:43 UTC): ML completo → webs → Facebook → fichas de ML → análisis → publicación.
- `currency-autos-hourly` (:29): ML `since=today` + Facebook poco profundo. No relee las webs (su
  inventario cambia en días); nunca retira por ausencia.
- Ambos por `scripts/run-autos.sh` (flock propio). `AUTOS_SOURCES=a,b` limita una corrida;
  `AUTOS_<FUENTE>_ENABLED=0` (`AUTOS_ML_ENABLED`, `AUTOS_FB_ENABLED`, `AUTOS_CARONE_ENABLED`…) apaga
  una fuente. Una fuente que falla conserva sus avisos y queda anotada.
- `currency-autos-guide` (05:13 UTC): la guía de ML.
- `currency-autos-detail` (:11 de cada hora): lee la ficha propia de los avisos de ML que ya tenemos
  guardados, con presupuesto (`AUTOS_DETAIL_MAX`, 400; `AUTOS_DETAIL_MINUTES`, 25) y por orden de
  utilidad. No publica nada. Después de leer, mira las fotos de los dudosos (`AUTOS_VISION_MAX`, 30).
  `AUTOS_DETAIL_REFRESH_DAYS=<n>` vuelve a leer fichas viejas (por defecto no relee ninguna).

## Colecciones (APP DB)

Privadas: `carlistings` (observación de cualquier fuente, historial de precio, ficha con descripción),
`carfbcards` (tarjetas y fichas de Facebook), `carguideentries` (guía de ML) y `carharvestmetas`
(`uy-cars`, `uy-cars-last-full`, `uy-cars-last-fast`, `uy-cars-vocabulary`, `uy-cars-publish`,
`uy-cars-source-<fuente>`, `uy-cars-fb-wanted`, `uy-cars-guide`).
Públicas: `carcatalog`, `carcatalogmetas` (`uy-cars`, con cobertura por fuente), `carmarketsnapshots`
(con la guía), `caropportunitysnapshots` (`used`, `car-cohort-v2`) y `carrisksnapshots` (`used`).
El veredicto de fotos vive en `carlistings.photoCheck` y **no cruza la frontera pública**: de él sólo
sale un booleano, y sólo cuando corrobora lo que el aviso ya declaraba.

Un aviso se retira si su ficha da 404/410 o está inactiva, o si dos lecturas completas de su fuente
(en ML: de su marca) no lo vieron. Una caída del universo mayor a 60 % conserva lo publicado.

## Diagnosticar

- ML: `carharvestmetas` `uy-cars-last-full` (`ok`, `note`, `failedPages`, `gaps`, `lastOkAt`,
  `failingSince`).
- Otras fuentes: `uy-cars-source-<fuente>` (`ok`, `complete`, `note`, `lastOkAt`, `failingSince`).
  `sesión de Facebook no disponible` = el perfil perdió la sesión (ver la memoria del puente de FB).
- Guía: `uy-cars-guide` (`counts`, `note`).
- Rechazo de la última publicación: `uy-cars-publish`.
- Reprocesar sin tocar la base: `APP_MONGO_URI= node dist/sync_autos.js --dry-run
  --harvest-snapshot=<archivo> --report=<salida>` (las webs se leen en vivo; Facebook sólo con
  `--with-facebook` y en el 104). `--sources=clasiautos,julio` limita. `--harvest-snapshot` exige
  `--dry-run`. Guardar una captura de ML: `--save-harvest=<archivo>`.

## Método de oportunidades

El directorio abre con estos avisos desde el 23/12/2026: ver [MEJOR_OPORTUNIDAD.md](MEJOR_OPORTUNIDAD.md).

Cohorte fijada antes de mirar precios: misma marca+modelo (ids de ML), año, versión (vocabulario
`SHORT_VERSION` de ML contra el título y la versión que da la fuente), motor y caja; km dentro de
`max(20.000, 30 %)`. Umbrales en `classes/autos/analyze.ts` (`CAR_OPPORTUNITY_POLICY`), publicados
dentro del snapshot. Toda oportunidad publicada pasó por su ficha (en las webs, la lectura del día; en
ML y Facebook, la página del aviso): activa, mismo precio/año/km, sin menciones de choque, recupero,
deuda/leasing o chapa extranjera. Monedas deducidas fuera. No es tasación.

**El resumen de la lista entera** (desde el 20/11/2026, `app/utils/carOpportunitySummary.ts`):
`/api/car-opportunities` manda en cada respuesta, además de la página pedida, un campo `summary`
calculado sobre la lista ENTERA sin filtros (mismo reloj y mismo corte de 2 días que la lista): total
y reparto sólida/exploratoria, precio mínimo/mediano/máximo, diferencia mediana y máxima, cuántas
entran hasta cada tope de `CAR_BUDGETS` (acumulado, la misma comparación `<=` que el filtro de
precio), los 12 modelos con más oportunidades y la más barata. La página lo imprime arriba de las
tarjetas, en dos tablas y en las preguntas frecuentes, porque las páginas 2 en adelante y cada filtro
van `noindex` y el HTML canónico sólo traía las 20 primeras. Es aditivo y opcional: una respuesta
cacheada sin el campo no dibuja nada. La respuesta "sólida o exploratoria" se arma con TODAS las
condiciones de `tierFor` leídas de `policy` (una lista incompleta se lee como suficiente y viaja tal
cual en el FAQPage), y los separadores de la primera frase llevan su propio espacio porque Vue
descarta el blanco antes de `</template>`: lo cubre un test que compila y renderiza el fragmento de la
página.

### El precio es el de contado que dice el aviso (2026-09-19)

Las automotoras publican la **entrega** como precio y ponen el precio real en la descripción:
MLU700552753 (Hyundai HB20 2023) figuraba a US$ 8.990 con "US$12990 Contado / US$8990 y cuotas" en la
descripción, y la página lo daba 30 % más barato que el mismo auto. Medido ese día: 2.015 de 10.515
descripciones mencionan "contado"; 640 declaran un precio de contado; en 34 difiere del publicado; y
3 de las 89 oportunidades publicadas eran esto (HB20 +44 %, Nissan March +73 %, un Spark que publicaba
la entrega sin decir el contado).

`classes/autos/cashPrice.ts` lee título + descripción y decide el precio (`priceBasisOf`):

- **Si el aviso dice un precio de contado, ése es el precio** del auto (`price`, `priceUsd`: cohortes,
  medianas, informe, tasador y la tarjeta). El número del portal queda en `listedPrice` y la tarjeta
  dice "En el portal figura US$ 8.990". La ficha se verifica contra el publicado (`listedPrice`).
- **Si el publicado aparece como entrega** ("US$8990 y cuotas", "retirá con", "entrega de") **y no hay
  contado**, el precio es desconocido: bandera `financing`, fuera de oportunidades.
- **Dos contados distintos** en el mismo texto: ninguno se usa, `financing`.
- **Descripción vieja:** si el contado que dice el texto es un precio al que ESTE aviso estuvo
  publicado antes ("U$S12.900 contado" en un aviso bajado a 12.300), manda el publicado. No aplica si
  el publicado es la entrega.
- Se ignora lo que también se paga "contado" y no es el auto: la patente ("Patente Anual Contado es
  de $ 38.019", el caso más común), el seguro, "50 % contado", "contador". Un monto sólo cuenta en la
  moneda del aviso, entre 0,8× y 4× el publicado, y nunca si es la misma cifra que una entrega del texto.
- Con el contado como precio, una baja del publicado (una entrega más chica) no es una baja del auto:
  `priceDrop` se apaga.

Los casos reales están en `tests/autos/cashPrice.test.ts`.

**En Facebook, el texto puede venir del job de fotos** (31/12/2026). Autos abre pocas fichas de Facebook por
día, y sin la ficha publicaba la entrega como precio. El Geely `fb-2404729450312039` salió a US$ 7.400
durante una semana, aunque `currency-fb-photos` ya había leído «PRECIO CONTADO 14800». Ahora
`withPhotoTexts` (`classes/autos/facebookRun.ts`) usa ese texto cuando autos no abrió la ficha. Ese texto
está saneado, y el filtro de teléfonos también saca un precio o un año pegado a otro número. Por eso nunca
reemplaza una ficha propia, el aviso sigue en la cola de fichas por abrir y no habilita una oportunidad
(`detail_sanitized`). Medido ese día sobre 4.451 autos de Facebook publicados: 1.431 sin texto propio, 782 de ellos ya
leídos por el job de fotos, y 38 con otro precio de contado o con la entrega como precio. La consulta
tarda 0,2 s para 19.200 tarjetas.

## Autos 0 km (2026-12-23)

`/autos-0km-uruguay` es el mismo buscador de los usados sobre los autos nuevos, y al abrir un auto se ve
cuánto menos (o más) pide que uno del otro estado, del mismo modelo y año. El selector «Usados / 0 km / Los dos» del
directorio suma los nuevos a la lista normal con `?estado=todos`.

**De dónde salen.** `currency-autos-0km` (`sync_autos_new.ts`, 03:11 UTC) barre `MLU1744` con
`ITEM_CONDITION` = Nuevo y guarda en la privada `carnewlistings`. Medido el 2026-12-23: 4.430 avisos,
586 pedidos, 21 minutos. Las tarjetas de tiendas oficiales no traen año, kilómetros ni combustible en
sus atributos y esconden el precio «desde»: se leen de los datos de la propia tarjeta (`cardParams` en
`sources/mercadolibre.ts`). El mismo job lee además las webs de marcas y concesionarias (abajo).

**Quién publica.** `sync_autos.ts` en cada corrida, porque ya tiene el diccionario de versiones:
`newCars.ts` arma `carnewcatalog` (público) y la meta `uy-cars-new`, y `newPriceOf` pone `newPrice` en
cada usado. Sobre los datos reales: 3.916 avisos publicados de 4.430, 382 modelos y 8.558 usados
comparados, 2,7 s más por corrida.

**Por qué una colección aparte.** Un 0 km en `carcatalog` entraría en las cohortes, las oportunidades,
el informe, las series y la velocidad de venta. Sólo `app/server/utils/carsSearch.ts` lee los dos, con
`$unionWith` y un tope por lado (cada catálogo aporta a lo sumo las filas hasta la página pedida).

**Reglas del precio 0 km** (`NEW_CAR_POLICY`):

- **Sólo contra el mismo modelo y el mismo año** (dueño, 2026-12-24): un 2015 contra uno 2026 es otra
  generación y la diferencia no dice nada. Rige en los dos sentidos y en la tabla de modelos, y el
  servidor lo vuelve a comprobar (`carNewPriceRow(fila, año)`). Una web que no dice el año
  (`yearInferred`) sirve para el «desde» del modelo, no para comparar.
- Al revés (`usedCarPrices` → `usedPrice` de cada 0 km): la mediana de los usados de su modelo y año, de
  su versión si alcanza, con tres vendedores o más y sin choque, deuda ni papeles declarados.
- Un precio por vendedor: una concesionaria publica el mismo auto quince veces.
- Una entrega publicada como precio no siempre lo dice. Se reconoce porque queda por debajo de la mitad
  de la mediana de vendedores del modelo (con tres vendedores o más), o de US$ 7.000.
- Primero la misma versión (mediana de vendedores, dos o más, o la tienda o el sitio oficial). Si no hay, el «desde»
  del modelo, y sólo si lo sostiene la tienda oficial u otro vendedor que pide hasta 15 % más.
- Un eléctrico nunca se compara con uno a combustión del mismo nombre.
- Sin comparación: moneda deducida, avisos marcados como financiación o precio que no coincide, y una
  diferencia de más de 50 % para cualquier lado (del mismo año, es otra versión o un precio mal cargado).

**Lo que dice la interfaz.** `utils/carNewPrice.ts` tiene la única redacción: «N % menos que 0 km»,
«Casi lo mismo» por debajo de 3 %, «N % más». Con el modelo, el precio lleva «desde». La tarjeta
no lo muestra (dueño, 2026-12-24: satura la lista): va en la vista rápida y en la ficha, en el bloque
«Contra uno 0 km» o «Contra uno usado» (`cars/NewPrice.vue`), con el botón «Comparar 0 km y usados
<año>», que abre los dos en una sola lista por precio (`carSameYearLocation`). Un 0 km sin usados de su
año lo dice y no lleva botón.

**La misma información que un usado** (pedido del dueño, 2026-12-25). Hasta ese día un 0 km no tenía
ficha y le faltaban repuestos, medidas, costo de tenerlo y la ficha técnica. Ahora:

- **Ficha propia** en `/autos-usados-uruguay/<key>`, la misma página (`noindex`). `findCarRow`
  (`server/utils/carCatalogRow.ts`) busca la clave en los dos catálogos para la ficha, el desglose del
  costo, el teléfono y el comparador; `priceHistory` lee `carnewlistings`.
- **La página del aviso de Mercado Libre.** `currency-autos-detail` lee las de los 0 km con lo que le
  sobra a la cola de usados (`newCarDetailTargets`: un aviso de cada modelo primero). De ahí salen
  versión, color, puertas, galería, equipamiento y medidas. El precio y las banderas siguen saliendo de
  la tarjeta: casi todas las concesionarias escriben «financiamos» o el precio de otra versión.
- **Costo de tenerlo.** La patente de un 0 km es otra regla (`newCarPatente`: 5 % del precio sin IVA y,
  si es eléctrico, 3 a 5 % según el valor, ejercicio 2027), con base `new` y siempre con «≈». Seguro,
  combustible y service son la misma cuenta. La ficha usa `carNewPatente`, vigilada por
  `carOwnershipParity.test.ts`.
- **Repuestos, el modelo explicado, retiros y service** son por modelo: los tres trabajos suman los
  modelos del catálogo 0 km (`modelTargets.ts`). Los años que sólo tienen 0 km se califican con la base
  de precios de los usados, que no cambia.
- **El precio, contra otros 0 km del modelo, de cualquier año**, y con veredicto sólo si hay cinco de la
  misma versión: contra el modelo entero, la versión más simple saldría siempre «por debajo del mercado».
- **Filtros y órdenes**: repuestos, costo, patente, consumo, puertas, color y tamaño valen para los dos.

**Lo que no lleva**, porque sólo dice algo de un usado: kilómetros, deudas y choques declarados,
velocidad de venta, oportunidad, margen de negociación, automotora contra dueño, lo que pagaría una
automotora y la guía de precios de Mercado Libre. Con `estado=0km` se ignoran los filtros de año,
kilómetros, fuente, venta, oportunidad, riesgo y automotora (`NEW_CAR_QUERY` en `utils/cars.ts`). Las
alertas y la mesa de contactos siguen leyendo sólo usados. Un 0 km de la web de una marca o
concesionaria no tiene página de aviso que leer: lleva lo de su modelo (repuestos, costo, medidas del
consenso) y no galería ni equipamiento propios.

**La tabla de modelos** (`/api/cars/nuevos`) pone al lado del «desde» la mediana del usado de ese mismo
año. Un modelo sin «desde» respaldado no aparece; sin usados suficientes, dice «Pocos avisos».

### Las webs de marcas y concesionarias (2026-12-24)

`sync_autos_new.ts` lee también los 0 km que 50 sitios uruguayos publican con precio: 29 marcas o
importadores (fuente `marca`, «Sitio oficial de la marca») y 21 concesionarias (`concesionaria`, «Web de
la concesionaria»). Va en paralelo con el barrido de Mercado Libre y cada lectura guarda lo suyo: si una
falla, la otra queda y la corrida sale con error. `--only=webs` lee sólo las webs, `--dry-run` no escribe,
`AUTOS_MARCA_ENABLED=0` y `AUTOS_CONCESIONARIA_ENABLED=0` apagan cada fuente. El resultado de cada sitio
queda en `carharvestmetas{key:"uy-cars-new-webs"}` y en el log.

Medido el 2026-12-24: 299 páginas en 104 s, 846 autos publicables de 274 modelos, 92 de ellos de modelos
que Mercado Libre no lista (Riddara RD6, Nevo Q05, Deepal, Zeekr, Avatr, Farizon…).

- **Cómo se lee** (`classes/autos/newWeb/`). La página se convierte en una tira de textos
  (`|→/modelos/polo|▣/polo.webp|Polo|Desde|USD 18.990|`) y cada sitio se describe en `sites.ts` con un
  patrón corto sobre esa tira (`pattern.ts`): `cards` para la lista de modelos, `versions` para la ficha
  de cada uno. Cuatro sitios publican datos y tienen lector propio (`readers.ts`). Agregar un sitio es un
  bloque en `sites.ts` más sus servidores en `hosts.ts` y en su espejo `app/utils/carNewSites.ts`.
- **Permiso.** `robots.txt` se lee en cada corrida, antes que nada: lo excluido no se pide y, si no se
  puede leer (5xx o corte), no se entra. Una página a la vez por sitio, con nuestra identificación.
- **Qué auto es** (`identify.ts`). Se busca el modelo en el diccionario de Mercado Libre, así cae en la
  misma cohorte que los avisos y sus usados. Si no está, se publica con el nombre que le da la marca y un
  id `x-…`. Los nombres que Mercado Libre archiva de otra forma se traducen: Haval → GWM, JMEV → JMC.
- **Qué no es el precio.** Se descarta el leasing, el valor sin IVA, CIF o para empresas, cuando la
  página lo aclara; y cuando no, el número que con 22 % da una cifra redonda (22.943 → 27.990) o que no
  termina en cero (`notTheListPrice`). Como «desde» le ganaría a todos los demás.
- **Tampoco entran** camiones, chasis y motos, que comparten catálogo con los autos.
- **El año** muchas webs no lo dicen: queda `yearInferred`, se cuenta como el año en curso y la interfaz
  no lo muestra.
- Una marca vale como «tienda oficial»: su precio sostiene solo un «desde».

**Sitios que no están, y por qué.** Precio de leasing, sin IVA o sólo para empresas: Farizon, JMC, KYC,
Rely. No publican precio: Suzuki, Subaru, BMW, Deepal, JAC, DFSK, KGM, Arcfox, Avatr, Rox, Hongqi,
Bestune, BAIC, Victory, Delgado, Solycar, Leasing Car, Peiren, Wave, Wohler, Oliva y RC. Rechazan a un
lector identificado y no se insiste: Audi, Chevrolet, Citroën, Fiat, Peugeot, Opel, Volvo, Mercedes-Benz,
Ssangyong, Zeekr, Jeep, DS, Porsche y Autoboulevard. Su catálogo es un widget de Multiaviso, cuyo
`robots.txt` excluye las consultas: Bielcar, Oscar Pisano, Albano, Sere y Cía, Facilcar, Appoloni, Homero
de León, Lagomar y Doura Motors. Precios vencidos o nuevos y usados mezclados: Barriola, Nogar. Las listas
de precios que arman otros sitios (medios y comparadores) no se copian.

## Seguridad (Latin NCAP) (2026-12-03)

El bloque «Seguridad» de la vista rápida y la ficha, y la línea de la tarjeta, muestran las estrellas
del ensayo de Latin NCAP que le aplica al auto (comp v2 aprobado el 3/12/2026).

- **Fuente**: `https://www.latinncap.com/es/resultados`, una sola página con todas las tarjetas
  (199 el 3/12/2026). robots.txt no restringe las páginas de resultados; para algunos bots excluye
  las fotos, que no se usan. La lee `currency-autos-ncap` los lunes a las 05:23 y la guarda en
  `carharvestmetas{key:"uy-cars-ncap"}`; `sync_autos.ts` la cruza en cada corrida.
- **Términos**: reservan los resultados para usos no comerciales sin autorización. El dueño decidió
  publicar sólo lo mínimo: estrellas, año del ensayo, título del ensayo y el enlace a su ficha.
  Nunca porcentajes, textos de los comentarios ni fotos.
- **Dos formatos de nota**: desde el protocolo 2020 hay una nota única (`stars`). Los protocolos
  2010 y 2016 calificaban por separado al ocupante adulto y al niño (`adult` / `child`). Mostrar sólo
  la de adulto como «la nota» era falso: el Onix 2017 es 0★ adulto y 3★ niño.
- **Estrellas de años distintos no se comparan**: cada protocolo fue más exigente (el Fiat Fastback
  2026 sacó 0). El bloque lo dice siempre y muestra el año del ensayo.
- **Cruce** (`classes/autos/ncap.ts`, precisión sobre recall):
  - marca + modelo reducidos a la misma clave de los dos lados: fuera la carrocería de la misma línea
    (Hatchback, Sedán), la sigla de versión al final (XEI, LT, ELX), la cilindrada, los airbags y
    el «Nuevo/New» (que marca generación). «Argo / Cronos» vale para los dos; un Yaris Cross o un
    Onix Plus son otro auto;
  - el año del auto tiene que caer en la generación ensayada: desde un año antes del primer ensayo
    hasta el ensayo de la generación siguiente (como máximo cinco años después del último). Una
    generación no abarca ensayos a más de 4 años de su primero, aunque el título no diga «Nuevo»
    (el Polo de 2012 y el de 2017). El año en que se ensayó una generación nueva no lleva estrellas:
    se vendían las dos;
  - dos ensayos del mismo año (versiones por fecha o airbags) se muestran los dos; el ensayo
    anterior de la misma generación va debajo con su año; la tarjeta sólo muestra estrellas con un
    único ensayo que aplica.
  - Con los datos del 3/12/2026 se cruzan 173 de los 199 ensayos con modelos del directorio.
- **Trampa**: la página declara `<meta charset="utf-8">` pero sirve latin-1; `decodeNcapPage` prueba
  utf-8 estricto y cae a windows-1252.
- **Guarda**: un listado con menos de 150 tarjetas, o 10 % menos que el último bueno, no se guarda
  y el job sale con 1 (Sentry abre el issue). La ausencia de estrellas en un aviso nunca dice «sin
  ensayo»: se leería como una mala nota.

## Consumo en L/100 km (2026-09-19)

Ningún portal da el consumo como campo: la tabla "Rendimiento y dimensiones" de Mercado Libre trae
potencia, tanque y medidas, nunca el consumo. Vive en la descripción, sobre todo en plantillas de
automotora ("Consumo medio en ruta: 19 km/l. Consumo medio en ciudad: 17 km/l.") y en una docena de
formas de particulares ("16km Por litro", "En ciudad 11km x lt / En Ruta 14km x lt", "6,5 l/100 km").
`classes/autos/fuelEconomy.ts`:

- **Se mide y se filtra en litros cada 100 km; se muestra en km/L o en L/100 km**, lo que eligió la persona
  (`useCarEconomyUnit`, recordado en el navegador, km/L de entrada). Desde el 22/12/2026 el botón
  `<CarsEconomyUnitSwitch>` va junto a cada cifra: celda de la ficha, tarjeta, comparadores, costos y
  asesor; los filtros y sus chips siguen la misma unidad. Los vendedores escriben km/l
  casi siempre: cada cifra se convierte una sola vez, en el lector, y se redondea al final.
- **`readFuelEconomy`** separa ciudad / ruta / combinado según la palabra que precede a cada cifra, y
  la cifra única para comparar es el combinado, si no el promedio de ciudad y ruta, si no la que haya.
  Descarta `km/h`, lo que queda fuera de 5–35 km/l y un número pegado a una letra (un enlace
  `…/a7w3w7kl` se leía como 7 km/l). Una plantilla con la ruta por debajo de la ciudad y valores
  chicos son litros cada 100 km mal rotulados (Yaris "ruta 5,09 / ciudad 7,9"): se toman como litros.
- **`attachFuelEconomy`**: si el aviso no lo dice, la mediana de lo que declaran OTROS vendedores del
  mismo modelo y motor; si no alcanza, del mismo modelo; si tampoco, del mismo combustible y cilindrada
  (estimación gruesa, mínimo 10 vendedores). **Un valor por vendedor**: una automotora pega la misma
  plantilla en todos sus autos de un modelo, y diez copias de una suposición siguen siendo una. Mínimo
  3 vendedores. Agrupa por nombre de modelo (`marketSlug`), no por id: una web cuyo modelo no se
  identificó contra ML lleva un id sintético. Sin combustible conocido se usa el modelo con cualquier
  combustible; con combustible conocido nunca se mezclan. Los eléctricos no tienen km/l.
- Medido el 2026-09-19 sobre 19.206 avisos: 1.287 lo declaran (7 %), 6.591 por modelo y motor, 4.307
  por modelo, 3.059 por cilindrada, 3.962 sin dato (sobre todo pick-ups diésel, casi nadie lo escribe,
  y eléctricos).
- Público como `fuelEconomy` (catálogo y oportunidades) con `basis` y `sellers`: la página siempre dice
  si es del aviso o una estimación y cuántos vendedores la sostienen. Filtro "consumo máximo" y orden
  "menor consumo" en el directorio (índice `fuelEconomy.litersPer100Km`) y en oportunidades; como
  "menos kilómetros", ese orden deja afuera los avisos sin el dato.

## Precios imposibles (2026-09-21)

`classes/autos/priceSanity.ts`. Un Chevrolet Spark 2008 se publicó a $ 6.990 —US$ 169— desde
Facebook Marketplace. En Facebook `listing_price.currency` siempre dice "UYU" aunque el precio esté
en dólares, así que un aviso cuyo texto nombra pesos cerca del monto entra como pesos sin que nadie
lo discuta.

**Pero al medir, el problema resultó más ancho que Facebook y más ancho que la moneda.** De los 17
avisos que hoy se retiran, 11 son de Mercado Libre con la moneda declarada en un campo estructurado
—señas publicadas como precio, precios de atracción—, 3 son placeholders de Clasiautos (avisos a
US$ 9 y US$ 17) y uno es un **alquiler** listado entre las ventas.

**Lo que NO se hizo: un piso fijo en dólares.** Medido el 2026-09-21 sobre los 19.036 avisos
publicados, debajo de US$ 1.000 hay 36 y la mayoría son PRECIOS REALES: autos que se venden para
repuestos y lo dicen en su propia descripción ("vendo para repuestos, está completo", "vendo por
partes", "está sin andar solo para repuestos"). Un piso global borraría esos avisos legítimos y,
peor, dejaría pasar lo que de verdad está mal: una Toyota Hilux SRV 2015 "inmaculada" a $ 35.500
(US$ 857) sobrevive a cualquier piso razonable. **El monto no distingue; lo que distingue es el
auto.** Un Fiat Duna del 99 a US$ 483 es chatarra a precio de chatarra; una Hilux del 2015 al mismo
precio es un error.

Así que cada aviso se compara contra su propia cohorte —la lección de `classes/precios/` y de
`rate_audit.ts`: la banda sale del grupo, no de un factor inventado— en cascada, de la cohorte más
parecida a la más gruesa. La primera que existe manda:

| cohorte | mínimo | se retira si | por qué ese umbral |
|---|---|---|---|
| modelo + año | 5 avisos | < 15 % de la mediana | autos iguales: un 15 % de sus pares ya es imposible |
| marca + año | 8 avisos | < 8 % | Mercado Libre parte "Hilux" de "Hilux Pick-up" y fragmenta la cohorte del modelo |
| año | 20 avisos | < 7 % | mezcla un Lada con una Hilux, así que sólo un umbral muy bajo prueba algo |
| ninguna | — | < US$ 200 | debajo de eso no hay auto, ni para repuestos |

**El umbral se AFLOJA cuanto más parecida es la cohorte**, que es al revés de lo que parece: cuanto
más homogéneo el grupo, más dice una desviación chica. Y la cascada corta en la primera cohorte que
existe: si el modelo+año aprueba el precio no se le pregunta a grupos más gruesos, porque un modelo
barato dentro de una marca cara (un Starlet entre Land Cruisers) no es un error.

**No se corrige el precio, se retira el aviso entero.** No sabemos cuál es: que el vendedor quiso
decir dólares, que publicó la seña o que se le fue un dígito son tres historias distintas y ninguna
se puede adivinar desde acá. El descarte corre en `sync_autos.ts` **antes del análisis**, así que el
mismo veredicto vale para el catálogo, las oportunidades, el riesgo y el informe: un precio que no
es un precio tampoco es una cohorte ni un comparable.

Medido con el módulo real contra producción: **17 de 19.036** (5 por modelo+año, 7 por marca+año,
5 por año), y ninguno de los que se venden para repuestos. El job lo registra por motivo.

**El mínimo de marca+año bajó de 20 a 8 avisos (2026-09-21).** Con 20 no existía la cohorte de
Toyota 2007 y una **Hilux SRV 2007 a $ 27.500 (US$ 664)** caía al escalón del año, donde compite con
Ladas y sobrevive con r = 0,095 contra un umbral de 0,07. Con 8 la cohorte existe, r = 0,031 y se
retira. Medido: bajar el mínimo retira ese aviso y **ninguno más**.

### Repuestos publicados como autos (2026-09-21)

Un repuesto listado en la categoría de autos tiene precio de repuesto, así que **ninguna banda de
precios lo va a agarrar**: se va por lo que dice ser. `IS_A_PART` en `sources/common.ts`, al lado de
`NOT_A_CAR`.

Sólo cuenta cuando la pieza es el **sujeto** del título, o sea que lo abre. Buscar la palabra en
cualquier posición es inservible y está medido: de 19.026 títulos, **556** contienen "techo",
"turbo", "cuero" o "volante", y los más caros de esa lista son un Jeep Wrangler, un Porsche Macan y
un Kia Carnival — ahí esas palabras son equipamiento, no lo que se vende. Anclado al principio son
**2 títulos y los 2 son repuestos** ("Techo De Chevrolet S10 Doble Cabina Nuevo Original", "Butacas
Fiat 147").

**"Motor" quedó afuera de la lista a propósito**: "Motor Echo Ase 2 Años Libreta Títulos Tiene Deuda"
no es un motor, es un Toyota Echo con el motor rehecho, con libreta y con deuda. Un auto.

### La moneda: "U$U" leía pesos (2026-09-21)

**El Spark no era una ambigüedad, era un bug del parser.** Su descripción decía "💵 Precio contado
**U$U6990** (bonificado)", que en Uruguay es una forma de escribir dólares. La lista de marcadores
era `(u\$s|us\$|u\$d|\busd|\$u|\buyu)`: en "u$u6990" ninguna alternativa dólar engancha en la
posición 0, el motor avanza una letra y ahí **`$u` —el marcador de PESOS— matchea el medio de la
palabra**. Un marcador de dólares leído como pesos, y de ahí US$ 169.

El arreglo es del vocabulario, no una heurística: `u$u` va **primero** en toda alternancia (así gana
en la posición 0) y el `$u` de pesos exige que no venga una letra pegada adelante. Faltaba en cinco
lugares: `catalog/match.ts` (los dos marcadores, `currencyOfMarker` y `declaredCurrencyFor`),
`sources/common.ts`, `sources/carone.ts` y las dos expresiones de financiación de `normalize.ts`.
`cashPrice.ts` ya lo trataba bien, con el mismo comentario sobre el orden de la alternancia.

Medido: `u$u` aparece en 2 avisos de 20.601 y 1 estaba mal cotizado. Poco volumen, pero es un parser
de moneda devolviendo lo contrario.

**Por eso NO se agregó el rescate heurístico** que se había considerado —reinterpretar como dólares
un precio en pesos absurdo cuando cae en la banda de su modelo—: medido sobre las 28 filas de
Facebook en pesos, los avisos rescatables son **cero**, porque el único caso real era este bug.
Inventar un precio donde el vendedor escribió otro no se hace sin un caso que lo pida.

## Carrocería, puertas y color (2026-09-20)

El filtro por carrocería (sedán, SUV, pick-up…) y los filtros avanzados del directorio.
`classes/autos/bodyType.ts`.

**No hubo que raspar nada**: `detail.ts` lee `bodyType`, `color` y `numberOfDoors` del `ld+json`
`Vehicle` de la ficha de Mercado Libre desde el primer día, y esos tres campos nunca habían cruzado
la frontera pública. Medido contra producción el 2026-09-20: de 20.601 avisos vigentes, 19.460
tienen ficha leída, 16.746 declaran carrocería (81,3 %), 17.651 puertas y 17.612 color.

**Lo que se descartó, y por qué** — las dos opciones "obvias" del lado de Mercado Libre:

- *Partir el barrido por `VEHICLE_BODY_TYPE`*, como se parte por marca y modelo. La tarjeta de
  búsqueda no trae la carrocería (sólo km, caja y combustible), así que sería la única forma de
  tenerla por aviso desde la búsqueda. Medido: ~83 % de los avisos están en modelos con más de una
  carrocería, o sea casi el doble de páginas — y un 429 de ML deja al puente `:9656` diez minutos en
  su proxy residencial **para todos los jobs**. Además no alcanzaría: entre el 2 y el 8 % de los
  avisos no tiene el atributo (Peugeot 208: 427 avisos, 416 en la faceta), así que el barrido por
  carrocería tampoco reemplaza al de modelo.
- *La faceta `VEHICLE_BODY_TYPE` de la página de cada modelo*, que viene gratis en la página 0 que el
  barrido ya pide (es donde se lee `SHORT_VERSION`). Es la distribución del modelo, no el dato del
  aviso, y **Mercado Libre omite la faceta cuando el modelo tiene una sola carrocería**: Nissan Kicks
  (157 avisos, todos SUV) no devuelve ninguna, indistinguible de "no sé". Nuestras propias fichas
  dicen lo mismo y mejor.

**El orden de evidencia**, de la más firme a la más floja:

1. La **ficha propia** del aviso (`detail.bodyType`), agrupada en las nueve familias que un comprador
   distingue: las 16 carrocerías de ML se reducen a `sedan hatchback suv pickup rural furgon
   monovolumen coupe cabriolet`. Crossover y Off-Road van con SUV porque acá son la misma compra;
   Rural queda aparte de SUV porque una familiar no lo es; furgón y monovolumen **no** se mezclan (una
   Fiorino de reparto y una Spin de siete plazas no son el mismo auto). `basis: "advert"`.
2. La **carrocería dominante de su modelo** entre nuestras fichas (`marketSlug`, ≥ 8 fichas y ≥ 90 %
   de acuerdo). `basis: "model"`. El diccionario se arma **sólo con fichas**: si lo alimentara también
   lo leído del título, ocho avisos de Facebook que dicen "sedán" le enseñarían al modelo una
   carrocería que nadie corroboró, y esa adivinanza volvería multiplicada sobre los demás.
3. La **palabra del título** ("Corsa Wagon", "Gol Sedán", "Berlingo Van"), sólo para los avisos sin
   ficha — Facebook y las webs de automotora nunca la tienen. Va **después** del diccionario, no
   antes: en "Chevrolet Tracker Ltz **Rural** 5 Puertas" el vendedor usa "rural" con el sentido
   uruguayo de "cinco puertas" y el auto es un SUV, cosa que las 153 fichas de Tracker dicen sin
   ambigüedad. Así el título manda exactamente donde el diccionario se abstiene, que es donde el
   modelo tiene de verdad más de una carrocería y el título es lo único que las distingue.
4. Nada. **Un aviso sin carrocería nunca cumple un filtro de carrocería**, igual que pasa con los
   kilómetros y con el consumo.

Medido con el módulo real sobre los 20.601 avisos de producción: **93,6 % con carrocería** (16.886
del aviso, 2.391 del modelo, 1.324 sin dato). Por fuente: ML 97 %, Facebook 72 %, Car One 77 %,
Carper 75 %, Motorlider 80 %, Clasiautos 57 %, Dueño Directo 41 %.

Público como `body: { type, basis }`, `doors` y `color` (índice `{ "body.type": 1, priceUsd: 1 }`).
La tarjeta imprime la carrocería estimada con un "≈" delante — la misma convención que el consumo
estimado— y la ficha dice de dónde sale. El color se normaliza a 15 familias ("Gris oscuro" → gris,
"Plateado" → plata, "Bordeaux" → bordó); un color que no está en la lista no se publica.

**Filtros avanzados** del directorio, todos sobre datos que ya existían: puertas, color, publicado en
los últimos N días (`firstSeen`), bajó de precio (`priceDrop`), sólo oportunidades (`opportunity`) y
**sin deuda ni choque declarados** (`risks.0` no existe). Ese último dice "declarados" a propósito:
la ausencia no es una afirmación de que el auto esté limpio, sólo de que el vendedor no dijo nada
— la misma regla del tablero de riesgo. Los interruptores viajan por la URL como `=1` y cualquier
otra cosa los apaga, así que `?priceDrop=0` no filtra.

La carrocería entra además en `CarSubjectFilters`, o sea también en `/oportunidades-autos-usados-uruguay`
y en `/autos-chocados-y-con-deuda-uruguay`: las tres son listas de avisos y quien filtra por
carrocería en una espera poder hacerlo en las otras.

## Precio con motivo: el riesgo declarado

`/autos-chocados-y-con-deuda-uruguay`. Lo que el aviso DICE del auto —deuda o prenda, papeles que
faltan, choque, recupero de seguro, mecánica rota, chapa extranjera, ex taxi— con la frase textual del
vendedor al lado y cuánto menos pide que los mismos autos que no declaran nada.

Medido el 2026-09-18 sobre 18.796 avisos vigentes, y estas tres cifras explican el diseño entero:

- **185 avisos (1 %) traían bandera de riesgo**, porque las banderas salían del título y la descripción
  sólo se bajaba para candidatas: de Mercado Libre había 122 fichas de 16.865 avisos. De ahí nace
  `currency-autos-detail`.
- Corrido contra las 647 descripciones que sí teníamos, el extractor encuentra algo en **57 avisos, el
  8,8 %** de los que tienen descripción.
- **Las medianas por categoría con pocos avisos no son datos**, y esto se aprendió publicándolas.
  Con 6-7 avisos medidos la deuda dio **−21 %** y con 13, **−2 % con el rango cruzando el cero**; papeles
  cambió de signo dos veces el mismo día. El chocado da −34 % pero sobre 5 avisos. Por eso una categoría
  publica mediana recién con **10** avisos medidos, y toda afirmación ("la deuda se descuenta") exige
  además que el 50 % central entero esté del mismo lado del cero. `financing` y `price_mismatch` dan
  **≈0 %** (n=38): no son riesgo, son truco de aviso, y por eso no entran a la taxonomía.
  El formateador escribía el signo menos fijo delante del número y publicó `−-2 %`; ahora dice
  "21 % más barato" o "2 % más caro", y si el 50 % central cruza el cero, "sin diferencia clara".
- **La tasa real es ~3 %**, no 8,8 %: las primeras 647 descripciones eran de candidatas a oportunidad
  (avisos baratos), y ahí el riesgo está sobrerrepresentado. De las 1.500 fichas siguientes, leídas por
  la cola normal, 44 declaran algo. Sobre los 16.900 avisos de ML eso proyecta ~500.

Reglas, todas en `classes/autos/risk.ts` y `riskAnalyze.ts`:

- **Nombrar al SUCIVE no es tener deuda** (22/12/2026). La palabra sola contaba como deuda: 71 de los 82
  avisos guardados que la nombran salían con «Deuda, prenda o embargo», casi todos por decir «SUCIVE al
  día», «saldo a favor» o el «valor estimado de la patente» de una automotora. Ahora hace falta que el
  vendedor hable de una deuda, un convenio o un atraso: quedan 11, todos con deuda.
- **El que afirma es el vendedor.** Se publica su frase, nunca una conclusión nuestra. Para poder citar
  sin desalinear los índices existe `foldOffsets` (baja acentos y mayúsculas sin mover un carácter).
- **Lo negado no cuenta.** "Sin deuda" y "nunca chocado" son argumentos de venta. De 43 coincidencias
  crudas de "deuda" en las descripciones reales, la mayoría eran "sin deuda".
- **La cohorte de referencia es la limpia.** Comparar un chocado contra otros chocados no dice nada, y
  meter chocados en la mediana del modelo abarata a todos. Un aviso sin ficha propia puede estar en la
  referencia: lo que se afirma de él es "no dice", no "no tiene".
- **Sin comparables no hay número.** El aviso se publica igual, diciendo que no se pudo medir. Una
  categoría muestra mediana recién con cinco avisos medidos.
- **La ausencia no es una afirmación**: que un aviso no declare nada no quiere decir que el auto esté
  limpio. La página lo dice y enlaza las verificaciones (SUCIVE para la patente, certificado registral
  en la Dirección General de Registros para prenda y embargo; las dos fuentes se abrieron el
  2026-09-18).
- **Un riesgo declarado saca al aviso de las oportunidades (2026-10-17).** Antes las oportunidades
  miraban sólo las banderas de `normalize.ts`, que se congelan al leer la ficha y nunca tuvieron una
  palabra para multas, SUCIVE ni prenda: un C3 2024 a USD 7.990 contra una mediana de 12.990 salió
  como oportunidad estricta (−38 %) con "el precio es porque tiene multas impagable" en su propio
  texto (`ml-MLU700970425`; además `impagas?\b` se cortaba en "impaga|ble"). Ahora `analyze.ts` corre
  `declaredRisks` al analizar, sobre el título (`risk_<categoría>`) y la descripción
  (`detail_risk_<categoría>`); excluyen deuda, papeles, siniestro, recupero, mecánica, reparaciones y chapa
  extranjera, y el ex taxi sigue siendo candidato como antes. Medido sobre las 104 oportunidades
  vivas: sale sólo ésa. Al medirlo aparecieron dos falsos positivos del vocabulario que ya se
  publicaban como riesgo: "prenda" suelta es el trámite de una financiación ("Título y prenda", "costo
  de certificados, prenda y títulos", "certificados de prenda y embargo prontos") y "anti granizo"
  es una funda. Sobre las 495 descripciones con prenda, granizo o multa: 89 riesgos falsos menos, 2
  multas reales más. Una prenda cuenta sólo si el auto la TIENE ("prendado", "tiene prenda", "prenda
  vigente").
- **Un airbag roto o faltante es un choque dicho con otras palabras (2026-11-25).** "Sin airbags" ya
  era siniestro; "Airbag rotos", "le faltan los dos airbags", "rompió airbag" y "saltaron airbags" no
  eran nada. Medido sobre todas las descripciones guardadas: 12 coincidencias nuevas, las 12
  verdaderas, y la única negada ("no rompió los airbags") la descarta la regla de siempre. Lo que se
  midió y NO entró: "para arreglar" (13 casos, ~5 verdaderos: "sin temas para arreglar", "olvídese
  de ponerle plata para arreglar cosas, ya está todo hecho") y "armar el frente" (un solo aviso).
- **`reparaciones`: un arreglo pendiente en un auto que anda (2026-11-25, severidad media).** `mecanica`
  es "no anda o se vende por partes"; esta es la otra mitad de lo que el vendedor avisa: "hay que
  hacerle distribución y embrague", "el aire no funciona", "la marcha atrás de la caja está rota",
  "necesita alguna reparación", "detalles para hacer", "proyecto a terminar". Medido sobre las 28.380
  descripciones guardadas: 90 avisos, 89 de 91 leídos a mano eran lo que dicen, y 68 no declaraban
  ninguna otra cosa (salían limpios). Saca al aviso de las oportunidades, como las de severidad alta:
  el precio bajo tiene su motivo escrito. NO entran, medidos: "detalles de chapa/pintura", "golpes" y
  "rayones" (225 avisos: desgaste que el vendedor declara, no un arreglo), "le falta …" (la radio,
  una taza, "un poco de amor") y "si algo no funciona te devolvemos el dinero".

## El km que dice el aviso (2026-11-25)

Un solo lector, `kmFromText` (`classes/autos/catalog/match.ts`), para títulos y descripciones de todas
las fuentes. El anterior tomaba el primer "N km" del texto, y en una descripción eso coincidía con el km
del campo de Mercado Libre el 85 % de las veces: "Año 2015 km 118.000" daba 2015, y antes del km del
auto venían el consumo ("20 km/l"), la velocidad ("0 a 100 km/h"), la autonomía, la garantía ("hasta
40.000 km"), el service ("cada 10.000 km") y la dirección de la automotora ("Ruta 8 km 24.500"). Y no
leía lo que más escribe Marketplace: la etiqueta antes del número ("Km: 219.000", "kms 160.000",
"Kilometraje: 136901"), "kmts", "145mil", "116k", "152xxx" y el número pegado a una lista con comas
("2014,139697km").

Ahora cada candidato tiene que sobrevivir a su contexto (unidad después, palabras antes en la misma
frase, una dirección delante de la etiqueta, un año), y si quedan dos distintos gana el etiquetado,
después uno que triplique al otro (el del auto contra el de una pieza: "183.000 km | … bujías con apenas
2.000 km de uso") y después el afirmado como propio ("… reales", "tiene …"); si no, no hay km. Medido
contra el campo de ML en 10.489 descripciones: 97,5 % coincide, y sólo 0,6 % erra por más de 43 % (el
resto de los desacuerdos son el campo y el texto diciendo cifras parecidas). En Marketplace, donde el km
sale sólo del texto, 646 autos ganan km y 81 cambian uno equivocado por el correcto. Debajo de 1.000 no
es un km de auto usado (`kmQuality`); motos pide desde 2.

Si el campo de una fuente falta o es de relleno ("1", "216" por 216.000, "111111"), `statedKm` en
`enrich.ts` usa el de la descripción: 9 de 380 avisos de ML y 14 de 75 de Clasiautos lo tenían sólo
ahí. Un campo bueno nunca se pisa con el texto.

**"0 km" en una descripción de Marketplace casi siempre es historia** ("ficha oficial desde 0km",
"igual a 0km", "cubiertas 0km"): de 286 fichas que lo decían, unas dos de cada tres eran usados y todas
quedaban afuera del directorio por "nuevas". `fbIsNew` lo cuenta sólo en un auto de este año o el
anterior cuyo texto no dice otro km; en el título sigue valiendo siempre.

## Las fotos, y qué se hace con la IA

`classes/autos/llm/vision.ts` le pasa al modelo (Claude Haiku 5.5 con los créditos de API, Gemini de
respaldo, `classes/llm.ts`) hasta **seis** fotos del propio aviso con lo que ese aviso afirma —marca,
modelo, año, **versión**, km y descripción— y pregunta: si el auto concuerda, si se ve daño, si son
fotos de catálogo, **qué marca el tablero** y **qué palanca se ve**. Existe porque **tres de las cuatro
brechas más grandes de la primera corrida en vivo eran autos chocados que el título no decía** y las
fotos sí mostraban.

**Desde el 2026-11-23 (esquema 2)** las fotos se achican a 1.024 px de lado mayor antes de mandarlas
(`classes/vision/photos.ts`, en JS puro porque el VPS es CentOS 7 y `sharp` no carga), se descartan
las diminutas y las repetidas, y el prompt fijo va cacheado. Seis fotos achicadas cuestan lo que
costaban cuatro a tamaño original, y el tablero rara vez es de las primeras cuatro. La cola mira
primero los avisos nunca mirados y después los mirados con el esquema 1, que no leía el tablero.
`vision` en la meta `uy-cars-detail` lleva `asked`, `rejected` (contado con `photoRejection`, la
misma regla que retira; hasta el 23/11 contaba también `matchesAdvert: false`, que no retira nada
desde el 18/9), `odometerRead`, `kmRejected`, `rechecked` y `costUsd`.

**Hasta el 11/12/2026 la IA no publicaba, filtraba.** Desde esa fecha (esquema 3, pedido del dueño
para «¿Cuánto pagaría una automotora?», abajo) hay un tercer uso, y es el único que publica: **cada
daño que se ve, con la foto que lo muestra**. Ver «Lo que pagaría una automotora». Los dos usos de
antes siguen igual:

1. Retirar en silencio una oportunidad que sus propias fotos contradicen (`photo_damage`,
   `photo_catalog` y `photo_km` en `rejectedByDetail`). `photo_km` es el tablero que marca **mucho
   más** de lo que el aviso declara: más de 1,25 veces y al menos 20.000 km de diferencia
   (`odometerContradicts`). Es el caso más votado de r/AutosUy (130.000 declarados, 208.936 en la
   foto); un tablero que marca menos nunca retira, porque puede ser una foto vieja (el piloto vio
   178.000 declarados contra 168.709 en el tablero). La palanca (`gearbox`) se guarda y todavía no
   retira nada: su precisión no está medida.
2. Corroborar lo que el vendedor YA declaró (`photoConfirms`).

El sitio **nunca** publica "este auto está chocado" ni "km adulterados" sobre un aviso que no lo dice:
equivocarse de un lado cuesta una oportunidad; del otro, difama a una persona cuyo nombre y teléfono
están en el aviso. Sólo lo inequívoco descalifica: "no se ve" no retira nada y el daño leve tampoco.
El esquema le prohíbe al modelo transcribir matrículas, teléfonos o cualquier texto de las fotos. Sin
ningún modelo configurado el módulo es inerte y el resto del pipeline no cambia.

## Lo que pagaría una automotora (2026-12-11)

Cada ficha de `/autos-usados-uruguay/<key>` lleva **«¿Cuánto pagaría una automotora?»**
(`components/cars/DealerOffer.vue`): un rango, qué tan lejos está lo que pide el aviso y la cuenta
entera. **Nadie publica lo que paga una automotora**, así que no es una cifra observada sino una
cuenta, y la ficha la muestra renglón por renglón con la marca de si sale de lo medido o de un
supuesto. La hace `classes/autos/dealerOffer.ts` en `currency-autos` (campo `dealerOffer` del
catálogo); la vista rápida del directorio muestra un resumen (`DealerOfferSummary.vue`: rango, distancia y lo que vio la IA, con enlace a `#automotora` de la ficha); el tasador la repite para un auto escrito a mano con `app/utils/carDealerOffer.ts`
(`/api/cars/tasar` → `dealerOffer`), y `app/tests/unit/carDealerOfferParity.test.ts` exige que los dos
lados den el mismo número y tengan la misma política.

| renglón | de dónde sale |
|---|---|
| valor | mediana pedida de la cohorte limpia (versión → año, n ≥ 5), corregida por sus km con el coeficiente del informe (tope ±25 %) |
| lo que publica una automotora | valor × (1 + lo que pide de más una automotora por el mismo modelo y año: `sellerGaps` del informe, del modelo o la mediana del sitio, acotado a 0–30 %) |
| lo que termina cobrando | × (1 − recorte mediano de un aviso que baja, `negotiation`, con ≥ 50 cambios) |
| daño de las fotos | grave: lo que se pide de menos por los avisos que declaran siniestro; leve: por los que declaran arreglos pendientes (`riskAnalysis.categories`, ≥ 10 medidos); sin esa medida, US$ 300 por daño × índice de repuestos. Un daño grave sin medida no lleva número |
| espera | 1 % por mes (SUPUESTO) × días que tarda en irse un aviso (`rotation` cuando sea medible; mientras tanto 45 días, SUPUESTO) |
| preparación | US$ 250 (SUPUESTO) × índice de repuestos del modelo (asesor, acotado 0,6–2,5) |
| margen | 8–15 % (SUPUESTO): es el que hace el rango |

Los tres supuestos (margen, tasa, base de preparación) están en `DEALER_OFFER_POLICY` y **se ajustan
cuando se hable con las automotoras**. Un aviso con un riesgo declarado (deuda, papeles, choque,
recupero…) o sin cohorte no lleva número: lo que vale depende de lo que no está en el aviso. **Uno
con moneda deducida sí** (desde el 11/12/2026: sin eso 3.264 de 4.022 avisos de Facebook, el 81 %, no
tenían estimación), porque la deducción ya lo comparó contra autos iguales; la ficha y la vista rápida
dicen que si la moneda era otra la cuenta no vale (`CAR_DEALER_INFERRED_NOTE`). La distancia (`gap` = pide / punto medio − 1) se corta en `debajo` / `cerca` (≤ 10 %) /
`negociable` (≤ 25 %) / `lejos`, y `saysNegotiable` lee «negociable», «escucho ofertas»… del título y la
descripción, sin lo negado («precio firme», «no negociable»).

**Las fotos (esquema 3 de la visión).** El modelo devuelve cada daño visible como
`{foto, zona, tipo, gravedad}` con zona y tipo de **listas cerradas** (`CAR_DAMAGE_ZONES`,
`CAR_DAMAGE_KINDS`, hasta 6); `damagesOf` lo ata a la URL de la foto y descarta lo que no ubica. Se
publica en `photoInspection` sólo si las fotos son del auto (no de catálogo, `matchesAdvert` no falso)
y cada foto pasa el filtro de host de su fuente. La ficha muestra la miniatura, «Abolladura en la
puerta» y la gravedad, con la aclaración de que lo marcó una IA y puede equivocarse. **Nunca texto
libre del modelo, nunca una conclusión** («chocado», «km adulterados»): la foto es la evidencia y el
lector la mira. La cola de `currency-autos-detail` mira primero los baratos y los que declaran algo,
y después los **particulares que piden hasta 1,2 veces la mediana**, que son los de la lista para
automotoras.

**En el directorio**: el filtro «Piden lo que pagaría una automotora, o menos» (`dealerBelow=1`,
`dealerOffer.fit = debajo`, el mismo escalón de la mesa de contactos; 1.158 avisos el 11/12, 740 de
particulares, antes de sumar Facebook) y el orden «Más cerca de lo que pagaría una automotora»
(`sort=dealer_gap`, `dealerOffer.gap` ascendente; los avisos sin estimación quedan afuera).

**Para automotoras** (`/contactos-autos-uruguay`): la mesa de contactos filtra por «Precio vs.
automotora» (`fit`, cada escalón incluye los de abajo) y «Negociable», ordena por la distancia y la
exporta en el CSV (`pagaria_automotora_usd`, `distancia_automotora`, `dice_negociable`).

**Para quien vende** (`/cuanto-vale-mi-auto-uruguay`): debajo del resultado, lo que le pagaría una
automotora y el formulario «¿Querés que automotoras te hagan una oferta?»
(`components/cars/SellRequestForm.vue` → `POST /api/cars/sell-request`, prueba de trabajo, trampa y
límite por IP). **Hoy el pedido sólo se guarda** (APP DB privada `carsellrequests`, con la oferta
recalculada en el servidor) y le avisa al dueño por correo (contacto completo) y Telegram (sin
teléfono): **no se le manda a ninguna automotora** hasta que el dueño hable con cada una, y el
formulario lo dice antes de pedir el teléfono.

## Versiones: el vocabulario se mina del corpus

7.056 avisos no tenían versión, y no por falta de inteligencia sino de vocabulario: la faceta de ML
lista **cero versiones en 515 de 932 modelos**, y donde lista algo el aviso usa otra palabra (lista
"Privilegio", el título dice "Privilege"; lista "Trendline", el título dice "Trend").

`classes/autos/catalog/trims.ts` mina candidatos del propio corpus. Sin filtros el minado **empeora** la
lectura (61,7 % → 60,3 %), porque publica como versión el nombre de la automotora ("Fullcars",
"Barriola") y "buen" de "Muy Buen Estado", y esa basura genera ambigüedad, que hace abstenerse. Tres
reglas lo dan vuelta: un candidato bajo más de dos modelos es un vendedor y no una versión; la firma
después de " - " en el título es un nombre; y ante dos aciertos, el nombre que publica Mercado Libre le
gana al minado. Medido: **61,7 % → 66,1 %** (+834 avisos), y "Confort" y "Comfort" pasan a ser una sola
cohorte.

Lo que NO hizo: sumó apenas **+121 avisos a cohortes de ≥5**. El cuello de botella no era el
vocabulario sino la fragmentación del mercado (año × versión × motor × caja). Vale por la etiqueta
pública y por unificar variantes, no como palanca de oportunidades.

Las dos mediciones se reproducen con `npm run cars_trim_report` y `npm run cars_risk_report` sobre un
volcado del corpus (`CARS_CORPUS=`, `CARS_VOCAB=`).

## El informe del mercado

`/mercado-de-autos-usados-uruguay`, desde `classes/autos/report.ts` → `carreportsnapshots`. Agregados
sobre los mismos avisos: composición del mercado, oferta por marca y modelo, depreciación por modelo,
margen de negociación observado, automotora contra dueño y qué se compra con cada presupuesto.

**Lo primero es lo que el informe no puede decir**, porque es lo primero que alguien busca en un
informe así: cuáles son los más vendidos. En Uruguay las transferencias de usados no se publican
abiertas por modelo; lo que tenemos son AVISOS, y un modelo con mucha oferta puede ser el más vendido
o el que nadie se saca de encima. La medición que más se le parece es la **rotación** —cuánto tarda un
aviso en desaparecer—, que se calcula todos los días y **no se publica** hasta tener 14 días de serie
y 150 avisos retirados. La serie propia arrancó el 2026-09-17: con día y medio, "los avisos duran 1,1
días" mide cuándo empezamos a mirar, no el mercado.

**Y cuando se encendió, medía otra cosa** (corregido el 2026-12-12): desde octubre el informe
publicaba «la mitad de los avisos desaparece en 30 días», y 30 días es el **vencimiento** de los
avisos de Mercado Libre. Ver «Velocidad de venta», abajo: ahora se publica cuántos se van antes de
las 4 semanas, y `medianDays` queda en null.

Tres defectos que sólo aparecieron mirando el informe ya calculado, y que valen como advertencia para
el próximo agregado:

1. **La caída anual daba 1,8 % para la Fiat Strada.** Era la mediana de las razones entre años
   consecutivos, y los años recientes —que son los que más avisos tienen— están casi planos, así que
   la mediana se paraba ahí y no veía que de 2025 (US$ 18.500) a 2019 (US$ 11.995) hay 35 % en seis
   años. Ahora es una recta por mínimos cuadrados sobre el log de la mediana de cada año, ponderada
   por la raíz de los avisos. El rango pasó de 1,8–14,8 % a 2,5–12,8 %, que es un mercado creíble:
   los chicos populares aguantan (Prisma 2,5 %, Celerio 4,1 %) y las SUV y pick-ups grandes caen
   (Amarok 12,8 %, Tiguan 11,2 %).
2. **"Con US$ 30.000, ¿qué compro?" contestaba "un Gol".** Listaba los modelos con más avisos POR
   DEBAJO del tope, y abajo de 30.000 entra casi todo el mercado. La franja ahora es 80–100 % del
   presupuesto y lo que se muestra es el AÑO que ese dinero paga: con 30.000, Hilux 2013 o Compass
   2023; con 10.000, Kwid 2020 o Gol 2013.
3. **La diferencia automotora/dueño publicaba −22 % para el VW Vento** con dos años comparados. Con
   tres años mínimos queda en 2,7 % mediano sobre 30 modelos, y los negativos que sobreviven son
   hallazgo y no ruido: en SUV y pick-ups grandes la automotora no es más cara.

Medido el 2026-09-18: 17.684 avisos comparables, 80 marcas, 942 modelos; mediana US$ 13.000, año 2018,
107.000 km; 83 % nafta, 65 % manual, 51 % automotora; Montevideo 48 %.

**El directorio también lo publica** (desde 2026-11-20): `/autos-usados-uruguay` pide
`/api/car-report` en paralelo con el catálogo (clave `cars-directory-market`, tope 2,5 s,
`transform: carsDirectorySummary` → un resumen de menos de 4 KB en el payload) y dibuja la mediana de
los avisos en dólares en el encabezado, las franjas de precio, los presupuestos, el precio mediano por
marca y hasta ocho preguntas frecuentes (`app/utils/carsDirectorySummary.ts`,
`components/cars/DirectoryMarket.vue`). No recalcula ninguna mediana sobre el catálogo: el sitio
publicaría dos. Se oculta si el informe es más de 3 días más viejo que el catálogo o tiene menos de
1.000 avisos. La rotación NO se publica como "cuánto tarda en venderse": es la vida mediana de los
avisos que ya salieron, y deja afuera a los que siguen publicados, que son los que más duran. Los
atajos de filtro son botones sin href: las URLs filtradas van noindex y cada una cuesta varias
agregaciones.

## El tasador y la guía para vender

`/cuanto-vale-mi-auto-uruguay` (matemática pura en `app/utils/carsValuation.ts`) toma la cohorte del
mismo modelo y año de `carmarketsnapshots` —o la de la misma versión, motor y caja si la persona la elige
y tiene 5 avisos— y devuelve tres precios de publicación: para vender rápido (p25), de mercado
(mediana) y tope realista (p75), corregidos por kilómetros y redondeados a las terminaciones que usa el
mercado (900 23 %, 500 20 %, 990 18 %). La corrección por kilómetros nunca pasa del 25 %; con menos de 5
avisos no da número. La elección vive en la URL: un resultado se comparte y abre calculado desde el
servidor, y cada combinación es `noindex`.

`/vender-mi-auto-uruguay` dice lo mismo para quien vende, y sus coeficientes salen de
`classes/autos/valuation.ts`, medidos **emparejados** (mismo modelo y año) y como mediana de cohortes.
Lo que dieron el 2026-09-19:

| palanca | efecto | sobre |
|---|---|---|
| 10.000 km más | −1,6 % | 359 cohortes de modelo y año |
| caja automática, misma versión | +5,1 % | 28 cohortes de modelo, año, versión y motor |
| caja automática, sin fijar versión | +10,2 % | 104 cohortes de modelo y año |
| un año más de antigüedad | −5,4 % | mediana de 34 modelos |
| automotora en vez de dueño | +2,2 % | 30 modelos |

Dos confusiones que la medición emparejada sacó a la luz: **la mitad del "premio" de la caja automática
es el equipamiento** con el que suele venir (5,1 % contra 10,2 %), y **el diésel no se puede medir así**:
dio +48,5 % sobre 17 cohortes, pero en los modelos que se venden con los dos combustibles el diésel es
la 4x4 o la cabina doble. Se calcula y no se usa como consejo.

Lo que la guía NO puede decir, y lo dice: el precio al que se cierra (sólo hay precios pedidos), cuánto
tarda en venderse (la rotación todavía no tiene serie) y cuánto paga una automotora por un auto que toma
en parte de pago (ninguna lo publica).

El informe gana arriba una sección **"Lo que dicen los datos"** (`carReportFindings`): conclusiones
calculadas, cada una aparece sólo si la medición que la sostiene está y dice su número. Ninguna es texto
fijo, porque un hallazgo escrito a mano sigue diciéndose el día que deja de ser cierto.

## Velocidad de venta (2026-12-12)

Pedido del dueño: ordenar y filtrar el directorio por «tiempo estimado de venta, según la demanda del
vehículo y su precio frente al resto». Diseño y cifras en
`docs/superpowers/specs/2026-12-12-autos-velocidad-de-venta-design.md`; código en
`classes/autos/saleSpeed.ts` (job) y `app/utils/carSaleSpeed.ts` (sitio).

**Lo que la base no puede medir: días hasta la venta.** Medido el 12/12/2026 sobre `carlistings`:
- de 28.440 retiros de Mercado Libre, 12.953 caen entre los días 27 y 33: ML vence los avisos a los
  30 días;
- un tercio de esos vencidos reaparece publicado por el mismo vendedor (mismo modelo y año, km a
  ±5 %) en la semana siguiente;
- Facebook casi no registra retiros (49 en tres meses).

La «rotación» que el informe publicaba (mediana 30 días) era ese vencimiento, y la oferta de
automotora la usaba como días de tenencia «medidos». Las dos cosas se corrigieron en el mismo cambio:
`report.rotation.medianDays` queda en null, y la oferta vuelve a su supuesto declarado de 45 días.

**Lo que sí distingue autos: irse antes de vencer.** Retirado en menos de 27 días y sin republicarse:
- 28 % de los avisos de ML vistos 35 días completos;
- por precio contra la mediana de su modelo y año: 37 % si pide más de 15 % menos, 22 % si pide más
  de 15 % más;
- por modelo: de 14 % (Peugeot 207, Hyundai Accent) a 54 % (BYD Yuan Pro), estable entre mitades
  del período (r = 0,70);
- por vendedor: automotora 36 %, particular 22 %.

**El estimador** suma en log-odds la tasa del modelo (contraída hacia la de su marca, y ésta hacia
la del mercado, con peso 40 avisos), el corrimiento medido de su tramo de precio y el de su tipo de
vendedor. Se reentrena en cada corrida de `currency-autos` con los avisos de ML de 120 días. Medido
fuera de muestra (entrenado hasta el 19/10, medido después):
- AUC 0,64;
- calibrado por deciles (predicho 15 % → real 16 %; 47 % → 48 %);
- los tramos separan: lenta (< 22 %) 17 % real, normal 26 %, rápida (≥ 34 %) 41 %.

**Lo que se publica**: `saleSpeed { tier, share, basis, adverts }` en cada fila del catálogo.
- `null` sin modelo ni marca con 30+ avisos observados, porque sería el promedio del mercado.
- `null` también con la moneda deducida.

**En el sitio**:
- filtro «Velocidad de venta» (`sale=fast,normal,slow`, con faceta);
- orden «Se venden más rápido» (`sale_fast`, deja afuera a los que no tienen dato, como los demás
  órdenes por un dato);
- una línea «Venta rápida/normal/lenta · estimada» en la tarjeta;
- en la ficha, «Qué tan rápido se vende», dentro de Precio, con la cifra («unos 4 de cada 10 se van
  en menos de 4 semanas») y su base.

Nunca se escriben días. `/mercado-de-autos-usados-uruguay` y `/vender-mi-auto-uruguay` dicen la
proporción del mercado (`carMarketSaleSentence`). Con un informe guardado antes del cambio no dicen
nada nuevo, y la vida mediana no vuelve a mostrarse.

## La ficha (rediseño 2026-12-12)

Qué mostraban los datos antes del cambio:

- **Clarity (3 días):** en el celular la ficha se leía en promedio hasta el 23 % de su alto (13,8 % en escritorio). Hubo clics muertos y casi nada de tiempo activo (25 s en el celular).
- **GA4 (28 días, sólo Uruguay):** el 90 % de la página lo alcanzan 61 de 804 vistas. La acción que importa es `outbound_click` («Ver aviso»).
- **La ficha:** medía 24.466 px en el celular. El veredicto «¿Vale lo que piden?» estaba a ~6.900 px y el botón del aviso venía detrás de una tabla de 17 filas con explicaciones dentro de las celdas.

Cómo quedó:

- **Arriba va lo que decide**, en este orden:
  - fotos;
  - título con los **datos clave** (año, km, combustible, caja, lugar: `ListingKeyFacts`);
  - precio con el **veredicto en una línea** (`carVerdictSummary` en `app/utils/carDetailHead.ts`: la misma cuenta de la sección de precio, contra los km cuando el análisis los usa);
  - avisos que cambian la decisión (moneda deducida, riesgo declarado, campaña de retiro), cada uno con un enlace a su sección;
  - «Ver aviso» y «Comparar»;
  - el teléfono;
  - el resto de los datos en `FactsGrid` (`carSpecFacts`).
- **El índice de secciones** (`ListingSectionNav`) queda fijo bajo la barra del sitio. Rehecho el 22/12/2026: ver «El índice de la ficha».
- **Las secciones siguen ese orden.** Todas tienen el mismo ritmo: 32/40 px y un filete arriba, título `cu-block-title`. Ese título reemplaza a `text-h6`, que en 500 de peso quedaba por debajo de los títulos de tarjeta en negrita.
- **En el celular, una barra fija abajo** (`ListingMobileBar`) muestra el precio, el veredicto y «Ver aviso». Se esconde mientras el precio o los botones de arriba están en pantalla (`hide-while`), así no se repiten en la primera pantalla. Escondida queda `inert`.
- **El veredicto usa las tintas de estado** (`CarsVerdictBadge`, `--cu-*-ink`). El amarillo crudo de antes no llegaba al contraste en el tema claro.

Medido en el celular (390 px) sobre el mismo aviso, antes → después:

| | Antes | Después |
|---|---|---|
| Alto de la página | 24.466 px | ~20.200 px |
| Veredicto | 6.902 px | 1.339 px |
| «Ver aviso» | 1.463 px | 880 px, y siempre a mano en la barra |

**Segunda vuelta, el mismo día (auditoría del resto de la página):**

- «¿Vale lo que piden?» bajó de 4.752 a ~930 px en el celular.
  - Las alternativas («Qué más hay de…», «Otros modelos por la misma plata», la tabla de modelos) pasaron a `CarsInsightPicks`, en una sección «Alternativas» al final, seguidas de los parecidos que no aparecieron ya arriba. Antes, varios autos salían dos veces.
  - El tasador sigue mostrando las alternativas bajo su análisis (`CarsPriceInsight`, `picks` en `true` por defecto).
- Las cifras del veredicto (mediana, esperable y rango por km, cuántos piden más, puesto, descuento cada 10.000 km) van en un `FactsGrid` con una sola oración que las une. Antes iban en dos párrafos de seis renglones.
- El historial de precio va dentro de «Precio» con un solo título. Antes era una sección con dos títulos apilados.
- Un solo ritmo vertical, medido elemento por elemento en el celular:
  - del título de bloque a su bajada, 8 px (la bajada lleva `mt-0`: el margen de navegador del párrafo, 14 px, ganaba al colapsar);
  - del título o la bajada al contenido, 16 px;
  - entre grupos de una sección, 24 px.

Las piezas `listing/*` no saben nada de autos. La ficha de alquiler tiene sus propias copias de datos clave, índice y barra, y es la próxima candidata a usarlas.

## La ficha, más visual, y «hay uno igual más barato» (2026-12-22)

Pedido del dueño: que la información se digiera mirando, y que quien busca precio sepa si hay otro
igual que conviene más. Antes, casi todo dato era una oración, y el auto igual más barato estaba nueve
pantallas más abajo.

**Los iguales** (`app/utils/carRivals.ts`, `components/cars/Rivals.vue`; sale en `insight.rivals`):

- Mismo modelo y mismo año, contra avisos limpios (sin deuda, choque ni moneda deducida). Dice cuántos
  piden menos, cuántos de ésos tienen además menos km, el que menos pide y el de menos km por esta
  plata (hasta 5 % más). Menos de US$ 50 no es «más barato», y con la moneda del aviso deducida no se
  afirma nada.
- Si ningún comparable pide menos, lo dice y cuenta los que quedaron afuera y por qué: más abajo se ven
  avisos más baratos, con una deuda, una entrega o la moneda dudosa.
- El aviso sale arriba, junto al precio, con un enlace al bloque.
- El botón «Ver los N <modelo> <año>» abre el directorio filtrado, del más barato al más caro. Su N
  cuenta **todos** los publicados, no sólo los limpios: es lo que la persona encuentra al otro lado.
- Lo que ya salió ahí no se repite en «Alternativas» (`shown` de `CarsInsightPicks`).

**Lo que pasó de oración a dibujo:**

| Dato | Antes | Ahora |
|---|---|---|
| Precio contra los comparables y contra sus km | una barra y un párrafo | dos `RangeScale` con el mismo eje, una marca por comparable |
| Velocidad de venta | un párrafo | `CarsSaleSpeed`: nivel de tres pasos y «N de cada 10» |
| Lo que declara el vendedor | párrafos | un renglón por motivo, con ícono, la cita y qué revisar |
| Antes de señar | una oración | `StepList` de tres pasos |
| Pérdida de valor | una oración | columnas de hoy a 5 años (`carValueForecast`: una cuenta con el ritmo actual, no un pronóstico) |
| Negociación, repuestos, equipamiento, automotora o particular, oferta | una lista de viñetas | «Datos para decidir»: un solo marco con su cifra y, donde hay proporción, su medidor |
| Oferta de una automotora | tres cifras sueltas | la misma `RangeScale` |
| Otros modelos por la misma plata | una tabla de ~1.500 px en el celular | una fila por modelo (`RowList`) |

El gráfico de precios por año siempre incluye el del auto (`carYearWindow`) y, con siete u ocho años en un
teléfono, pasa de columnas a renglones. Cada foto con daños sale una vez, con todo lo que se ve en ella.
Los comparables viajan como `position.prices` sólo hasta 150: con más, las marcas son una mancha.
El índice fijo (`ListingSectionNav`) desvanecía su propio fondo en el borde; ahora sólo los enlaces.

### El índice de la ficha (`ListingSectionNav`, 2026-12-22)

Pedido del dueño: «la navegación dentro de la ficha no es muy amigable». Era una tira que se deslizaba
de costado: en el celular mostraba tres de siete secciones, no decía en cuál estabas y le faltaban
cuatro de las que la ficha tiene.

- **Bajo 960 px**: una barra con la sección que se está leyendo y «3 de 10». Abre la lista entera, con
  la respuesta de cada una en una línea («Unos $ 14.300 por mes», «8 iguales más baratos»), y una flecha
  lleva a la siguiente.
- **Escritorio**: todas en una fila con la actual marcada. Diez miden 1.130 px; si la columna es más
  angosta (con el riel de anuncios baja a unos 880) aparece «Todas», que abre la misma lista en un diálogo.
- Las entradas salen de `utils/carSheetSections.ts` con las mismas condiciones que las secciones; una
  sección nueva lleva `id` en la página y su entrada ahí (`carSheetNav.test.ts` compara ids y orden).
  El costo usa la misma cuenta que «Costos», no la cifra precalculada del aviso, que puede diferir.
- Un salto **reemplaza** la dirección: Atrás sale de la ficha en vez de recorrer cada sección visitada.
  Con la lista abierta, Atrás sólo la cierra.
- **Como cada salto deja su `#ancla`, los enlaces compartidos abren ahí**, y la página termina de cargar
  después: `holdLandingAt` la sostiene seis segundos o hasta que el lector toque algo. La comparación de
  precios de una vivienda se pide al acercarse; si el enlace apunta a ella, se pide al montar.
- **Los textos del índice son mensajes de `i18n/locales/json` (`sectionNav.*`)**, y la respuesta de cada
  sección va también en el `title` del enlace: el traductor nocturno sólo lee lo que está en el HTML del
  servidor, y la lista está cerrada.
- La sección actual la da `useCurrentSection`: la última cuyo comienzo pasó su `scroll-margin-top`.
- Desde el 23/12/2026 lo usan además las fichas de alquiler, venta, modelo de auto (`/precios/<modelo>`) y
  de moto, monopatín, bicicleta y celular, y las páginas de categoría de equipar e importar, tarjeta de
  crédito y débito, y courier. El criterio: siete pantallas de teléfono o más y cinco secciones propias o
  más. Las que son una sola lista larga (supermercado, promos de un banco) o una ficha corta quedaron afuera.
  El lugar donde cae cada ancla lo pone `tokens.css` (`--cu-anchor-offset`) cuando la página tiene índice: ninguna lleva
  `scroll-margin-top` propio. Si lo de arriba termina de cargar después del salto, `holdScrollAt` recoloca
  la sección hasta que la persona toca la página. `sectionNavPages.test.ts` compara ids y orden en todas.

## La ficha técnica y la galería del aviso (2026-09-22)

La página de cada aviso (`/autos-usados-uruguay/<key>`) publica la **ficha técnica** que la página
propia de Mercado Libre trae como tabla y nadie leía, y la **galería** del propio aviso.
`classes/autos/specs.ts` (lectura y rearmado), `app/utils/carsSpecs.ts` (etiquetas y tablas).

**Medido el 2026-09-22 sobre 27 fichas reales**: las 12 filas básicas (marca, modelo, año, versión,
km, motor, color, puertas, caja, combustible, carrocería y "Control de tracción") están en TODAS;
potencia, tanque, largo × alto × ancho, distancia entre ejes, plazas y válvulas por cilindro en ~20
de 27; y después una lista de equipamiento en Sí/No que va de 0 a 45 filas según lo que marcó el
vendedor. Las marchas no tienen fila: sólo las dice el `ld+json` (`numberOfForwardGears`), y el
tanque a veces también (`fuelCapacity`); las dos entran a la tabla privada bajo "Marchas" y
"Capacidad del tanque" cuando la tabla no las trae.

Reglas, todas distintas de las de carrocería y consumo:

- **Nada se estima.** La carrocería y el consumo publican un "≈" cuando salen de los demás avisos
  del modelo; acá no hay "≈": o lo dice la ficha de ESTE aviso o el campo es null. Sólo Mercado
  Libre tiene ficha leída, así que sólo sus avisos llevan `specs`; Facebook y las webs de
  automotora, no.
- **Sólo cruza la frontera lo que está en la lista.** `detail.specs` guarda la tabla ENTERA tal
  cual la etiqueta la página (privado, para poder mirar qué más hay); `carSpecsOf` rearma un
  objeto público con campos fijos —potencia, válvulas, marchas, tracción, dirección, tanque, baúl,
  medidas, plazas, equipamiento en Sí y en No, único dueño, permuta, negociable, garantías— y una
  etiqueta que no conoce no se publica. Del lado de la app `publicCarRow` lo vuelve a rearmar
  clave por clave (`specsOf`), como todo lo demás.
- **Una cifra que no puede ser la de un auto no se publica**: potencia fuera de 20–1.500 hp,
  tanque fuera de 10–300 L, medidas fuera de 2–7 m de largo y 1–2,6 m de alto y ancho, más de 15
  plazas. En milímetros el punto es de miles ("2.600 mm"); en litros la coma es decimal ("77,6 L").
- **"Control de tracción" es la tracción.** Mercado Libre archiva ahí Delantera / Trasera / 4x4 /
  4x2 / Integral; el control de tracción de verdad es la fila "Tracción ASR" y va al equipamiento.
- **El "No" también se publica**, aparte (`missing`): "Bluetooth: No" es un dato que el vendedor
  dio, y la página lo muestra tachado. Lo que la ficha no menciona no está en ninguna de las dos
  listas, y la página no lo presenta como ausente.
- **La galería son las fotos del propio aviso** (`detail.pictures`, el `data-zoom` de la página,
  hasta 6), cada una atada al host de fotos de su fuente como la de portada. Sólo la sirve la ficha:
  `carFichaProjection` suma `pictures` y `specs` a la proyección del listado, que sigue sin ellos
  — una lista de 24 tarjetas no tiene qué hacer con seis URLs y cuarenta claves por fila.

**El relleno se hace solo.** `currency-autos-detail` suma la razón `specs` a su cola: una ficha
leída antes de esta fecha (sin `detail.specs`) vuelve a leerse UNA vez, después de todo lo que
nunca se leyó; una tabla vacía (`{}`) ya cuenta como leída. A 400 por hora, las ~19.500 fichas
vigentes se recorren en dos días, y la relectura a los 14 días sigue igual.

La ficha se muestra como tres tablas (motor y mecánica, medidas y capacidad, condiciones del
aviso) más el equipamiento por grupo (seguridad, confort, audio y conectividad, exterior), con la
fecha de lectura y la aclaración de que lo cargó el vendedor. El `ld+json` `Car` de la página
gana `image`, `bodyType`, `color`, `fuelType`, `vehicleTransmission`, `vehicleEngine`,
`seatingCapacity`, `numberOfForwardGears`, `driveWheelConfiguration` y `fuelCapacity`. Las
tarjetas y el directorio no cambian: la ficha técnica no filtra ni ordena nada (todavía).

## Teléfonos de vendedores

Desde el 2026-09-21 la ficha muestra, con un clic, el teléfono que el vendedor escribió en el texto
público de su aviso o el número comercial de la automotora. Política, fuentes medidas, vencimiento y
bajas en [AUTOS_CONTACTOS.md](AUTOS_CONTACTOS.md).

## Qué auto conviene para revender (2026-12-26)

`/mejores-autos-para-revender-uruguay` nació de un hilo de r/AutosUy: qué auto traer con el régimen de
retornados para ganar plata a tres años. No se cita ni se enlaza el hilo. `classes/autos/resale.ts` corre
dentro de `sync_autos.ts` (también en la horaria) y escribe un documento, `carresalesnapshots`
(`key: "used"`) → `/api/cars/resale`. Medido sobre 19.685 avisos reales el 26/12/2026: 15.888 usables,
67 modelos con curva, 0,3 s, 15 KB. Una corrida con el catálogo rechazado no lo reescribe.
Cuenta sólo los avisos vistos en los últimos 4 días, los mismos del directorio: `listings` trae además los que
ya nadie ve, y la primera corrida en producción publicó con ellos 16.964 avisos. En producción son unos 56
modelos y no 67: la corrida cuenta los 12 años desde el año que viene (`maxYear`), y un modelo que se dejó de
fabricar (Prisma, Fiesta) no junta los seis años que pide la curva; la medición de arriba contaba desde 2026.

- **Lo que conserva a 3 años** (`keep3`): la recta del informe (`rawAnnualDropOf`, la de `annualDropOf` sin
  el recorte) elevada a tres años. Se publica sólo con 30 avisos y si coincide, a 8 puntos, con la mediana
  de cada año contra el de tres antes: si no, manda un cambio de generación (L200: 76 % contra 93 %). Con
  eso cayeron 6 de 73 modelos.
- **No es un pronóstico**: compara autos de distinta edad con precios de hoy y no ve una baja general del
  mercado. Los baratos conservan más, en parte, porque un auto de pocos miles ya tiene un piso.
- **«Las dos cosas»** (`both`): conserva más que el modelo del medio y es de venta rápida (`early.tier`,
  la misma escala de la ficha), con 30 avisos observados (`saleSpeed.ts`). La página ordena por eso con los
  botones de `CarResalePicker.vue` y muestra cada modelo con la foto de un aviso vigente (`photo`, nunca de
  Facebook). Irse no es venderse, y la página lo dice.
- **Familias** (`CAR_RESALE_FAMILIES`): deportivos, descapotables y 4x4 se juntan con una lista a mano porque
  de cada modelo hay dos o tres avisos. Precio sólo con 5; nunca un porcentaje de caída. Las trampas que
  salieron en los avisos están en el test: «Serie M» de un X2 o un M135i, «Kit AMG», «Lancer Evolucion»,
  «Compro Ford Mustang».
- **La calculadora va al revés** (`resaleBudget`): de lo que se pide acá al máximo para pagar afuera. No
  medimos precios de otros países; el flete lo escribe el lector. Resta el IRPF por la regla general de DGI
  (12 % del 20 % del precio, 2,4 % de la venta, haya ganancia o no); el criterio real pide la compra inscripta
  o la factura de un importador o una automotora.
- **Los avisos con riesgo declarado** salen con `declaredKeys` de `analyzeCarRisk`, no con `items`, que está
  cortado a 400 para publicar (el 26/12/2026 eran 548).
- **El enlace de una familia** usa los filtros del directorio que más se le parecen (`search`): su `q` es un
  texto corrido sobre el título, y «golf gti» perdía la mitad de «Golf 2.0 Gti».
- **El régimen**: la ley (dos años desde el empadronamiento, texto de 2021), el manual de Cancillería (desde
  la importación) y el decreto de 2008 (cuatro años) no coinciden: `SourceDiscrepancyAlert`, y se sigue la
  ley. Si cambia una de las tres, se corrige en `app/utils/carResale.ts`.

## La página de un modelo y la portada de modelos (2026-12-26)

`/autos-usados-uruguay/precios/<marca>-<modelo>` contesta «ford focus usado»: cuántos avisos hay, el más
barato, el precio del medio, los años, tres avisos elegidos (el más barato, el de menos kilómetros y el
más nuevo), los doce primeros en el orden del directorio y las versiones, cada una con su enlace al
directorio filtrado. Debajo sigue lo que ya tenía (precio por año y por versión, patente, retiros,
evolución, guía) y cierran las preguntas y los otros modelos. Hasta ese día abría con la tabla de medianas
y dejaba 48 avisos al final.

- **Las cifras son `offer`** de cada foto de `carmarketsnapshots`, y las calcula `currency-autos` cada hora
  (`classes/autos/modelOffer.ts`); la página no recalcula nada. Null con menos de tres avisos limpios.
- **«El más barato» es un titular**, así que no sale de un aviso con moneda deducida, marcas, riesgo
  declarado o confesado en el título, ni de un precio por debajo del 60 % de la mediana de los de su edad
  (un año más o menos; tres si no juntan cinco; y si tampoco, los más viejos), ni con fotos que lo contradicen: medido con avisos reales, un Kwid 2022 a US$ 5.000 y una Hilux
  2012 a US$ 5.300 eran entregas o errores.
- **Una versión se enlaza sólo si buscarla en el directorio devuelve esos mismos avisos** (`searchable`):
  «Gl» también trae los Gli.
- **Se indexa desde 10 avisos** (`CAR_MARKET_INDEX_MIN`, antes 30), la misma constante en la página, el
  sitemap, la portada y los enlaces de las páginas por presupuesto y de preguntas. El enlace al comparador
  sigue pidiendo 30 (`CAR_COMPARE_LINK_MIN`).
- **La portada** lee esas mismas fotos por `/api/cars/modelos` (`app/server/utils/carModels.ts`).
- Textos, título y preguntas: `app/utils/carModelPage.ts`. El título dice cuántos hay y desde cuánto; la
  versión anterior, con la mediana de un año, midió «empeoró» en el libro de cambios.
- No hay página por versión: 10 a 140 búsquedas por mes y pocos avisos cada una.

### Marcas, fotos y años (2026-12-26, segundo despliegue)

La portada muestra las marcas con su logo y, de las diez con más avisos, cuatro modelos con foto.
`/autos-usados-uruguay/marcas/<marca>` junta todos los modelos de una marca (`GET /api/cars/marcas/<marca>`,
textos en `app/utils/carBrandPage.ts`), y la página del modelo abre con una tarjeta por año.

- **La foto y los años los calcula el job** (`classes/autos/modelAvailability.ts` → `photo` y `byYear` del
  snapshot; ausentes en los anteriores, y la página se dibuja igual). Es la foto de un aviso vigente de
  Mercado Libre con cinco fotos o más, sin marcas ni riesgo; primero automotoras y el aviso más viejo, para
  que no cambie cada hora. Nunca Facebook (vencen a los ~4 días) ni una que la visión rechazó.
- **`byYear` suma todos los avisos** del modelo, así cierra con lo que muestra el directorio filtrado por
  ese año; el «desde» sale sólo de los precios creíbles, y si ninguno lo es la tarjeta no lleva precio.
- **Una marca se indexa** con dos modelos con página y 20 avisos (`carBrandIndexable`). Mercado Libre tiene
  «BYD» y «BYD auto»: van juntas (`SAME_BRAND`).
- **Los logos** están en `app/public/img/autos/marcas.svg` (Simple Icons, CC0). Sumar una marca es un
  `<symbol>` ahí y su slug en `CAR_BRAND_MARKS`; sin logo lleva el ícono de auto.
- **No hay página por modelo y año**: «suzuki swift 2015» se busca (110 por mes), pero serían unas 2.000
  páginas con pocos avisos cada una. Contesta la tarjeta del año en la página del modelo.

## El asesor de compra y los repuestos (2026-09-24)

`/que-auto-comprar-uruguay`: la persona contesta presupuesto, uso, kilómetros por año, cuántos
viajan, caja, combustible, carrocería, hasta tres prioridades y un gasto mensual máximo, y recibe
hasta ocho modelos con el año que le alcanza, el costo mensual de tenerlo y lo que resigna. La
respuesta vive en la URL (cada combinación es `noindex`), y el cálculo corre en el servidor por
pedido (`app/utils/carAdvisor.ts`) sobre una tabla chica precalculada.

**La tabla** (`classes/autos/advisor.ts` → `caradvisorsnapshots`, la escribe cada corrida de
`currency-autos` al lado del informe, sobre los mismos avisos comparables): una fila por modelo con
12+ avisos, partida en **variantes combustible × caja** (6+ avisos) con p25/mediana/p75 por año
(3+ avisos), el consumo mediano, la carrocería dominante, lo que dicen las fichas técnicas (plazas,
baúl, largo, potencia, proporción 4x4 y de ABS, airbags, control de estabilidad e ISOFIX como
sí/(sí+no)), la caída anual con la misma recta del informe y el índice de repuestos. Si el armado
falla, la corrida sigue publicando catálogo e informe y se conserva el snapshot anterior.

**Los repuestos** (`currency-autos-parts`, `sync_autos_parts.ts`, 02:11, 18:11 y 22:11 UTC): seis piezas por
modelo —pastillas delanteras, filtro de aceite, amortiguador delantero, kit de embrague, kit de
distribución y óptica delantera— buscadas en Mercado Libre por el puente `:9656`, cada una en su
categoría (`CAR_PARTS` en `classes/autos/repuestos.ts`). Reglas que salieron de títulos reales:

- el modelo va como palabra entera y con todas sus palabras ("Peugeot 2008" no es un 208, "Citroen
  C4 06-" no es un C4 Cactus), y un nombre de tres letras o menos exige la marca ("Pick Up" no es
  un Up!);
- la trasera no es la delantera, y donde el precio es por unidad (amortiguador, óptica) un par o un
  kit no cuenta;
- **la distribución exige "kit"**: la categoría mezcla correas sueltas con kits y el Onix iba de
  $ 508 a $ 6.740 en la primera corrida;
- 3 ofertas y **2 vendedores** para que una pieza tenga precio (el filtro del C4 Cactus salía de uno
  solo); las ofertas sin vendedor identificado cuentan como un solo vendedor;
- **el título tiene que nombrar la pieza**, además de la categoría: un filtro de aire no es de
  aceite, discos con pastillas no son pastillas, un faro auxiliar no es la óptica;
- el modelo se reconoce junto o separado ("Tcross", "Rav 4", "S-10"), la cilindrada no se lee como
  modelo ("Mazda 6 2.3" no nombra al Mazda 3) y **un modelo más largo de la misma marca no es
  este**: "C4 Cactus" no cuenta para el C4, ni "Onix Plus" para el Onix;
- una página sin lista de resultados o sin categoría aplicada es una falla y no "cero ofertas"; si la
  categoría fina de la pieza está vacía, Mercado Libre contesta con una mayor y se cuenta sólo lo que
  nombra la pieza y el modelo; una lectura con menos de 3 piezas no pisa una anterior que tenía índice.

El índice es la media geométrica de (mediana del modelo / mediana de todos los modelos) con 3+
piezas; una pieza entra a la base con 5+ modelos, y la base sale sólo de los modelos que hoy están
en el asesor. Nunca se suma una canasta a la que le faltan piezas. Ritmo: 10 min por corrida en el
hueco :11-:21 del puente (entre movilidad y sillas horarias), seis corridas por día lejos de las
barridas diarias de ML, 2 s entre pedidos, el reloj mirado en cada pedido y relectura cada 14 días;
una pieza sin respuesta se reintenta una vez, tres pedidos seguidos sin respuesta cortan la corrida y
un modelo sólo se guarda si todas sus búsquedas contestaron.

**La cola (22/12/2026).** Con 16 piezas entran ~7 modelos por corrida, y los ~240 del asesor necesitan
17 por día para no pasar de 14 días: con tres corridas no alcanzaba, y además cuatro modelos que nunca
se podían guardar (Honda WR-V, Mercedes GLE y ML, BMW Serie 5: su kit de distribución volvía con la
categoría ampliada y se tomaba como falla) encabezaban la cola desde setiembre y se
llevaban 64 de las ~125 búsquedas de cada corrida; quedaban 3 modelos leídos por vez. Desde entonces: un modelo sin
calificación (nunca leído, v1 o filtros viejos) va primero y entre ellos el de más avisos (los 30
primeros son el 48 % de los avisos, los 90 primeros el 78 %); el que no se pudo guardar se deja a la
segunda falla y espera `PARTS_HOLD_DAYS` (3) en `carharvestmetas{key:"uy-cars-parts"}.data.held`; si lo
que falló fue el puente, no espera nadie. `--dry-run --models=a,b` imprime sin escribir. Medido
el 2026-09-24: 248 modelos con 12+ avisos; Onix con 17-43 ofertas por pieza. En el asesor, un modelo
relevado con menos de 3 piezas con precio vale como no relevado: no se afirma que no tenga repuestos.

### Repuestos por modelo y año: choque, mecánica y mantenimiento (2026-12-21)

Pedido del dueño: «la facilidad de encontrar repuestos y los costos para cada modelo / año: si ocurre
un accidente y los repuestos son carísimos o no se encuentran, sería un gran problema». Diseño en
`docs/superpowers/specs/2026-12-20-autos-repuestos-choque-disponibilidad-design.md`.

**El relevamiento** pasó de 6 a **16 piezas** en tres grupos (`CAR_PART_GROUPS`): **choque**
(paragolpe delantero y trasero, capot, guardabarros delantero, espejo exterior, óptica),
**mecánica** (tapa de cilindro, radiador, alternador, motor de arranque, bomba de agua) y
**mantenimiento** (las cinco de siempre). Las seis del índice viejo (`LEGACY_PART_KEYS`) no
cambiaron: `partsIndex()` sigue calculándose sólo con ellas, así que el costo de tenerlo, la oferta
de automotora y el asesor dicen lo mismo que antes. Las piezas nuevas buscan en la raíz de
accesorios (`MLU5725`): una misma pieza está repartida en varias hojas de categoría. El parabrisas
quedó afuera: Mercado Libre Uruguay no tiene avisos de parabrisas por modelo. Reglas de título que
salieron de avisos reales: un paragolpe no es su soporte, guía, moldura, rejilla ni spoiler
(`BUMPER_PIECE`); el capot acepta «espolón» y no su traba, cable o bisagra; un espejo no es su luna
ni su carcasa; una bomba de agua no es la de parabrisas ni un kit de distribución.

**Cada lectura guarda las ofertas** (registro `version: 2`): precio, vendedor y **los años que
declara el título** (`classes/autos/repuestosYears.ts`: «2013...2016», «17-17», «1997-99», «09 Al
13», «desde 2019»; una lista o varios rangos —«2009 2010 2011 2012», «G5 2009-2012 G6 2013-2016»—
valen de punta a punta; la cilindrada, los códigos «G5» y los números del propio modelo —«2008»,
«208»— no son años, y los de otro modelo de la marca sólo valen dentro de un rango con guion o barra:
«Peugeot 208 2008 2013-2019» es 2013–2019), y el total que Mercado Libre dice que hay (null si la
página no lo trae). Los registros v1 se releen primero, y también los leídos con filtros de títulos viejos: el registro guarda ofertas sin título, así que cambiar un filtro de `CAR_PARTS` sólo corrige lo guardado releyéndolo, y para eso se sube `PARTS_FILTER_REV` (`repuestosHarvest.ts`). La 1 (21/12/2026) sacó del motor de arranque lo de la llave («conmutador / contacto / cilindro de arranque»), que le ponía a la Montana un arranque de $ 581. El control de lectura flaca cuenta sólo las
seis piezas del índice viejo.

**La calificación** (`classes/autos/repuestosGrade.ts`, la corre `currency-autos` en cada
corrida): para un año, una pieza cuenta las ofertas cuyo rango cubre ese año (si son menos de 3,
más las que no declaran años). **Disponible** = 3 ofertas y 2 vendedores; **escasa** = menos;
**no se encontró** = Mercado Libre contestó con su total y, o la búsqueda vino completa sin nada para
ese año, o los resultados leídos por relevancia no traen UNA sola oferta del modelo para ningún año
(BYD Dolphin: 108 resultados por «paragolpe delantero byd dolphin», ninguno del Dolphin); **sin
medir** = la página vino cortada y hay ofertas de otros años, o no vino el total, o la búsqueda no
contestó. Esa distinción es la que evita llamar «difícil» al Onix 2012 porque los 50 resultados eran
del Onix nuevo. Por grupo,
`easeScore` = (disponibles + ½ escasas) / piezas con dato, y hace falta un mínimo de piezas con
dato (4 en choque, 3 en mecánica). El costo es la media geométrica de (mediana del modelo-año /
mediana de todos los modelo-año) por pieza. Dos piezas «no se encontró» en un grupo lo hacen
difícil y topan su puntaje en 0,49, así etiqueta, filtro y orden nunca se contradicen; el total toma
el peor grupo. **Un eléctrico** (la mayoría de los avisos del modelo con combustible conocido) no
lista ni califica tapa de cilindro, radiador, alternador, arranque, bomba de agua, filtro de aceite,
embrague ni distribución: su total es el choque y la ficha dice «No aplica: es eléctrico». El **golpe
delantero típico** suma paragolpe delantero, óptica y capot, sólo si las tres tienen precio: una
suma parcial parecería barata justo por faltarle la pieza que no se consigue.

**Dónde se ve**: el detalle en la colección pública `carpartsreports` (un documento por modelo) →
`/api/cars/repuestos/<modelo>?year=` → el bloque «Repuestos» de la vista rápida y la ficha
(`components/cars/Parts.vue`); el resumen en cada fila de `carcatalog` (`parts`) → la línea de la
tarjeta, los filtros `rep` (fáciles/regulares/difíciles) y `repcosto` (económicos/promedio/caros),
los órdenes `parts_easy` y `parts_cheap`, y cinco filas del comparador de modelos. Un aviso sin
calificación no aparece al filtrar y no lleva la línea: «sin datos» se leería como una mala nota.
«Difícil» y «caro» van en ámbar, nunca en rojo. Calibración: `npm run parts_grade_report`
(sólo lectura).

**Cortes medidos el 21/12/2026** sobre 18 modelos (Onix, Gol, Palio, 206, Clio, Corsa, 208, Hilux,
Swift, HB20, Tiggo, Dolphin, Up, Kwid, S2, Picanto, Ka, March; 306 modelo-año 2008–2024, leídos con
el lector real por el MCP de Mercado Libre): los terciles del índice total de costo dieron **0,87 y
1,08** → `cheapBelow` y `pricyFrom`. Facilidad: choque p50 0,83 (152 regulares, 132 fáciles), mecánica
p50 0,90; el único modelo difícil fue el BYD Dolphin, el caso que motivó el pedido. Lo que salió de
los títulos reales: el motor de arranque no siempre dice «motor» («Arranque Ford Ecosport …/ka»), y
que haya pocos kits de distribución por modelo es real (la relevancia de ML trae primero los del
Fiesta y la EcoSport para «Ka»), no una regla demasiado estricta. Una lectura de 16 piezas tardó
~5 s por pieza por el MCP; el ritmo real del job se mide en sus primeras corridas.

**El orden** (`app/utils/carAdvisor.ts`), con tres defectos que sólo aparecieron leyendo la salida
real de cuatro perfiles: con US$ 20.000 recomendaba un Geely LC 2017 de US$ 6.900 (ahora un auto bajo
el 40 % del presupuesto queda afuera si hay 3+ opciones en rango, y el uso del presupuesto pesa en
"lo más nuevo posible"); la primera razón decía "con US$ 20.000 llegás a un 2017" cuando 2017 era
el año más nuevo a la venta; y el espacio de una familia de cinco lo ganaban autos chicos porque el
baúl de las fichas se carga con los asientos rebatidos (Up! con 985 L). El espacio mira sobre todo el
largo, descarta baúles y plazas imposibles para la carrocería, en pick-ups y furgones no cuenta el
largo (es la caja) y, si la ficha no dice nada, la carrocería aproxima el tamaño sólo para ordenar.
Los precios por año salen de la cohorte limpia (sin avisos que declaren choque, deuda o papeles),
la misma que muestra el enlace al directorio.

**El costo mensual** (`app/utils/carAdvisorFigures.ts`): combustible (consumo de la variante × km ×
ANCAP), patente estimada con el Texto Ordenado del SUCIVE 2026 leído del PDF (4,5 % del valor de
mercado, eléctricos 2,25 % sin IVA, piso $ 8.770,10, dólar del SUCIVE $ 41,826, bonificación 20 % o
10 % no acumulable; el aforo no se publica por modelo, así que se estima con la mediana pedida), SOA
promedio del BCU y el mantenimiento del comparador de transporte con la parte por km escalada por
el índice de repuestos. La depreciación se muestra aparte: no sale del bolsillo cada mes.

**Latin NCAP** (`app/utils/latinNcap.ts`, 124 resultados verificados uno por uno en latinncap.com
el 2026-09-24): se MUESTRAN los ensayos del modelo y **no puntúan**, porque Latin NCAP califica una
versión en un momento y casi nunca dice a qué años de modelo aplica (el Onix tiene 0 estrellas
adulto en 2017 y 5 en 2019; son dos generaciones). Quedaron afuera tres resultados cuyo auto no es
el que se vende acá (Vento hecho en India, Sentra B13, Dolphin Plus). Sin ensayo no es cero.

Lo que la página no puede decir, y dice: cuánto falla cada modelo (nadie lo publica), el precio de
cierre y el seguro contra todo riesgo.

## La comparativa de cada ficha y el modelo explicado (2026-10-03)

Pedido: "comparativa de precio como hacen las páginas de Mercado Libre y otros análisis que ayuden
a decidir si vale la pena: el auto más barato por ese precio, el más barato por km recorrido, una
descripción del modelo y videos". Spec y plan en
`docs/superpowers/{specs,plans}/2026-10-02-autos-ficha-comparativa*`.

**¿Vale lo que piden?** (`app/utils/carInsight.ts`, pura; la arma `app/server/utils/carInsight.ts`
por pedido, sin job). El endpoint de la ficha lee los avisos vigentes del mismo modelo (año ±2) y los
de otros modelos entre 90 % y 105 % del precio con la misma carrocería, y los cruza con los
snapshots que ya existían (mercado, informe, asesor) y el precio de la nafta.

- **Posición**: contra los LIMPIOS del mismo año (versión si hay ≥ 5, año ±1 si el año no llega a
  5). Sin cinco comparables no hay veredicto. Bandas de −15 / −5 / +5 / +15 % contra la mediana.
- **Corregido por km**: `estimateCarValue`, el mismo cálculo del tasador.
- **Elecciones**: el más barato del mismo año, el más barato por km recorrido (menor precio contra
  la mediana de SU año × el factor de km del tasador), y por esta plata (≤ 105 %) el de menos km y
  el más nuevo, del mismo modelo y de otros. Nunca el propio aviso, nunca uno con riesgo.
- **Limpio** = sin `risks`, sin `flags`, moneda leída y **título sin "deuda/chocado/para
  repuestos…"** (lo negado no cuenta). Medido el 3/10: un Logan "Deuda de patente" no tenía riesgo
  marcado y salía como "el más nuevo por la misma plata".
- **Km creíbles** (`carInsightTrustedKm`): desde los 3 años, ≥ 1.000 km/año, ≤ 600.000 y fuera de
  los rellenos (12345, 123456…). Un Gol 1988 con "12345 km" ganaba "el de menos km". La tarjeta
  sigue mostrando los km del aviso; sólo no se usan para elegir.
- **Costo de tenerlo**: `carOwnershipCosts`, extraída del asesor para que las dos páginas den la
  misma cifra. 12.000 km/año, consumo del aviso o del modelo, patente SUCIVE 2026 estimada.

**El modelo explicado** (`currency-autos-models`, `classes/autos/modelInfo/`, APP DB
`carmodelinfos`, pública). Wikipedia: resumen REST de es (luego en), aceptado sólo si habla de un
vehículo y nombra el modelo — la Saveiro redirige a "Volkswagen Gol" y la página lo dice. YouTube:
`/results` está prohibido por robots, la Data API pide clave y el SERP interno estaba caído, así que
se le pregunta a Gemini con `google_search` y **los ids salen sólo de los chunks de grounding
resueltos** (el TEXTO trae tokens de redirección con forma de id), cada uno verificado con el oEmbed
oficial y con el título nombrando el modelo (sin juguetes, juegos ni avisos de venta). A veces
Gemini no busca (cero chunks): se pregunta otra vez con otra redacción y, si tampoco, cuenta como
falla y se reintenta a la semana. 40 modelos por corrida, refresco a los 30 días; fuente caída
conserva lo anterior. Se muestra en la ficha y en `/autos-usados-uruguay/precios/<modelo>`, con la
fachada de `VideosEmbed` (nada de YouTube carga hasta el play).

## El comparador de modelos (2026-10-28)

`/comparar-autos-usados-uruguay`: dos o tres modelos lado a lado. Pedido: "una página que permita
comparar diferentes modelos usando la información de autos usados a la venta, siguiendo las
referencias del mercado". Las referencias (Edmunds, KBB, Cars.com, Autocosmos, Carwow) resuelven
la ficha lado a lado, el costo de tenerlo y la reventa; acá todo sale de avisos uruguayos vigentes.
Spec en `docs/superpowers/specs/2026-10-28-comparar-autos-usados-design.md`.

**Una sola fuente, sin job nuevo.** Lee `caradvisorsnapshots` (la tabla del asesor) y calcula el
costo con `carOwnershipCosts`, así el comparador, el asesor y la ficha de cada aviso no pueden dar
dos cifras distintas para lo mismo. `/api/cars/compare?modelos=…` arma las columnas con TODOS los
años de la variante elegida; el año, el presupuesto y los km los resuelve `compareCars`
(`app/utils/carCompare.ts`, pura) en el servidor para el HTML y en el navegador para que el
deslizador de presupuesto conteste sin pedir nada. La URL es la consulta
(`modelos=chevrolet-onix,peugeot-208~nafta-automatica`, `anio=` o `presupuesto=`, `km=`) y sólo la
URL desnuda se indexa.

**Dos lentes.** "Al mismo año" compara lo que se pide por un año (por defecto, el que más avisos
tienen todos: el mínimo entre columnas). "Con la misma plata" usa la regla del asesor: el año más
nuevo cuya mediana entra en el presupuesto, y el siguiente si su cuarto más barato también entra
("negociando").

**El veredicto es calculado, y salió de leer la salida real** con Onix-Gol-208, Hilux-Amarok-Ranger
y 2008-EcoSport-Tracker; los tres defectos que siguen pasaban los tests:

- **Ganar se mide par a par.** Contra "el mejor" fabricaba victorias: con 101, 90 y 82 cv y un ruido
  de 12 %, el de 90 quedaba "a la par del mejor" y por eso le ganaba al de 82 por 8 cv, menos que el
  ruido. Ahora A le gana a B sólo si la diferencia entre ELLOS pasa el margen de la fila (precio
  5 %, costo por mes 8 %, consumo 0,4 L/100 km, caída 1,5 puntos, repuestos 8 puntos, potencia
  12 %), y el que queda dentro del margen se nombra: "Parejo con 208 (6,4 L/100 km)".
- **La misma versión para todos.** Elegir la variante más publicada de cada modelo por separado
  comparaba una Hilux diésel contra una Ranger nafta. Las columnas que la URL no fija arrancan con
  la combinación de combustible y caja que tienen todas con más AÑOS en común (a igualdad, la de más avisos en la que menos tiene): por avisos solos, la Hilux y la Amarok arrancaban en nafta manual, cuando en diésel automática comparten siete años;
  una fijada en otra columna manda primero; sin ninguna en común, cada una la suya. Cambiar la de
  una columna fija las de todas, para que las otras no se muevan solas.
- **Los rivales, en la versión donde compiten.** La sugerencia de rivales (misma carrocería y precio
  parecido a igual año: mediana de |log| entre años comunes < log 1,25, con tres años comunes) tomaba
  la variante más publicada y perdía a la Amarok como rival de la Hilux; con una sola variante
  compartida (nafta manual, donde están lejos) también. Es el mínimo entre las más publicadas y cada
  combinación compartida: en diésel están a 13 %.

La revisión (independiente, con casos ejecutados) encontró cinco más, todos con test: un modelo ausente quedaba en la URL y bloqueaba sumar otro (los modelos salen ahora de las columnas, y si ninguno de los pedidos está se muestra la comparación frecuente y se dice cuál faltó); arrastrar el presupuesto reescalaba el eje bajo el dedo (el dominio se congela mientras se arrastra); en "misma plata" el que no alcanza no perdía "año al que llegás" y hasta ganaba en lo demás; "negociando" miraba cualquier año más nuevo y no el siguiente, como el asesor; y el total con la caída típica del mercado le ganaba a uno con la caída medida. El asa es un botón HTML con rol de slider: dentro del SVG no se anunciaba y en el celular arrastrar movía la página.

Y dos cosas que se muestran y **no deciden**: el baúl (las fichas lo miden distinto; el 208 salía con
152 litros, la mitad del real) y Latin NCAP (la regla del asesor; se muestra el ensayo más cercano al
año comparado y avisa si queda a 4 años o más). "Pierde menos valor" sólo compite entre modelos con
curva propia: medido el 29/10, 169 de 242 modelos usan la caída típica del mercado.

**Comparaciones frecuentes** (`carComparePopular`): cada modelo con más avisos con sus dos rivales
más publicados, sin repetir modelos entre grupos. Sin modelos en la URL, la página arranca con la
primera (Onix, Gol y 208 el 29/10) y lo dice.

Enlaces entrantes: los resultados del asesor ("comparar las tres primeras", con su versión y el
mismo presupuesto) y la página de precios de cada modelo con 30+ avisos (la de precios existe para
424 modelos y el comparador tiene 242: a uno chico lo mandaría a un "no encontramos").

## Costo de tenerlo: patente, seguro y filtros (2026-12-03)

Pedido del dueño: tener presentes la patente, el seguro y los demás costos por modelo y año, y poder
filtrar por ellos. Diseño: `docs/superpowers/specs/2026-12-02-autos-costo-de-tenerlo-design.md`.

**La patente sale de los avisos, no de la fórmula.** `classes/autos/declaredCosts.ts` lee la
descripción y acepta una patente sólo si el aviso da el contado Y la cuota y las dos cierran
(contado ÷ 0,8 = cuota × 6 ÷ 0,9, a ±3 %). Una cifra sola no se usa: no dice si ya trae el descuento. La
fila queda en `carcostclaims` (APP DB, privada, una por aviso, vale 400 días) y sobrevive al aviso. La
primera corrida, con la colección vacía, la llena también con los retirados.

| Escalón (`basis`) | Qué es | Error mediano | Avisos del catálogo |
|---|---|---|---|
| `advert` | Lo declara ese aviso | — | 6 % |
| `model_year` | Mediana de 2+ avisos del modelo y año | 4,6 % | 42 % |
| `model` | Fórmula corregida con 3+ avisos del modelo, a ±3 años | 8,2 % | 24 % |
| `price` | Fórmula con la corrección general (1,146) | 13,5 % | 27 % |
| `band` | Monto fijo de los modelos 1991 o anteriores | — | 0,5 % |

Medido el 2026-12-02 con el código real: 2.507 avisos únicos de 178 vendedores, dejando uno afuera. La
fórmula sola (4,5 % × precio pedido) queda 14 % corta en la mediana. Un eléctrico nunca se mezcla con los de
combustión del mismo modelo: paga la mitad.

**El seguro voluntario es un rango por precio del auto, nunca por modelo.** Ninguna compañía publica una
tarifa por modelo que se pueda leer con permiso: el BSE pide captcha y su `robots.txt` excluye todo; V6
prohíbe bots; las demás piden datos personales. Sale de 354 avisos uruguayos únicos que lo declaran (lector 3,
2026-12-03). La prima crece mucho menos que el valor (todo riesgo, $ 24.000 a $ 53.000 de mediana entre un auto
de menos de US$ 9.000 y uno de más de 25.000): por eso no es un porcentaje. Arranca **apagado** y el texto dice
que es orientativo. `¿Cuánto pagás de seguro?` (`POST /api/cars/seguro`, `carinsuranceanswers`) junta
respuestas anónimas y muestra el rango de un modelo con cinco o más.

**El formulario de los lectores pide lo de la solicitud del BSE (formulario 1549) que mueve la prima, y nada de
la persona.** Cobertura, deducible (sin deducible, medio, 1, 2, 3 o «no sé»), compañía, departamento y cómo lo
paga; en cuotas pide igual el total del año, nunca una cuota. Cédula, nacimiento, nombre, correo y teléfono no se
piden, y `carInsuranceAnswerOf` arma la respuesta campo por campo, así que tampoco se guardan si alguien los manda.
El departamento es obligatorio y arranca con el del aviso (el 95 % de `carcatalog` lo trae: 20.649 de 21.776 el
2026-12-03; el resto lo elige). Contra bots usa la prueba de trabajo de la alerta sin cuenta: `createPowSession`
(`app/utils/proofOfWork.ts`) en el navegador y `requireProofOfWork` (`app/server/utils/botCheck.ts`) en el
servidor, los dos compartidos con `GuestRateAlert` y `/api/alerts/subscribe`. Las respuestas de antes no tienen
deducible ni forma de pago y siguen contando. `GET /api/cars/seguro` devuelve por cobertura, con cinco o más, el
rango y en cuántos departamentos están las respuestas; nunca una respuesta. El panel del costo de la tarjeta
(`<CarsCostPanel>`) lleva un enlace chico, «¿Ya lo aseguraste? Contá cuánto pagás», a la ficha con el ancla
`#cuanto-pagas-de-seguro`, que abre el formulario. El 2026-12-03 había cero respuestas guardadas.

**Cómo se arma la franja (`insuranceBands`).** Cada VENDEDOR pesa lo mismo: 51 de los 68 avisos de terceros y 21
de los 75 de todo riesgo hasta US$ 9.000 son la plantilla de una automotora. Dejando afuera a un vendedor por vez y
prediciendo lo que declara, pesar por vendedor da un error medio de 30 % contra 35 % por aviso (120 vendedores). Una
franja pide 15 avisos y 10 vendedores; si no, se une a la siguiente, y dos franjas que bajan con el precio se unen
(hasta ese día un auto de US$ 13.000 mostraba un seguro más barato que uno de 12.990). La copia de Facebook de un
aviso no cuenta. Más viejo o más barato que los avisos que declaran todo riesgo (`insuranceFrom`: 1998 y US$ 3.500)
no se ofrece; terceros no lleva piso.

**El lector (`readDeclaredInsurance`, versión 3).** Entre «seguro» y el monto sólo puede haber palabras de una
lista (cobertura, compañía, plazo, «aproximado»). Manda la primera cobertura nombrada, antes del monto o pegada
después; «básico» es terceros. El «3x2» del BSE son tres años al precio de dos: se divide entre tres; «+ IVA» se
suma. El «triple» (terceros, hurto e incendio) va con terceros: los avisos declaran lo mismo por los dos. Quedan
afuera «patente y seguro $ X» (una cifra por las dos cosas, salvo «c/u»), el monto que es de la patente o de la
entrega que sigue, y la plantilla «Seguro $: X» de una automotora, que escribe ahí su patente × 1,2.
`INSURANCE_READER_VERSION` sube cuando cambia el lector: las filas viejas de `carcostclaims` dejan de contar y la
corrida relee los avisos retirados; la marca de terminado (`uy-cars-cost-claims` en las metas) se escribe recién al
guardarlos, así que una relectura cortada se repite.

**¿El híbrido paga más seguro? La cifra es de acá** (pedido del dueño, 2026-12-03: nada de España ni EE. UU.).
Cada híbrido o eléctrico se divide por la mediana de todo riesgo de los de combustión de su mismo precio, con una
sola cifra por vendedor (`insuranceFuel`; 15 avisos y 5 vendedores). Si el intervalo de la mediana contiene al 1, el
factor es 1 y el texto dice «más o menos lo mismo». Medido el 2026-12-03: híbridos 17 avisos de 7 vendedores y
eléctricos 24 avisos de 9 vendedores, los dos **sin una diferencia que se distinga de cero**. El «8 % menos» de los
eléctricos que se publicó unas horas ese día salía de una sola automotora (12 de 21 avisos); al predecir a un vendedor
con los demás, ni un factor ni un rango propio le ganan a la franja general en ninguno de los dos. El BSE les
descuenta 15 % a los eléctricos según el MIEM, pero los avisos no alcanzan a mostrarlo. Un aviso cuenta como eléctrico
si lo dice su título, si el modelo se vende mayormente eléctrico o si es la etiqueta de Mercado Libre desde 2018
(`insuranceFuelOf`): en Facebook hay automotoras que marcan «eléctrico» en un Compass 2014. El aviso del directorio al
filtrar híbridos se arma con el dato vivo (`insuranceFuel` en `/api/cars`); la corrida lo imprime como «por combustible».

**El todo riesgo por zona, también de acá** (`insuranceZone`, 2026-12-03). Tres zonas como el BSE: Montevideo,
Canelones y el resto del país (Maldonado con el resto: 38 avisos de 10 vendedores no alcanzan para una zona propia).
Misma cuenta que el combustible: cada aviso de combustión sobre la mediana de su franja del país, una cifra por
vendedor, 15 avisos y 5 vendedores, factor 1 si el intervalo contiene al 1. Con el código real sobre las filas de ese
día: Montevideo 186 avisos de 78 vendedores (1,04, intervalo 1,00–1,13 → 1), Canelones 79 de 24 (0,905, intervalo
0,84–1,00 → 1) y el resto del país 34 de 17 (**0,79**, intervalo 0,62–0,97). Coincide con lo que publica el BSE (El
País, 2024: Canelones 8 % más barato que Montevideo, el interior un tercio); Canelones toca el 1 por un vendedor que
declara justo la mediana. La fila de `carcostclaims` guarda el departamento del aviso (el retirado, el de
`doc.listing`): por eso el lector pasó a la versión 4 y la corrida relee una vez los retirados. La zona del aviso se
multiplica con su combustible en `insuranceBandFor` y en su espejo `carInsuranceBand`, así que las cifras mensuales del
catálogo son las de la zona del aviso; sin departamento, la del país. **Terceros no se parte**: es la cifra del país y la
nota lo dice. En el desglose (ficha, tasador y panel de la tarjeta, `carInsuranceChoices`) «¿Dónde vas a tener el
auto?» aparece con todo riesgo y si alguna zona cambia la cifra; arranca en la zona del aviso, reescala sólo ese
renglón (factor elegido ÷ factor del aviso, `carTotalForZone`), dice de cuántos avisos de la zona sale y viaja a la
ficha en `useCarCostPreference`. Las tarjetas no cambian.

**El costo mensual se precalcula** (`classes/autos/ownership.ts`): nueve cifras por aviso, tres kilometrajes
(8.000, 12.000 y 20.000) por tres coberturas, en `carcatalog.ownership.monthly`. Es `carOwnershipCosts` del
app corrida en el backend; `app/tests/unit/carOwnershipParity.test.ts` corre las dos sobre los mismos autos.
Por eso el catálogo se arma DESPUÉS del asesor, de donde salen el consumo y los repuestos del modelo. Sin
precios de ANCAP, `monthly` es null y el aviso sale igual.

**Dónde se ve:** filtros `costMax`, `patenteMax`, `costKm` y `cover`, órdenes `cost_asc` y `patente_asc`, el
botón del costo mensual de cada tarjeta y de la vista rápida (`<CarsMonthlyCost>` abre `<CarsCostPanel>`, que pide
`/api/cars/costos/<aviso>` —los `costs` de la ficha, sin sus pares— y usa sus mismos renglones; «Usar en la lista» pasa ese seguro y esos km a los filtros), el bloque «Cuánto cuesta tener este…» debajo del
precio en la ficha (`<CarsOwnershipCosts>`, sobre el `<VehiclesCostBreakdown>` del tasador), la tabla de
patente por año en la página del modelo y la calculadora de patente cuando estima por modelo.

**El service oficial** (Peugeot, Opel y BYD, en dólares con IVA) va en «Lo que se viene» debajo del de
Multicenter: el próximo kilometraje de la lista del representante para ese auto. Ver «Campañas de retiro y
service por modelo».

**La inspección técnica** es la de Montevideo (Digesto, art. R.424.156.5) con el precio de Aut/ok de abril
de 2026 (`CAR_INSPECTION`): se revisa a mano una vez por año y no se afirma para otros departamentos.

**De paso:** el precio imposible tiene techo (`PRICE_ABSOLUTE_CEILING_USD`, y ocho veces la mediana del modelo
y año): había diez avisos con un teléfono o pesos en el campo del precio. Y quitar un chip del directorio
ya no borra los filtros numéricos (`text()` de `app/utils/cars.ts` descartaba los números).

## Tamaño, medidas de referencia y lo que el aviso no dice (3/12/2026)

**Tamaño** (`classes/autos/size.ts`, espejo `app/utils/carSize.ts`, paridad en `app/tests/unit/carSize.test.ts`):
`size: { type, basis }` en cada fila, filtro `size=chico,mediano` (uno o varios) con su faceta y su
chip; entra solo en las alertas y en las búsquedas recientes, y el MCP lo acepta. Es el **largo contra
los autos del mismo tipo**, porque no hay norma que lo defina:

| | muy chico | chico | mediano | grande | muy grande |
|---|---|---|---|---|---|
| hatchback, rural, coupé, cabriolet, monovolumen | < 3,69 m | < 4,20 | < 4,60 | < 4,90 | 4,90 o más |
| sedán | < 3,69 | < 4,40 | < 4,70 | < 4,95 | 4,95 o más |
| SUV | < 3,69 | < 4,36 | < 4,65 | < 4,90 | 4,90 o más |
| pick-up | — | < 4,60 (compacta) | < 5,10 (intermedia) | < 5,50 (mediana) | 5,50 o más (grande) |
| furgón | — | < 4,50 | < 4,90 | < 5,50 | 5,50 o más |

- Fuentes: segmentos europeos A a F ([Euro Car Segment](https://en.wikipedia.org/wiki/Euro_Car_Segment): la
  Comisión Europea los nombra en 1999 y no los define), rangos de largo de
  [RACE](https://www.race.es/medidas-de-coches) y, descartado, el área del INMETRO (un Corolla da «grande»).
  ACAU y Autodata no publican segmento por tamaño. Los cortes propios de sedán, SUV, pick-up y furgón van
  en los huecos del catálogo.
- Sin medidas no hay tamaño y el aviso nunca cumple el filtro. Sin carrocería, sólo si da lo mismo como
  hatchback, sedán y SUV.

**Medidas de referencia** (`classes/autos/catalog/reference.ts`): la ficha de Mercado Libre es una
plantilla y está mal para modelos ENTEROS (Celerio 4,76 m por 3,60; Dzire 3,70 por 3,99; Onix Plus 4,16
por 4,47; Toro 4,41 por 4,92), así que el consenso la confirma. `dimensionReference.ts` trae las medidas
por generación del *Infobox automobile* de en.wikipedia (255 modelos), generada a mano con
`npm run car_reference` por la API de MediaWiki; no hay job. El artículo tiene que nombrar el modelo, dos
generaciones que conviven con largos distintos se abstienen, y `EXCLUDED` saca los modelos cuya versión
del Mercosur es otro auto con el mismo nombre (207 Compact, Clio II, Gol G2–G4, Suran, EcoSport con el
auxilio colgado…). El orden: ficha propia → mismo modelo y año → años vecinos (±2) → referencia; y si lo
medido se aparta más de 5 % de la referencia, manda la referencia, la página dice qué decía la ficha y
enlaza el artículo. Además una ficha a más de 18 % del largo mediano de su modelo no se usa ni vota.
Al correr el generador, revisar cada modelo que imprime como «revisar».

**Lo que el aviso no dice** (`classes/autos/modelFacts.ts` → `modelFacts`, sólo en la ficha y la vista
rápida, bloque «Lo que el aviso no dice»): puertas, caja, motor, plazas y tracción que declaran ≥ 8
vendedores del mismo modelo con ≥ 95 % de acuerdo (versión y año → modelo y año → modelo; nunca mezcla
carrocerías). Va en un campo aparte: no toca `doors`/`transmission`/`engine`, así que **no entra en ninguna
cohorte ni oportunidad, y tampoco cumple un filtro**. El combustible ya tenía su consenso
(`modelFuel.ts`) y el consumo el suyo. El color no se deduce; la potencia quedó afuera (95,1 % y cambia con
la versión).

Cobertura sobre los 21.113 avisos del 3/12/2026 (antes → después), y acierto tapando cada dato conocido y
prediciéndolo con los otros vendedores:

| dato | antes | después | acierto |
|---|---|---|---|
| medidas | 81,4 % | 85,2 % (y ~440 fichas equivocadas reemplazadas) | 99,1 % mismo año, 96,0 % años vecinos |
| tamaño | — | 85,0 % | — |
| puertas | 82,2 % | 89,5 % | 95,2 % |
| caja | 84,6 % | 92,3 % | 97,8 % |
| motor | 77,0 % | 83,5 % | 98,0 % |
| plazas | 54,6 % | 80,3 % | 99,6 % |
| tracción | 75,1 % | 89,6 % | 97,9 % |

Probado y descartado para las medidas: la ventana de ±4 años (91,7 %), todos los años (72,6 %) y juntar
carrocerías (85,0 %). La distancia entre ejes de Mercado Libre es poco fiable (Celta 3,10 m) y no se usa
para decidir nada; fuera de 0,5–0,7 del largo no se publica (`classes/autos/specs.ts`).

Mirado con el catálogo ya publicado (2026-12-03, 18.256 de 21.547 avisos con tamaño), entre los 611 modelos
sin referencia externa y con 25 avisos o más. La primera revisión leyó hasta 5 avisos por modelo, así que
**no prueba que no quede otro**; los dudosos se leyeron después aviso por aviso. Con el largo de otro auto:

| modelo | decía la ficha | mide | de dónde salía |
|---|---|---|---|
| Renault Oroch | 4,33 m | 4,70 | la Duster; un tercio decía SUV (`KNOWN_BODIES`, `classes/autos/bodyType.ts`) |
| Suzuki Grand Vitara 2006–2017 | 4,76 | 4,50 (cinco puertas) | el XL-7 |
| Chevrolet Sonic sedán | 4,04 | 4,40 | el hatchback |
| Chevrolet Silverado 2021–2023 | 4,94 | 5,89 (doble cabina) | sin identificar |

Entraron a `FILED_UNDER` (Oroch) o a `BY_HAND` (las otras tres: su infobox junta versiones que el lector no
separa o sigue con otro auto) de `scripts/oneoff/car_reference.ts`. Límite: una Silverado de cabina simple toma el
largo de la doble. Corsa y Corsa Classic, revisados: dentro del margen.

Después (3/12, tarde): la Grand Vitara de tres puertas tiene filas propias (clave `modelo/3`, 3,98 m; la usa el
aviso que declara 3 puertas; el que no las declara sigue con la de cinco). El Chery Tiggo 2 toma la referencia del
Tiggo 3x (4,20 m) aunque su ficha (4,39) esté a menos de 5 %: manda también cuando el largo se aparta más de 2,5 %
**y** el alto más de 8 % (`DIMENSIONS_REFERENCE_BOTH`). Simulado sobre 21.113 avisos: 28 Tiggo 2 y un Clase E. La
misma simulación mostró que la referencia de la S10 era la S-10 de EE.UU.: excluida (la usaban 3 avisos).

## Campañas de retiro y service por modelo (2026-12-03)

`currency-autos-care` (`classes/autos/care/`), segunda tanda del costo de tenerlo. Un documento por modelo
en `carcares`.

**Campañas.** Las notas «Alerta/Recall» de la Unidad Defensa del Consumidor (MEF). Leídas enteras el
2026-12-02: 321 notas, 320 con los rótulos esperados, 254 de autos, 228 cruzan con un modelo del
directorio; los modelos con alguna campaña suman la mitad de los avisos. El cruce exige la marca y el
nombre entero del modelo en el título o en «Producto:», y el nombre más largo gana («Corolla Cross» no es
también «Corolla»). Los años salen sólo de «Producto:» y después del nombre del modelo, porque un Peugeot
2008 no es de 2008; la nota mezcla año de fabricación y de venta, así que la ficha admite uno de margen.
**Lo que no se afirma:** que ESE auto tenga la campaña (depende del chasis) ni que un modelo sin campaña no
tenga problemas.

**Service.** Multicenter, taller independiente: 337 packs y 50 cambios de correa; 231 y 38 modelos del
directorio (72 % y 25 % de los avisos). Se muestra como «taller independiente», con su enlace y fecha, y deja
de mostrarse a los 60 días sin releer. El mantenimiento de la cuenta mensual sigue siendo el supuesto del
sitio: un pack no incluye cubiertas ni frenos.

**Service oficial (Peugeot, Opel, BYD).** Las tres publican la misma página (`classes/autos/care/official.ts`):
cada versión es un `<option data-km='[{"km":"10000","precio":"197"}]'>`, y el resultado dice «COSTO
MANTENIMIENTO USD 197» y «expresados en dólares americanos e incluyen IVA, Mano de Obra y Repuestos». Cada
corrida pide el resultado de una versión y exige ese texto y ese precio antes de creerle a la lista; menos de
30, 3 o 6 versiones es una lectura rota y la marca conserva lo anterior. robots.txt de las tres: todo permitido.
BYD sólo contesta por http. La versión cae en un modelo si el nombre del modelo es su COMIENZO, palabra por
palabra («208 NEW 1.2» es el 208, nunca el 2008; «Partner K9» vale para la Partner K9 y para la Partner), y por
kilometraje se guarda el rango entre sus versiones, con las eléctricas aparte (`electricSteps`, cada 20.000
km; los híbridos de BYD van cada 12.000). `OFFICIAL_FROM_YEAR` deja afuera la Expert anterior a 2016 y el
Corsa anterior a 2019, que la lista no tiene. La ficha muestra, debajo de Multicenter, el próximo service de
la lista (pasado el último kilometraje, el ciclo se repite) en dólares y en pesos al dólar del día, con enlace,
fecha de lectura y la aclaración: precio sugerido, sin piezas de desgaste y, en Peugeot y Opel, sin el aceite
de la caja automática. La nota «vigente a partir de 23/08/2023» no cambia aunque cambien los precios: vale la
fecha de nuestra lectura, y a los 60 días sin releer deja de mostrarse. Medido el 2026-12-03: 75, 7 y 15
versiones; 16 modelos del directorio; **1.147 de 21.776 avisos del catálogo** (5 %) reciben el precio oficial
(109 más de esos modelos no dicen los km y no se muestra). La página del modelo no lleva el service, así que
tampoco la lista oficial.

**Batería y autonomía (tercera tanda).** El registro de etiquetado de URSEA, los domingos: un formulario JSF
público sin captcha (`classes/autos/care/electric.ts`), 530 versiones eléctricas en un pedido. La ficha de un
eléctrico muestra el rango de las versiones de su modelo, rotulado como homologación del 0 km. No se usa
para la cuenta mensual: el rendimiento viene redondeado a un entero. Los autos a combustión del registro
tampoco: son 0 km en ciclo de homologación, y el consumo que declaran los vendedores es más real.
«E-tron» e «Ioniq» no publican autonomía: Mercado Libre junta ahí autos distintos y el rango entre ellos no es
el de ninguno (`ELECTRIC_UMBRELLA_MODELS`).

**Autonomía por aviso (31/12/2026).** Pedido del dueño: «faltan datos como autonomía y un montón más de
eléctricos; debería poder filtrar y ordenar por autonomía». Cada eléctrico lleva `ev` (autonomía, batería,
conectores y tiempo de carga), que pone `classes/autos/electric.ts` en cada corrida de `sync_autos.ts`. Orden de
las fuentes de la autonomía (`range.basis`):

1. `advert`: la fila «Autonomia de la batería» de la ficha propia, la descripción o el título. Una cifra que se
   aleja más de 25 % de lo registrado se descarta.
2. `version`: lo registrado en URSEA para la versión que nombra el título o que tiene esa batería (±10 %). Una
   versión que el aviso contradice no entra: otra batería, «Standard» contra «Long», «GS» contra «GS Plus», o un
   número que ninguna tiene («GS 400»). `tests/autos/electric.test.ts` lo prueba con títulos reales.
3. `model`: lo registrado para el modelo, sólo si todas sus versiones dan casi lo mismo (15 %).
4. `sellers`: lo que declaran otros dos vendedores o más del mismo modelo, con hasta dos años de diferencia.

Con versiones muy distintas y un aviso que no dice cuál es, no se publica ninguna cifra: la ficha muestra el rango
del registro. El registro es de autos 0 km, así que no se usa en un auto anterior a 2023 (`OFFICIAL_FROM_YEAR`, con
excepciones por modelo). Un híbrido rotulado como eléctrico no lleva nada.

Medido el 31/12/2026 sobre el catálogo: 270 de 304 usados y 1.096 de 1.177 avisos 0 km tienen autonomía; en 185 y
799 la dice el propio aviso. Para eso `carcares.electric` guarda la lista de versiones (`list`) y `sync_autos_care.ts`
cruza el registro con todos los modelos del catálogo, no sólo los que tienen tabla de precios.

En el app: filtro `autonomiaMin`, orden `range_desc` (deja afuera a los que no tienen el dato), línea de la tarjeta,
bloque «Autonomía y carga» (`components/cars/ElectricRange.vue`) y comparador; todo el texto sale de
`app/utils/carElectric.ts`. En el MCP: `minRangeKm`, `partsEase` y los órdenes `range_desc` y `parts_easy`.

**Repuestos de un eléctrico.** `sync_autos_parts.ts` lee un modelo eléctrico desde los 2 avisos (los demás, desde 12,
o 5 si son 0 km): 57 modelos más sobre 382. Un auto sin medición dice «No medimos los de este modelo y año» y enlaza
a Mercado Libre y a los desarmaderos; antes el bloque no aparecía.

## Puntaje de dueños (2026-12-26)

Pedido del dueño: «¿se puede agregar a la ficha un puntaje basado en reseñas del modelo? Poder filtrar y
ordenar por dicha información». Diseño: `docs/superpowers/specs/2026-12-26-autos-puntaje-duenos-design.md`.

**De dónde sale.** De quienes tienen o tuvieron el auto, por dos vías que se suman en una nota de 1 a 5:

1. Comentarios públicos de r/AutosUy, r/uruguay, r/ArAutos, r/carros y r/chile_autos. `currency-car-reviews`
   los busca por modelo (API oficial de Reddit) y Claude Haiku, en la OMEN 15 con el plan, dice cuáles son
   de un dueño, de qué modelo, qué nota le pone y qué elogia o critica (lista cerrada de 14 temas,
   `classes/carreviews/themes.ts`). El texto se borra al clasificarlo, o a los 30 días si nadie lo clasificó, y del autor queda una huella con clave.
   **Nunca se publica en Reddit ni se cita a nadie**: salen cuentas, y el título y el enlace del hilo.
2. «¿Lo tenés? Calificalo», en la ficha y en la página de precios del modelo: estrellas y temas de la misma
   lista, sin texto libre. Una conexión (IPv4, o el /64 de una IPv6), un voto por modelo; volver a votar lo
   cambia. Prueba de trabajo, límite por conexión y trampa, como los otros formularios.

**Opinautos no se copia.** Es la fuente obvia (miles de reseñas del Río de la Plata), y sus términos
prohíben extraerlas y usarlas comercialmente. Sin un permiso escrito no se lee; si lo dan, su nota iría al
lado de ésta y nunca mezclada.

**La nota** (`classes/carreviews/score.ts`): una persona cuenta una vez por modelo; de los votos del sitio
cuentan los cinco primeros de cada día (de Montevideo) y pesan, juntos, a lo sumo lo mismo que los foros;
se le suman ocho opiniones imaginarias con la media de todos los
modelos, para que ocho conformes no sean un 5; **con menos de 8 personas, o menos de 4 de un foro, no hay puntaje**, y ese aviso no
aparece al filtrar ni al ordenar. Es del modelo entero, de todos sus años, y la página lo dice; también que
quien tuvo un problema escribe más.

**Medido antes de publicar** (diez modelos, 721 comentarios): 293 opiniones de 52 modelos, siete con
puntaje, entre 3,5 (Kwid, 19 personas) y 4,0 (Celerio, 14). De ahí los tramos del filtro: «4 o más», «De 3,5
a 3,9», «Menos de 3,5». Contra Sonnet, a ciegas sobre 150 comentarios: 60 y 62 opiniones, 55 en común, la
misma nota en 45 y a un punto en las otras 10.

**Por dónde viaja.** `carreviewreports` (pública, un documento por modelo) → `currency-autos` copia
`review: { score, people }` a cada fila de `carcatalog`, `carnewcatalog` y lo cerrado → filtro `puntaje`
(varios tramos), orden `rating` («Mejor puntuados por sus dueños»), renglón de la tarjeta. El detalle lo pide
el bloque (`components/cars/OwnerReviews.vue`) a `/api/cars/opiniones/<modelo>`. En el comparador es un grupo
propio que sólo aparece si algún modelo tiene puntaje, y gana por más de 0,25. La primera vuelta por todos los
modelos tarda unos días: el tope son 900 pedidos a Reddit y 30 preguntas por corrida, dos corridas por día (la mitad
de las 120 preguntas diarias del plan). Se leen los modelos con 10 avisos o más, sumando los 0 km. El vigía de datos
viejos mira `workedAt`, que sólo avanza si Reddit y la OMEN 15 contestaron.
