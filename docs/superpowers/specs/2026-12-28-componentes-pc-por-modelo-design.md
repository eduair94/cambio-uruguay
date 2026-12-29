# Componentes de PC por modelo y «¿hay algo mejor por la misma plata?»

Pedido del dueño (28/12/2026): un hub de componentes como el de autos, donde al abrir las placas de video se vea
cuántas hay a la venta de cada modelo, y una forma fácil de saber si por el mismo precio o menos hay otra mejor,
aunque sea de otro modelo o marca.

## Qué se construye

1. **Portada** (`/componentes-pc-uruguay`): las ocho piezas con cuántos avisos tienen, arriba del directorio. Con
   filtros puestos no aparece.
2. **Una pieza** (`/componentes-pc-uruguay/placas-de-video`): el comparador ya contestado con un ejemplo real, y
   abajo los modelos con foto, cuántos hay, nuevos y usados, desde cuánto, y «Hay algo mejor por ese precio». Se
   filtra por marca, estado, zócalo y memoria; el filtro vive en la dirección.
3. **Un modelo** (`…/placas-de-video/rtx-3060`): cuántos, desde cuánto, el comparador fijo en ese modelo, sus
   variantes de memoria, los avisos y los que rinden parecido.
4. **La tarjeta de cada aviso** dice en una línea si por esa plata hay algo mejor.

## Enfoques

- **Comparar contra el precio que le piden a la persona** (elegido). Contesta la pregunta tal como se hace en la
  vida real: «me piden US$ 250 por una 3060 usada». Sin precio, usa el aviso más barato de hoy.
- **Un puntaje de «rendimiento por dólar» por modelo.** Ya existe en `/analisis-computadoras-uruguay` y como orden
  de la lista. No contesta «por esta plata, ¿qué otra?», y empuja a lo más barato.
- **Un gráfico de precio contra rendimiento.** Se entiende si uno sabe leerlo; en un teléfono con 119 modelos, no.

## Reglas

- Sólo avisos de hoy con precio creíble, y sólo se dice «mejor» con una diferencia que no sea error del índice.
- Lo usado nunca se mezcla con lo nuevo: se ofrece aparte y se dice.
- Se muestra qué se pierde con el cambio (memoria, mother, fuente, DLSS).
- «No encontramos nada mejor» es una respuesta válida y se dice.
- El rendimiento es estimación propia: no se habla de cuadros por segundo.

## Fuera de alcance

Alertas por modelo (la del directorio ya acepta `modelo`), historial de precio por modelo y puntajes medidos.
