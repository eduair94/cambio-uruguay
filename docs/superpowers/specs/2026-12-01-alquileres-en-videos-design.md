# Alquileres en videos: canales que comentan avisos, vinculados a las fichas

Fecha: 2026-12-01. Pedido del dueño: «agregar y vincular canales de Instagram/TikTok a páginas
relevantes», con el ejemplo de Camilanesas (TikTok @bigchoripanesa), que cada semana reacciona a
alquileres reales de Montevideo: «estaría bueno contrastar con nuestra base y ubicarlos, de estar
presentes, para mostrar el video».

## Intención

- La ficha de un aviso que salió en un video lo dice y deja ver el video.
- El hub `/alquileres-uruguay` presenta al canal (TikTok + Instagram) y sus últimos videos, con los
  avisos de cada uno que el directorio tiene.
- Extensible a otros canales con unas líneas en un registro.

No-objetivos: publicar opiniones del canal sobre un aviso, leer Instagram (sólo se enlaza),
transcribir el audio, vincular por intuición. Anti-objetivo: atribuirle a un aviso un video que no
lo muestra.

## Lo medido antes de diseñar (2026-12-01)

- La inserción del creador de TikTok (`/embed/@<cuenta>`, la que ya lee la fuente TikTok del
  directorio) trae los ~10 últimos videos con `playAddr`; el archivo se baja con un GET plano
  (5-6 MB, 540p). Las leyendas NO nombran los avisos.
- Los videos muestran videos de inmobiliarias y capturas de portales, y el canal superpone una
  etiqueta propia («CENTRO / 1 DORM · $21.000 + $1.800 GC»). Claude Haiku 5.5 sobre 13 hojas de
  cuadros leyó los 2 avisos de la Parte 1 con etiqueta y texto exactos por US$ 0,006.
- En la base: precio redondo + dormitorios = 575 avisos; + gastos comunes = 14; + «Uruguay y Ejido»
  = 1-2. El ffmpeg del VPS está en `/usr/local/bin`.

## Enfoques considerados

1. **Curaduría a mano** (una persona carga video → aviso). Preciso, pero el segmento es semanal y
   nadie lo haría; descartado.
2. **Huella de fotos** (dHash de cuadros contra fotos del aviso). Los cuadros son capturas
   recortadas, con texto y la cara del canal encima: la huella no coincide. Descartado.
3. **Leer el video con un modelo + filtro estructurado + comparación visual** (elegido): el modelo
   lee etiquetas y texto, la base filtra por campos con índice, y una segunda pregunta compara
   cuadros contra fotos de cada candidato. Sólo un «mismo» vincula.

## Diseño

Ver `docs/app/RENTAL_REACTIONS.md` (operación, reglas, cifras) y `classes/rentalreactions/`.
Decisiones del constructor, sin consulta (orden permanente de auto-aprobar):

- Job diario `currency-rental-reactions` a las 22:27 UTC; un video leído no se vuelve a mirar.
- Sólo pesos (el directorio compara por `priceUyu` exacto); dólares quedan sin candidato.
- Bloques pedidos por el navegador (como `/api/rentals/fotos`) para no tocar el HTML de páginas
  dentro de ventanas de medición; sin fila en `docs/seo/experiments.json` porque no cambia lo que
  lee Google.
- Reproductor oficial de TikTok (`/player/v1/<id>`) sólo al tocar «Ver el video»; la página de
  privacidad lo menciona.
