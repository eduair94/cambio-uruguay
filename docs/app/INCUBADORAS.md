# Incubadoras e ideas para retomar

Dos páginas y un job:

- `/incubadoras-de-empresas-uruguay`: qué es incubar, qué incubadoras hay, cómo se postula y qué fondos
  existen. Es contenido escrito a mano: `app/utils/startupIncubators.ts`.
- `/ideas-de-negocio-para-retomar-uruguay`: proyectos uruguayos que se detuvieron, evaluados uno por uno.
  Los datos los escribe `currency-incubadoras`; los textos fijos están en `app/utils/incubatedIdeas.ts`.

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

Cada evaluación guarda el `hash` del texto que leyó. Mientras la ficha no cambie, no se vuelve a pagar.

`reviewedEvaluations.json` es la primera tanda, leída antes de publicarse. Sirve además de semilla: el
job la usa antes de preguntar, así que llenar una base vacía no cuesta nada. Para ampliarla:
`npm run incubadoras_review` (sólo lo que falta) o `npm run incubadoras_review -- cie-ort:<slug>` (rehace
una), y después leer el diff.

## Reglas de redacción

- Nunca «fracasó» ni una explicación de por qué se detuvo.
- Sin nombres de personas, sin copiar el texto ni el logo de la ficha. Se enlaza la ficha oficial.
- Si el sitio propio del proyecto todavía responde, se avisa que puede tener dueño activo. No se enlaza.
- La ley protege la expresión y no la idea (Ley 9.739, art. 5), pero el nombre puede estar registrado.

## El job

`sync_incubadoras.ts`, miércoles 05:46 UTC (las listas cambian unas pocas veces por año). Por fuente:

- Lista un 30 % más corta que la guardada, o la mitad de las fichas caídas: no se toca nada de esa
  fuente y la corrida sale con 1.
- Hasta 20 evaluaciones nuevas. El resto queda para la semana siguiente.
- Cada proyecto se guarda apenas está listo. Los que salieron de la lista quedan con `listed: false`.

`--dry-run` lee las fuentes y no abre la base; `--json=<archivo>` guarda lo que hubiera escrito, que el app
lee en desarrollo con `INCUBADORAS_PREVIEW_FILE`.

## API

- `GET /api/incubadoras/ideas`: una fila corta por idea, las seis destacadas completas y los conteos.
  Filtrar y ordenar es del navegador: son poco más de cien filas.
- `GET /api/incubadoras/ideas/<clave>`: la evaluación completa, que se pide al abrir la ficha.

Cloudflare guarda las páginas (diez minutos, con la lista ya dentro del HTML) y no las rutas `/api` del
sitio: la caché de estas dos es la del navegador, media hora. En el servidor la lista tarda 20 a 30 ms y pesa
12 KB comprimida (medido el 23/12/2026 con 119 proyectos).

Si la base no contesta, la primera devuelve la forma vacía con
`unavailable: true` y sin caché, y la página muestra el aviso de error con «Reintentar».
