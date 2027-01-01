# Talleres mecánicos y services oficiales: diseño

Pedido del dueño (31/12/2026): «Crear directorio de talleres mecánicos y services oficiales de marcas.
Integrarlo a nuestra app de la mejor manera posible».

## Para qué

Quien tiene un auto busca dos cosas distintas: el taller que su marca reconoce (por la garantía) o uno
cerca y con buenas opiniones. El sitio ya tiene los avisos, los repuestos y el costo de tener cada auto, y
no decía dónde llevarlo.

Demanda medida en Uruguay (DataForSEO, diciembre de 2026, búsquedas por mes): «taller mecánico cerca de mi»
2.900, «talleres mecánicos» 880, «service oficial volkswagen» 210, «fiat» 170, «hyundai» 170,
«chevrolet» 140.

## Caminos considerados

1. **Un solo directorio de Google Maps con una etiqueta «oficial».** Barato, pero Google no dice quién es
   oficial y la mitad de los talleres se llaman así a sí mismos.
2. **Una página a mano por marca, sin los demás talleres.** Contesta la garantía y deja afuera la búsqueda
   más grande.
3. **Los dos, cruzados** (elegido). Los talleres son un rubro más de `/negocios-uruguay`, sin motor nuevo.
   Lo oficial es un registro leído en el sitio de cada marca, con su fuente y su fecha, que el job de
   negocios vuelve a comprobar.

## Decisiones

- «Oficial» es lo que la marca publica. Nunca un puntaje ni una recomendación.
- El registro vive una vez, en el app. El backend lo pide por HTTP.
- Un taller sale con dos lecturas seguidas sin que la marca lo nombre.
- Los teléfonos de estas páginas son los que publica la marca. Los de Google se siguen pidiendo en vivo.
- La garantía se contesta con la ley citada, y lo que no tiene norma se dice.

Cómo quedó: `docs/app/SERVICES_OFICIALES.md`.
