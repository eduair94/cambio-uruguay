# Incubadoras e ideas para retomar

Dos páginas, una por proyecto y un job:

- `/incubadoras-de-empresas-uruguay`: qué es incubar, qué incubadoras hay, cómo se postula y qué fondos
  existen. Es contenido escrito a mano: `app/utils/startupIncubators.ts`.
- `/ideas-de-negocio-para-retomar-uruguay`: proyectos uruguayos que se detuvieron, evaluados uno por uno.
  Los datos los escribe `currency-incubadoras`; los textos fijos están en `app/utils/incubatedIdeas.ts`.
- `/ideas-de-negocio-para-retomar-uruguay/<slug>`: un proyecto entero. Por qué se detuvo, qué era, qué se
  publicó sobre él y si conviene retomarlo. Lo arma `app/utils/ideaPage.ts`.

## De dónde salen los proyectos

| Fuente | Qué publica | Qué significa |
|---|---|---|
| CIE de la ORT | la lista «Emprendimientos suspendidos» y una ficha por proyecto | «suspendido» es la palabra del CIE; no publica el motivo |
| ANII | su buscador de proyectos, con el estado del apoyo | «renunciaron» es al APOYO: la empresa puede seguir |

De ANII entran sólo las fichas con un resumen de verdad (`MIN_SUMMARY`): la mayoría dice «No aplica» o
«Resumen no disponible». Una fuente nueva es un archivo en `classes/incubadoras/sources/` que implementa
`IdeaSource`, más su entrada en `sources/index.ts` y en `IDEA_SOURCES` (`app/utils/ideaEvaluation.ts`);
`tests/incubadoras/parity.test.ts` falla si las dos listas no coinciden.

## Cómo se evalúa

1. Claude (el Opus más nuevo) lee la ficha y devuelve cinco notas de 0 a 3, un camino posible y seis
   frases. No devuelve ningún puntaje.
2. `classes/incubadoras/rubric.ts` calcula el puntaje (pesos por nota) y el camino. Los pesos se muestran
   en la página, y están repetidos en el app con test de paridad.
3. Una respuesta con montos o porcentajes se rechaza: el modelo no los puede saber.
4. Cannabis y apuestas (`outOfScope`) no se publican, y la página dice cuántas son.

Cada evaluación guarda el `hash` del texto que leyó. Mientras la ficha no cambie, no se vuelve a preguntar.

Todas viven en `reviewedEvaluations.json` y se leen antes de publicarse. El job semanal no llama a la IA: lista
en su log lo que falta. Las escribe el Claude CLI (`classes/claude_cli.ts`), con el plan de quien lo corre y
nunca con una clave de API: la primera tanda, por API, gastó en una noche el crédito del mes. Para ampliarla:
`npm run incubadoras_review -- evaluations` (sólo lo que falta) o
`npm run incubadoras_review -- evaluations cie-ort:<slug>` (rehace una), y después leer el diff.

## Cómo se investiga cada proyecto

`research.ts` le pide a Claude, con búsqueda web, qué se publicó sobre el proyecto. Cada dato vuelve con la
frase textual y la dirección de la página. Después `verify.ts` abre esa página (la de hoy y, si no alcanza,
la copia de Internet Archive) y descarta el dato si:

- la frase no está, o la página no se pudo leer;
- la página habla de otra cosa: un homónimo de otro país es el error más común;
- el año o una cifra del dato no aparecen en la página;
- el dato o la frase nombran a quienes lo hicieron.

Un dato perdido es mejor que uno falso: en la primera tanda se descartaron unos cuatro de cada diez.

La página contesta «¿por qué se detuvo?» en este orden (`stopReading`):

1. Hay señales comprobadas de que sigue activo: lo dice primero.
2. Una fuente publicó el motivo: lo cita con su enlace.
3. Nadie lo publicó: lo dice, con el día en que se buscó. «Cerró» no es un motivo.

Se indexa sólo la que cita dos o más páginas de afuera (`isIdeaIndexable`); el resto lleva
`noindex, follow` y no va al sitemap, porque dice poco más que la ficha oficial.

Todas viven en `reviewedDossiers.json`, leídas antes de publicarse. Para ampliarla, también por el CLI:
`npm run incubadoras_review -- dossiers [clave…]`. Cada respuesta de la IA queda en
`.scratch/data/incubadoras-answers/` antes de verificarse, así que volver a verificar no cuesta nada.

## Reglas de redacción

- Nunca «fracasó». El motivo, sólo si alguien lo publicó, con la cita; nunca uno supuesto. Lo difícil de la
  idea es una lectura nuestra y la página aclara que no es el motivo.
- Sin nombres de personas, sin copiar el texto ni el logo de la ficha. Se enlaza la ficha oficial.
- Si el sitio propio del proyecto todavía responde, se avisa que puede tener dueño activo. Se enlaza sólo
  desde la página del proyecto, con `nofollow`.
- La ley protege la expresión y no la idea (Ley 9.739, art. 5), pero el nombre puede estar registrado.

## El job

`sync_incubadoras.ts`, miércoles 05:41 UTC (las listas cambian unas pocas veces por año). Por fuente:

- Lista un 30 % más corta que la guardada, o la mitad de las fichas caídas: no se toca nada de esa
  fuente y la corrida sale con 1.
- Una ficha nueva se guarda sin evaluación (la página todavía no la muestra) y una con el texto cambiado
  sigue con la anterior. Las dos salen en el log como «pendientes», con el comando que las completa. Una
  investigación se repite al año: también la elige ese comando.
- Cada proyecto se guarda apenas está listo. Los que salieron de la lista quedan con `listed: false`.

`--dry-run` lee las fuentes y no abre la base; `--json=<archivo>` guarda lo que hubiera escrito, que el app
lee en desarrollo con `INCUBADORAS_PREVIEW_FILE`.

## API

- `GET /api/incubadoras/ideas`: una fila corta por idea, las seis destacadas completas y los conteos.
  Filtrar y ordenar es del navegador: son poco más de cien filas.
- `GET /api/incubadoras/ideas/<slug>`: el proyecto entero, con otros tres de su rubro. Lo piden su página y
  el popup. No existe → 404; la base no contesta → 503.

Cloudflare guarda las páginas (diez minutos, con la lista ya dentro del HTML) y no las rutas `/api` del
sitio: la caché de estas dos es la del navegador, media hora. En el servidor la lista tarda 20 a 30 ms y pesa
12 KB comprimida (medido el 23/12/2026 con 119 proyectos).

Si la base no contesta, la primera devuelve la forma vacía con
`unavailable: true` y sin caché, y la página muestra el aviso de error con «Reintentar».
