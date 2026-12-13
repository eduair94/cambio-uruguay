# Grupos de Facebook (`currency-fb-groups`)

Diseño: `docs/superpowers/specs/2026-12-11-fb-grupos-ingesta-design.md`. Plan de la fase 1:
`docs/superpowers/plans/2026-12-11-fb-grupos-fase-1.md`.

**Estado: fase 1. El job lee y guarda; no publica nada.** Ningún directorio lee todavía lo que
junta. Cada consumidor (alquileres, autos/motos, compraventa) llega en su propia fase, detrás de
su propia llave, y sólo después de la semana de medición.

## Qué lee

Los grupos de compraventa, alquileres y vehículos a los que se unió la cuenta de Facebook de
**respaldo** (`backup-1`, CDP `:9226`). Se unió de a pocos por día una tarea aparte en la OMEN 15;
este job no se une a nada, no comenta ni escribe: sólo lee el feed.

Por qué esa sesión y ninguna otra: es la única cuenta miembro de los grupos. El job pide su lugar
con `acquireFacebookSeat("fb-groups", espera, { only: "backup-1" })`, que nunca cae a la principal
(`:9224`). Si `backup-1` no tiene sesión válida o está pausada, la corrida termina sin leer.

Cada corrida (`35 11-23/2 * * *`, cada dos horas de día):

1. Una vez por día lee la lista de grupos a los que pertenece la cuenta (`/groups/joins/`) y la
   guarda en `fbgroups`. Los grupos que todavía no aceptaron la solicitud no se leen.
2. Elige hasta `FB_GROUPS_PER_RUN` (12) grupos: primero los nunca leídos (los de compraventa,
   alquiler y autos antes que el resto), después los más atrasados según cuánto publican y **qué
   rinden** (horas desde la última lectura × posts por día × peso, `plan.ts::yieldWeight`). La
   cuenta es el perfil real del dueño y está también en grupos que no venden nada: el 12/12/2026
   eran 80 de sus 100 grupos (gatos, series, debates), y 354 de los 373 posts guardados eran `otro`
   porque la rotación los leía tanto como a los de compraventa. Un grupo de compraventa, alquiler o
   autos pesa 1; cualquier otro, después de dos lecturas, pesa lo que dicen sus posts guardados
   (0,3 + la porción de avisos y pedidos, tope 1) y **0,1 si no trajo ninguno** — nunca cero, así
   un grupo de barrio que empieza a vender vuelve solo.
3. En cada grupo, hasta `FB_GROUPS_SCROLLS` (3) desplazamientos del feed —`FB_GROUPS_SCROLLS_USEFUL`
   (6) en los que rinden—, cortando en cuanto aparece un post ya guardado. Entre grupo y grupo
   espera entre 6 y 12 s.
4. Lee los posts del GraphQL que la propia página baja (`classes/facebook/groupPosts.ts`), nunca
   del HTML: texto, fecha, adjunto de Marketplace (título, precio, id del artículo) y fotos.

## Topes y frenos

| qué | valor | variable |
|---|---|---|
| grupos por corrida | 12 | `FB_GROUPS_PER_RUN` |
| páginas por día (la lista de grupos cuenta) | 100 | `FB_GROUPS_MAX_DAY` |
| desplazamientos por grupo | 3 | `FB_GROUPS_SCROLLS` |
| desplazamientos en un grupo que rinde | 6 | `FB_GROUPS_SCROLLS_USEFUL` |
| reloj por corrida | 25 min | `FB_GROUPS_MINUTES` |
| espera entre grupos | 6–12 s | — |

- **Muro** (pantalla de login, checkpoint o un texto de bloqueo como «temporalmente bloqueado»):
  la corrida corta, avisa una vez por Telegram y **pausa la cuenta 24 h para todos los lectores**.
- **Cuatro grupos vacíos seguidos** (un muro blando que sirve el feed vacío): pausa 2 h.
- **Un grupo que no carga** (tiempo agotado, pestaña cerrada) se marca leído y la corrida sigue con
  el siguiente; tres seguidos la cortan. Un error de la base corta la corrida, guarda igual las
  páginas gastadas y sale con 1 (Sentry lo ve).
- **Un grupo que la página de grupos ya no lista** desde hace más de 3 días (la cuenta salió, la
  sacaron o el grupo se borró) deja de leerse.
- **La revisión del muro por texto deja afuera los posts** (`[role="feed"]`, `[role="article"]`):
  los grupos fijan avisos contra estafas con las mismas palabras que Facebook.
- **La pausa es compartida.** Vive junto al candado de cada instancia
  (`<lockDir>.paused-until`, `pauseFacebookInstance` en `classes/facebook/instances.ts`), y
  `acquireFacebookSeat` no entrega una instancia pausada. Un freno visto por este job frena
  también a autos, computadoras, armadores, alquileres y `currency-fb-photos` en esa sesión, y al
  revés: cualquiera de ellos que vea un muro pausa 6 h (`FACEBOOK_SESSION_PAUSE_HOURS`). Lo vigila
  `tests/facebook/session_pause_writers.test.ts`: un lector nuevo que atrape `FacebookSessionError`
  sin pausar pone la CI en rojo.

### Levantar una pausa

Cuando el dueño ya devolvió la sesión (inició sesión de nuevo o pasó la verificación), la pausa se
puede levantar antes de que venza. Son dos marcas distintas:

- **La de la sesión**, que frena a TODOS los lectores: el archivo junto al candado de esa
  instancia. En el VPS, con el directorio por defecto, `/tmp/cambio-facebook-profile.lock-backup-1.paused-until`
  para `backup-1` y `/tmp/cambio-facebook-profile.lock.paused-until` para la principal
  (`FB_PROFILE_LOCK_DIR` cambia la base). Borrar el archivo la levanta; adentro dice hasta cuándo y
  por qué (`{ until, reason, at }`).
- **La propia del job**: `pausedUntil` en `fbgroupmetas` (`key: state`), la que ponen los cuatro
  grupos vacíos seguidos. Vence sola en 2 h.

No es un deploy ni toca código: es la misma marca que el job escribe y vence sola. Levantarla con la
sesión todavía caída sólo hace que el próximo lector vuelva a ver el muro y la ponga otra vez.

## Qué es cada post

Reglas, precisión sobre recall, sin modelo de lenguaje (`classes/fbgroups/classify.ts`), en este
orden: `busco` (un pedido trae precio y lugar, por eso va primero), `alquiler` y
`vivienda-venta` (título de vivienda de Marketplace o el lector de leyendas de alquileres),
`auto` y `moto` (año con km o palabra de auto; cilindrada o tipo con palabra de moto), `producto`
con su categoría del registro de equipar, movilidad o cortadoras, **`producto` sin categoría**
(un artículo compartido de Marketplace con precio, o un precio escrito —«$1300», «U$S 150», «1500
pesos»— con una palabra de venta, una señal de vendedor como «envíos» o «consultas», o en un grupo
de compraventa: «mesa de vidrio $1300», medido el 12/12) y `otro`. Un número suelto nunca es un
precio (años, km, teléfonos y medidas también lo son). El tipo del grupo
(`classes/fbgroups/registry.ts`, por su id o por su nombre: «vende», «tranza», «remate» también son
compraventa) sólo desempata; nunca convierte en aviso un post sin ninguna señal.

Cuando cambian las reglas se sube `CLASSIFY_VERSION` y la corrida siguiente **reclasifica todo lo
guardado** antes de leer (`reclassified` en el resumen): un post conserva los campos de su primera
lectura, y sin esto una regla mejor sólo alcanzaría a los nuevos y el peso de cada grupo quedaría
semanas atrás.

## Colecciones (APP DB, privadas)

- `fbgroupposts`: un documento por post (`postId`), con los grupos donde apareció, tipo y motivo,
  texto saneado, adjunto, id del artículo de Marketplace, fotos copiadas, llaves de copia,
  `copyOf`, `suspectOf`, `firstSeen`/`lastSeen`. Se poda a los 45 días sin verse, con sus fotos.
- `fbgroups`: un documento por grupo (id, nombre, tipo, lecturas, posts por día, última lectura).
- `fbgroupmetas`: `key: state` con el día, las páginas gastadas, la pausa y la última lectura de
  la lista de grupos.

## Copias

- Mismo artículo de Marketplace (`item:<id>`), o misma huella de autor + texto (≥ 30 letras), o
  misma huella + título y precio: es el mismo aviso; el post nuevo guarda `copyOf` y el original
  suma los grupos.
- La misma foto con **otro** autor no se une: queda `suspectOf` y no se publicará en v1.

## Privacidad

- **Nunca el autor**: ni nombre, ni perfil, ni id crudo. Sólo una huella HMAC
  (`classes/fbgroups/identity.ts`) con una clave derivada de `API_ADMIN_TOKEN` y el rótulo
  `fb-groups-author`, sin variable nueva. Rotar ese token cambia las huellas; los posts se podan a
  los 45 días, así que la pérdida es acotada.
- El texto pasa por `rentalDescription(text, 4_000)`: sin teléfonos, correos, enlaces ni usuarios.
- Fotos: hasta 6 por post, sólo de los tipos que podrían publicarse, copiadas al bucket de fotos
  con prefijo `fbg/<post>/`. Ningún enlace de `fbcdn` se guarda (vencen a los pocos días).
- Los logs sólo dicen la clase del error, nunca el mensaje entero (puede llevar una URL de la base).

## Apagarlo

`FB_GROUPS_ENABLED=0` en el `.env` del VPS (por CI, como todo cambio de producción). `--dry-run`
lee sin escribir ni pausar nada salvo ante un muro (lee la base: la pausa, las páginas del día y
los posts ya guardados, así que también necesita `APP_MONGO_URI`). Con él, `--group=<id>` lee ese
grupo en lugar de los dos primeros y `--dump` guarda lo que Facebook mandó de cada página en
`.scratch/fb-groups-dump/<grupo>-<hora>.json` (ignorado por git).
`node dist/sync_fb_groups.js --dry-run --group=<id> --dump`.

Así se encontró, el 12/12/2026, por qué la mitad de los posts llegaba sin texto (192 de 373): eran
**compartidos**. Un vendedor que repite su aviso en un grupo lo comparte, y el post del grupo no
tiene texto propio: el mensaje, las fotos y el precio están en la historia compartida
(`attached_story`). El lector ahora los toma de ahí cuando el post no trae los suyos; el autor sigue
siendo el que lo compartió. Los posts ya guardados sin texto no se releen (la lectura corta donde
empiezan los conocidos), así que el arreglo se ve en lo nuevo.

El mismo día, otro dump (un grupo de autos) explicó el resto de los vacíos: aunque se pida
`sorting_setting=CHRONOLOGICAL`, el feed de un grupo mezcla posts de 2016 y 2024, y los posts sin
nada son grupos compartidos (una tarjeta de «unirse», sin texto, foto ni precio). En la corrida de
las 19:37 UTC fueron 83 de 126 posts nuevos. Ahora no se guardan: un post de más de
`FB_GROUPS_MAX_AGE_DAYS` (30) días cuenta en `skippedOld` y uno sin texto, título, foto, precio ni
artículo (o con sólo el aviso «El contenido no está disponible») cuenta en `skippedEmpty`
(`skipReason` en `classes/fbgroups/run.ts`).

## La semana de medición

```
~/.claude/tools/mongo147 run -- npm run fb_groups_report -- --days=7 --sample=50
```

(o en el VPS, desde `/root/cambio-uruguay`). Sólo lectura. Imprime:

- posts por grupo (lecturas, posts por día) y por tipo;
- de los posts cuyo id de artículo de Marketplace sale del adjunto y que además traen un enlace
  `/marketplace/item/<id>` escrito por el autor, en cuántos el enlace nombra el mismo artículo: es
  la prueba de que el id del adjunto ES el artículo. Se compara con `itemLinkInText`, guardado al
  leer el texto crudo, porque el texto guardado ya pasó por el saneado y no tiene enlaces;
- copias, sospechosos por foto, fotos;
- **alquileres escritos a mano que el directorio ya tiene** (mismo precio, moneda, dormitorios y
  barrio, visto en los últimos 10 días): si es una porción alta, hace falta una guarda contra los
  portales antes de la fase 2;
- las páginas del día;
- `--sample=50`: 50 posts al azar con su tipo, el motivo y 160 letras del texto saneado, para
  revisar a mano las clasificaciones. Nunca la huella del autor.

Lo que decide: se prende un consumidor sólo si la muestra clasifica bien y el id de Marketplace
se confirma en el texto.

## Respuestas a los «busco» (`currency-fb-groups-reply`)

Pedido del dueño, 12/12/2026: «si alguien busca alquiler / comprar un auto usado compartir el
enlace de cambio uruguay pertinente con los filtros de acuerdo a lo solicitado». Sus tres
decisiones: **sólo en grupos cuyas reglas lo permiten**, **hasta 10 por día**, texto útil y breve.

- **Qué responde.** Los posts `busco` de las últimas 48 h que el lector de pedidos entiende
  (`classes/fbgroups/requests.ts`). Alquiler: departamento o barrios de un mismo departamento,
  dormitorios (mínimo), casa o apartamento, un tope en pesos y «que acepten mascotas» (el filtro
  `pets` del directorio; «sin mascotas» o «no tengo mascotas» no cuentan). Sin lugar (desde el
  13/12/2026, pedido del dueño: dos de los primeros pedidos de alquiler no lo decían) se responde
  sólo si el post dice «alquiler/alquilar/arriendo» y pide dormitorios o un tope en pesos, y el
  enlace va a todo el país: «busco casa para mi perro» o «busco alquiler urgente» no reciben nada.
  Auto: marca, modelo (de una lista de
  modelos sin ambigüedad: «uno», «rio», «alto» y los Peugeot numéricos necesitan la marca escrita),
  año mínimo y un tope en dólares. No se responde una estadía corta («alojamiento», «por la noche»,
  «temporada»), uno que pide dos cosas, ni servicios alrededor del auto
  (chofer, repuestos). Un tope en la otra moneda se descarta: los directorios filtran alquileres en
  pesos y autos en dólares, y el texto del comentario no dice nada que el enlace no muestre.
- **El enlace** (`links.ts`) usa los parámetros que leen las páginas (`normalizeRentalQuery`,
  `normalizeCarsQuery`) y lleva `utm_source=facebook&utm_medium=grupos&utm_campaign=respuesta-busco`
  para medirlo en GA4. **Es el único enlace del comentario y va al final**: el texto nombra el sitio
  como «Cambio Uruguay», nunca por su dominio, porque Facebook arma la tarjeta con el PRIMER enlace
  que encuentra. El primer comentario (13/12/2026) decía «en cambio-uruguay.com juntamos…» y salió
  con la tarjeta de la portada («Dólar hoy en Uruguay») bajo una búsqueda de alquileres; se le sacó
  la vista previa a mano. Lo vigila `tests/fbgroups/reply.test.ts`.
- **Las reglas.** Antes de comentar en un grupo se leen sus reglas en `/about` (guardadas en su
  documento de `fbgroups`: `rulesText`, `promoBanned`, `rulesCheckedAt`; se releen si tienen más de
  un día). La plantilla de Facebook «No publiques promociones ni spam», o reglas que nombran
  publicidad o enlaces, = no se comenta y el post queda anotado (`status: "rules"`).
- **El ritmo.** Un comentario por corrida (cada 20 min, 09–20 h de Uruguay), 45–75 min entre uno y
  otro, ≤ `FB_GROUPS_REPLY_MAX_DAY` (10) por día, uno por grupo por día, nunca dos veces al mismo
  autor en 30 días ni dos veces al mismo post. Escribe como una persona (una pausa por letra) y
  confirma buscando el enlace en la página.
- **Los frenos.** Facebook negando el comentario («no puedes comentar», comentarios desactivados) =
  respuestas en pausa 72 h (`fbgroupmetas`, `key: reply`) y aviso por Telegram. Un muro (login,
  checkpoint, «bloqueado temporalmente») = la sesión `backup-1` en pausa 24 h para todos los
  lectores, igual que en la lectura.
- **El rastro.** Cada intento en APP DB `fbgroupreplies` (privada, un documento por post: estado,
  enlace, texto, grupo, huella del autor), cada comentario por Telegram.
- **El ensayo.** La primera corrida de todas escribe en el cuadro de un post real y no envía; sólo si
  encontró el cuadro guarda `verifiedAt` y `verifiedFinder` en la meta, avisa por Telegram y las
  siguientes envían. Vuelve a ensayar sola cuando cambia `COMMENT_FINDER_VERSION` (la forma de
  encontrar el cuadro); a mano, se borra `verifiedAt`.
- **El cuadro tiene que ser DE ESE POST.** El enlace de un post de grupo abre el post como diálogo
  encima del inicio de la cuenta, y detrás quedan posts de amigos y familiares con su propio cuadro
  (medido el 12/12/2026; Facebook hasta había reescrito el enlace de fecha de uno de ellos con la URL
  del post del grupo). Por eso el cuadro se busca sólo dentro del diálogo que enlaza al post; sin
  diálogo, sólo en una región principal sin feed. Sólo cuadros «Comentar…» / «Escribe un
  comentario…», nunca «Responder a…». La primera versión tomaba el primer cuadro de la página: el
  12/12 se pausó el job (`pausedUntil` de la meta) hasta desplegar el arreglo. Facebook dibuja el
  cuadro tarde: se espera hasta 10 s y, si no aparece, se toca una vez el botón «Comentar» del post.
  **Un post anónimo no enlaza a sí mismo** (13/12/2026, «InventivePeacock5919» en Alquileres en
  Montevideo): el enlace de su fecha recibe el `href` recién al pasar el mouse, así que ningún
  diálogo «enlazaba al post» y el buscador devolvía `no-box`. Si ningún diálogo enlaza, vale el
  diálogo con cuadro que muestra las primeras palabras del propio post (`postSnippet`: hasta 40
  letras y números, mínimo 15; los emojis son imágenes en la página). Cambiar el buscador sube
  `COMMENT_FINDER_VERSION`, y el job vuelve a ensayar sin enviar antes de comentar.
- `--dry-run` lee las reglas y escribe el comentario sin enviarlo (no guarda nada): es la prueba de
  que encuentra el cuadro. `--force` ignora horario y espaciado (nunca reglas, tope ni pausa).
  `--post=<id>` sólo ese post. `FB_GROUPS_REPLY_ENABLED=0` en el `.env` del VPS lo apaga.

## Fases pendientes

| fase | qué | llave |
|---|---|---|
| 2 | alquileres: red `fbgroups` en `SOCIAL_SOURCES` (los escritos a mano); los que traen id de Marketplace entran como `facebook:<id>` | `FB_GROUPS_RENTALS_ENABLED` |
| 3 | autos y motos: fuente nueva `fbgroup` (`fbg:`), con `FbCard` en `carfbcards` | `FB_GROUPS_AUTOS_ENABLED` |
| 4 | compraventa: `harvestFacebookGroups` en `classes/retail/sources/` para equipar, movilidad y cortadoras (computadoras queda fuera) | `FB_GROUPS_RETAIL_ENABLED` |
