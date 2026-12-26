# Avisos vendidos y retirados (`/avisos-vendidos-uruguay`)

Qué se vendió, se alquiló, se reservó, se pausó o se retiró de cada directorio en los últimos 60 días,
con el último precio que **pedía**. Pedido del dueño (25/12/2026): «sección que permita ver qué se
vendió / publicaciones pausadas», para todos los directorios.

- Job: `currency-closed-listings` (`sync_closed_listings.ts`, `55 * * * *`), código en
  `classes/closedlistings/`. Lee lo que ya guardaron las cosechas; lo único que le pregunta a un portal
  es si un aviso de InfoCasas que dejamos de ver está dado de baja.
- App: `pages/avisos-vendidos-uruguay.vue`, `components/closed/`, `utils/closedListings.ts`,
  `GET /api/avisos-cerrados`. `<DirectoryClosedLink rubro="autos" />` la enlaza ya filtrada desde el
  encabezado de cada directorio.
- APP DB: `closedlistings` (una fila pública por aviso, armada campo por campo) y
  `closedlistingmetas` (`key: uy`: conteos por rubro y estado, `generatedAt`).

## Qué se afirma

| Estado guardado | Qué se sabe | Cómo se lee |
|---|---|---|
| `sold` | Lo marcó quien publicó | «Vendido»; en alquileres, «Alquilado» |
| `reserved`, `paused` | Lo marcó quien publicó | «Reservado», «Pausado» |
| `removed` | Facebook contesta que el aviso ya no está | «Ya no está publicado» |
| `unlisted` | Su portal lo dio de baja (ver abajo cómo se sabe) | «Ya no está publicado» |

**Un aviso que se fue no es una venta.** Mercado Libre vence los avisos a los 30 días y cualquiera
puede borrar el suyo, así que `removed` y `unlisted` nunca dicen «vendido». En el orden por defecto (`certain`) van
primero los vendidos, después los reservados y pausados, y al final ésos. El precio va siempre con «Pedía»: por cuánto se cerró no lo
publica nadie.

La fecha de `sold`, `reserved`, `paused` y `removed` es el día que lo vimos así; la de `unlisted`, el
último que estuvo publicado.

## De dónde sale cada fila

- **Facebook, en cada corrida**: `fbitemphotos` con `state` (lo escriben `currency-fb-sold` y
  `currency-fb-photos`, ver `FB_FOTOS.md`), cruzado con la fila de su directorio. Un aviso que está en
  dos directorios sale una vez, en el más específico (`FACEBOOK_ORDER`). Si su directorio ya podó la
  fila, la guardada se queda hasta cumplir los 60 días.
- **Autos y motos**: los `retiredAt` de Mercado Libre, Shopping de Autos y Julio. `isRelisting` saca los
  que el mismo vendedor volvió a publicar. La fecha es la última vez que se lo vio (`lastSeen`), no
  `retiredAt`, que llega dos barridas después.
- **Alquileres**: los que dicen «alquilado» o «reservado» en su propio título (`takenStatus`) y los de
  InfoCasas que el portal confirmó dados de baja.
- **Viviendas en venta**: los de InfoCasas que el portal confirmó dados de baja. Pasan por
  `publicSaleListing`, el mismo filtro del directorio, así que un precio de relleno o en la moneda
  equivocada no sale.

## No haberlo visto no es que se haya ido

Medido el 25/12/2026, abriendo los avisos que nuestras lecturas dejaron de ver:

| Portal | Resultado | Qué se hace |
|---|---|---|
| Mercado Libre, autos y motos | 32 de 32 «finalizada» o «pausada» (6 de 6 vivos sin ninguna de las dos) | se publican |
| Shopping de Autos, Julio | la página ya no existe | se publican |
| Otras automotoras | dejan la página del auto vendido en pie | afuera |
| InfoCasas, ventas | 12 de 24 seguían publicados | se le pregunta por cada uno |
| InfoCasas, ventas con `retiredAt` | 14 de 16 seguían publicados: la cosecha lo pone también cuando el vendedor oculta el precio | se le pregunta por cada uno |
| InfoCasas, alquileres | 3 de 14 seguían publicados | se le pregunta por cada uno |
| Mercado Libre, alquileres | muro de seguridad, también para los vivos | afuera |
| El País (Gallito), alquileres | la misma respuesta para vivos y borrados | afuera |
| Casasweb, TikTok, Instagram | sin medir | afuera |

InfoCasas contesta un aviso borrado con una redirección que lo nombra (`?addeletedid=<id>`) y uno vivo
con la suya. Sólo la primera prueba una baja: algunos borrados (2 de 24) redirigen a un listado sin
nombrarlo, y eso y un 404 quedan «sin aclarar» y no se publican. `classes/closedlistings/confirm.ts`
pregunta por hasta 240 por corrida, con un segundo entre uno y otro (unos 9 minutos), guarda cada
respuesta en la privada `closedlistingchecks` al recibirla y vuelve a preguntar a la semana por los que
no estaban dados de baja. Viviendas y alquileres se turnan en la
cola. Cinco negativas seguidas (403, 429, 5xx o sin conexión) cortan la corrida. La cola inicial (13.800
avisos) se vacía en unos dos días y medio; mientras tanto las viviendas y los alquileres aparecen de a
poco.

Para sumar un portal hay que medirlo primero: una muestra de los que dejamos de ver y otra de avisos
vivos como control.

Un precio que en esa moneda no pide nadie se deja vacío (`PESO_FLOOR`): Facebook rotula todo en pesos
y «950» por una PC son dólares. Tampoco se publica uno de relleno («$ 11.111», `isPlaceholderPrice`). Un aviso `removed` no lleva foto ni enlace: quien lo borró borró
también eso. Sólo se guardan fotos que no vencen.

## Guardas

- Escribe sólo lo que cambió (`hash` por fila).
- Una mitad que respalda menos del 50 % de lo guardado (con 200 filas o más) no toca nada y sale con 1:
  es una fuente que falló, no un mercado que volvió a la venta.
- `classes/freshness/registry.ts` avisa si la corrida se atrasa.

Medido contra producción el 25/12/2026: 4,9 s para 27.800 filas, sin contar las preguntas.

## SEO

Se indexa sólo la dirección sin filtros. Los avisos no tienen ficha propia: la tarjeta enlaza al
aviso original y, si Facebook lo retiró, no enlaza a nada.
