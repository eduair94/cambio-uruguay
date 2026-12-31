# Claude en la OMEN 15

Desde el 24/12/2026 las búsquedas de los jobs las contesta el plan de Claude del dueño en la OMEN 15, con la cuenta
que tenga cupo de las tres. Una clave de API de pago no interviene.

## El recorrido

1. El job (en el VPS) deja la pregunta en Redis: `askWork` de `classes/claude_work/queue.ts`.
2. La tarea de Windows `Cambio-Claude-Preguntas` corre cada 5 minutos en la OMEN 15 y la retira por HTTPS
   (`POST /admin/claude-work/next`). La conexión sale siempre de la OMEN 15: el servidor no la alcanza.
3. `~/.claude/tools/claude-accounts/pick.mjs` elige la cuenta con más cupo; si se le termina, sigue con otra.
   La pregunta va por `claude -p` con dos herramientas, buscar y abrir páginas.
4. La respuesta y las páginas que Claude vio de verdad vuelven por `POST /admin/claude-work/answer`.

## Quién la usa

| Job | Qué pregunta | Qué se comprueba después |
|---|---|---|
| `currency-loans` | la tasa de cada prestamista | el código abre la página citada, busca cada cifra y descarta los topes del BCU (`classes/loans/reading.ts`) |
| `currency-loan-tiers` | condiciones de cada prestamista | dominio propio, página que contesta y bandas (`classes/loantiers/research.ts`) |
| `currency-car-reviews` | qué opina de un modelo quien lo tiene (50 comentarios por pregunta, sin búsqueda) | nota entera de 1 a 5, temas de una lista cerrada, el modelo identificado con el diccionario de autos (`classes/carreviews/classify.ts`); 80 preguntas por día |
| `currency-agency-business` | si dos nombres son la misma inmobiliaria, 10 pares por día | la página citada se abre, tiene la frase y muestra algo que sólo tienen ellas (`classes/propertypanel/links.ts`) |
| todo lo que use `askGrounded` | una búsqueda con fuentes | sólo cuentan las fuentes que Claude abrió o encontró |

Orden de `askGrounded`: OMEN 15 → crédito de API ya pagado → servicio del plan (`classes/claude_gateway.ts`) → Gemini.
`plan: false` saltea la OMEN 15 y el servicio.

## Los topes

- 120 preguntas por día (`MAX_QUESTIONS_PER_DAY`), de a una por proceso.
- El job espera 6 minutos una señal de vida y 30 una respuesta. Dos fallas seguidas y no insiste en esa corrida.
- La misma pregunta el mismo día no se repite: la respuesta queda 20 horas.
- `ANTHROPIC_GROUNDED` distinto de `1`, o `AI_LLM_PROVIDER=gemini`, la apagan.

## En la OMEN 15

- Clon parcial en `C:\Servidor\claude-worker\repo` (sólo `classes` y `scripts/claude-worker`); se pone al día con
  `main` una vez por hora. El registro es `C:\Servidor\claude-worker\worker.log`.
- El token es `~\.secrets\cambio-claude-work.token`: el HMAC-SHA256 de `API_ADMIN_TOKEN` con la etiqueta
  `cambio-uruguay/claude-work/v1`. Sólo abre esas dos rutas. Si se rota `API_ADMIN_TOKEN` hay que derivarlo otra vez.
- La tarea corre con la sesión iniciada (`Interactive`), una por vez.

## Si algo falla

- `[claude-work] la OMEN 15 no da señales` en el log del job: la máquina está apagada, sin red o sin sesión. El job
  siguió con el proveedor siguiente.
- `ninguna cuenta del plan tiene cupo`: las tres llegaron a su reserva; se libera sola.
- `HTTP 404` en `worker.log`: el token no corresponde al `API_ADMIN_TOKEN` del servidor.
