# Alquileres en videos (`currency-rental-reactions`)

Canales de redes que **comentan** alquileres reales de Montevideo (no los que los publican: esos son
fuentes del directorio, `classes/rentals/sources/`). Cuando un aviso que muestran está en
`/alquileres-uruguay`, la ficha lo dice y deja ver el video, y el hub presenta al canal con sus
últimos videos y los avisos encontrados.

- Registro: `classes/rentalreactions/channels.ts`. Hoy **Camilanesas** — TikTok
  [@bigchoripanesa](https://www.tiktok.com/@bigchoripanesa), Instagram
  [@holacamilanesas](https://www.instagram.com/holacamilanesas/) (verificado 2026-12-01: el perfil de
  TikTok enlaza a `instagram.com/holacamilan…` y el de X, @camilanesas, a `holacamilanesas`). Segmento
  semanal «Sufrimiento colectivo: alquileres en Montevideo» y, desde el 30/11/2026, «Alquileres que sí».
  Y desde el 1/12/2026 **n!ck** — TikTok [@nickhunds](https://www.tiktok.com/@nickhunds), sección de
  humor («Vivir es un lujo pero no para vos») con capturas de avisos reales de InfoCasas, Mercado Libre
  y Marketplace de Montevideo y Canelones. Sin Instagram verificado.
- **Cómo se buscaron más canales (1/12/2026).** La web casi no indexa TikTok ni Instagram: Google y
  Reddit devolvieron sólo inmobiliarias (que ya son fuentes del directorio) y videos sueltos. Lo que
  sirvió fue **nuestra propia cosecha**: `rentaltiktokposts` y `rentalinstagramposts` guardan cada video
  leído de los hashtags de alquiler con su motivo de rechazo, así que un autor con videos rechazados
  «sin precio» y palabras de comentario (humor, horror, opinión, reacción) es un candidato. Se miraron
  ~20; quedó @nickhunds. Descartados con motivo: inmobiliarias y corredores que publican sus propios
  avisos (@loganjupiterr, @agustincallejas16, @rafareimundo, @fernandoschulkin — esos videos son
  avisos, no comentarios), un dueño que anuncia lo suyo con teléfono (@tytuloiu), influencers de
  turismo o actualidad con un video suelto sobre alquileres (@mateoexperience, @leandrososa_uy,
  @vickyygallego, @topic.media, @arael_espinosa) y cuentas sin el tema (@uruwhy, @tinga.uy,
  @angeldemas). Para repetirla: agrupar esas dos colecciones por `uniqueId` con `rejected != null` y
  una expresión de comentario sobre `text`, sacar las cuentas de inmobiliaria por nombre, y mirar cada
  autor con `/embed/@<cuenta>` antes de sumarlo.
- Job: `sync_rental_reactions.ts`, pm2 `currency-rental-reactions`, `27 22 * * *` (19:27 en Uruguay).
- Base: APP DB `rentalreactionvideos`, un documento por video (`_id: tiktok:<id>`).
- Sitio: `/api/rentals/videos/<key>` (ficha, `components/rentals/RentalReactionVideos.vue`) y
  `/api/rentals/videos` (hub, `components/rentals/RentalReactionChannels.vue`), proyección campo por
  campo en `app/utils/rentalReactionsPublic.ts`.

## Cómo encuentra el aviso

1. **Videos.** La inserción del creador de TikTok (`/embed/@<cuenta>`, HTTP plano, la misma que lee la
   fuente TikTok del directorio) trae los ~10 últimos videos con `playAddr`, el archivo firmado (vence
   en horas: se usa en la corrida y nunca se guarda). Sólo los que dicen «alquiler» en la leyenda.
   El embed sólo muestra ~10 videos: un canal semanal se cubre entero corriendo una vez por día.
2. **Lectura.** El video se baja (5-6 MB) y el ffmpeg del VPS saca un cuadro cada 2 s en hojas de 3×2
   (un video de 3 minutos son 15 hojas). Claude Haiku 5.5 lista cada aviso que se ve: la etiqueta que
   el canal superpone («CENTRO / 1 DORM · $21.000 + $1.800 GC · $22.800»), barrio, dormitorios,
   precio, GC, el texto del aviso original (sin teléfonos: el job los borra aunque el modelo los
   copie) y hasta 4 cuadros donde el inmueble se ve bien. ~US$ 0,006-0,012 por video la lectura.
3. **Candidatos.** Precio exacto en pesos (+ dormitorios, si se leen) filtran por el índice
   `department+propertyType+bedrooms+priceUyu`, visto entre 60 días antes y 7 después del video.
   El departamento es el del lugar que el video **escribe** (barrio o ciudad de la etiqueta o de la
   captura, `neighborhoodFromText`, que se abstiene ante «Centro» o nombres de dos departamentos); si
   no escribe ninguno, el del canal. Sin eso la casa de Parque del Plata que mostró @nickhunds se
   buscaba en Montevideo y no aparecía nunca (`listingDepartment` en `match.ts`).
   **Solos no identifican nada** (medido: $ 21.000 y 1 dormitorio son 575 propiedades), así que
   puntúan gastos comunes iguales (+3), barrio igual (+2) y palabras del aviso en la dirección/título
   (+1 c/u, hasta 3), y sin 2 puntos no hay candidato. Unos GC distintos (>15 %) descartan. Pasan los
   6 mejores con foto.
4. **Dos comparaciones de fotos.** Haiku mira cuadros del video contra 4 fotos del candidato y
   descarta los «distinto». Todo «mismo» o «no_se» pasa a **Claude Sonnet 5.5**, que tiene que
   nombrar al menos dos detalles distintivos, cada uno ubicado en un cuadro y en una foto, y ningún
   conflicto (`confirmed()` en `schema.ts`). **Sólo esa confirmación vincula.**

## Por qué dos pasadas (medido 2026-12-01)

Con Haiku solo, la primera prueba sobre los 9 videos del canal vinculó 4 departamentos; mirados a
ojo, 2 eran falsos: «Uruguay y Ejido» (mesada de granito rojo, botellero, muebles oscuros) contra un
departamento vacío de pinotea en Avenida Uruguay 1838 («el mismo piso de madera y la misma puerta»,
justo lo genérico que su prompt prohíbe), y un monoambiente de Plaza Cagancha contra otro del mismo
precio y GC. Sonnet 5.5 y Opus 5.5 rechazaron los dos con conflictos concretos y confirmaron el bueno
(Jacinto Vera: techo de chapa con vigas, zócalo de azulejos naranjas con rombos, poste blanco) con
seis detalles. Sonnet cuesta la mitad: es el confirmador (`RENTAL_REACTIONS_CONFIRM_MODEL`).

Con las dos pasadas, la misma prueba (9 videos, 30 avisos mostrados, US$ 0,50 en total: ~US$ 0,06 por
video) vinculó **2 departamentos en 5 fichas**: el de Jacinto Vera (publicado varias veces, 3 fichas) y
un monoambiente amueblado del Centro (2 fichas; mesa tulipán, sillas de alambre, divisores de vidrio
cuadriculados), y ninguno de los dos falsos. El resto de los avisos de los videos no está en el
directorio (videos de inmobiliarias que nunca llegaron a un portal, avisos de hace meses) o no tiene
señal propia para buscarlo: es precisión sobre recall, a propósito.

Dos trampas más de la lectura, medidas en la misma prueba y corregidas en `match.ts`:
- La etiqueta a veces lleva el TOTAL y el modelo lo toma como alquiler («$30.500 + $5.500 GC ·
  $36.000» → 36.000): si la etiqueta escribe el alquiler sin GC, se busca también ése.
- «ALQUILER U$12.900» por un monoambiente: ningún alquiler de Montevideo pasa de US$ 4.000, ese número
  son pesos.

Y una del cruce: «uruguay» no suma (Mercado Libre la pega a cada dirección).

## Lo que NO hace

- No publica lo que el canal opina de un aviso, ni el texto que se leyó en pantalla, ni los
  candidatos descartados, ni las razones del modelo: la API devuelve canal, video, fecha y segundo.
- No lee Instagram (sólo lo enlaza) ni transcribe el audio.
- No vuelve a mirar un video leído. Uno que falló (no se pudo bajar, el modelo no contestó) espera
  1/3/14 días; a la cuarta falla se deja.
- No carga nada de TikTok en la página hasta que la persona toca «Ver el video» (reproductor oficial
  `tiktok.com/player/v1/<id>`; la página de privacidad lo dice).

## Operación

- Tope: `RENTAL_REACTIONS_MONTHLY_USD` (3 por defecto), sumado de `spend.<AAAA-MM>` de la colección;
  la corrida no empieza un video si no quedan US$ 0,30. `RENTAL_REACTIONS_MAX_VIDEOS` (4 por corrida).
- `RENTAL_REACTIONS_ENABLED=0` lo apaga. Necesita `APP_MONGO_URI`, Claude y ffmpeg
  (`FFMPEG_PATH`/`FFPROBE_PATH` si no están en el PATH).
- `--dry-run` lista qué videos tocan; `--probe=N` procesa N de punta a punta y no escribe nada;
  `--channel=<id>` limita la corrida a un canal (así se prueba uno nuevo antes de publicarlo: el
  1/12/2026 `--channel=nickhunds --probe=4` leyó 4 avisos y vinculó 1, verificado a ojo, US$ 0,03).
  `scripts/oneoff/probe_rental_reactions_read.ts` (sólo la lectura de un `.mp4`) y
  `scripts/oneoff/probe_rental_reactions_confirm.ts` (la confirmación de un par) sirven para medir
  cambios de prompt sin la base.
- Volver a mirar un video (otro prompt, otro modelo): borrar su documento; la próxima corrida lo lee
  si el embed todavía lo muestra.
- Agregar un canal: una entrada en `channels.ts` con `captionMatch` que elija SÓLO el segmento de
  alquileres. `tests/rentalreactions/embed.test.ts` valida el registro.
