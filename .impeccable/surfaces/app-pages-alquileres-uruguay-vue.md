---
version: 1
slug: "app-pages-alquileres-uruguay-vue"
primary_target: "app/pages/alquileres-uruguay.vue"
related_targets: ["app/components/rentals/SearchFilters.vue","app/components/rentals/SavedPanel.vue","app/components/rentals/QuickView.vue","app/components/rentals/OfferList.vue","app/components/rentals/ListingCard.vue"]
---

# Búsqueda de alquileres: decisiones de experiencia

## Alcance y modo

Modo Operate. Personas que buscan un alquiler mensual en Uruguay y comparan varias fuentes,
normalmente desde el celular. La interfaz conserva el sistema visual de Cambio Uruguay.

## Recorrido principal

1. Elegir departamento, varios barrios, rango de alquiler base en UYU, tipo y dormitorios.
2. Confirmar la búsqueda explícitamente; editar no recarga resultados ni altera la URL. Cambiar departamento puede consultar su lista de barrios.
3. Afinar mediante grupos desplegables: total mensual y gastos, características, garantías,
   portal y disponibilidad, cercanía a salud. Los grupos con criterios aplicados se abren al entrar.
4. Comparar costo total conocido y su desglose del mismo aviso. Guardar candidatos y volver al
   portal original.
5. Mirar un aviso sin salir de la lista: la foto o «Vista rápida» abren un popup compacto con las
   fotos, el precio y su desglose, los datos del aviso, el barrio frente a los demás y un renglón
   por portal con su precio y su enlace. Anterior y siguiente recorren la misma lista. Atrás, la
   cruz y Esc lo cierran y dejan la lista en ese aviso, con el foco en su tarjeta.
6. La ficha reúne lo demás (contacto, servicios cercanos, luz y agua del barrio, descripción,
   mediana), con sus límites y procedencia. «Ver ficha completa» está siempre a la vista en el
   pie de la vista rápida; la tarjeta entera también lleva a ella.

La URL representa los filtros confirmados. Atrás/Adelante y las búsquedas guardadas deben restaurar
la misma selección. Limpiar también vacía un borrador que nunca se envió.

En móvil, el acceso a filtros permanece visible bajo la cabecera al recorrer resultados. El diálogo ocupa la pantalla entera y sube desde abajo en el teléfono (< 600 px) y es un cajón de 420 px desde el fin de línea en la tablet (600–959 px; 0 de 15 portales medidos el 4/12/2026 usan cajón lateral en el teléfono), y mantiene Cerrar, Limpiar y Aplicar fuera de su área desplazable. Cancelar descarta el
borrador y conserva la posición; Aplicar confirma la búsqueda y enfoca los resultados. Respetar
el viewport visible y las áreas seguras, con objetivos táctiles de 48 px y texto de campos de 16 px.

## Mapa a pantalla completa — 2026-12-05

A pantalla completa el mapa sigue siendo la búsqueda: lleva una sola barra arriba a la izquierda
(Filtros, cuántos avisos se ven, los filtros puestos como chips, el paso a la lista), libre del
botón de salir. Los filtros son el mismo panel de la página, abierto encima del mapa en cualquier
ancho; aplicar deja al visitante en el mapa. El panel del aviso se ve dentro del mapa (abajo en el
teléfono, a la derecha en escritorio). Cada punto lleva su precio y los grupos van en un solo
tono. Esc y Atrás cierran primero lo que está encima.

El mapa abre encuadrado en donde se busca (el departamento elegido o el país): un aviso con el pin
a cientos de kilómetros de donde dice estar se dibuja, pero no aleja la cámara. Los chips de la
barra van en un solo renglón que se desliza; un filtro largo no parte en dos. Al entrar o salir de pantalla completa el mapa vuelve a encuadrar lo mismo en el tamaño nuevo, salvo que la persona ya haya movido la cámara: esa vista es suya y se conserva.

## Vista rápida — 2026-12-04

Popup, no tarjeta que se despliega (empuja la lista) ni panel con URL propia. En el teléfono es
pantalla completa con el pie fijo; desde 960 px, un diálogo de dos columnas. El precio es lo
primero que se lee (el total sólo si el aviso publica gastos comunes); el barrio va apenas después
de los datos, cerrado en dos renglones que nombran lo mejor y lo peor; los portales, después. Se
agrupa con aire: la única caja es la de los datos, y la del barrio es el desplegable del sitio.
Nada se pide salvo las fotos que la lista no mandó. Lo que el aviso no dice no aparece. Las fotos
son de los portales: llevan su crédito y no se ofrecen para descargar.

## Veracidad de los resultados

- El presupuesto mensual está en UYU e incluye alquiler y gastos comunes publicados por una misma
  oferta. Cero explícito es distinto de desconocido. No estimar gastos ausentes.
- Fuente, moneda, dueño, precio, gastos, mascotas, garaje, amueblado y garantías deben satisfacerse
  en un mismo aviso. No mezclar condiciones de un anunciante con el precio de otro.
- El orden `total` compara alquiler + GC conocidos de las ofertas que cumplen todos los criterios.
  Los totales desconocidos quedan al final; no desaparecen y no se inventan gastos. La mediana
  del alquiler base no cambia por elegir otro orden.
- Mascotas, garaje, amueblado y garantías son declaraciones del origen, no verificaciones propias.
- Mostrar última lectura sin inventar una hora cuando el origen sólo conserva el día.
- La vigencia pública se evalúa por aviso: otro portal no rejuvenece una oferta antigua.
- Mapa y lista comparten criterios. Informar cuántas propiedades tienen coordenadas; no pedir el
  mapa hasta abrirlo. Sólo dibujar un círculo si hay una única sede de referencia.

## Guardados

Son locales a este navegador: hasta 12 búsquedas y 60 propiedades, sin cuenta ni alertas por correo.
Los favoritos conservan una copia fechada para comparar hasta cuatro propiedades. Mostrar datos
desconocidos y enlaces originales; una copia guardada no prueba disponibilidad actual. Informar
fallos de almacenamiento y pedir quitar un elemento cuando se alcance el límite, sin expulsarlo
silenciosamente desde la interfaz.

## Cobertura y próximos pasos

## Contexto de la vivienda y anunciantes — septiembre de 2026

Las fichas y los paneles del mapa incorporan servicios cotidianos cercanos: supermercado,
almacén, farmacia, salud, transporte y educación. Son distancias en línea recta desde un punto
publicado aproximado, con un enlace para consultar una ruta peatonal real. No estiman tiempos,
calidad del servicio ni necesidad de automóvil. Mostrar estados de carga, error, ubicación
insuficiente y cobertura parcial; nunca convertir la ausencia de puntos en ausencia de servicios.
Una lista compacta muestra el lugar más cercano por categoría y permite expandir alternativas.

El contacto comercial conserva su anuncio, fuente y fecha. Sus acciones necesitan un clic;
no disparan consultas ni mensajes automáticamente. El perfil de inmobiliaria enlaza avisos
mediante un identificador del portal, sin unir marcas o empresas por parecido de nombre.
“Particular” describe al anunciante; el filtro “dueño directo declarado” exige evidencia expresa
del mismo aviso y no certifica titularidad ni ahorro de comisión.

## Cobertura previa

Casasweb e Inmuebles El País se suman mediante sus páginas públicas; la cobertura parcial debe
permanecer explícita. Las pruebas de descarga no equivalen a altas netas de propiedades. Medir el
incremento único y la antigüedad después del primer relevamiento desplegado.

Gallito requiere acceso estable antes de incorporarlo al índice. Ampliar garantías más allá de
las tres publicadas requiere medir la precisión de extracción, no sólo agregar una casilla.
Alertas, búsquedas por trayecto y nuevos puntos de interés quedan para iteraciones con datos e
infraestructura propios. Ver la investigación fechada en
[rentals-ux-2026-09-04.md](../../docs/research/rentals-ux-2026-09-04.md).

## Iteración de filtros — 2026-09-07

Referencia pública fechada: [Mercado Libre, InfoCasas y Marketplace](../../docs/app/RENTALS_FILTER_BENCHMARK.md). La barra móvil concentra Filtros, vista, alertas y un menú
para guardar/compartir. La tarjeta muestra foto y precio juntos; total mensual sólo cuando está
publicado, con alquiler y gastos desglosados. Los criterios activos se pueden quitar individualmente
y el estado sin resultados ofrece modificar o retirar un criterio sin borrar toda la búsqueda.

Los rangos se validan antes de normalizar. Un máximo cero no se descarta silenciosamente:
se pide un importe positivo o dejar vacío. Gastos comunes cero conserva su significado expreso.
Limpiar en los paneles móviles de alquiler, venta, oportunidades y presupuesto sólo modifica el
borrador hasta aplicar. Cerrar y Escape conservan resultados, URL, foco y posición. Atrás también
(2026-12-04): cierra el popup de arriba —filtros, zonas, guardados y «comparar», alerta, visor,
reportar disponibilidad, la hoja del mapa en el celular— y nunca saca de la página
(`useOverlayHistory`, regla «Back closes the popup» de DESIGN.md).

## Datos del barrio — 2026-09-19

Grupo de filtros con el límite exacto de cada opción (nombre + "Hasta N …" en dos líneas), nunca
"pocos". El riel crece con la pantalla (304–400 px) para que esas dos líneas no se partan en tres.
Cada tarjeta suma "Frente a los demás barrios": filas de etiqueta, barra fina de un solo tono y
"mejor que X %", con columnas fijas para que todas las barras empiecen y terminen en la misma x.
Barra llena = mejor en todas las filas; valor exacto y fuente en `title`/lector de pantalla; sin
puntaje combinado. Sólo se pinta en el navegador, después de montar.

