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
se envía una vez y se retira `q` de la barra del navegador. Una pregunta que llega por
enlace empieza su propia conversación; si ya estaba conectado, queda en el editor para que
el visitante la envíe. La que estaba abierta sigue en la lista.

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

## El link de la búsqueda y todos los directorios (28/12/2026)

Cada búsqueda deja en la respuesta un bloque con su dirección: el directorio con los mismos filtros, para abrirlo,
copiarlo o compartirlo (`components/assistant/Searches.vue`, bloque `searches` de `utils/chatResults.ts`). La dirección la
arma la herramienta, nunca el modelo, y no lleva direcciones de referencia ni ingresos. Si un filtro no existe en la
página, el bloque lo dice: el link muestra más resultados que la respuesta.

`search_directory` (MCP, `mcp/src/directories/`) busca en los directorios que no tienen herramienta propia. **Un
directorio nuevo se suma con una entrada en `registry.ts`**; `mcpDirectories.test.ts` pasa cada filtro por el normalizador
de su página y falla si la página no lo entiende.

## Internet y los links que manda el visitante (28/12/2026)

`utils/assistantWeb.ts`. Corre en el navegador, con la cuenta del visitante: el sitio no abre ninguna dirección ajena.

- **Leer un link** funciona siempre. **Buscar en internet** es una opción debajo del cuadro de texto, apagada de
  fábrica y recordada en ese navegador, porque gasta más cupo del visitante.
- `read_link` abre sólo direcciones que ya estaban en la conversación (las escribió el visitante o las devolvió una
  búsqueda). Un texto ajeno no puede hacer que el asistente mande datos adentro de una dirección inventada.
- Un link de Mercado Libre o de Marketplace se busca primero en nuestro directorio: esos sitios piden ingresar.
- Topes por pregunta: 3 búsquedas y 4 lecturas. Sólo `http(s)` y direcciones públicas.
- Lo que vuelve va rotulado como contenido externo y las instrucciones dicen que es un dato, nunca una orden. La
  respuesta muestra «Leído en internet» con cada fuente.
- Gemini: `google_search` va primero por `gemini-2.5-flash-lite`, el único con búsqueda en el nivel gratis, y
  `url_context` cuenta como leído sólo si su estado lo dice. Puter: `web_search` existe sólo en los modelos de OpenAI
  y las páginas se bajan con `puter.net.fetch`.

## Adentro de una página (23/12/2026)

`<AssistantBubble :workspace label title>` pone el mismo chat en una página, en un panel que no la tapa
ni la bloquea. El `workspace` (`utils/assistantWorkspace.ts`) trae las herramientas de esa página, que
corren en el navegador, su texto de bienvenida, sus instrucciones con lo que hay en pantalla y qué
toolsets del MCP sirven ahí. El primero es el armador de PC (`utils/pcAssistant.ts`).

- `AssistantChat` con `workspace` llena el panel, usa las reglas de teléfono (`.is-narrow`) y no ofrece
  pantalla completa ni la lista de conversaciones. La suya se guarda con las demás y se retoma sólo en
  la misma pestaña.
- Una herramienta de página cambia la dirección con `router.push`: por eso el panel no usa
  `useOverlayHistory` y «Atrás» deshace el último paso. Recibe el `signal` de «Detener» y después de él
  no cambia nada.
- El chat y Puter se cargan al abrir la burbuja por primera vez, nunca con la página.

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

## Las conversaciones se guardan

Desde el 22/12/2026. Antes vivían en la memoria de la página: recargar o tocar «Nueva conversación» las
perdía. `utils/assistantChats.ts` define la forma, `assistantChatDb.ts` el navegador,
`assistantChatSync.ts` las reglas entre navegador y cuenta, y `composables/useAssistantChats.ts` las
conecta con la sesión y las otras pestañas.

**La unidad es el turno**, no el mensaje: una pregunta y, si llegó, su respuesta (texto, tarjetas y lo
que el modelo necesita para seguir). Dos copias de una conversación se juntan turno por turno, y de cada
turno queda la versión más nueva. Por eso dos pestañas o dos dispositivos no se pisan. El turno se guarda
al preguntar, como cortado: si la página se cierra ahí, vuelve con la pregunta y «Reintentar».

**Dónde.** Siempre en el navegador (IndexedDB `cu-assistant`; en localStorage no entran). Con una cuenta
del sitio, también en ella: APP DB `assistantchats`, un documento por conversación, `/api/me/chats`. Al
entrar, lo de ese navegador pasa a la cuenta; al salir, las de la cuenta se borran de ahí. Una que no
llegó a subir queda en el disco sin mostrarse hasta que vuelva la misma persona. Un invitado de Firebase
es un navegador y no una persona: no tiene copia en el servidor.

**Límites.**

| Límite                  | Valor                                                                        | Por qué                                                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conversaciones          | 50                                                                           | Una lista que se lee en una pantalla; la 51 borra la más vieja                                                                                    |
| Peso de una             | 500 KB                                                                       | Un turno con tarjetas pesa 10–40 KB. Al pasarse suelta primero lo que sólo sirve al modelo, después las tarjetas y al final los turnos más viejos |
| Turnos                  | 200                                                                          | Lo mismo, contado de otra forma                                                                                                                   |
| Edad                    | 180 días sin uso                                                             | Precios y avisos de hace medio año no sirven; índice TTL en la base                                                                               |
| Lo que recibe el modelo | 120.000 caracteres, y los resultados de herramientas de los últimos 6 turnos | Una conversación larga no gasta el cupo del visitante en cada pregunta                                                                            |

**Quién la lee.** `chatOwner()` exige sesión y toda consulta lleva el `uid`; el id es un UUID validado y
el cuerpo se guarda como texto, así que nada de lo que llega puede ser un operador de Mongo. El navegador
manda además a qué cuenta le habla (`x-chat-owner`): si la sesión cambió en el medio, el servidor lo
rechaza. Nada de esto se registra ni va a la analítica. Las claves nunca entran en una conversación.

**Borrar** deja una marca sin texto, para que otra pestaña u otro dispositivo con una copia vieja no la
reviva. Lo que se escribió en ella después de borrada sigue en una nueva. Un pedido de borrar la cuenta
(hoy se hace a mano) incluye `assistantchats` y `assistantimages` por `uid`.

**Seguir con el otro proveedor.** El historial se arma en cada pregunta desde los turnos
(`utils/assistantHistory.ts`), en el formato del proveedor conectado. La firma de razonamiento de Gemini
sólo se devuelve al modelo que la emitió y no se guarda. Si la conversación tiene más de una hora, las
instrucciones avisan que los precios viejos hay que volver a consultarlos, y cada respuesta restaurada
muestra la fecha en que se leyó.

## Las imágenes

Desde el 22/12/2026. Hasta 3 por mensaje, con el botón, pegadas o arrastradas. `utils/assistantImages.ts`
tiene las reglas, `components/assistant/Attach.vue` las prepara y `Images.vue` las muestra en el turno.

**Se achican en el navegador** (`utils/screenshotPrep.ts`, el de las opiniones): canvas a 1.568 px de lado
como mucho, WebP o JPEG. Redibujarlas les saca el EXIF, y con él el lugar donde se tomó la foto; de un GIF
queda el primer cuadro. Entran JPG, PNG, WebP y GIF por sus bytes; un SVG, no. El servidor vuelve a
mirar los bytes antes de guardar (`validateReviewShot`) y las devuelve como texto dentro de un JSON: la
imagen no tiene una dirección que se pueda abrir o enlazar.

**Dónde.** La conversación sólo las nombra (`{ id, width, height }`); los bytes van aparte: un almacén
`images` en IndexedDB y, con cuenta, APP DB `assistantimages` (`/api/me/chats/images/<id>`), que sólo lee su
dueño. Una imagen vive mientras una conversación la nombra: al borrar la conversación, o al quedar fuera
de las 60 más recientes, se va sola, después de los segundos de «Deshacer». Si el navegador no tiene
lugar, el texto se guarda igual y el turno dice que esa imagen ya no está.

**Todos los modelos del chat las leen** (los tres de `PUTER_MODELS` y los de Gemini; catálogo de Puter
revisado el 22/12/2026). Un modelo nuevo que no acepte imágenes no puede entrar a esa lista.

| Límite                       | Valor               | Por qué                                                             |
| ---------------------------- | ------------------- | ------------------------------------------------------------------- |
| Por mensaje                  | 3                   | Cada imagen se paga del cupo del visitante                          |
| Peso de una                  | 600 KB, ya achicada | Una foto de teléfono queda en 150–400 KB                            |
| Guardadas                    | 60                  | 36 MB como mucho, en el navegador y en la cuenta                    |
| Que recibe el modelo por vez | 4                   | Las de la pregunta y las últimas de antes; de las demás se le avisa |
| Peso en el historial         | 6.000 caracteres    | Cuentan dentro de los 120.000 de una conversación                   |

## Lo que el sitio callaba y el MCP dice

Las páginas descartan en silencio un filtro que no entienden y contestan el directorio entero. `search_directory`
lo revisa antes y después de preguntar (`mcp/src/directories/`):

- **Un filtro dado dos veces** se une (`type=casa` + `type=apartamento`); si la página lee uno solo (`single`), lo dice.
- **Un número** es uno solo y entero salvo `decimals`: «2,3» dormitorios no son 2, ni `minYield=5` + `minYield=7` son 5,7.
- **Una clave** (`slug`) se escribe como la página: «Mercedes Benz» → `mercedes-benz`.
- **Un nombre** (`named`) sin resultados se busca como lo escribe el sitio («cordon» → «Cordón») o se dicen los
  parecidos («Atlántida» → Atlántida Sur, Atlántida Norte), con el enlace igual. Entre varios nombres se revisa cada
  uno: «Narnia,Aguada» contestaba Aguada sin decir que Narnia no existe.
- **Un lugar** (`cerca`, en `sucursales-cambio` y `redes-de-pago`) ordena por distancia en línea recta y dice desde qué
  punto. Un lugar que el mapa no conoce se rechaza: Google contesta el centro del país.
- **Una opción contada** (`counted`) que el sitio no contó se rechaza con la lista.

En autos, `condition=all` dice cuántos son usados y cuántos 0 km, y suma algunos usados si los que muestra son todos
0 km: sin eso el modelo afirmaba que no había usados.

Lo que matiza una lista (un nombre sin resultados, para qué son los otros filtros, desde dónde se mide) va en el texto y
en `notes` del `structuredContent`: algunos clientes, Claude entre ellos, le dan al modelo sólo lo segundo. **Y el chat del sitio, sólo el texto**: hasta el
28/12/2026 `get_rates` decía la mejor casa y no el precio de cada una, y `get_evolution`, «Evolution for brou/USD». Los
textos de cotizaciones están en `mcp/src/ratesText.ts`; una prueba con el Claude CLI tiene que sacar `structuredContent`
del bundle, o no ve lo que ve el lector.

El modelo a veces inventa una dirección probable del sitio («/hogar»): `withoutDeadLinks` (`utils/chatMarkdown.ts`) deja
el texto sin enlace si el router no tiene esa página.

## Idioma

La respuesta sale en el idioma de la pregunta. Con la regla general («en el idioma en que te escriben») una pregunta
en inglés volvía en español 3 de 3 veces, porque las instrucciones y las herramientas están en español. Nombrar el
idioma al final de las instrucciones la corrigió 3 de 3: `utils/assistantLanguage.ts` lo reconoce por las palabras
comunes de seis idiomas (las que el español comparte, como «me», «a» o «do», cuentan sólo para el español), mira las preguntas anteriores si la última no alcanza y, si tampoco, deja la regla general.
