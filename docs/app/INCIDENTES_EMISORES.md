# Incidentes de un emisor: por qué una tarjeta va última aunque sea barata

`app/utils/issuerIncidents.ts` guarda los incidentes abiertos de un emisor (un ciberataque, una app
caída durante días) y es el único lugar donde se decide qué cambian. Nació el 27/12/2026: una semana
después del ciberataque que dejó a MiDinero sin app ni web, el ranking de débito la seguía mostrando
quinta con 65 puntos, porque la rúbrica sólo mira costos.

## La regla

Con un incidente `open` o `watch`:

1. el puntaje publicado no pasa de `INCIDENT_SCORE_CAP` (20: el tier F de todas las escalas), y
2. el emisor va último, también en las listas sin puntaje.

El puntaje de la rúbrica no se toca: viaja en `rubricScore` y la ficha dice los dos números. El
veredicto, el «ideal para» y la primera contra de la ficha salen del incidente (`withIncident`), así
que **al pasar `status` a `closed` todo vuelve solo**. No se escriben textos del incidente dentro de
las fichas.

| Dónde | Cómo |
|---|---|
| `/tarjetas-de-debito-uruguay` y sus fichas, comparativas | `rankedCards()` |
| `/mejores-prestamos-uruguay` | `rankLenders()`, con cualquier prioridad que elija el lector |
| `/prestamos-uruguay` | último de su grupo |
| `/clonacion-de-tarjetas-uruguay` | `rankIssuers()` |
| `/tarjetas-sin-recibo-de-sueldo-uruguay` | última prepaga, y ningún perfil la recomienda |
| `/apps-economia-uruguay`, `/apps-utiles-uruguay` | cierra su grupo |
| `/como-sacar-tarjeta/<tarjeta>` | aviso arriba de los pasos |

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
