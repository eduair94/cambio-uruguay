# Videos de TikTok en /videos-de-economia-uruguay

> La lista grande, con más de cien cuentas y todos los temas, es otra página: `TIKTOK_URUGUAY.md`. La página
> de cada video: `VIDEO_PAGINAS.md`.

Desde el 9/12/2026 el job `currency-videos` (`sync_videos.ts`) lee además un catálogo de
cuentas uruguayas de TikTok (`classes/videos/tiktokChannels.ts`) y publica sus clips en una sección
propia del hub y de cada página por tema. Comparte con YouTube la pausa de madrugada de 01:00 a
05:00 de Montevideo. El resto del día se actualiza cada hora.

## Cómo se lee

- **La inserción del creador** (`https://www.tiktok.com/embed/@<cuenta>`, HTTP plano, sin clave):
  el mismo lector que usan el directorio de alquileres y `currency-rental-reactions`, ahora en
  `classes/tiktok/creator.ts` (antes `classes/rentalreactions/embed.ts`, que lo reexporta). Trae los
  ~10 últimos videos de la cuenta con la leyenda entera, la portada firmada y las reproducciones; la
  fecha sale del id.
- **Lista aparte** (`tiktok`, `tiktokChannels` en el documento `videossnapshots`): las guardas de
  YouTube (corrida vacía o flaca), el feed de tuits `/feeds/videos.xml` y todo lector viejo siguen
  viendo exactamente lo mismo. Si ninguna cuenta contesta se conserva la lista anterior; si falla
  cualquier otra cosa del lado TikTok, también. Nunca le cuesta a YouTube su escritura.
- **Ventana de 60 días** (`TIKTOK_MAX_AGE_DAYS`, espejada en `app/utils/videoTopics.ts` con test de
  paridad), tope de 6 por cuenta y 60 en total.
- **Portadas**: las de TikTok vencen en horas, así que cada una se copia UNA vez al bucket de fotos
  (`tt/<id>/<sha1>.jpg`, `fotos.cambio-uruguay.com`, el mismo de `currency-fb-photos`) y después se
  reutiliza del documento anterior. Sólo se descargan URLs de `*.tiktokcdn*.com`. Sin
  `FB_PHOTOS_B2_*` las tarjetas salen sin portada (una placa con el nombre del canal). Nada poda
  `tt/`: son ~50 KB por clip publicado, y la poda de Facebook sólo borra sus propios nombres.

## La página del sitio que explica lo mismo

Cada clip busca en el índice RAG propio (`ragchunks`, sólo la mitad léxica: cero embeddings) la
página que lo explica entero (`classes/videos/related.ts`). El recuperador encuentra; decide la
superposición de palabras, con dos medidas y precisión sobre recall:

- `coverageOf` (de la cola de demanda) para títulos cortos;
- `pathCoverage`, la inversa: qué parte de la DIRECCIÓN de la página nombra el título, ≥ 0,5. Hacía
  falta porque un título de TikTok es una oración: «Cambiaron las tarifas de los peajes en Uruguay»
  da 1/3 en `coverageOf` contra `/peajes-uruguay`, que es exactamente la página.

Sólo compiten los tres primeros resultados enlazables (`linkablePage` del bot de Reddit: fuera el
blog, las noticias, la portada y esta misma página). Medido el 9/12/2026 sobre las 11 cuentas
candidatas: 7 de 25 clips publicados con página, ningún falso (Itaú en Disa →
`/descuentos-con-tarjeta-uruguay/itau`, salario vacacional → `/salario-vacacional-uruguay`, sala VIP
→ `/sala-vip-aeropuerto-uruguay`, peajes, asignación familiar, telepeaje → tarjetas de crédito).

El cruce se recuerda por id de video en `tiktokRelated` (también los rechazados, para que una hora
sin videos nuevos no cargue el índice) y se repite a los 7 días: el título de la página trae sus
cifras («Peajes: auto $ 167 con TAG»). La API no sirve esa memoria.

**Una cuenta generalista** (`needsFilter: true`) publica un clip sólo si el clasificador de temas
lo reclama **o si el sitio tiene la página**: un clip de patentes no tiene tema en la tabla, pero si
el sitio lo explica, es del sitio por definición.

## Cuentas leídas y descartadas (9/12/2026)

Verificadas con la inserción; seguidores y fechas de ese día.

- **Dentro**: @somosuruguay_, @tarjetasenuruguay, @finanzasgaston, @gestionline_oficial (publica
  también promociones de comercios: filtro), @s.o.s.laboraluruguay, @telenocheuy, @observadoruy,
  @radiocarve.
- **Ruido medido**: @mateoexperience (datos curiosos: «banda tropical» caía en inversiones y
  «triple frontera» en aduana), @camilamoizo y @caloyasociados (leyendas de sólo hashtags: cero
  clips con tema).
- **Inactivas > 60 días**: @hablemosdefinanzasuy (buenas explicaciones de UI/LRM, última 12/2025),
  @economiacondeby (5/2026), @neuronafinancierauy (2/2026), @asesoreslaboralesuy (9/2026),
  @midesuy (dos videos).
- **Prometen rentabilidad o venden cursos**: @financieramente.yt, @dolawygascue, @maurientiktok,
  @finanzasconmechi, @cursitio.
- **Marcas**: @itau.uruguay, @prexuruguay, @republica_afap y @afapitau (consejos de ahorro, pero son
  la publicidad de su AFAP), @alexis_martinovic (afiliado de Temu en cada video).
- **Embudos a su propio sitio**: @trabajo_en_casa_uy, @r.m_talent.
- **Generalistas de bajo rendimiento**: @elpaisuy, @ladiaria, @montevideo.portal, @sarandi690
  (casi todo política, fútbol y clima; candidatas si el filtro mejora).
- **No existen o no son de acá**: ningún organismo tiene cuenta activa (BPS, DGI, BCU, IM, MEF, UTE,
  OSE, ANCAP, Antel); @subrayadooficial es mexicana, @defensadelconsumidor boliviana,
  @bancorepublica colombiana.

## Agregar una cuenta

`node` con la inserción (`curl -s -A "Mozilla/5.0" https://www.tiktok.com/embed/@<cuenta>`; el
estado está en `__FRONTITY_CONNECT_STATE__`), leer las leyendas de los últimos videos, y recién ahí
escribir la fila con `needsFilter: true` salvo que TODA la cuenta sea de plata.
