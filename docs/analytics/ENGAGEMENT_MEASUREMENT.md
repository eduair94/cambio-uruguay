# Medir lectura y la siguiente página

Desde este cambio, dos señales pequeñas ayudan a decidir qué corregir antes de agregar anuncios.
No requieren una base nueva, credenciales en el navegador ni otro proveedor. Usan el Google tag y
el Consent Mode ya configurados; no cambian la elección de cookies ni sus valores regionales.

| Evento                | Cuándo sale                                                                                                                                                    | Parámetros útiles                               |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `read_progress`       | Al desplazar contenido, con al menos 15 segundos visibles y 50 % alcanzado; otro al superar 30 segundos y 90 %. Cada umbral sale una vez por visita a la ruta. | `content_path`, `read_percent` (50 o 90)        |
| `internal_navigation` | Activación de un enlace a otra ruta pública, incluido el botón central. No incluye filtros, anclas ni descargas.                                               | `content_path`, `destination_path`, `link_area` |
| `recommendation_view` | Al menos la mitad de un enlace interno del módulo queda en el viewport, con la pestaña visible. Una vez por módulo y visita al pathname.                     | `content_path`, `link_area`                    |
| `outbound_click`      | Activación de un enlace externo.                                                                                                                               | `link_domain`, `link_url` (sólo origen)         |
| `cta_click`           | Activación de un elemento con un identificador fijo `data-cta`.                                                                                                | `cta`, `path`                                   |

`related_click` y los eventos específicos de herramientas siguen existiendo. No sumar
`related_click` e `internal_navigation`: pueden describir el mismo clic. `internal_navigation`
registra la intención de abrir otra página, **no prueba** que cargó; para la llegada usar el
`page_view` que ya produce GA4 y la exploración de rutas.

Las exposiciones se limitan a `guide_next_steps`, `guide_inline_next`, `related_inline`,
`related_pages` y `bank_decision` (las tres del medio desde el 16/11/2026), y `topic_neighbours`
(Más sobre este tema) y `family_nav` (barra de familia), desde el 20/11/2026. Se observa el enlace real,
no la caja completa del módulo; no se cuentan anclas de la misma página, descargas, destinos
privados ni enlaces externos. Cambiar de página desconecta el observador anterior; cambiar
filtros, volver de una pestaña oculta o restaurar la caché del navegador no repite la exposición.
No hay temporizadores y, sin soporte de IntersectionObserver, no se inventan vistas.

Desde el 20/11/2026 `helpful_view` (la caja «¿Te sirvió?») sale cuando la caja queda al menos a
la mitad en pantalla con la pestaña visible, en cualquier página de la visita, y no cuando se
monta. Hasta ese día contaba montajes: la primera página de cada carga, aunque nadie bajara
hasta la caja, y nunca las páginas abiertas por la SPA. La serie se corta ese día a propósito;
`helpful_answer` no cambia, pero su cociente contra `helpful_view` sí.

## Qué mide y qué no

La lectura es una señal conservadora de avance: no prueba comprensión ni tiempo de lectura activo.
Cuenta sólo tiempo con la pestaña visible y evalúa hitos durante un desplazamiento precedido por
rueda, gesto táctil o tecla de navegación. Abrir una pestaña en segundo plano, restaurar el scroll,
quedarse inmóvil o saltar con un enlace del índice no emite hitos por sí solo. Arrastrar únicamente
la barra del navegador puede quedar fuera. Las páginas que caben en una pantalla no se califican
como lecturas completas. Se mide la caja de la página, sin el pie, las recomendaciones del layout
ni el riel publicitario; listados y calculadoras siguen siendo desplazamientos, no artículos leídos.

El reloj y los hitos se reinician al cambiar de pathname, incluso entre dos fichas de la misma
familia. Cambiar filtros o hash no reinicia nada. Ocultar/minimizar la pestaña pausa el reloj;
`pagehide`/`pageshow` cubren la caché de navegación del navegador. No hay intervalos ni pings de
permanencia y nunca se envían `user_engagement`, `page_view`, `engagement_time_msec` ni IDs de sesión.
Los hitos llevan `non_interaction: true`, pero **eso no reemplaza las reglas de GA4**: no marcar
estos eventos como eventos clave ni como conversiones publicitarias. Google define la sesión
comprometida por duración, vistas o eventos clave y desaconseja pings genéricos que alargan sesiones.
Fuentes: [sesiones y medición](https://developers.google.com/analytics/devguides/collection/ga4/sessions)
y [tasa de rebote](https://support.google.com/analytics/answer/12195621?hl=es).

## Privacidad y cardinalidad

Los plugins toman rutas del patrón registrado por Vue Router, nunca del texto introducido por una
persona. Una ruta estática conserva su nombre (`/tarjetas-de-credito-uruguay`). Las guías presentes
en el índice editorial compacto `guideMeasurementSlugs.json` conservan su ruta exacta y su idioma,
después de comprobar el slug contra esa lista; los tests exigen paridad con todo el catálogo y
que cada slug resuelva en `getGuide`. Las demás rutas dinámicas
conservan la familia (`/guias/:item`, `/alquileres/:item`), incluidos slugs desconocidos. No se
carga el corpus completo de guías en los plugins globales. Se excluyen rutas privadas, autenticación, cuenta,
la lista personal, rutas desconocidas y las pantallas sin terceros (`/pizarra`, `/widget`). Esto
también se cumple después de navegar por la SPA.

El test `guideMeasurementSlugs.test.ts` es el generador del índice. Después de agregar o quitar
una guía, actualizar con `npx vitest run tests/unit/guideMeasurementSlugs.test.ts -u`.

Estos eventos sobrescriben sus campos automáticos `page_location`, `page_referrer` y `page_title`
con el patrón seguro o un valor vacío. No incluyen términos de búsqueda, filtros, coordenadas,
datos de contacto, títulos del contenido ni parámetros/hash de enlaces. Los enlaces externos
conservan sólo protocolo+host: antes `outbound_click` podía enviar el teléfono y el texto de una
URL de WhatsApp. Los valores de `data-link-area` y `data-cta` son vocabulario fijo, no texto de una
persona. Esta protección corresponde a estos plugins; no modifica los eventos automáticos del
Google tag ni la configuración de Enhanced Measurement de la propiedad.

Áreas admitidas: `guide_next_steps`, `guide_inline_next` (las primeras recomendaciones de la guía,
repetidas adentro del artículo), `related_inline` («Seguí leyendo» al lado del resultado de una
calculadora o un indicador), `guide_section`, `guide_contents`, `related_pages`,
`topic_neighbours` (Más sobre este tema), `family_nav` (barra de familia), `header`, `drawer`,
`footer`, `content`. Un contenedor puede declarar `data-link-area="guide_next_steps"`;
para el resto se reconoce el área por la estructura del sitio. Un valor desconocido cae en
`content`, sin publicarlo como dimensión. Un enlace dentro de un `<details>` cerrado (la barra de
familia en el teléfono, el «ver más» de Más sobre este tema) cuenta como expuesto recién al
abrirse. Hasta el 20/11/2026 los clics de los dos bloques se leían como `content`.

## Cómo usar los datos después de desplegar

1. En GA4 existen las dimensiones de evento `content_path` y `destination_path`, verificadas
   por Admin API y por la metadata de Data API el **23/10/2026**. Ese mismo día se registraron
   `link_area` y `read_percent` desde la sesión autorizada de la interfaz de GA4, en
   **Administrar → Visualización de datos → Definiciones personalizadas**. Las dos filas se
   comprobaron guardadas, con alcance Evento; la lista pasó de tres a cinco definiciones.
   El intento anterior por cuenta de servicio había devuelto `403 PERMISSION_DENIED`:
   no se ampliaron sus permisos ni se modificaron eventos clave o filtros.

   | Nombre visible | Alcance | Parámetro del evento |
   | --- | --- | --- |
   | Internal link area | Evento | `link_area` |
   | Reading depth percent | Evento | `read_percent` |

   No convertir los eventos en eventos clave ni volver a crear las definiciones. Guardarlas no
   prueba que ya tengan datos: Google indica que pueden tardar **24–48 horas** en estar
   disponibles en informes. Comprobar su metadata antes de consultar los desgloses nuevos.
   `section_kind` y `section_index` son opcionales para estudiar saltos del índice y no se
   intentó registrarlos. Referencia: [dimensiones personalizadas de evento](https://support.google.com/analytics/answer/14239696).
   El **7/12/2026**, desde la misma interfaz, se registraron las dimensiones de evento de los
   directorios. Hasta ese día `directory_filter` llegaba a GA4 desde el 23/11 pero ningún
   parámetro estaba registrado, así que no se podía desglosar por filtro.

   | Nombre visible | Alcance | Parámetro del evento |
   | --- | --- | --- |
   | Directorio | Evento | `directory` |
   | Filtro del directorio | Evento | `filter` |
   | Acción del filtro | Evento | `action` |
   | Valor del filtro | Evento | `filter_value` |
   | Orden del directorio | Evento | `sort` |

   `filter_value` y `sort` sólo llevan opciones de listas fijas que la propia consulta valida
   (`app/utils/directoryFilterTracking.ts`). Cada directorio declara las suyas junto a su consulta:
   `PROPERTY_SALES_TRACKED_*` (ventas: alquiler, piso, órdenes; ver `docs/app/PROPERTY_YIELD.md`),
   `RENTAL_TRACKED_*`, `CAR_TRACKED_VALUES` + `CAR_SORTS`, `MOTO_TRACKED_VALUES` + `MOTO_SORTS`,
   `COMPUTER_TRACKED_VALUES` + `COMPUTER_SORTS` y `CORTACESPED_TRACKED_*`. Una lista (varios
   combustibles, varias garantías) viaja separada por coma si todas sus partes son opciones, y nada
   que pase de 100 caracteres, que GA4 cortaría. Marca, modelo, barrio, departamento escrito a mano,
   precios y texto viajan sin valor: `app/tests/unit/directoryTrackedValues.test.ts` exige que cada
   valor declarado sea uno que la consulta acepta tal cual y que los campos libres no estén. El
   orden se cuenta sólo cuando cambia. No son retroactivas: ventas desde el 7/12/2026, los otros
   directorios desde el 8/12/2026.
2. En Exploraciones, filtrar país Uruguay y comparar móvil/escritorio y canal de sesión. Usar
   ventanas equivalentes de 28 días, evitando interpretar la llegada de esta instrumentación
   como una mejora de comportamiento. Nunca sumar usuarios únicos de filas diferentes.
3. Explorar `internal_navigation` por `content_path` → `destination_path`, con `link_area` en
   columnas y recuento de eventos. Permite ver si las siguientes páginas relevantes realmente
   reciben clics o todo el movimiento se limita al encabezado. Comparar también las vistas por
   sesión y llegadas a destinos; un clic no garantiza otra vista ni otro anuncio servido.
4. Comparar `internal_navigation` y `recommendation_view` con el mismo `content_path`,
   `link_area`, país, dispositivo y período. El cociente de eventos es **acciones por exposición
   de módulo**, no una proporción de visitantes únicos: una persona puede activar varios enlaces
   después de una exposición. Para una proporción de personas, usar `totalUsers` de ambos eventos
   con el mismo alcance; los clics también pueden ocurrir antes de que el observador registre una
   exposición, así que no es un embudo enlazado por visitante. No sumar usuarios entre filas.
5. Explorar `read_progress` por `content_path` y `read_percent`. Un cociente 90/50 bajo señala
   páginas donde quienes llegan a la mitad rara vez avanzan más. En rutas estáticas también se
   puede comparar el hito 50 con las vistas de esa página en la misma ventana, igual que en las
   guías verificadas por el índice editorial. **En las demás rutas dinámicas se agrupa por familia**:
   no dividir `/guias/:item` por las vistas de una única guía. No usar la
   ausencia de hitos en páginas cortas como señal de rebote.
6. Para rebote real, usar el informe de páginas de destino de GA4 con sesiones, tasa de rebote y
   tiempo de interacción, segmentado igual. Una página que resuelve una consulta y termina en un
   clic a una fuente oficial puede haber cumplido su función. Cruzar mejoras de navegación con el
   RPM y los ingresos de la familia en los tableros privados; más permanencia no demuestra más
   ingreso por sí sola.

Hipótesis accionables: muchas llegadas y poco avance → revisar respuesta inicial y legibilidad;
buen avance y pocos clics al siguiente paso → revisar pertinencia y ubicación de las recomendaciones;
muchos clics sin llegadas → revisar carga, errores y destino. No agregar anuncios para resolver
ninguna de esas tres situaciones.

## Verificación

`npx vitest run tests/unit/engagementMeasurement.test.ts tests/unit/recommendationExposure.test.ts tests/unit/consent.test.ts tests/unit/gtagEnvironment.test.ts`
cubre rutas sensibles, querystrings, teléfono/mensaje externo, tiempo oculto, restauración del scroll,
reinicios SPA, clic central, paridad de slugs editoriales, exposición visible de enlaces y desmontaje
de los plugins. Los tests no contactan Google.

Un navegador manejado por Playwright, Puppeteer o WebDriver no inicia GA (`utils/automatedClient.ts`,
desde el 16/11/2026): para ver salir los eventos, la prueba pone `localStorage.cu_measure_automation = '1'`
antes de cargar la página.

En un navegador de prueba con depuración habilitada en producción: hacer una navegación real y
comprobar **una sola** vista nueva, ubicación/referrer correctos en esa vista y un evento de clic
separado; los nuevos plugins no administran vistas. Leer/desplazar más de 30 segundos, ocultar la
pestaña y volver para inspeccionar los hitos en DebugView. Confirmar también un inicio sin cookies,
una aceptación y un rechazo persistido. El procedimiento de Google para SPA está
[documentado aquí](https://developers.google.com/analytics/devguides/collection/ga4/single-page-applications).
