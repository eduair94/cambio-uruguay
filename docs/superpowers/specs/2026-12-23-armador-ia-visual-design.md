# Armador de PC: torre en 3D, asistente en burbuja y piezas traídas de EE.UU.

Pedido del dueño (23/12/2026): que la IA conectada al buscador esté en la vista del armado, en una
burbuja, y elija las piezas según el presupuesto y lo que le digan; que el armado se vea, con cada
componente en su lugar de la torre; y que se tenga en cuenta lo que cuesta afuera (eBay, Amazon) y el
límite de la aduana: hasta US$ 200 por envío desde EE.UU., al día. Aprobado por orden vigente.

## Qué se construye

1. **La torre** (`PcTower`): una escena de three.js, cargada sólo en el navegador y sólo cuando entra en
   pantalla. Gabinete abierto con la mother, el procesador, el cooler, la memoria, la placa, el disco y
   la fuente donde van. Lo que falta se ve como un hueco; lo elegido entra con una animación corta.
   Cada pieza tiene un botón HTML encima (se usa con teclado y lector de pantalla) que la señala y
   permite cambiarla. Sin WebGL no se dibuja nada: las tarjetas de siempre dicen lo mismo. Se dibuja
   sólo cuando algo cambia, y no anima si el sistema pide menos movimiento.
2. **La burbuja** (`AssistantBubble` + `AssistantChat` con `workspace`): el mismo chat de
   `/asistente-ia` (mismo ingreso, mismas conversaciones, mismos límites), con herramientas de la
   página: ver el armado, rearmarlo por uso y presupuesto, buscar piezas que entren, elegir, sacar,
   marcar como propia y traer de EE.UU. Corren en el navegador y escriben la dirección, que ya ES el
   armado: «Atrás» deshace lo que hizo la IA y se comparte igual. El modelo sólo puede elegir ofertas
   que existen, y cada cambio vuelve con lo que no entra.
3. **Traer de EE.UU.** (`utils/pcImport.ts`, job `currency-computadoras-eeuu`): el precio de cada
   procesador, placa, memoria y disco en Amazon y eBay, y el mejor envío de hasta US$ 200 de factura.
   El régimen sale de `resolveRegime` con las cifras vivas de `/api/aduana`; el flete, del courier más
   barato de `courierShipping.ts`; el impuesto de Florida, del mismo dato que usa celulares.

## De dónde sale el precio de afuera

- eBay prohíbe los robots en su `robots.txt`, y Amazon también: no se los lee. DataForSEO (el proveedor
  pago que ya usa `currency-search-demand`) entrega los resultados de Amazon y los de Google Shopping,
  donde están los vendedores de eBay. Medido el 23/12: Amazon identifica bien; Google Shopping devuelve
  40 de 40 avisos de eBay para un procesador y mucho ruido para algunas placas, y el ruido lo descarta
  el mismo lector que identifica las piezas de acá.
- Cola estándar en dos tiempos: una corrida pide y la siguiente recoge, con los pedidos guardados en la
  base (nada pago se pierde). Los modelos que usa la grilla se releen cada 4 días y el resto cada 8;
  tope mensual en el código. Un precio de más de 12 días no se muestra.

## Alternativas descartadas

- SVG o una ilustración de OpenAI para la torre: no muestran la pieza elegida ni permiten girarla.
- Un chat nuevo para el armador: duplicaría 1.400 líneas de ingreso, límites y guardado.
- Que la IA arme sola desde el modelo de lenguaje: inventaría piezas y precios. Elige la grilla del job.
- La API oficial de eBay: pide una cuenta de desarrollador del dueño. Queda como mejora.

## Fuera de alcance

Comprar por el lector, seguir envíos, mothers/fuentes/gabinetes de afuera (pesan más de lo que ahorran).
