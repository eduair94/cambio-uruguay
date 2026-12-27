# Directorio de negocios (`/negocios-uruguay`)

Dentistas, ferreterías, farmacias, veterinarias, gomerías, cerrajerías, ópticas y gimnasios de Google Maps, con
lista, mapa y cercanía, y con lo que cada uno dice en su propio sitio web: qué servicios hace y qué precios
publica. Desde el 27/12/2026. Por qué se hizo así: `docs/superpowers/specs/2026-12-27-directorio-negocios-design.md`.

| Página | Qué es |
| --- | --- |
| `/negocios-uruguay` | La portada con los rubros, en todos los idiomas |
| `/negocios-uruguay/<rubro>` | Lista y mapa, con filtros. En español |
| `/negocios-uruguay/<rubro>/<zona>` | Lo mismo en un departamento, ciudad o barrio |
| `/negocios-uruguay/<rubro>/local/<slug>` | Un negocio |
| `/precios-dentista-uruguay` | Cuánto sale cada tratamiento. Guía aparte: precios verificados a mano y fechados en `app/utils/dentalPrices.ts` |

## Sumar un rubro

1. Una entrada en `classes/negocios/rubros.ts`: con qué palabras se busca en Google (`searches`), qué nombres entran
   (`accept`, `reject`; también entra el que Google marca con el `type` del rubro) y qué servicios tiene, cada uno con las palabras que lo prueban (`proof`), las que alcanzan
   en el nombre (`name`) y, si admite precio, la banda en pesos fuera de la que un monto es un error (`band`).
2. Su espejo con los textos en `app/utils/negociosRubros.ts`. `negociosRubrosParity.test.ts` exige las mismas claves.
3. `node dist/sync_negocios.js --dry-run --refresh --rubro=<x> --json=<archivo>` **gasta cupo de Google** (400 a
   900 pedidos) y no escribe. Mirar qué quedó afuera antes de publicar.

El cupo del mes alcanza para estos ocho rubros. Otro más pide subir `SWEEP_EVERY_DAYS` o `NEARBY_PER_MONTH`.

## El job

`currency-negocios`, todos los días a las 05:22 UTC (`sync_negocios.ts` → `classes/negocios/run.ts`). En orden:

1. **Un barrido**, si a algún rubro le toca (26 días). Google muestra 60 resultados como mucho por búsqueda: el país se
   cubre con cuadrados que se parten en cuatro donde hay más, y los cuadrados que sirvieron quedan de plan para la vez
   siguiente (`sweep.ts`). Se busca por **palabra** y no por el tipo de Google, que la
   mayoría de los negocios no tiene (ver «Medido»). El primer llenado son unas 5.000 consultas y se reparte a 650 por
   día, en el orden de `RUBROS`: lo encontrado se publica mientras el rubro se completa. Después, un rubro por día.
2. **Fichas** (sitio web y horario): primero los que faltaron en el barrido, después los nunca mirados, en el orden de
   `RUBROS` y de más a menos opiniones. 600 por corrida, una vez cada 90 días por negocio.
3. **Sitios web propios** (`site.ts`, sobre el lector de residenciales): hasta 8 páginas, primero las de precios,
   `robots.txt` respetado, cada 30 días. Una red social, un linktree o una guía ajena no son su sitio. Una cadena se
   lee una vez.
4. **Claude** (`reading.ts`), sólo si el texto cambió.
5. **Publica** un documento por rubro en `businessdirectories`, también apenas termina un barrido.

`classes/freshness/registry.ts` vigila cada rubro: avisa si el directorio lleva 3 días sin escribirse o un rubro, 40 sin
releerse de Google.

Reglas:

- **Los topes del mes viven en la base y se reservan antes de pedir**: 4.000 búsquedas (650 por día) y 3.000 fichas. El cupo gratis
  de Google (5.000 de cada una) lo comparten residenciales, armadores y desarmaderos. Sitio y horario son un extra
  de la ficha con 1.000 gratis por mes y US$ 3 cada mil después: a lo sumo US$ 6 por mes.
- **Cada respuesta se guarda apenas llega.** Una corrida cortada sigue donde quedó.
- **No verlo no es que cerró.** Al que falta en un barrido completo se lo busca por su id; sale si Google lo da por
  cerrado, o a los 45 días sin verse (`PUBLISH_DAYS`).
- Un barrido con menos del 60 % del anterior, o con más de un décimo de los cuadrados sin respuesta, no lo reemplaza y
  la corrida sale con 1. Se repite a los 3 días y después a los 14; si el segundo trae lo mismo, ésos son los que hay.
- Un cuadrado que no contesta se vuelve a pedir hasta tres veces, y uno grande se pregunta por partes: uno solo puede
  dejar a una ciudad afuera. Con doce pedidos seguidos sin respuesta Google está caído y el barrido sigue otro día.
- Lo que no contestó (ficha, sitio o Claude) espera su reintento y pasa detrás de los demás.
- Si Google le cambia el nombre, el tipo o el sitio web a un negocio, lo leído antes no se publica más.
- **Un sitio ajeno no puede hacer pedir direcciones internas** (`classes/publicNet.ts`): se controla la dirección, cada
  redirección y la IP. En el VPS el proxy de Google escucha sin clave en 127.0.0.1.
- Una ficha entra sólo en Uruguay: Google escribe el departamento, o el punto cae adentro de uno y lejos de la frontera.

`--dry-run` no toca la base ni le pregunta a Google. En dev, el app lee el archivo de `--json` con
`NEGOCIOS_PREVIEW_FILE`.

## Lo que lee Claude y lo que se publica

Claude (haiku, por el plan del dueño, `classes/claude_gateway.ts`) elige servicios de la lista del rubro y precios,
siempre con la frase que los dice. **Ninguna respuesta se publica por sí sola**: `accept.ts` busca la frase en la
página y la juzga por lo que la página dice alrededor. Rechaza la que no está textual, la que se niega o se
pregunta, el monto sin su moneda o fuera de la banda, el que es de otro servicio (un precio es del nombre que tiene al
lado, sin otro monto en el medio), la cuota, la entrega o el ahorro, el precio tachado, un control o una reparación, el
pack de varios servicios, lo que pagan los socios, lo que "suele costar" según un artículo, el neto sin IVA y lo que ya
venció el día en que se publica. Dos montos pegados sin nada entre medio no se publican: la página no dice cuál es cuál.
Ante la duda, no publica. En la primera prueba leyó 45 sitios: lo que inventó o resumió quedó afuera, y también algún
precio bueno de una tarjeta mal armada.

| Clase | Qué es |
| --- | --- |
| `precio` | El precio del tratamiento o servicio |
| `desde` | «Desde $ …» |
| `parte` | Por sesión, por etapa, por maxilar: no es el total |
| `promo` | Una promoción |
| `mensual` | Una cuota o un plan por mes |

Sólo `precio` y `desde` entran en una comparación. «No lo dice» nunca se publica como «no lo hace». Si Claude no
contesta, el directorio sale igual y esos sitios quedan para el día siguiente; dos silencios seguidos cortan. La lectura
cruda se guarda, así que cambiar una regla de `accept.ts` no vuelve a pagar nada.

**Vencimientos.** Una promoción vale hasta la fecha escrita más cerca (su renglón, el de abajo o el título de arriba); la
que no dice ninguna, 30 días desde la última vez que el sitio la mostró. Un sitio que deja de contestar se reintenta, y a
los 80 días de su última lectura (`READING_DAYS`) deja de publicarse todo lo que decía.

## Google

`businessplaces` guarda nombre, dirección, punto, calificación, estado, sitio y un resumen del horario, con su fecha.
Teléfono, horario completo, opiniones y fotos se piden en vivo cuando alguien los toca y no se guardan. Las
condiciones de Google permiten guardar el identificador sin límite y las coordenadas 30 días; del resto dicen que no se
archive. Es el mismo criterio de residenciales, armadores y desarmaderos: fuente a la vista y vencimiento corto.

**Baja a pedido**: el `placeId` en `NEGOCIO_OPT_OUT` (`classes/negocios/build.ts`).

## Medido el 27/12/2026

| | Dentistas | Ferreterías |
| --- | --- | --- |
| Pedidos a Google | 314 | 356 |
| Tiempo del barrido | 46 s | 46 s |
| Publicados | 876 | 1.162 |

Eso fue preguntando por el **tipo** de Google. En la misma zona, por palabra aparecen muchos más, porque Google no les
puso el tipo:

| | Por tipo | Por palabra |
| --- | --- | --- |
| Dentistas, 500 m de Pocitos | 14 | 38 con «dentista», 6 más con «clínica dental» |
| Dentistas, Durazno | 10 | 19 y 2 más |
| Ferreterías, 700 m de Unión | 8 | 24 |
| Farmacias, la misma zona | 7 | 13 |
| Veterinarias, la misma zona | 3 | 10 |
| Gimnasios, la misma zona | 11 | 48 |

La palabra trae también vecinos de otra cosa: entra el que tiene el tipo del rubro o lo dice en el nombre, así que queda
afuera el consultorio que se llama sólo como su dueño y Google no marcó.

De 45 sitios de dentistas (40 distintos), 12 negocios publican algún precio que se puede comprobar.
