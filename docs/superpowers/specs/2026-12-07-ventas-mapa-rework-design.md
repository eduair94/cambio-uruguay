# Mapa de viviendas en venta, popup de cobertura y alquileres económicos — diseño

Fecha: 2026-12-07. Pedidos del dueño, los cinco en una misma conversación:

1. Rehacer el mapa de `/venta-viviendas-uruguay`: lo más completo posible, con filtros desde el
   mapa, a la altura de las páginas populares que hacen lo mismo.
2. «Alquileres económicos» sale vacío.
3. El círculo del contador sobre el corazón queda cortado en las tarjetas del modo repaso.
4. «Fuentes y cobertura» hace parpadear la pantalla y no muestra nada: que sea un popup.
5. Ese popup tiene que ser reutilizable y estar en todas las páginas de avisos.

## Enfoques considerados para el mapa

- **A. Retocar el que había** (más puntos, precio en el punto). Barato, pero deja el aviso elegido
  debajo del mapa y los filtros fuera: a pantalla completa no se puede hacer nada.
- **B. Copiar el mapa de alquileres tal cual.** Ya resuelve la barra, el panel dentro del marco y
  Atrás/Esc. Pero copiar es justo lo que el repo prohíbe, y ventas tiene 10 veces más avisos
  ubicados que puntos: hace falta buscar por zona.
- **C. Extraer lo común y sumar lo que falta (elegido).** La barra pasa a
  `components/directory/MapBar.vue` (alquileres la usa), el marco del panel a
  `components/map/DetailPanel.vue`, y `LocationsMap` gana una columna (`aside`) y el resaltado
  cruzado. Ventas agrega «Buscar en esta zona» y la lista al costado.

## Decisiones

- «Buscar en esta zona» es un botón, no una búsqueda automática al arrastrar: un pedido por
  intención, y nadie pierde lo que estaba mirando por mover el mapa.
- La zona pedida no va a la URL: es de esta visita al mapa, no un filtro que se comparte.
- La lista al costado sólo a pantalla completa y desde 1.100 px: embebido, el mapa ya tiene la
  lista de la página a un toque.
- Puntos livianos (3.000) y tarjetas a pedido: el mapa no baja fotos ni títulos que nadie mira.
- El panel de alquileres no se migra en esta entrega (queda anotado en `docs/app/PROPERTY_SALES.md`).

## Los otros cuatro

- **Vacío**: causa medida (rearmado de 12 s cada 60 s + `await` que no dibuja). Caché que sirve lo
  anterior mientras rearma, y esqueleto mientras llega. Ver `docs/app/RENTALS.md`.
- **Círculo cortado**: la insignia flotaba fuera del botón redondo, que recorta lo que se sale de
  su círculo (a 390 px quedaba en y = 0, contra el borde del diálogo). Ahora va apoyada en la
  esquina del corazón y el botón no la recorta.
- **Popup**: `DirectoryCoverageLink` + `DirectoryCoverageDialog`, con un trinquete de adopción
  (`app/tests/unit/coveragePopup.test.ts`).

## Verificación

Tests unitarios de la regla de búsqueda por zona, del pedido de tarjetas y de la API del mapa;
e2e de ventas con capturas a 390 y 1.440 px (panel, pantalla completa, lista, filtros, popup);
medición en producción a 390 y 1.440 px, claro y oscuro.
