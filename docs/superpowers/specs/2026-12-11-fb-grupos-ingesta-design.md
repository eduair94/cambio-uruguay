# Grupos de Facebook como fuente de avisos (2026-12-11)

Pedido del dueño (11/12/2026): unir la cuenta de Facebook a los grupos de compra, venta y alquiler
de Uruguay y usar lo que se publica ahí como **fuente nueva de los directorios**. Eligió la
**opción B** (publicar avisos de grupos públicos y privados; nunca el autor ni teléfonos), aun en
los grupos que dicen «lo que se comparte acá no sale del grupo» («compartir igual, confiamos en
ti»), y los **tres frentes a la vez**: alquileres, autos/motos y compraventa.

## Por qué

Más avisos en los directorios, y avisos que ningún portal tiene: en los grupos publica el dueño
directo que no paga InfoCasas ni sube a Marketplace. El costo a evitar es perder la cuenta: es el
**perfil real del dueño** y además la sesión de respaldo de todos los lectores de Marketplace.

## Lo que ya existe

- **Unirse a grupos**: `~/.claude/tools/fb-grupos/` en la OMEN 15 (tarea `FB-Grupos-Unirse`, cada
  hora 09:05–21:05 hora de Uruguay, ≤5 uniones por día). Cola de 85 grupos: 43 de alquiler, 18 de
  autos, 20 de compraventa, 4 de comunidad (`kind` en `grupos.json`). El 11/12 la cuenta era miembro
  de 2 y tenía 1 pedido pendiente. Se une a través del MCP `facebook_agent_mcp` del 104.
- **La cuenta de los grupos es `backup-1`**: el Chrome de perfil `:9226` (salud `:9247`) que ya
  usan los lectores de Marketplace (`classes/facebook/instances.ts`). La instancia `primary`
  (`:9224`) es otra sesión y **no** está en los grupos.
- **Lector de posts de grupo**, ya escrito y medido sobre páginas reales el 06/12: `extractPosts`
  en `trustpilot/classes/FacebookAgent/facebookGraph.ts` (≈110 líneas puras sobre los blobs de
  GraphQL de la página; `Story` con `post_id`, `message`, `attachments[].styles.attachment`
  —título, fotos, `target.formatted_price`/`location_text`—, `actors[0]`, `creation_time`,
  `to.id` del grupo). La página es `facebook.com/groups/<id>/?sorting_setting=CHRONOLOGICAL`.
- **Consumidores** que ya leen Facebook:
  - alquileres: `classes/rentals/sources/social/` (TikTok, Instagram, Facebook Reels: lector de
    leyendas `caption.ts`, guarda de copias entre redes `copies.ts`, reclamos `store.ts`);
  - autos y motos: tarjetas `FbCard` en APP DB `carfbcards` (`classes/autos/sources/facebook.ts`),
    que motos relee; identificación contra el diccionario de modelos, moneda deducida, copias por
    vendedor+km y por texto (#786–#788);
  - compraventa: `classes/retail/` (`harvestFacebookMarketplace` + `CategorySpec` inyectable) que
    usan equipar, movilidad, computadoras y cortacésped.

## Qué trae un grupo (medido 11/12/2026, 25 posts de «Alquileres en Montevideo», ~4 h)

- 13 son **avisos de Marketplace compartidos al grupo**: título del artículo
  («2 dormitorios · 1 baño · Departamento/condominio» o el título libre), precio («$U27.000»),
  ciudad, 5 fotos de 10–30. El texto propio a veces está, a veces no. El id del artículo NO lo
  devuelve el lector actual (uno solo lo traía porque el autor pegó el enlace); es casi seguro
  `target.id` del adjunto — **verificarlo** es el primer paso de la construcción.
- 3 son **avisos escritos a mano** completos (dirección, precio, garantías, metros, gastos
  comunes): lo que ningún portal tiene.
- 2 son **«busco»** (demanda), el resto posts vacíos para la sesión, «contenido no disponible» o
  ajenos («se vende todo barato»).
- Precios absurdos existen («$U2.400» por 3 dormitorios): la moneda deducida de alquileres y de
  Facebook ya los cubre.

## Objetivos

- Leer los grupos de los que la cuenta es miembro con una carga de páginas chica y pareja.
- Publicar en alquileres, autos/motos y compraventa los avisos de grupos que no están ya, y no
  duplicar los que sí.
- Las fotos se ven aunque las URL firmadas de Facebook vencen en horas.

## No objetivos

- Los «busco» (demanda) no se publican en v1; se guardan clasificados para medirlos.
- Comentarios de los posts: no se leen.
- Sin modelo de lenguaje en v1: reglas y los lectores existentes (precisión sobre recall).
- Unirse a grupos sigue siendo trabajo de la OMEN 15; esto sólo lee.

## Anti-objetivos (aunque funcione, sería un fracaso)

- Un aviso, freno o «dispositivo que no sueles usar» en la cuenta por culpa de este lector.
- Publicar el nombre, el perfil, el teléfono o el correo de quien publicó.
- El mismo departamento o auto dos veces en un directorio porque vino por grupo y por Marketplace.
- Un pedido («busco 2 dormitorios») publicado como si fuera una oferta.

## Enfoques considerados

1. **Un solo lector propio en este repo + colección privada + cada directorio la toma como fuente
   (ELEGIDO).** Una lectura por grupo, bajo el mismo turno de Chrome que los lectores de
   Marketplace; entra solo en Sentry, el despliegue y el candado. Costo: portar `extractPosts`.
2. **Igual, pero leyendo por el MCP de Facebook del 104.** El lector ya existe y trae topes y
   congelamiento propio, pero el sitio dependería en producción de un servicio de otro repo, ese
   servicio no toma el turno del Chrome y su tope diario de 300 páginas se comparte con el uso a mano.
3. **Cada directorio lee los grupos por su cuenta.** Multiplica las páginas en el perfil real: el
   riesgo de freno que se quiere evitar. Descartado.

## Diseño

### 1. El lector: `currency-fb-groups` (`sync_fb_groups.ts`)

- pm2 cron, single instance, **`35 11-23/2 * * *`** (7 corridas, 08:35–20:35 de Uruguay). El
  minuto :35 queda lejos del :05 de la unión a grupos de la OMEN 15, que maneja el mismo Chrome
  por el MCP sin tomar nuestro candado.
- Toma el turno con `acquireFacebookSeat("fb-groups", 10 min, { only: "backup-1" })`. **Cambio en
  `instances.ts`**: opción `only` (id de instancia) que filtra los candidatos; sin la instancia
  pedida o sin sesión, la corrida termina en 0 sin leer. Nunca cae a `primary`.
- **Qué grupos**: la lista de miembros sale de Facebook mismo una vez por día
  (`facebook.com/groups/joins/`, portar `extractGroups`), guardada en APP DB `fbgroups`
  (`id`, `name`, `kind`, `joinedSeenAt`, cursor, contadores). `kind` sale de un registro versionado
  `classes/fbgroups/registry.ts` (ids → `alquiler|autos|compraventa|comunidad`, sembrado con los 85
  de `grupos.json`); un grupo que no está en el registro toma `kind` de su nombre por palabras
  («alquiler», «auto», «compra venta»…) y si no, `mixto` (se clasifica post por post).
- **Presupuesto por corrida**: hasta 12 grupos (`FB_GROUPS_PER_RUN`), una página + hasta 3
  desplazamientos cada uno, 6–12 s al azar entre grupos. Orden: el que hace más que no se lee,
  ponderado por posts nuevos por día medidos. Un grupo se corta apenas aparece un `postId` ya
  guardado (cursor `newestPostId`/`newestAt`). Tope diario 100 páginas (`FB_GROUPS_MAX_DAY`)
  contado en la meta.
- **Frenos**: página de login, checkpoint o «temporalmente bloqueado» → corta, `pausedUntil` = 24 h
  en la meta, Telegram al dueño; cuatro grupos seguidos sin posts → corta y pausa 2 h (mismo patrón
  que `currency-fb-photos`). `FB_GROUPS_ENABLED=0` lo apaga.
- **Lector portado**: `classes/facebook/groupPosts.ts` con `extractGroupPosts(texts)` sobre
  `fbBlobs`/`fbWalk` de `classes/facebook/graphql.ts`, más `target.id` y `target.__typename` del
  adjunto como `marketplaceItemId` cuando el tipo es de Marketplace.

### 2. La colección privada: APP DB `fbgroupposts`

Un documento por `postId`:

- `groupIds[]` (el mismo post o su copia en varios grupos), `groupKind`, `url` del post,
  `createdAt`, `firstSeen`, `lastSeen`;
- `authorKey` = HMAC-SHA256 del id del autor con un secreto del `.env` (sólo para agrupar y
  deduplicar; **nunca** nombre ni URL de perfil);
- `text` saneado con el mismo saneador que alquileres (`rentalDescription`: sin teléfonos, correos,
  enlaces ni usuarios), `attachmentTitle`, `sale: { priceText, location }`, `marketplaceItemId`;
- `photos[]` copiadas a B2 (abajo), `photoHashes[]`;
- `kind` (`alquiler | vivienda-venta | auto | moto | producto | busco | otro`) con `kindReason`, y
  `copyOf` si es copia.

Poda a 45 días del `lastSeen`. Índices: `postId` único, `kind`+`lastSeen`, `authorKey`,
`marketplaceItemId`.

### 3. Clasificación (reglas, precisión sobre recall)

1. «busco», «necesito», «alguien que alquile», «se busca» al principio → `busco`.
2. Título de adjunto de vivienda de Marketplace («N dormitorios · N baño · Casa») o el lector de
   leyendas de alquileres reconoce precio + vivienda → `alquiler` (o `vivienda-venta` si dice
   venta y el precio es de venta).
3. El identificador de autos/motos reconoce marca+modelo (con año para motos, como hoy) → `auto`
   o `moto`.
4. `categoryFor` de algún registro de retail (equipar, movilidad, computadoras, cortacésped)
   acepta el título → `producto` con su categoría.
5. Nada → `otro`. El `kind` del grupo sólo desempata (un post que pasa 2 y 4 en un grupo de
   alquiler es alquiler); nunca convierte un `otro` en aviso.

### 4. Fotos

Sólo para `alquiler | auto | moto | producto`: hasta 6 fotos por post copiadas al bucket B2 de
`currency-fb-photos` (`fotos.cambio-uruguay.com/fbg/<postId>/<sha1>.jpg`), reusando su subida, en la
misma corrida (las URL vencen en horas). El sha1 del contenido es la huella de la foto.

### 5. Copias

- **Con `marketplaceItemId`**: el post ES ese artículo de Marketplace. Su identidad es la del
  artículo (`facebook:<itemId>` en alquileres, el `id` de `FbCard` en autos, el id del aviso en
  retail): si el directorio ya lo tiene por Marketplace, el post no agrega una fila (como mucho,
  texto que faltaba); si no, entra con esa identidad.
- **Sin id**: el mismo `authorKey` con el mismo texto normalizado, o título+precio iguales, en otro
  grupo u otro día → una sola entrada (`copyOf` apunta a la más vieja; se suman `groupIds`).
- **Autores distintos con la misma foto** → `suspect`: no se unen y no se publican hasta que una
  persona mire (regla del dueño).
- Contra las demás fuentes, la guarda que cada directorio ya tiene: alquileres `copies.ts`
  (esquina+precio+dormitorios o leyenda idéntica entre redes), autos (vendedor+km exacto, texto, #786–#788).

### 6. Consumidores

Cada uno detrás de su llave (`FB_GROUPS_RENTALS|AUTOS|RETAIL_ENABLED`, apagadas hasta medir):

- **Alquileres**: red nueva `fbgroups` en `SOCIAL_SOURCES`, después de `facebookreels`. Su
  cosechador lee `fbgroupposts` (`kind: alquiler`, `lastSeen` ≤ 10 días) en vez de abrir Chrome y
  arma `SocialPost` (líneas del texto, título del adjunto, foto de portada de B2). Pasa por el
  lector de leyendas, la guarda de copias y los reclamos como las otras redes. Rótulo público
  «Grupo de Facebook». `complete: false` siempre (la ausencia no caduca nada).
- **Autos y motos**: `currency-fb-groups` escribe cada post `auto|moto` como `FbCard` en
  `carfbcards` con `id` = `marketplaceItemId` o `g<postId>`, `title` = título del adjunto o primera
  línea, `amount` del precio, y el texto como `FbItem.description` con `readAt` del post, así
  autos y motos lo identifican, deducen la moneda y lo deduplican como a cualquier tarjeta. La cola
  de fichas (`detailQueue`) **saltea** los `g…` (no hay ficha de Marketplace que abrir). Origen
  `group` en el documento para poder medirlo y apagarlo.
- **Compraventa**: `harvestFacebookGroups(specs)` en `classes/retail/sources/facebookGroups.ts`
  devuelve `RetailSourceResult` con los `producto` cuya categoría está en `specs`; siempre usado,
  fuente `facebook`, canal `marketplace`, moneda con el mismo `readCurrency`. Lo suman equipar,
  movilidad y cortacésped en su diaria. **Computadoras queda fuera de v1** (no usa el registro de
  retail y su regla `waitsForDetail` dejaría esperando para siempre a un post sin ficha).

### 6b. Decisiones tras la revisión del constructor (11/12)

Marcadas como decisión del diseñador, no del dueño:

- **Dos caminos según el id de Marketplace, en los tres directorios.** Un post que trae
  `marketplaceItemId` entra por el camino de Marketplace que ya existe, con la identidad del
  artículo: `facebook:<itemId>` en alquileres (lo toman `currency-rentals-detail` y
  `currency-fb-photos` como a cualquier aviso de Marketplace), `FbCard` con `id` = el id del
  artículo en autos/motos, el id del aviso en retail. Sólo el post **escrito a mano** (sin id) es
  fuente nueva: red `fbgroups` en alquileres, fuente nueva `fbgroup` en autos/motos y en retail.
- **Fuente nueva `fbgroup` en autos y motos**, no un `facebook` disfrazado: el registro de fuentes
  (`classes/autos/sources/registry.ts`) exige enlace `marketplace/item/<id>` y foto en `fbcdn`, y
  motos arma el enlace desde `card.id`. La fuente nueva lleva prefijo `fbg:`, enlace al post, foto
  en `fotos.cambio-uruguay.com`, rótulo «Grupo de Facebook» y prioridad igual a Facebook (detrás de
  ML y de las webs). Toca las uniones de fuentes, `project` y el rótulo del app.
- **El autor sólo como huella** (lo pidió el dueño: «autor (hash)»). `FbCard.sellerId` de un post
  de grupo es la huella, no el id crudo. Consecuencia aceptada: «mismo vendedor + km exacto» no
  une un post de grupo con el mismo auto en Marketplace; lo atrapan las otras guardas de autos
  (texto de otra cuenta con ≥3 palabras propias, #788) y, para los compartidos, el id del artículo.
- **Alquiler escrito a mano contra los portales**: v1 no compara un post de grupo con InfoCasas o
  Marketplace más allá de la guarda de copias entre redes; es la misma situación de TikTok e
  Instagram hoy. El informe de fase 1 cuenta cuántos coinciden por esquina+precio+dormitorios con
  algún aviso de portal, y con eso se decide si hace falta una guarda antes de la fase 2.
- **`suspect` no se publica nunca en v1**; el informe los cuenta. Una revisión manual es trabajo
  aparte si el número lo justifica.
- **Pausa compartida por sesión.** Un freno visto por CUALQUIER lector en una instancia (login,
  checkpoint, «temporalmente bloqueado») escribe una marca de pausa junto al candado de esa
  instancia (`<lockDir>/paused-until`), y `acquireFacebookSeat` no entrega una instancia pausada.
  Así un freno visto por `currency-fb-groups` frena también autos, computadoras y
  `currency-fb-photos` en esa sesión (y al revés). El MCP del 104 tiene su propio congelamiento y
  queda afuera. Opción nueva `only` en `acquireFacebookSeat` para tomar una instancia concreta.
- **Secreto de la huella derivado**, como el token de TikTok: `HMAC(API_ADMIN_TOKEN,
  "fb-groups-author")`, sin variable nueva en el servidor. Si ese token se rota, las huellas viejas
  dejan de coincidir; los posts se podan a los 45 días, así que la pérdida es acotada y aceptada.

### 7. Lo público

- Nunca autor, perfil, teléfono ni correo; el texto saneado sólo donde la fuente ya publica texto.
- El enlace es el del post («Ver en el grupo»). En un grupo privado sólo lo abre un miembro: la
  tarjeta lo dice («grupo privado: hay que ser miembro»).
- Las APIs de cada directorio no cambian de forma; `source`/`origin` nuevo sólo donde ya existe el
  campo.

### 8. Despliegue y medición

- Fase 1: lector + colección + clasificación + fotos, sin consumidores. Una semana de lectura y
  `npm run fb_groups_report` (posts por grupo y por `kind`, copias, `suspect`, fotos, páginas por
  día). Se mira a mano una muestra de 50 clasificaciones antes de prender consumidores.
- Fase 2: alquileres. Fase 3: autos/motos. Fase 4: compraventa. Cada fase, su llave.
- Fila en `ecosystem.config.js`, `OTHER_APPS` de `deploy-backend.sh`, `./sentry_job` como primera
  importación, fila en la tabla de AGENTS.md, `docs/app/FB_GRUPOS.md`.
- Sin fila en `docs/seo/experiments.json`: suma avisos, no cambia páginas.

## Lo que decidió el dueño

Opción B con autor y teléfonos fuera; también los grupos que piden no sacar el contenido; los tres
frentes; el enfoque 1; dedupe por id de Marketplace y, si no hay, autor (hash) + título/precio/texto/foto;
autores distintos con la misma foto = sospechoso, no se unen.

## Lo que queda al constructor

Horario exacto y topes (los de arriba son el punto de partida), forma interna de los módulos,
nombres de índices, el detalle del saneado de títulos de adjunto, y los tests (fixtures SINTÉTICOS
con la forma de los blobs medidos: nunca nombres ni textos reales de personas en el repo público).
