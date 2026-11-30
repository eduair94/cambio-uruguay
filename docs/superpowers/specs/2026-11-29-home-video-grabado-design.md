# Video de la portada: el grabado de las casas de cambio

Fecha: 2026-11-29. Tamaño: cambio chico.

## Por qué

La sección «No pagues de más al cambiar» de la portada mostraba `promo-cambio.mp4`, un clip de
Gemini de 10 s: un hombre fotorrealista en un mostrador, un celular con una pantalla inventada que
no es el sitio, la marca de agua de Gemini en una esquina y, al final, la bandera argentina con
«Cambio Uruguay» encima. Desde #433 el único ornamento del sitio es un grabado de viñeta de billete
(`DESIGN.md`, «Engravings»); el clip era lo único de la portada que se leía como relleno de IA.

Meta del dueño: que nada de la portada se lea como contenido generado de baja calidad. Todo tiene
que verse trabajado.

## Anti-metas

- Nada fotorrealista, ningún texto, cifra, logo ni bandera generados por un modelo.
- Ningún defecto típico de video generado: figuras que se funden, objetos que aparecen o
  desaparecen, detalles que se disuelven en niebla. Un clip con uno de esos defectos no se publica.

## Enfoques considerados

1. **Animar un grabado con un modelo de imagen a video de Venice (elegido).** El primer cuadro es un
   grabado nuevo en 16:9, en el mismo estilo que los de `public/img/grabados/`, hecho con OpenAI
   (`gpt-image-2.6-sunburst`); Veo 3.1 lo anima. Es el único enfoque que mantiene el lenguaje del
   sitio y le da al video algo que contar.
2. Animar los grabados existentes con código (Motion). Más liviano, pero los grabados son chicos y
   de otra proporción, y un paneo sobre una imagen fija no reemplaza a un video.
3. Pedir la escena desde cero (texto a video). Sin un primer cuadro el modelo inventa el estilo; es
   el camino que produjo el clip actual.

## Cómo se hizo (medido, 29/11/2026)

- Primer cuadro: calle de la Ciudad Vieja con cinco casas de cambio, una balanza en cada vidriera,
  el puerto al fondo. Tinta azul marino sobre papel, sin texto ni cifras.
- Modelos probados por Venice (US$ 13,31 de un tope de 20): Kling O3 Pro dejaba el rayado blando,
  con aspecto de pintura; Veo 3.1 (`veo3.1-full-image-to-video`, 8 s, 1080p, sin audio) mantiene el
  rayado nítido de cuadro a cuadro. Con la cámara en movimiento Veo inventaba lo que descubría
  (un faro y una señora repetidos, grúas que se borraban, balanzas que se volvían niebla): la
  toma final es de **cámara fija**.
- Toma elegida: la pareja se separa y el último cuadro deja a tres personas, cada una frente a una
  casa de cambio distinta, comparando. Se recorta a 6,25 s porque en el último segundo y medio la
  cara de una figura se borronea.

## Diseño

- Archivos: `public/videos/grabado-casas-de-cambio.mp4` (1280×720, H.264 CRF 30, ~2,6 MB, sin
  audio, `faststart`) y `public/videos/grabado-casas-de-cambio.webp` (el primer cuadro, póster).
  Nombre nuevo porque los estáticos se cachean un año. Se borran `promo-cambio.mp4/.jpg`.
- `PromoVideo.vue`: se reproduce **una vez** cuando entra en pantalla (≥ 40 %) y se queda en el
  último cuadro, que es un grabado completo; un loop dejaría ver el salto del final al principio.
  Si sale de pantalla a mitad, se pausa y sigue al volver. Con `prefers-reduced-motion` se queda en
  el póster. Sin audio no hay botón de silencio ni evento `promo_unmute`.
- Marco: se va la sombra oscura y el borde de vidrio; el video se presenta como una lámina impresa
  (doble filete de Map Ink, radio de 4 px). En tema oscuro la lámina se imprime en negativo
  (`invert(1) hue-rotate(180deg)`): líneas celestes sobre tinta de noche, el mismo gesto con que
  DESIGN.md invierte los grabados en oscuro. El póster (~200 KB de rayado) se asigna recién cuando
  la sección está a 600 px de la pantalla.
- El título, el subtítulo y los botones de la sección no cambian.

## Para el que construye

La compresión exacta, el radio y el grosor del borde.
