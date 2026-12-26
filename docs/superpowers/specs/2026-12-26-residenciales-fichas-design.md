# Residenciales: página por casa, fotos, opiniones, sitio web y mapa

Pedido del dueño, 26/12/2026: imágenes, reseñas, relevar el sitio web de cada uno, una página por
residencial y un modo mapa tan completo como el de alquileres y ventas. Sigue a
`2026-12-25-residenciales-design.md`.

## Para qué

Quien busca un residencial compara tres o cuatro y llama. La lista le decía si están habilitados; le
faltaba verlos, saber dónde quedan y qué ofrecen, y leer a otros. No es una recomendación ni un puntaje
nuestro.

## Alternativas

1. **Copiar todo de Google Maps y guardarlo.** Fotos y opiniones para 367 casas, pero las condiciones de
   Places no dejan guardarlas y las fotos de visitantes muestran residentes.
2. **Sólo enlazar a Google Maps.** Legal y barato; no contesta nada en la página.
3. **Elegida: guardar lo que se puede (punto, puntaje con su fecha) y pedir en vivo lo demás cuando alguien
   lo toca; fotos y servicios del sitio web propio, enlazados y citados.** Menos fotos (64 casas), todas
   miradas.

## Decisiones

- Las fotos salen de una lista revisada a mano. Las nuevas esperan revisión.
- Los servicios llevan la frase del sitio: nadie los comprobó y se nota.
- El puntaje de Google se nombra como de Google, no entra al JSON-LD y el orden por puntaje se corrige por
  cantidad de opiniones.
- Una ficha se indexa si dice algo más que la planilla del ministerio (365 de 757).
- El mapa carga todos los puntos de la búsqueda: son cientos, y así no hace falta «Buscar en esta zona».
- Lo común de los mapas sale del de ventas: `useMapSelection`, `MapFrame`, `MapResultsRail`, `useHere`.

## Qué no entra

Precio por casa (casi ninguno lo publica), opiniones propias del sitio, contacto en nombre del lector, y
otros idiomas para las fichas.
