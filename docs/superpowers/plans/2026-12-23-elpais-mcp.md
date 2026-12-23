# El País MCP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Buscar y leer notas públicas y premium de El País mediante la sesión del dueño, con síntesis propia filtrada por IA como única salida publicable.

**Architecture:** MCP stdio privado sin dependencias. Módulos puros para RSS/HTML/cuotas; un adaptador CDP que abre una pestaña propia por operación en el Chrome de la OMEN 15; un servidor MCP fino con cuatro herramientas. Actualidad aplica el filtro editorial existente más las reglas anti-republicación literal.

**Tech Stack:** Node.js 22+ ESM, `fetch`, `WebSocket`, `node:test`, Chrome DevTools Protocol, MCP JSON-RPC sobre stdio.

**Spec:** `docs/superpowers/specs/2026-12-23-elpais-mcp-design.md`

## Global Constraints

- Nuevo paquete privado `elpais-mcp/`; cero dependencias, ningún build, API pública, cron o despliegue en VPS.
- Herramientas exactas: `elpais_latest`, `elpais_search`, `elpais_read`, `elpais_status`.
- CDP configurable por `ELPAIS_CDP_URL`; por defecto `http://127.0.0.1:19222`. En la OMEN 15 se configura `http://127.0.0.1:9222`. Nunca abrir otro túnel ni usar otro Chrome.
- Topes por día de Montevideo: 10 búsquedas y 30 lecturas; RSS sin costo. Estado local en `elpais-mcp/.data/usage.json`, gitignored. `ELPAIS_USAGE_FILE` lo reemplaza en pruebas.
- No persistir texto, URLs leídas, consultas, cookies ni credenciales. Sólo `{day, searches, reads}`.
- Una pestaña nueva por búsqueda/lectura y cierre en `finally`, también tras errores. Una operación CDP a la vez por proceso.
- Sólo `https:` y host `elpais.com.uy` o `www.elpais.com.uy`; rechazar otras URLs antes de abrir Chrome.
- El texto premium va al agente, nunca a logs ni al repositorio. El newsletter permanece sin cambios.
- Sin publicar notas durante la verificación técnica. El País por sí solo nunca habilita una publicación.

## Review Focus

1. JSON-LD con `@graph`, arrays, entidades escapadas o `isAccessibleForFree:false` → extraer el cuerpo completo y marcar premium: Task 1.
2. Redirección a SSO/Evolok, página de login o artículo sin cuerpo → error de sesión/contenido, sin reintento ni salida parcial: Tasks 1 y 2.
3. URL externa, `javascript:`, credenciales en la URL o `/search?q=` pasado a `elpais_read` → rechazo antes de CDP: Task 1.
4. Dos días distintos en Montevideo y procesos que comparten archivo → reinicio diario y consumo serializado sin superar 10/30: Task 1.
5. Error de navegación o extracción → la pestaña se cierra y stderr no contiene el cuerpo del artículo: Task 2.
6. RSS vacío/mal formado y resultados repetidos o no periodísticos → lista vacía/controlada y deduplicación: Task 1.

---

### Task 1: Parsers y cuota diaria

**Files:**
- Create: `elpais-mcp/package.json`, `elpais-mcp/.gitignore`
- Create: `elpais-mcp/lib/content.mjs`
- Create: `elpais-mcp/lib/usage.mjs`
- Test: `elpais-mcp/test/content.test.mjs`, `elpais-mcp/test/usage.test.mjs`

**Interfaces:**
- Produces:
  - `parseRss(xml: string): Array<{title,url,publishedAt,category,paywallType}>`
  - `parseSearchItems(items: unknown): Array<{title,url}>`
  - `parseArticle(html: string, url: string): {title,url,body,premium,publishedAt,author}`
  - `validateArticleUrl(raw: unknown): string`
  - `isLoginPage(html: string, url: string): boolean`
  - `consumeUsage(kind: 'search'|'read', now?: Date): {day,searches,reads}`
  - `readUsage(now?: Date): {day,searches,reads}`

- [ ] **Step 1: Escribir tests fallidos de contenido**
  - RSS con CDATA y entidades devuelve título, URL y `paywallType`; RSS inválido devuelve `[]`.
  - Resultados con duplicados, `/search`, enlaces externos y títulos vacíos devuelven sólo artículos únicos de El País, máximo 20.
  - JSON-LD `NewsArticle` directo y dentro de `@graph` extrae `articleBody`; `isAccessibleForFree:false` o `paywallType` no vacío marca `premium:true`.
  - `articleBody` como array se une con saltos; HTML escapado se decodifica; ausencia de cuerpo o login SSO/Evolok lanza error específico, sin devolver texto parcial.
  - `validateArticleUrl` acepta una nota HTTPS de El País y rechaza HTTP, otro host, `javascript:`, usuario/clave y `/search`.
- [ ] **Step 2: Escribir tests fallidos de cuota**
  - Con archivo temporal: 10 búsquedas pasan y la 11.ª lanza `tope diario de búsquedas`; 30 lecturas pasan y la 31.ª lanza `tope diario de lecturas`.
  - El día se calcula en `America/Montevideo`; al cambiar el día los contadores vuelven a cero.
  - Ocho llamadas concurrentes de cada tipo terminan con exactamente `{searches:8,reads:8}`.
- [ ] **Step 3: Ejecutar y comprobar el rojo**

Run: `node --test elpais-mcp/test/*.test.mjs`
Expected: FAIL porque los módulos no existen.

- [ ] **Step 4: Implementar parsers y cuota**
  - `content.mjs`: parsing XML/JSON-LD y normalización sin bibliotecas; ninguna expresión regular sobre todo el DOM para extraer artículos si existe JSON-LD.
  - `usage.mjs`: escritura atómica y cerrojo de archivo para lectura-modificación-escritura; no guardar argumentos ni errores.
  - `package.json`: `"private":true`, `"type":"module"`, scripts `start`, `test`, `smoke`; `.gitignore` con `.data/`.
- [ ] **Step 5: Ejecutar y comprobar el verde**

Run: `npm test --prefix elpais-mcp`
Expected: todos los tests PASS.

### Task 2: Adaptador CDP y servidor MCP

**Files:**
- Create: `elpais-mcp/lib/browser.mjs`
- Create: `elpais-mcp/index.mjs`
- Create: `elpais-mcp/smoke.mjs`
- Test: `elpais-mcp/test/protocol.test.mjs`

**Interfaces:**
- Consumes: Task 1 completa.
- Produces:
  - `searchElPais(query: string): Promise<Array<{title,url}>>`
  - `readElPaisArticle(url: string): Promise<Article>`
  - `fetchLatest(): Promise<Array<RssItem>>`
  - MCP stdio compatible con `initialize`, `ping`, `tools/list`, `tools/call`.

- [ ] **Step 1: Escribir test de protocolo**
  - Arrancar `index.mjs` como proceso hijo; `initialize` identifica `elpais` y declara el filtro editorial; `tools/list` devuelve exactamente las cuatro herramientas con `readOnlyHint:true`.
  - `elpais_read` con una URL externa devuelve `isError:true` sin intentar CDP; `elpais_status` devuelve los contadores del día sin red.
  - Una consulta vacía y una herramienta inexistente devuelven error controlado, no cierran el proceso.
- [ ] **Step 2: Ejecutar y comprobar el rojo**

Run: `node --test elpais-mcp/test/protocol.test.mjs`
Expected: FAIL porque el servidor no existe.

- [ ] **Step 3: Implementar CDP y MCP**
  - Adaptar el patrón mínimo de LinkedIn: `/json/version`, `Target.createTarget`, `Target.attachToTarget`, `Page.enable`, `Runtime.enable`, `Page.navigate`, `Runtime.evaluate`; tiempo máximo 30 s por operación y `Target.closeTarget` en `finally`.
  - `searchElPais`: `/search?q=<query>` y extracción DOM de enlaces con texto; `readElPaisArticle`: `document.documentElement.outerHTML` y `parseArticle`. Detectar URL final SSO/login antes de extraer.
  - `fetchLatest`: `https://www.elpais.com.uy/rss/latest`, 20 s, sin CDP ni cuota.
  - `index.mjs`: cola por proceso, `consumeUsage` antes de cada operación, salidas JSON/texto y errores concisos. Nunca imprimir HTML/cuerpo en stderr.
  - `smoke.mjs`: mismo patrón que LinkedIn, permite inicializar/listar y llamar una herramienta con JSON.
- [ ] **Step 4: Ejecutar pruebas y humo**

Run: `npm test --prefix elpais-mcp && node elpais-mcp/smoke.mjs`
Expected: tests PASS; humo lista las cuatro herramientas y termina.

Run: `node elpais-mcp/smoke.mjs elpais_latest '{}'`
Expected: hasta 20 titulares públicos o un error de red explícito; ninguna apertura de Chrome.

### Task 3: Documentación, reglas del consumidor y revisión

**Files:**
- Modify: `AGENTS.md` (directorio privado `elpais-mcp/`)
- Create: `elpais-mcp/README.md`
- Modify fuera del repo: `C:/Users/airau/.claude/tools/clarity-sentry-sweep-runner/prompt-actualidad.md`
- Modify fuera del repo: `C:/Users/airau/.claude/tools/scheduled-agents/actualidad/NOTES.md`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces: configuración y filtro editorial documentados para la tarea Actualidad.

- [ ] **Step 1: Documentar el paquete**
  - README con herramientas, topes, variables, instalación local, humo y las seis reglas de síntesis del spec. Explicar que el login lo hace el dueño y que una sesión inválida exige avisar, no reintentar.
  - AGENTS: registrar `elpais-mcp/` como MCP privado stdio, nunca desplegado ni publicado.
- [ ] **Step 2: Integrar Actualidad**
  - En Fase 2 permitir `elpais_latest`, hasta dos `elpais_search` y las lecturas necesarias dentro del tope; El País es pista y fuente de prensa, no fuente oficial.
  - En Fase 4 exigir el filtro del spec: contraste, escritura desde cero, sin párrafos/citas extensas, enlace como prensa y descarte si El País es la única fuente. No modificar el newsletter.
  - NOTES: registrar fecha, tope y qué hacer si falta sesión, dentro del presupuesto de 30 KB.
- [ ] **Step 3: Revisión completa**
  - `git diff --check`, diff completo y `node ~/.claude/skills/pre-landing-review/scripts/gate-diff.mjs --base origin/main`.
  - `npm test --prefix elpais-mcp` y humo nuevamente; verificar que ningún archivo contiene cookies, HTML descargado ni cuerpos de prueba reales.
- [ ] **Step 4: PR y distribución**
  - Commit sólo de los archivos propios en rama `feat/elpais-mcp`, PR listo contra `main` y automerge. El paquete no activa build de app/backend.
  - Configurar el MCP local de Claude/Kilo y preparar su copia en la OMEN 15 desde la rama mergeada; no reiniciar Chrome ni abrir túneles.

### Task 4: Sesión y lectura premium real

**Files:**
- Modify si hace falta: `elpais-mcp/lib/browser.mjs`, `elpais-mcp/lib/content.mjs` y sus tests.

**Interfaces:**
- Consumes: Tasks 1–3 y login manual del dueño en el Chrome compartido.

- [ ] **Step 1: Verificar lo público sin gastar Chrome**
  - `elpais_latest` y `elpais_status` por `smoke.mjs`; confirmar contadores iniciales/correctos.
- [ ] **Step 2: Login del dueño**
  - Abrir una pestaña propia en `https://sso.elpais.com.uy/cas/login` dentro del Chrome de la OMEN 15. El dueño escribe sus credenciales; el agente no las lee ni las guarda.
- [ ] **Step 3: Verificación real**
  - Una `elpais_search` con `dolar`, una lectura pública y una premium seleccionada de resultados/RSS. Confirmar cuerpo completo, marca premium y cierre de la pestaña.
  - Si el HTML premium difiere, agregar fixture sintético representativo, ajustar el parser y repetir Task 1–3 antes de una segunda lectura.
- [ ] **Step 4: Cierre**
  - `elpais_status` confirma consumo; cerrar todas las pestañas propias. No publicar ninguna nota. Informar herramienta, pruebas, lectura premium y límites; Actualidad podrá usarla en su próxima corrida.
