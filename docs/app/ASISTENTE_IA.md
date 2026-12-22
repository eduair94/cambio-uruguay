# Asistente y directorios

`/asistente-ia` y `/buscar-con-ia` enlazan los buscadores de monopatines,
bicicletas eléctricas, celulares, sillas, equipar la casa, alquileres, autos y
supermercados mediante `AssistantDirectories.vue`.

El recorrido inverso usa `AssistantCta`: la pregunta viaja en `q` y el origen en
`topic`. Sólo se aceptan los temas de `ASSISTANT_TOPICS`; los destinos y las
instrucciones salen del registro local `utils/assistantDirectories.ts`, nunca
de una URL arbitraria. El asistente muestra el origen y un enlace al buscador.
Los enlaces del HTML inicial conservan el canonical sin parámetros; el contexto
se añade al hidratar. Sólo se transfieren filtros públicos, nunca formularios
privados ni direcciones de referencia.

En movilidad el CTA está junto a los filtros y resultados de `EquiparDirectorio`.
Los chips activos arman la pregunta en español, inglés o portugués. Al conectarse
se envía una vez y se retira `q` de la barra del navegador. Si llega otra pregunta
con una conversación abierta, se deja en el editor para que el visitante la envíe.

No se necesita otro servidor MCP: ambos proveedores del chat usan el servidor
existente con todos sus toolsets, incluido `productos`. El contexto inicial indica
`search_products` con `vertical=monopatines` o `bicicletas-electricas`; las otras
herramientas siguen disponibles para cambiar de tema o consultar una guía.
Las ofertas se leen de `/api/movilidad/productos`, el mismo directorio que ve el
visitante, y sus enlaces conservan la búsqueda. La normativa se consulta mediante
`search_site`/`read_page`; las cifras de un pasaje antiguo no sustituyen el catálogo.

Verificación: pruebas unitarias de `assistantDirectories`, `assistantPrompt`,
`assistantMovilidadFilters`, `geminiChat` y `puterChat`; prueba de navegador
`assistant-directories.spec.ts` con proveedor y MCP simulados (sin consumir cuota).
El paquete `mcp/` tiene sus propias pruebas y build, y requiere su despliegue
separado para publicar cambios en herramientas.

## Un turno siempre termina

Desde el 22/12/2026. El dueño mandó una captura del teléfono con dos «Buscando autos» girando para
siempre y el envío apagado. Eran tres cosas:

- **Los renglones nunca se cerraban.** El paso se buscaba comparando el objeto original contra los de un
  `ref` profundo, que devuelve proxies: nunca coincidía. `utils/assistantSteps.ts` los busca por id.
- **Ninguna llamada tenía límite propio.** `puter.ai.chat` espera 15 minutos sin un byte antes de
  rendirse (`IDLE_TIMEOUT_MS` en su `networkUtils.js`; el paquete servido ese día trae el mismo `9e5`)
  y el `fetch` del buscador, sin límite. `utils/turnGuard.ts` envuelve las tres: IA 90 s, herramienta
  45 s (90 s el ranking para un hogar), conexión 25 s, ventana de ingreso 4 minutos.
- **No había salida.** Ahora está «Detener», y la pregunta sin respuesta queda en su lugar con el motivo
  y «Reintentar». Una IA que se quedó sin tiempo pasa al final de la lista: el reintento usa la otra.

Al volver del segundo plano, un pedido viejo tiene 15 s para dar señales y después se repite UNA vez,
conservando las búsquedas ya hechas (todas sólo leen). Una herramienta que falla se le cuenta a la IA; un
turno detenido, no. Una sesión de Puter caída vuelve al botón «Empezar» con la pregunta guardada.
