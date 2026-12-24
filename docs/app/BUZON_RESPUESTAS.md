# Respuestas automáticas del buzón

`currency-feedback-answer` (`sync_feedback_answer.ts`, cada 15 minutos) contesta por correo las preguntas
del buzón de sugerencias cuando la respuesta está en el sitio o en una página oficial uruguaya. Lo demás
(pedidos de cambios, errores, quejas, ofertas, casos personales, consejos de inversión, mensajes en otro
idioma) queda como estaba: lo atiende la tarea diaria o el dueño.

## Cómo decide

1. **¿Es una pregunta?** Claude Haiku la separa de todo lo demás y propone búsquedas.
2. **El sitio primero.** Las páginas del índice propio (`/api/site/search`, `/api/site/page`); Claude Sonnet
   contesta sólo con ellas.
3. **Si no está, la web oficial.** Búsqueda limitada a los dominios de `official.ts`: el Estado, las empresas
   públicas y los bancos.
4. **El código comprueba** (`check.ts`): abre cada página citada y busca la frase, entera y de corrido (con puntos
   suspensivos se puede unir una sucursal con el teléfono de la siguiente); cada número, teléfono, correo y
   dominio de la respuesta tiene que estar en lo que esa página dice, nunca en lo que escribió la persona; un
   enlace sólo puede ser la página del sitio que se cita; una cotización no sale.
5. **Una segunda lectura**, que no ve el razonamiento de la primera pero sí la fecha y lo que rodea a cada cita
   en su página, dice si contesta lo que se preguntó.
   Con un problema, el borrador vuelve una sola vez para corregirse. Si sigue mal, queda para una persona.

Cotizaciones, precios y tasas no se escriben: el índice es de la noche anterior. La respuesta manda a la página.

## Cómo sale

Por `POST /api/site-feedback-reply`, la misma ruta de la tarea diaria: contesta una sola vez, a la dirección
que dejó la persona, con copia oculta al dueño. Si el servidor de correo se cortó a mitad del envío, la ruta
contesta 504 y no se vuelve a mandar: pudo haber llegado. El texto cierra diciendo que se armó en forma automática y que
al contestar el correo lo lee una persona.

**Topes:** 5 mensajes por corrida, 20 respuestas por día y una por dirección cada 24 horas; un mensaje con
enlaces o enviado como «error» no se contesta solo. Con `auto: true` el correo no cita lo que escribió la
persona: si lo citara, el formulario serviría para mandarle texto de cualquiera a un tercero.

## Qué queda guardado

`sitefeedbacks.autoAnswer`: `status` (`sent`, `person`, `retry`), `reason`, `basis` (`site` o `web`), `sources`,
`model`, `attempts`. Un servicio caído se reintenta hasta seis veces. El registro del proceso no muestra el
mensaje ni la dirección.

`GET /api/site-feedback-reply?at=<createdAt>` (mismo token) le dice a la tarea diaria si un mensaje ya se
contestó. Con `basis: "web"` la persona ya tiene su respuesta y **al sitio le falta ese dato**: la tarea lo
suma si corresponde y no vuelve a contestar.

## Claude

Usa el servicio del plan del dueño (`classes/claude_gateway.ts`), con la clave propia de este proyecto: el
secreto de GitHub `CLAUDE_CLI_API_KEY`, que el deploy escribe en `claude_cli_api_key`. Sin ese archivo el job
no hace nada, y `gh secret set CLAUDE_CLI_API_KEY` con un valor nuevo rota la clave en el deploy siguiente.

La misma clave contesta, con `ANTHROPIC_GROUNDED=1`, las búsquedas web de los jobs cuando el crédito de API no
alcanza (`askGatewayGrounded`, hasta 40 por día entre todos: `CLAUDE_PLAN_SEARCHES_PER_DAY`). Ese tope no cuenta
las respuestas del buzón.

`npx ts-node sync_feedback_answer.ts --try="¿Qué horario tiene el BROU de Salto?"` muestra qué contestaría, sin
base y sin enviar nada.
