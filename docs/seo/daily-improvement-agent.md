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

`scripts/agente-diario/runner.mjs` es determinista; `claude -p` hace sólo la parte que necesita juicio.

1. **Termina lo anterior.** Todo PR abierto con rama `diaria/*` se lleva hasta un final antes de
   empezar algo nuevo.
2. Deja `main` limpio, instala dependencias si cambiaron y arma el contexto privado FUERA del repo:
   el plan (`npm run agent_plan` en el VPS, por una clave SSH de comando forzado), la deuda libre, los
   PRs abiertos y las corridas anteriores.
3. El agente elige, edita, prueba (tests enteros y navegador propio) y commitea **en local**. Describe
   el PR en `contexto/pr.json`. No recibe el token de GitHub en su entorno.
4. El script revisa lo entregado (árbol limpio, ninguna ruta protegida), empuja y abre el PR, nunca en
   borrador.
5. Espera el merge automático. Un conflicto o un check en rojo vuelven al agente, hasta dos veces; si
   GitHub nunca lanzó los checks, cierra y reabre el PR. Si no hay arreglo, lo **cierra con el motivo**
   y sus rutas quedan libres.
6. Espera el deploy, pide cada ruta declarada en producción y avisa por Telegram cómo terminó.

La segunda red está en CI: el job `automerge` de `deploy.yml` marca listo y mergea un PR de rama
`diaria/*` aunque llegue en borrador. Para frenar uno a propósito: etiqueta `no-automerge`.

| tarea de Windows | hora (Montevideo) | qué hace |
|---|---|---|
| `Agente-Cambio-pagina` | 03:00 | una página nueva, si hay una consulta que la justifique; si no, una mejora |
| `Agente-Cambio-mejora` | 13:00 | una mejora sobre lo que existe |

No hace nada si no hay nada que valga la pena: un PR de relleno ensucia el libro de cambios.

## Instalación y operación

Todo vive en `C:\Servidor\Agentes`: `cambio-uruguay\` (clon propio), `cli\` (Claude Code y el MCP del
navegador), `contexto\`, `logs\` (uno por corrida), `corridas.jsonl` (el historial) y `agente.env`.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\agente-diario\install.ps1 -Activar   # instalar o actualizar
node scripts\agente-diario\runner.mjs --modo=mejora --dry-run                         # sin Claude ni PR
node scripts\agente-diario\runner.mjs --solo-drenar                                   # sólo terminar lo abierto
```

`agente.env`, legible sólo por su usuario. Los dos primeros se cargan con `scripts/agente-diario/credenciales.ps1`, que no los muestra y los prueba antes de guardar:

| variable | qué es |
|---|---|
| `CLAUDE_CODE_OAUTH_TOKEN` | `claude setup-token`; dura un año y usa el cupo del plan |
| `GH_TOKEN` | token fino de GitHub, SÓLO este repo: Contents y Pull requests (escritura), Actions (lectura). Sin Workflows: no puede tocar `.github/` |
| `PLAN_SSH_TARGET`, `PLAN_SSH_PORT` | el VPS, con la clave `plan_ed25519` |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | opcionales: los avisos |

En el VPS, la clave del plan va en `authorized_keys` con un comando forzado, así que no sirve para
otra cosa:

```
restrict,from="<rango de casa>",command="cd /root/cambio-uruguay && npm run -s agent_plan" ssh-ed25519 …
```

El script corre desde su propio clon y se pone en `main` al empezar: un cambio a `scripts/agente-diario/`
se aplica en la corrida siguiente a su merge, sin reinstalar.

## Límites

- El informe del plan no imprime montos, y el prompt prohíbe copiar el contexto al repo, que es público.
- El navegador es un Chrome sin cabeza y sin sesiones. No usa el Chrome del dueño, que tiene abiertas
  cuentas de pago.
- Corre como el usuario del mini PC, sin permisos de administrador. No es un sandbox: un texto hostil
  de la web que convenza al agente puede leer lo que ese usuario lee. Por eso las credenciales son
  propias, mínimas y revocables una por una.
- El cupo del plan de Claude es compartido. Sin cupo, la corrida avisa y la retoma el próximo horario.
