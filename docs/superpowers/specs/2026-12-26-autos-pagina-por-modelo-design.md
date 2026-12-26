# Una página por modelo de auto, para quien busca «ford focus usado»

Pedido del dueño (26/12/2026): páginas por modelo con cantidad, precios y el más barato, unidas al
directorio y pensadas para aparecer en Google.

## Lo que se midió antes

- La familia ya existe: `/autos-usados-uruguay/precios/<marca>-<modelo>`. En 28 días (al 23/12) tuvo
  148 páginas con impresiones, 10.380 impresiones, posición media 7,6 y 140 clics (1,3 %).
- Las consultas que la traen son «suzuki swift usados uruguay», «fiat mobi usado», «renault duster
  usada»: gente que quiere ver autos. La página abría con una tabla de medianas por año y dejaba los
  avisos al final, 48 seguidos, sin decir cuál es el más barato.
- El título con la mediana de un año («Toyota Hilux 2018 usado: US$ 32.990», 1/11/2026) salió
  «empeoró» en el libro de cambios.
- Hay 927 modelos con avisos y se indexaban los 137 con 30 o más. Con 10, el piso de las páginas de
  búsqueda, son 263 (Ford Focus tiene 24).
- `/autos-usados-uruguay/precios` contestaba 404 y el directorio enlazaba sólo 40 modelos.
- DataForSEO, Uruguay, por mes: ford focus 1.000, ford focus titanium 140, suzuki celerio usado 320,
  suzuki alto usado 320, volkswagen up usado 260.

## Caminos posibles

1. **Rehacer la página que ya existe (elegido).** Conserva la dirección, las impresiones y los
   enlaces. Una sola página por modelo.
2. Familia nueva `/autos-usados-uruguay/modelo/<modelo>`: competiría con la anterior por las mismas
   consultas.
3. El directorio con el filtro puesto, como `/autos-usados-uruguay/en-<departamento>`: buenos filtros,
   pero sin versiones, patente ni precio por año, que es lo que ningún portal tiene.

## Qué cambia

- **Arriba de la página**: H1 «Ford Focus usados en venta», cuántos hay y desde cuánto, cuatro cifras
  (en venta, el más barato, precio del medio, años) y el botón a la lista con ese modelo puesto.
- **Para empezar a mirar**: el más barato, el de menos kilómetros y el más nuevo, sin deuda, choque ni
  moneda deducida, y sin un precio que los de su edad desmientan (menos del 60 % de su mediana).
- **Avisos**: 12, en el orden del directorio, y «Ver los N».
- **Versiones**: Titanium, SE… con cantidad, desde cuánto y años; cada una abre el directorio filtrado.
- **Lo que ya había** (precio por año y versión, patente, evolución, guía, retiros, repuestos) sigue
  debajo.
- **Preguntas** contestadas con esas cifras, **otros de la marca** y **parecidos por precio y tipo**.
- Se indexa con 10 avisos o más, en la página y en el sitemap, con la misma constante.
- **Índice nuevo `/autos-usados-uruguay/precios`**: todos esos modelos por marca, con cantidad y desde
  cuánto, y un buscador.

## Reglas

- «Desde» y «el más barato» nunca salen de un aviso con deuda, choque, papeles o moneda deducida.
- El resumen de cada modelo (`offer`: desde, mediana, versiones y los tres avisos elegidos) lo calcula
  `currency-autos` cada hora y viaja en `carmarketsnapshots`, la foto que la página ya leía. El pedido no
  calcula nada; el índice proyecta esas mismas fotos.
- Sin el resumen nuevo (primera hora tras el deploy) el índice muestra cantidades sin precio.
- Fuera de alcance: página por marca y página por versión (10 a 140 búsquedas por mes y pocos avisos).
