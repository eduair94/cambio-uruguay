# Incidentes de un emisor: por qué una tarjeta va última aunque sea barata

`app/utils/issuerIncidents.ts` guarda los incidentes abiertos de un emisor (un ciberataque, una app
caída durante días) y es el único lugar donde se decide qué cambian. Nació el 27/12/2026: una semana
después del ciberataque que dejó a MiDinero sin app ni web, el ranking de débito la seguía mostrando
quinta con 65 puntos, porque la rúbrica sólo mira costos.

## La regla

Con un incidente `open` o `watch`:

1. el puntaje publicado no pasa de `INCIDENT_SCORE_CAP` (20: el tier F de todas las escalas) ni del
   peor de los que operan en esa lista (`incidentCap`), y
2. el emisor va último, también en las listas sin puntaje.

Una app que entra con la cuenta de otro emisor (`ACCOUNT_OF`: Miredpagos usa la de MiDinero) sigue la misma
regla; el aviso dice por qué y no afirma que esté caída.

El puntaje de la rúbrica no se toca: viaja en `rubricScore`, y el aviso dice los dos números donde se
muestra uno (props `score` y `rubric-score`). El veredicto empieza por el incidente y sigue con el del
producto; el «ideal para» y la primera contra salen del incidente (`withIncident`). Un texto que
recomienda al emisor (un perfil, una pregunta frecuente, una descripción) lo nombra con
`whileOperating()`. Así, **al pasar `status` a `closed` todo vuelve solo**: no se escriben ni se borran
textos a mano.

| Dónde | Cómo |
|---|---|
| `/tarjetas-de-debito-uruguay` y sus fichas, comparativas | `rankedCards()` |
| `/comprar-en-dolares-con-tarjeta-uruguay` | última de la tabla de costos |
| `/mejores-prestamos-uruguay` | `rankLenders()`, con cualquier prioridad que elija el lector |
| `/prestamos-uruguay` | último de su grupo |
| `/clonacion-de-tarjetas-uruguay` | `rankIssuers()` |
| `/tarjetas-sin-recibo-de-sueldo-uruguay` | última prepaga, y ningún perfil la recomienda |
| `/apps-economia-uruguay`, `/apps-utiles-uruguay` | cierra su grupo |
| `/apps-economia-uruguay/<app>` | aviso arriba, título «qué funciona hoy» y última entre sus hermanas |
| `/como-sacar-tarjeta` y `/como-sacar-tarjeta/<tarjeta>` | última de su grupo; aviso arriba de los pasos |
| `/comparativas/tarjetas-de-debito/<par>` | «Hoy conviene la otra», con los dos puntajes de la rúbrica |
| JSON-LD de los listados | el mismo orden que se ve |

El aviso es `<IssuerIncidentAlert issuer-id="…" />` (`compact` para una fila). Sin incidente no dibuja
nada. `tests/unit/issuerIncidents.test.ts` comprueba el último puesto en cada ranking para todo
incidente activo que se cargue, no sólo para MiDinero.

## Cargar, actualizar y cerrar

- **Cuándo**: falla confirmada por el emisor o por el regulador que dura más de un día y afecta a la
  mayoría, o una filtración confirmada. Un hilo de Reddit o la palabra del atacante no alcanzan.
- **Qué va**: `works` y `down` salen del aviso del emisor; lo que sólo afirma el atacante va en
  `unknown`, dicho como afirmación suya. Nunca un dato personal filtrado.
- **`updatedAt`** cambia sólo cuando se releyeron las fuentes.
- **Vuelta del servicio**: `watch` durante 90 días, con `summary`, `short`, `verdict`, `bestFor`,
  `works` y `down` reescritos; después `closed`.
- La nota de `/actualidad` que sigue el caso se corrige aparte, por API (`ACTUALIDAD.md`).
- **Lo único que no vuelve solo**: los resúmenes de `/paginas` (`app/utils/pageBlurbs.generated.ts`) se
  copian del sitio publicado. Volver a correr `app/scripts/page-blurbs.ts` después del deploy que abre
  el incidente y después del que lo cierra.
