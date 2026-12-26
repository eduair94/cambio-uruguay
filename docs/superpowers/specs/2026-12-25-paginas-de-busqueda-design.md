# Páginas de búsqueda: diseño

**Pedido (25/12/2026):** una página de laptops usadas que sea el directorio de computadoras con su filtro,
y direcciones que puedan aparecer en Google para ésa y para búsquedas de vivienda, elegidas con DataForSEO,
que muestren filtros específicos de los distintos buscadores.

**Problema.** Los directorios tienen los avisos, pero toda URL con filtros es `noindex`. No hay dirección
que Google pueda mostrar para «casas en venta en Pocitos» o «laptops usadas».

**Opciones.**

1. Indexar las URL con filtros: millones de combinaciones casi iguales. Descartada.
2. Páginas nuevas con su propia grilla: duplica cuatro directorios. Descartada.
3. **Elegida:** rutas propias que montan el directorio existente con un filtro puesto, desde una lista
   cerrada. Sólo entra lo que se busca, tiene avisos y no tiene ya una página.

**Decisiones.**

- El filtro de la página es parte de la dirección, no de la query. Agregar filtros no la abandona;
  cambiar el suyo lleva al directorio.
- Contenido propio por página: textos, cantidad de avisos, tabla de precios de su zona y preguntas que esa
  tabla contesta. Nada escrito por un modelo al vuelo.
- `noindex` con menos de 10 avisos, para que una zona que se vacía salga sola.
- Sólo en español, salvo `/laptops-usadas-uruguay`, que va al menú.
- «Residencial» como hogar de ancianos queda afuera: no hay datos.

El detalle, la demanda medida y cómo agregar una están en
[`docs/app/PAGINAS_DE_BUSQUEDA.md`](../../app/PAGINAS_DE_BUSQUEDA.md).

**Cómo se mide.** Cuatro filas en `docs/seo/experiments.json`, una por familia.
