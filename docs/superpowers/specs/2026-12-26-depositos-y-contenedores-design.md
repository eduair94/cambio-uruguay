# Contenedores, casas contenedor, depósitos y galpones

Pedido del dueño (26/12/2026): «Contemplar alquiler / compra de depósitos. Compra / alquiler de
contenedores. Filtros lo más completos posible. Ver qué busca la gente normalmente para crear
directorios de valor». Aprobado por la orden permanente de autoaprobar diseño y plan.

## Qué busca la gente (Google Uruguay, búsquedas por mes, DataForSEO 26/12/2026)

| Tema | Búsquedas |
|---|---|
| casas contenedores | 3.600 (…uruguay 720; precio 260–320; 1 dormitorio 140; 2 dormitorios 170) |
| contenedores | 1.600; medidas de 40 pies 390, de 20 pies 210; de 20 pies 320; de 40 pies 210; en venta 110–140 |
| contenedor oficina / refrigerado / piscina | 90 / 50 / 140 |
| alquiler de contenedores | 50 |
| galpones en alquiler / en venta | 110 / 50 |
| depósitos en alquiler (…montevideo) | 70 (70); alquiler de depósitos 50 (50); en venta 10 |

Por barrio, ruta o departamento no hay volumen medible: no se abren páginas por zona. En casi todas
Google muestra una respuesta de IA y debajo listas de Mercado Libre, InfoCasas o la web de UNA empresa.
Nadie junta avisos y listas de precios de varias empresas.

## Oferta medida

- Contenedores: decenas de avisos entre Mercado Libre y Marketplace, donde Facebook rotula como pesos
  montos que son dólares. Cuatro empresas publican lista de precios en su web; Multicontainer además
  tiene la API abierta de su tienda.
- Depósitos y galpones: ~1.150 avisos en Mercado Libre, 372 en alquiler en InfoCasas, ~85 en Casasweb.
  La cosecha de alquileres ya los lee y los guarda mezclados como «local».

## Enfoques

1. **Dos productos con dos moldes (elegido).** Contenedores = catálogo de avisos sobre el registro
   inyectable de equipar (como cortadoras y equipos solares). Depósitos = inmuebles, sobre los lectores de
   alquileres y ventas. Más trabajo que uno solo, pero cada uno tiene los filtros que importan.
2. **Un solo directorio «espacios y contenedores».** Un galpón de 800 m² en alquiler y una caja de 20 pies
   en venta no comparten ni precio ni filtros; la página no contestaría ninguna de las dos búsquedas.
3. **Sólo páginas de búsqueda sobre lo que hay** (`/alquileres-uruguay?tipo=local`). Barato, pero lo guardado
   no distingue un galpón de un local a la calle y no cubre la venta ni los contenedores.

Dos entregas: primero contenedores (más demanda y menos piezas), después depósitos y galpones.

## Entrega A: contenedores

Dos páginas con intenciones distintas sobre los mismos datos, sin avisos repetidos entre ellas:

- `/casas-contenedor-uruguay`: viviendas. Precio por tamaño, listas de empresas, qué incluye, permiso.
- `/contenedores-uruguay`: marítimos, refrigerados, oficinas y módulos, en venta y en alquiler, con la tabla
  de medidas de 10, 20 y 40 pies.

Job diario `currency-contenedores` (sexto consumidor del registro de equipar): Mercado Libre, Marketplace y
Multicontainer. Clasifica por título en `casa`, `refrigerado`, `modulo` y `maritimo`, cada uno en venta o en
alquiler; un alquiler nunca entra en una banda de venta. Lee pies, High Cube, m², dormitorios, baño, uso del
módulo, un solo viaje, financiación y flete del título y, si ya se leyó la ficha de Facebook, de su
descripción. Lo que el aviso no dice queda vacío: nunca se infiere.

Listas de precios de empresas: filas cargadas a mano con las frases exactas que las prueban. El job relee la
página cada día y sólo publica la fila si las frases siguen ahí; si la web no contesta, conserva la última
fecha buena por 30 días.

Filtros: operación, tipo, tamaño, estado, uso, dormitorios, equipamiento (aislado, baño, financiación, flete),
High Cube, precio, m², departamento, fuente, texto. Todas las listas admiten varias opciones.

## Entrega B: depósitos y galpones

- `/depositos-y-galpones-en-alquiler-uruguay` y `/depositos-y-galpones-en-venta-uruguay`, con un mismo componente.
- Alquiler y venta de InfoCasas y Casasweb, y Mercado Libre por el puente que ya usan los demás jobs.
- Filtros: tipo (depósito, galpón, local industrial), m², precio, precio por m², departamento y barrio, acceso
  para camiones, oficina, baño, vigilancia, trifásica, altura, zona franca o parque industrial, gastos
  comunes, dueño directo, fuente, fecha.

## Lo que no se hace

- Guardamuebles (50 búsquedas), locales comerciales (480) y galpones prefabricados (1.900): otros productos;
  se le proponen al dueño al terminar.
- Páginas por barrio o departamento, contacto con empresas, teléfonos o nombres de particulares en público.
- Veredictos sobre empresas. Un precio de lista es «desde» y lleva su fecha y su enlace.

## Reglas

Las URLs con filtros van `noindex, follow`; las rutas salen en todos los idiomas, como el resto de los
directorios. Fila en `docs/seo/experiments.json` en el mismo commit. Una corrida flaca (< 40 %) no pisa lo publicado.
