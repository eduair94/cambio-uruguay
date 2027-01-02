# Una página por video, el resumen de la semana y los videos de TikTok de Uruguay

Fecha: 1/1/2027. Pedido del dueño. Aprobado por la orden permanente de auto-aprobación.

## Qué pidió

1. Una página por video, con una dirección pensada para las búsquedas y un resumen de lo que el video presenta.
2. Un resumen semanal de los videos, publicado.
3. Videos de TikTok vinculados a Uruguay, sumados solos y cada tanto, en una sección propia. «8 cuentas es poco,
   deberían ser muchas más.»

## Qué había

- `currency-videos` publica cada hora un documento con 135 videos de 45 canales de YouTube (ventana de 120 días) y 23
  clips de 8 cuentas de TikTok. Un video que sale de la ventana desaparece del sitio. Ninguno tiene página.
- La tarjeta lleva a YouTube. El sitio muestra el título y 134 caracteres de descripción (mediana).

## Lo medido el 1/1/2027

- Los subtítulos automáticos de YouTube se leen sin clave desde una casa (13 de 13 videos, 0,3 s cada uno). Desde el
  VPS, YouTube pide iniciar sesión (3 de 3). Por eso el lector corre en la OMEN 15, al lado del de TikTok.
- La búsqueda de la API propia de TikTok devuelve pocos videos por consulta (id y autor). Sirve para descubrir
  cuentas, no para listar videos. La inserción del creador trae los ~10 últimos de cada una.
- De 324 usuarios probados existen 144 y 75 publicaron en los últimos 60 días.

## Enfoques

- **Páginas calculadas al pedirlas desde el documento de siempre**: simple, pero la página muere con la ventana de 120
  días y no hay qué resumir. Descartado.
- **Publicar la transcripción**: mucho texto y ninguno nuestro. Es la obra del autor, y Google la trata como contenido
  copiado. Descartado.
- **Un documento permanente por video, creado cuando su resumen está hecho** (elegido): la dirección no cambia, la
  página existe sólo si tiene algo propio que decir, y la tarjeta sigue yendo a YouTube mientras tanto.

## Diseño

- **Textos** (`videotranscripts`, privada, se borra a los 120 días): lo que se dice en cada video, con marcas
  `[m:ss]`. Los lee la OMEN 15 cada hora: pregunta al sitio qué falta (`GET /api/video-texts/pending`) y lo devuelve
  (`POST /api/video-texts/ingest`), con el token derivado que ya usa. Una transcripción nunca va a una página.
- **Páginas** (`videopages`): `/videos/<dirección>`. Claude (el plan del dueño, sin clave de API) lee el texto y
  propone título, frase de búsqueda, respuesta corta, puntos con su minuto y cifras. El código decide: cada número y
  cada nombre tienen que estar en el video, el minuto tiene que existir y ningún tramo de 12 palabras puede ser copia.
  Lo que no pasa se saca; sin tres puntos no hay página.
- **Índice**: entran a Google las de canales uruguayos con tres puntos o más. Las de canales de afuera van `noindex`.
- **Semana** (`videoweeklies`): `/videos/semana/<dirección>`, de lunes a domingo, armada los lunes con los resúmenes de
  los videos uruguayos de esa semana (cinco o más). Cada tema cita los videos de los que sale.
- **TikTok** (`tiktokaccounts`, `tiktokclips`): `/videos-de-tiktok-uruguay`. Las cuentas salen de una lista inicial leída
  a mano, de búsquedas diarias por la API propia y de las menciones en los clips ya aceptados. Claude juzga cada clip:
  que sea de Uruguay y que sirva. Quedan afuera política partidaria, policiales, deportes, vida privada, publicidad y
  promesas de ganancia. Una cuenta con 8 clips juzgados y menos del 10 % aceptado deja de leerse por 60 días.
- **La sección de TikTok de `/videos-de-economia-uruguay` no cambia**: sigue siendo la del bolsillo.

## Lo que no hace

- No descarga ni vuelve a publicar videos: el reproductor es el de cada plataforma.
- No afirma que lo que dice el video sea cierto: la página dice que es un resumen de lo que el video presenta, hecho
  con IA, y enlaza la página del sitio que trata el tema.
