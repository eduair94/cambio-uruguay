# La descripción original en todas las fichas

**Pedido del dueño (1/1/2027):** «Incluir tal cual la descripción en las fichas de los productos, casas, vivienda.
Integrar bien usando skills de UX/UI para que quede perfecto.»

**Objetivo.** Quien abre una ficha o una vista rápida lee lo que escribió el vendedor, sin salir del sitio.

**No es.** Un resumen, una traducción ni una corrección del texto. Tampoco una vía para publicar teléfonos.

## Opciones

1. **Una colección de textos, pedida por aviso (elegida).** El catálogo no crece y la lista sigue liviana. Cuesta una
   lectura más por ficha y un pedido al abrir la vista rápida.
2. El texto en cada catálogo. Los catálogos se leen enteros para filtrar y se reescriben cada hora: 20.000 autos
   con su texto multiplican ese trabajo.
3. Leer la ficha del portal cuando alguien la abre. Un visitante esperaría a otro sitio, que además bloquea.

## Decisiones

- Se sacan sólo los contactos. La página lo dice en la línea de la fuente.
- En la ficha de autos es la primera sección después de la portada. En motos y computadoras va debajo de las fotos en
  escritorio y después de los datos en el teléfono.
- Un solo componente, `ListingDescription`, reemplaza al de viviendas y al bloque propio de la vista rápida.
- Se prende el texto de los alquileres de Mercado Libre, apagado por un experimento que cerró el 6/12/2026.

El detalle vive en [docs/app/DESCRIPCIONES.md](../../app/DESCRIPCIONES.md).
