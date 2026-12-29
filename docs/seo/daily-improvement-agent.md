# Ejecutor diario de mejoras

El job `currency-revenue-plan` **mide y prioriza**. Esta es la otra mitad: un agente que toma un ítem,
lo termina, lo prueba y lo publica. Corre en el mini PC desde diciembre de 2026.

## Por qué se mudó de la nube (auditoría del 2/12/2026)

Había dos tareas de claude.ai que nadie miraba juntas, en dos cuentas distintas: «mejora diaria de
ingreso (PR)» a las 13:00 y «SEO diario + 1 página nueva» a las 03:00.

- **Nueve PRs se quedaron en borrador** entre el 22/11 y el 2/12 (#368, #389, #411, #439, #450, #468,
  #480, #546 y #566). El prompt decía «la decisión de desplegar es del dueño», que dejó de ser cierto
  el 24/9 cuando nació el job `automerge`; el agente unas veces lo leía como «abrí un borrador» y
  otras no, y la compuerta saltea los borradores.
- **Cada borrador reservaba sus rutas.** La corrida del 2/12 encontró nueve de once páginas libres ya
  reclamadas por borradores y trabajó con las dos que quedaban.
- **El mismo trabajo se hizo dos veces.** La descripción de la portada y la de tarjetas, curadas en el
  borrador #468, se volvieron a escribir el 1 y el 2/12; tres títulos de herramienta de #368, el 1/12.
- **Trabajaba a ciegas**: sin el plan privado, sin los veredictos del libro de cambios y sin navegador.
  Con los pozos de deuda SEO casi pagados, sólo le quedaba retocar descripciones.
- **Repetía lo que el libro ya había medido como malo.** Los retoques de título y descripción, que el
  prompt ponía primero, terminaron en «empeoró» muchas más veces que en «mejoró»; las páginas nuevas,
  ninguna. El agente no podía leer los veredictos.
- **Tres corridas (25 a 27/11) se perdieron** por el límite semanal del plan, sin que nadie avisara.

Siete de los nueve se integraron juntos, sin lo que ya estaba repetido en `main`. Los otros dos (#389 y
#411) eran retoques de snippet del tipo que el libro midió en contra, y se cerraron.

## Cómo funciona

Dos **tareas del Programador de Windows en la OMEN 15** lanzan cada corrida en el mini PC por ssh: la
programación vive en una PC y el trabajo (clon, credenciales, RAM) en la otra. Usan el cupo del plan, no
la API: la OMEN 15 le pasa al mini PC, al arrancar, el token de acceso de una de sus cuentas de Claude, que
no queda guardado en el mini PC, y Claude Code no lo deja ver a los comandos del agente. Cada corrida abre
una sesión de Claude Code sin interfaz (`claude -p`, modo `dontAsk`) que lee `prompt.md` y llama a
`scripts/agente-diario/runner.mjs`, que hace todo lo determinista:

| tarea (OMEN 15) | hora (Montevideo) | qué hace |
|---|---|---|
| `Diario-Cambio-Pagina` | 03:00 | una página nueva, si hay una consulta que la justifique; si no, una mejora |
| `Diario-Cambio-Mejora` | 13:00 | una mejora sobre lo que existe |

Hasta el 9/12/2026 eran tareas programadas de Claude Desktop en el mini PC. El programador de Desktop se
trabó el 8/12 y se salteó un día entero sin que nadie lo notara; por eso pasaron al Programador de Windows.

1. **`preparar`** termina primero lo abierto: todo PR de rama `diaria/*` se lleva hasta un final antes de
   empezar algo nuevo. Después deja `main` limpio y arma el contexto privado FUERA del repo: el plan
   (`npm run agent_plan` en el VPS, por una clave SSH de comando forzado; desde el 10/12/2026 termina con
   los conteos de usuarios, listas y aportes de `classes/audience/`, ver `docs/app/USUARIOS_Y_APORTES.md`), la deuda libre, los PRs
   abiertos y las corridas anteriores.
2. **El agente** elige, edita, prueba (tests enteros y navegador propio) y commitea en local. Describe el
   PR en `contexto/pr.json`.
3. **`entregar`** revisa lo entregado (árbol limpio, ninguna ruta protegida), empuja, abre el PR, nunca en
   borrador, y lo sigue. Un conflicto o un check en rojo vuelven al agente, hasta dos veces; si GitHub
   nunca lanzó los checks, cierra y reabre el PR. Lo que no tiene arreglo se **cierra con el motivo** y sus
   rutas quedan libres. Después del merge espera el deploy, pide cada ruta declarada en producción y
   avisa por Telegram.

Cada llamada dura menos de diez minutos, que es lo que espera una herramienta de Claude, y termina con una
línea `ESTADO: …` que dice cómo seguir. Lo que pasa entre llamadas vive en `estado.json`: si la sesión se
corta, la corrida siguiente la retoma.

La segunda red está en CI: el job `automerge` de `deploy.yml` marca listo y mergea un PR de rama
`diaria/*` aunque llegue en borrador. Para frenar uno a propósito: etiqueta `no-automerge`.

**Encargos con fecha.** Un archivo `C:\Servidor\Agentes\puntuales\2026-12-10-tributos.md` es un trabajo puntual:
desde ese día, la corrida `mejora` lo hace en vez de elegir, de a uno por día, y al terminar lo mueve a
`hechos\`. Reemplazan a las tareas de una sola vez que corrían en la nube. Viven fuera del repo.

No hace nada si no hay nada que valga la pena: un PR de relleno ensucia el libro de cambios.

**Pasada de verificación** (desde el 20/12/2026). Cada corrida `mejora` compara dos páginas ya publicadas
con su fuente oficial, leída ese día: las que publicó una corrida en el último mes primero, después las
que llevan una cifra atada al año y las de más visitas. Un dato mal o vencido se corrige con su test. Si
dos fuentes oficiales no coinciden, se busca la norma que desempata y se cita en la página; si no la hay,
se publican las dos versiones con `SourceDiscrepancyAlert` (`app/utils/sourceDiscrepancy.ts`), nunca una
elegida en silencio. También revisa las etiquetas de menú traducidas de las páginas que creó una corrida,
contra la de una página hermana en cada idioma. Nació de una revisión a mano de cuatro páginas: la sede
de una oficina con dos direcciones oficiales, una pregunta que dos páginas de un ministerio contestan
distinto y nueve etiquetas traducidas con otro sustantivo que su hermana. El agente anota lo que miró en
`contexto/verificadas.json`; `entregar` lo pasa a `verificadas.jsonl` (haya PR o no) y `preparar` deja
el resumen en `contexto/verificadas.txt`, la página verificada hace más tiempo arriba: así rota.

**Vigilancias** (desde el 28/12/2026). Datos que van a cambiar sin fecha conocida: cada corrida `mejora` lee la
fuente oficial y, si el cambio ocurrió, corrige todas las páginas en el PR del día, sin esperar a nadie. Hoy hay
una: el registro de identidad de la Aduana para la franquicia, voluntario hasta que la Aduana comunique lo
contrario. Se agregan y se sacan en `prompt.md`, sección «Vigilancias».

## Instalación y operación

```powershell
powershell -ExecutionPolicy Bypass -File scripts\agente-diario\install.ps1       # instalar o actualizar
powershell -ExecutionPolicy Bypass -File scripts\agente-diario\credenciales.ps1  # el token de GitHub
```

Las tareas de la OMEN 15 y sus lanzadores viven fuera de este repo, con las demás tareas programadas del
dueño. Cada corrida deja su salida en `C:\Servidor\Agentes\logs\omen15\` de la OMEN 15; los pasos del
script, en `logs\` del mini PC. En el mini PC no hay que abrir nada: no necesita sesión de Claude propia.

Todo vive en `C:\Servidor\Agentes`: `cambio-uruguay\` (clon propio), `bin\` (la copia del script que corre;
`preparar` la renueva desde `main`, así que un cambio mergeado se aplica en la corrida siguiente), `cli\` (el
MCP del navegador), `contexto\`, `logs\`, `estado.json`, `corridas.jsonl`, `verificadas.jsonl` y `agente.env`, legible sólo por
su usuario:

| variable | qué es |
|---|---|
| `GH_TOKEN` | token fino de GitHub, SÓLO este repo: Contents y Pull requests (escritura), Actions (lectura). Sin Workflows: no puede tocar `.github/` |
| `PLAN_SSH_TARGET`, `PLAN_SSH_PORT` | el VPS, con la clave `plan_ed25519` |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | los avisos, por el bot de administración del sitio |

Desde el 20/12/2026 hay además `tools\dataforseo\` y `dataforseo.env`: la herramienta de datos de búsqueda
(volumen por consulta, página de resultados de Uruguay, brecha contra un competidor) que usan las demás
tareas del dueño, con su propio tope mensual y su registro de gasto en `logs\dataforseo-spend.jsonl`. No
sale de este repo: la copia el dueño desde su caja, y hay que volver a copiarla si la herramienta o la clave
cambian. A diferencia de las otras credenciales, ésta no es propia del ejecutor (es la de la cuenta): lo
que arriesga es el saldo prepago.

`Diario-Vigilar`, otra tarea de la OMEN 15, corre `runner.mjs vigilar` en el mini PC a las 20:00 y avisa por
Telegram si hoy alguna corrida no terminó: OMEN 15 apagada, sesión vencida o plan sin cupo.

En el VPS, la clave del plan va en `authorized_keys` con `restrict`, `from=` (las IP de casa) y
`command="/usr/local/sbin/agent-plan"`, que sólo corre `npm run -s agent_plan`: no sirve para otra cosa.

## Límites

- El informe del plan no imprime montos, y el prompt prohíbe copiar el contexto al repo, que es público.
- El navegador es un Chrome sin cabeza y sin sesiones. No usa el Chrome del dueño, que tiene abiertas
  cuentas de pago.
- Corre una corrida a la vez: si la anterior sigue en curso, un candado en el mini PC saltea la nueva.
- `.claude/settings.local.json` del clon permite las herramientas sin preguntar y niega `git push`, `gh`,
  leer las credenciales (`agente.env`, la clave del plan y `dataforseo.env`), los conectores de la cuenta (Gmail, Composio) y el control del Chrome y del escritorio. Es una baranda y no un sandbox: un texto hostil de la web que convenza al agente
  puede ejecutar comandos como ese usuario. Por eso las credenciales son propias, mínimas y revocables.
- El cupo del plan es compartido con el uso interactivo de la cuenta.
