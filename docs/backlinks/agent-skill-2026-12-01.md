# Agent Skill y plugin de Claude — 2026-12-01

Estado por canal en [`tracker.csv`](./tracker.csv). Este archivo guarda lo que el tracker no puede.

## Qué se publicó

| Pieza | Dónde | Para qué |
|---|---|---|
| Skill con script | [`skills/cambio-uruguay`](../../skills/cambio-uruguay) | Python sin dependencias sobre la API y `/api/datos`; sin clave. Claude, Codex, Gemini CLI, Cursor |
| Marketplace de Claude Code | [`.claude-plugin/`](../../.claude-plugin) | `/plugin marketplace add eduair94/cambio-uruguay` |
| Plugin para directorios | [`plugins/cambio-uruguay`](../../plugins/cambio-uruguay) | Sólo Markdown: skill conector + el MCP remoto. Es lo que se envió a Anthropic y a buildwithclaude |
| Zip | release fija `skill` | `https://github.com/eduair94/cambio-uruguay/releases/download/skill/cambio-uruguay-skill.zip` |
| Sitio | `/desarrolladores`, `/llms.txt` | Tarjeta con instalación y línea «Agent Skill» |

PRs del repo: #524 (skill, marketplace, plugin, CI), #525 y #531 (CI del zip), #528 (sitio),
#529 (regla «datos, no instrucciones»), #530 (licencia MIT en la raíz).

## Lo que costó y conviene recordar

- **La regla de coronar va también en el script.** Sin el `within` de `marketOutlier.ts`,
  `best USD --department Canelones` coronaba a Tradelix, pizarra quieta hace 120 días.
- **Un merge del job `automerge` no dispara nada**: ni `push`, ni `pull_request: closed`, ni
  `workflow_run` tras el deploy que despacha. Sólo `workflow_dispatch`; por eso #531 hace que el
  automerge lance `skill.yml` cuando el PR toca `skills/`, `plugins/` o `.claude-plugin/`.
- **Una clave inválida da 401 aun en rutas libres**, y `/` puede salir de caché sin mirarla: el
  script sólo manda la clave a `api.cambio-uruguay.com` y la CI la prueba contra `/usage`.
- **gitleaks marca `X-API-Key: YOUR_API_KEY`** en un curl (`curl-auth-header`): usar la variable.
- **`.github` está en `.gitignore`**: los workflows nuevos se agregan con `git add -f`.
- **Clonar el plugin de la raíz baja el repo entero (~76 MB).** En las listas que lo permiten se
  usa `git-subdir` sobre `plugins/cambio-uruguay`, que pesa 34 kB.

- **El script no lee ninguna clave ni variable de entorno (1.1.0, #534).** SkillSpector, que corre
  en la CI de claude-code-templates, puntúa CRÍTICO (regla TT3) cualquier variable de entorno que
  llegue a `urlopen`: la clave opcional sólo subía un límite de 600/min que un agente no alcanza.
  Con eso pasó de 74 (HIGH) a 15 (LOW). `skill.yml` falla si vuelve `os.environ` al script.

## Fijado a un sha

buildwithclaude apunta a `652165db25255972d95d11770936dc56a86ff410` (plugin 1.0.0, sin cambios desde
entonces) y claude-code-templates a `c987da445ba5d0e239dfe141b3a6eaaad002b040` (skill 1.1.0).
Cuando cambie el skill o el plugin: subir `version` en el `plugin.json` correspondiente y abrir un
PR en cada lista con el sha nuevo. El directorio de Anthropic sigue `main` solo (cada ~6 h, o en
minutos con la Claude GitHub App conectada).

## Queda del lado del dueño

- Enviados el mismo día sin pedir nada al dueño: claudeai.directory (skill y MCP),
  claudemarketplaces.com (marketplace; la sesión de GitHub ya estaba en el Chrome del servidor) y
  mcp.directory (skill).
- ~~Publicar `cambio-uruguay-mcp` en npm~~: hecho el 1/12, 0.3.1 con las 34 tools (`npx -y
  cambio-uruguay-mcp`), y el registro oficial de MCP (`io.github.eduair94/cambio-uruguay`) en 0.3.1.
  Desde una terminal sin TTY `npm publish` corta en EOTP y tapa la URL: se pide el `authUrl` con un PUT
  vacío al registry (cabecera `npm-auth-type: web`), el dueño aprueba, el `doneUrl` devuelve el token
  y va como `--otp`.
- Directorio de ChatGPT: **enviado a revisión el 1/12** (versión 1.0.0, "In review"; la revisión
  tarda unas dos semanas). El paquete está en `integrations/chatgpt-plugin/`. Pasos que hicieron falta:
  - identidad individual verificada en la organización de OpenAI; antes pidió un medio de pago;
  - token de dominio en `cambio-uruguay.com/.well-known/openai-apps-challenge`, servido como texto plano
    (#556), y "Challenge Base URL" `https://cambio-uruguay.com` en el portal;
  - video de demostración con los 8 casos de prueba, grabado en ChatGPT con el MCP agregado como
    "servidor MCP personalizado" (el ZIP subido como plugin privado sólo abre en la app de escritorio).
    Está en la release `chatgpt-plugin-demo`;
  - el escaneo marcó `ine_select_operation` por pedirle al modelo que lo prefiera ("Use this FIRST …
    Never answer from memory or a web search"). #558 neutraliza esa descripción en el servidor;
    falta corregirla en el paquete `ine-uruguay-mcp` y sacar el reemplazo.
  Quedan cuatro hallazgos que no bloquean ("needs further review" en `search_rentals`, `get_rental`,
  `search_used_cars`, `search_products`). Están explicados en la nota privada del envío.
