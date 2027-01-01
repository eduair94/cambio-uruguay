# Directorio de negocios (`/negocios-uruguay`)

Dentistas, ferreterías, farmacias, veterinarias, gomerías, talleres mecánicos, cerrajerías, ópticas, gimnasios, peluquerías, barberías, carnicerías y once tipos de local de comida (restaurantes, parrilladas, pizzerías, hamburgueserías, cafeterías, panaderías, heladerías, fábricas de pastas, rotiserías, sushi y bares) de Google Maps, con
lista, mapa y cercanía, y con lo que cada uno dice en su propio sitio web: qué servicios hace y qué precios
publica. Desde el 27/12/2026. Por qué se hizo así: `docs/superpowers/specs/2026-12-27-directorio-negocios-design.md`.

| Página | Qué es |
| --- | --- |
| `/negocios-uruguay` | La portada con los rubros, en todos los idiomas |
| `/negocios-uruguay/<rubro>` | Lista y mapa, con filtros. En español |
| `/negocios-uruguay/<rubro>/<zona>` | Lo mismo en un departamento, ciudad o barrio |
| `/negocios-uruguay/<rubro>/local/<slug>` | Un negocio |
| `/precios-dentista-uruguay` | Cuánto sale cada tratamiento. Guía aparte, que se mantiene sola: ver «La guía de precios de dentista» |
| `/donde-abrir-un-negocio-uruguay` | En qué zonas falta cada rubro: `NICHOS_DE_NEGOCIOS.md` |
| `/donde-abrir-un-restaurante-uruguay` | Qué comida cierra mejor en cada local publicado: `DONDE_ABRIR_UN_RESTAURANTE.md` |

## Sumar un rubro

1. Una entrada en `classes/negocios/rubros.ts`: con qué palabras se busca en Google (`searches`), qué nombres entran
   (`accept`, `reject`; también entra el que Google marca con el `type` del rubro) y qué servicios tiene, cada uno con las palabras que lo prueban (`proof`), las que alcanzan
   en el nombre (`name`) y, si admite precio, la banda en pesos fuera de la que un monto es un error (`band`).
2. Su espejo con los textos en `app/utils/negociosRubros.ts`. `negociosRubrosParity.test.ts` exige las mismas claves.
3. `node dist/sync_negocios.js --dry-run --refresh --rubro=<x> --json=<archivo>` le pregunta a Google (400 a
   900 pedidos) y no escribe. Mirar qué quedó afuera antes de publicar.

El rubro nuevo se llena en la corrida siguiente, detrás de los publicados que toque releer (`dueRubro`): si el reloj de
la corrida no alcanza, el que espera es el nuevo. Mientras no tenga ninguno publicado, su página lo dice, va `noindex` y
los otros rubros no la enlazan.

### Los locales de comida

Desde el 30/12/2026. Google le pone el tipo `restaurant` a casi todo lo que sirve comida, así que manda el nombre:

- Los que dicen qué venden (pizzería, parrilla, sushi…) entran por la palabra. `restaurantes` es el resto: el que tiene el tipo y no dice ser de otro
  de los once, o el que dice las dos cosas («Restaurante y Parrillada»).
- Un local puede estar en dos rubros, y es a propósito: «Panadería y Rotisería» vende las dos cosas. Para contar locales
  de comida de una zona hay que juntarlos por `placeId`.
- `food: true` deja pasar «Bar» y «Restaurante» en el nombre, que en los demás rubros es señal de otra cosa.
- `rotiserias` toma además el tipo `meal_delivery`: «Comidas 2 Hermanos» no dice nada más.
- Medido sobre 5.266 locales de Montevideo y 17 ciudades: 91 % entra en alguno. Lo que queda afuera son
  almacenes, supermercados, salones de fiesta y clubes.

## El job

`currency-negocios`, todos los días a las 05:22 UTC (`sync_negocios.ts` → `classes/negocios/run.ts`). En orden:

1. **Un barrido** por cada rubro al que le toca (30 días). Google muestra 60 resultados como mucho por búsqueda: el país se
   cubre con cuadrados que se parten en cuatro donde hay más, y los cuadrados que sirvieron quedan de plan para la vez
   siguiente (`sweep.ts`). Se busca por **palabra** y no por el tipo de Google, que la
   mayoría de los negocios no tiene (ver «Medido»). El primer llenado son unas 5.000 consultas, en
   el orden de `RUBROS`: lo encontrado se publica mientras el rubro se completa.
2. **Fichas** (sitio web, horario, teléfono y referencia de la foto): primero los que faltaron en el barrido, después los nunca mirados, en el orden de
   `RUBROS` y de más a menos opiniones. Todas las que falten, una vez cada 90 días por negocio. Al que tiene 3 opiniones o
   más se le piden en el mismo pedido las que Google muestra primero, cinco como mucho.
3. **WhatsApp** (`whatsapp.ts`): le pregunta al WhatsApp Checker, de a 250, si el teléfono de cada ficha tiene. Ver
   «Contactar».
4. **Sitios web propios** (`site.ts`, sobre el lector de residenciales): hasta 8 páginas, primero las de precios,
   `robots.txt` respetado, cada 30 días. Una red social, un linktree o una guía ajena no son su sitio. Una cadena se
   lee una vez.
5. **Claude** (`reading.ts`), sólo si el texto cambió.
6. **Opiniones** (`opinions.ts`): Claude dice de qué hablan, de a ocho negocios por pregunta. Ver «Calidad y precio».
   Lo que Claude razona cuenta en el tope de la respuesta: con 8.000 tokens las tandas de ocho se cortaban y se volvían a
   preguntar de a uno. Ocho de ocho entran con 16.000 (medido el 29/12/2026: de 8.100 a 10.100 tokens, 35 s como mucho).
7. **Publica** un documento por rubro en `businessdirectories`, también apenas termina un barrido.

Los perfiles de WhatsApp se leen de a uno mientras corren los pasos 4 a 6. Una ficha leída antes del 28/12/2026 no tiene
foto ni teléfono: se relee sola.

`classes/freshness/registry.ts` vigila cada rubro: avisa si el directorio lleva 3 días sin escribirse o un rubro, 66 sin
releerse de Google.

Reglas:

- **Google no tiene tope** (regla del dueño, 29/12/2026, para todo el sitio): la clave del proxy
  (`google-maps-proxy.checkleaked.cc`, `:2221` en el VPS) es de uso ilimitado. Ni por mes, ni por día, ni por corrida. Lo
  único que corta es el reloj o que Google no conteste: lo que falta sigue al otro día.
- **Cada etapa tiene su reloj**: 45 minutos el barrido, y 30 las fichas, 30 los sitios y 30 Claude. Con uno solo, el
  barrido de los rubros nuevos lo gastaba entero. El 31/12/2026 no se leyó ninguna ficha y quedaron 15.470 en cola.
- Los topes que quedan son de Claude (`READINGS_PER_DAY`), que sale del plan del dueño. `prepareStore` deja un solo
  documento de estado y crea su índice único antes de contar.
- **Cada respuesta se guarda apenas llega.** Una corrida cortada sigue donde quedó.
- **No verlo no es que cerró.** Al que falta en un barrido completo se lo busca por su id; sale si Google lo da por
  cerrado, o a los 70 días sin verse (`PUBLISH_DAYS`).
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
que no dice ninguna, 30 días desde la última vez que el sitio la mostró. La que dice «durante enero de 2027» no sale antes
de enero. La promoción de una cadena no se publica: suele valer en algunas sucursales y el lector no sabe en cuáles. Un sitio que deja de contestar se reintenta, y a
los 80 días de su última lectura (`READING_DAYS`) deja de publicarse todo lo que decía.

## Calidad y precio

El orden de la lista (`app/utils/negocioQuality.ts`) parte del puntaje de Google, que pesa más cuantas más opiniones
tiene, y lo corre un poco por dos cosas:

- **Cuánto cobra** (±0,15), sólo en dentistas. Se compara el mismo tratamiento, con cinco clínicas o más que lo publiquen
  y una cadena contada una vez. Antes de separar los tratamientos, una prótesis completa quedaba «cara» contra una
  parcial. La tarjeta nombra los tratamientos que lo sostienen. Los planes no se comparan: cada uno cubre otra cosa.
- **Qué dicen del precio las opiniones** (±0,05 por cada una, hasta dos). Una queja sola no baja a nadie.

**Las opiniones** se leen para contarlas, no para mostrarlas. Claude señala de qué tema habla cada una (trato,
resultado, explicaciones, dolor, espera, precio, variedad) con la frase, y el código sólo cuenta la que está textual en
ESA opinión. Se guarda la cuenta y el texto se borra, leído o no, a los 14 días (sin leer, ese día se
pide la ficha otra vez). Un tema se destaca con dos opiniones que
coincidan; un elogio del precio, con una, porque casi nadie lo nombra. Una queja necesita siempre dos. La cuenta vence a los 180 días. Son cinco como mucho, las que
elige Google: la página lo dice.

**Los precios de la guía** se suman al directorio (`app/utils/dentalDirectory.ts`) por el sitio o la cuenta de Instagram
que cada clínica enlaza en Google Maps. Al revés también viajan, pero uno cargado a mano nunca vuelve a la guía como si
lo hubiera leído el directorio.

## La guía de precios de dentista

`/precios-dentista-uruguay` junta tres fuentes sin promediarlas: la AOU, la Facultad y lo que publican las clínicas. Lo
de las clínicas sale de `dentalClinicRows` (`app/utils/dentalPrices.ts`), y de ahí los rangos, el comparador y las
respuestas:

- **Cargados a mano** en `dentalPrices.ts`. Cada semana `classes/negocios/dentalCheck.ts` abre cada página (las sabe por
  `GET /api/dentista/precios/fuentes`) y mira si el monto sigue escrito. Si falta en dos revisiones seguidas, la fila
  sale. Una página que no contesta no prueba nada.
- **Leídos por este job**: `app/utils/dentalLive.ts` los pasa del directorio al tratamiento que corresponde, con una fila
  por cadena. Si leyó el mismo monto que hay a mano, le pone su fecha; si leyó otro, vale el suyo. Lo que no se reconoce
  va con el nombre que le da la clínica y no entra en ningún rango.
- **Nada se muestra con más de 100 días sin verse**, venga de donde venga. Cada fila lleva su fecha.

Si la API no contesta, la página sale con lo cargado a mano. La revisión se guarda en `dentalpricechecks`, un documento.

Las **listas oficiales** se cargan a mano. La misma revisión mira si hay un PDF más nuevo en la página de la Facultad y
en los archivos de la AOU, y `currency-data-freshness` avisa si apareció, si la nuestra venció o si no encuentra ninguno.
Para cargar una: los importes, la dirección y `FACULTY_VALID_TO` en `dentalPrices.ts`.

Medido el 27/12/2026: hay 95 precios de 29 clínicas y 89 se leen sin navegador. No se pueden volver a mirar los 4 de
Instagram ni 2 que son la suma de doce cuotas: vencen solos.

## La tarjeta

La dibuja `components/negocios/Card.vue` dentro de `Results.vue`, que arma la lista con las piezas de los demás
directorios: guardar, ocultar, repaso de a uno y la **vista rápida** con anterior y siguiente (`ReviewQuickView`, datos en
`app/utils/negociosQuickView.ts`). La ficha entera tiene la misma navegación.

- **La foto** es la que el negocio subió a su ficha de Google (`ownPhoto` compara el nombre del autor); la que sacó un
  cliente no se usa. El job guarda la referencia y no la imagen. `/api/negocios/<rubro>/foto/<slug>.jpg` se la pide a
  Google la primera vez que alguien la mira y guarda la copia 24 horas (`placephotos`). Si ninguno de la lista tiene
  foto, no queda el hueco.
- Las fotos (`negocioPhoto.ts`) no tienen tope: ni del sitio ni por visitante.
- Una referencia que Google ya no reconoce se borra, y el job relee esa ficha.

## Contactar

El botón abre un popup (`LeadWhatsappDialog`, el de las mesas de contactos) con el teléfono, el horario y, si tiene, lo
que muestra su cuenta de WhatsApp. **«Escribir por WhatsApp» sale sólo si se comprobó que tiene**; llamar, siempre que
haya teléfono.

- El teléfono y el horario se le piden a Google en ese momento (`negocioContact.ts`) y no se guardan.
- El job sí retiene el teléfono el tiempo justo para consultarlo: lo borra al leer el perfil, si no tiene WhatsApp o a
  los 14 días. Queda el veredicto, el perfil y el hash del número (`phoneHash`). Si el teléfono que da Google es otro,
  el veredicto no se usa.
- **El número que enlaza su sitio** (`wa.me/…`) también se consulta antes de ofrecerlo (`siteWhatsapp`), una vez por
  lectura del sitio. Si es el mismo que el de Google, manda lo que se averiguó de ése.
- Un número con baja pedida (`carcontactoptouts`) no se consulta ni se muestra, y lo que ya se sabía de él se borra en la
  corrida siguiente. Un «no» se vuelve a mirar cuando se relee la ficha.
- Sin `WHATSAPP_CHECKER_KEY`, y en `--dry-run`, el directorio sale igual, sin ese dato.

## Google

`businessplaces` guarda nombre, dirección, punto, calificación, estado, sitio y un resumen del horario, con su fecha.
Teléfono, horario completo y opiniones se piden en vivo cuando alguien los toca. De la foto se guarda una copia por 24
horas, y el teléfono, hasta que se consulta si tiene WhatsApp (ver «Contactar»). Las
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

Los dentistas de todo el país, por palabra (`dentista`, `odontología`…):

| | |
| --- | --- |
| Pedidos a Google | 1.372 búsquedas y 1.621 fichas |
| Negocios | 1.621, contra 860 por tipo |
| Con opiniones | 1.178; con diez o más, 514 |
| Con sitio propio que se pudo leer | 270 |
| Con algún precio comprobable | 47 sitios: 14 con un monto, el resto con la consulta gratis |
| Con un monto, sumada la guía | 36 fichas |
| Cuentas de Instagram miradas | 132: 92 activas y 6 que escribieron algún precio |

Casi ninguna clínica publica cuánto cobra, y en Instagram menos. La lista entera se arma en el servidor en 19 ms (p50) y
el mapa en 27 ms con los 1.621.
