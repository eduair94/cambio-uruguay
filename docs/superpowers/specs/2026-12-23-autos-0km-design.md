# Autos 0 km y la diferencia contra un usado

Fecha: 2026-12-23. Estado: aprobado (orden permanente del dueño: especificaciones y planes se
aprueban solos) e implementado en el mismo PR.

## Pedido

«Agregar listado de autos 0 km (poder agregarlos al listado normal con una opción). Para los autos
usados agregar visible el dato de que tanta diferencia hay sobre un 0 km. Hacerlo amigable e intuitivo
para el usuario.»

## Qué se ve

- `/autos-0km-uruguay`: el buscador de siempre con los autos nuevos, sin los filtros que sólo dicen
  algo de un usado, y una tabla por modelo: 0 km desde, usado de pocos años y diferencia.
- En el directorio de usados, un selector de tres botones sobre la lista: Usados, 0 km, Los dos.
- En cada usado, bajo el precio: «24 % menos que 0 km (desde US$ 19.490)». En la vista rápida y en la
  ficha, los dos precios con dos barras a la misma escala y una frase.

## Enfoques considerados

1. **Sumar los 0 km a `carcatalog` con una marca.** Lo más corto, pero cada lectura de usados
   (cohortes, oportunidades, informe, series, velocidad de venta, API pública) tendría que excluirlos, y
   una que se olvide falla en silencio.
2. **Colección aparte y una sola consulta que junta las dos.** Elegido: lo de hoy no cambia y hay un
   único lugar que mezcla.
3. **Sólo una tabla de precios 0 km, sin avisos.** No cumple el pedido de listado.

## Decisiones

- Fuente: Mercado Libre, incluidas las tiendas oficiales de las marcas. Las listas de precios de cada
  importador quedan afuera: cada una es un sitio distinto.
- El precio 0 km de referencia es de la misma versión si hay dos vendedores; si no, el más barato del
  modelo, con respaldo. Las reglas están en `docs/app/AUTOS.md`, «Autos 0 km».
- `?estado=0km` en el directorio de usados redirige a la página propia: una dirección por búsqueda.
- La página se indexa sólo sin filtros y con avisos publicados.

## Fuera de alcance

Ficha propia, alertas, comparador y costo de tenerlo para un 0 km.
