# El aviso a quien usa un bloqueador, y la prueba «apoyo»

Desde el 30/12/2026 (pedido del dueño). Quien bloquea los anuncios lee el sitio gratis y no lo
sostiene: el aviso le ofrece permitirlos o apoyar. Diseño:
`docs/superpowers/specs/2026-12-29-popup-bloqueador-pago-tarjeta-design.md`. El pago:
`docs/app/SIN_PUBLICIDAD.md`.

## Reglas

- **No es un muro.** Se cierra siempre (cruz, «Ahora no», tocar afuera) y no vuelve en 30 días, haga lo
  que haga la persona.
- Sale desde la segunda página con anuncios, nunca encima de otro popup ni del aviso de cookies, nunca mientras se escribe en un campo, nunca a
  un donante, en una página sin anuncios ni en un navegador nuestro (`scriptAllowed`).
- Lugares, fecha y precio son los que hace cumplir el servidor. Si la oferta de fundador cierra, el
  aviso pasa solo al precio normal.
- **Nada se llama «ad», «adblock» ni «anuncio»** en archivos, clases, claves o rutas: las listas
  públicas de los bloqueadores esconden lo que se llama así. Por eso `ApoyoDialog`, `useApoyo`,
  `/api/apoyo/paso`.

## Cómo se detecta (`app/utils/apoyo.ts`, `blockerVerdict`)

Seis segundos después de entrar a una página con anuncios:

1. El programa de anuncios verdadero deja objetos propios en la página. Si están, no hay bloqueador.
2. Algunos bloqueadores contestan con un programa vacío que dice «cargué» (`adsbygoogle.loaded`) y no
   crea esos objetos: eso es un bloqueador.
3. Si no hay nada, se pide el programa de nuevo. Falla y el propio sitio contesta en ese momento: es un
   bloqueador (extensión, Brave o DNS). Falla y el sitio tampoco contesta: es la conexión.
4. Cualquier otra cosa es «no sé» y no se muestra nada.

## Qué se cuenta

GA4 no sirve acá: la mayoría de los bloqueadores también lo bloquea. `POST /api/apoyo/paso` suma uno en
`apoyosteps` (APP DB), un documento por día y brazo; una vez por navegador, día y paso; sólo Uruguay; sin
IP ni identificador.

| Paso | Qué pasó |
|---|---|
| `revisado` / `bloquea` | se supo si había bloqueador / lo había |
| `visto` | se abrió el aviso |
| `permitir` / `permitido` | tocó «Permitir anuncios» / en la carga siguiente ya no bloqueaba |
| `apoyar` / `cerrar` | fue a la oferta / cerró |
| `oferta` | abrió `/cuenta/sin-publicidad`, venga de donde venga |
| `tarjeta` / `tarjeta-falla` | el formulario de tarjeta quedó listo / no cargó |

Los pagos salen de la base: cada orden guarda el brazo (`arm`) y si vino del aviso (`origin`).

## La prueba A/B `apoyo` (30/12/2026 al 31/1/2027)

Una sola prueba para el camino entero, porque con este tráfico dos no juntan muestra.

| | Aviso | Página del aporte |
|---|---|---|
| `a` | primero «Permitir anuncios», después el mensual fundador ($ 29) | arriba, el mensual fundador |
| `b` | primero 24 meses por un pago de $ 199, después permitir | arriba, los 24 meses |

Las dos opciones están siempre, al mismo precio para todos. Un enlace que ya dice qué ofrece
(`fundador=1`, `periodo=mes`) manda sobre el brazo.

`npm run agent_plan` la imprime y dice si toca decidir (`classes/apoyo/summary.ts`): cuando cada brazo
junta 500 avisos vistos o cuando cierra. Ganan los pagos por aviso visto si hay al menos 10; si no, las
dos salidas que sirven (volver con anuncios, abrir la oferta), con el umbral repartido entre las dos.

### Cerrar la prueba

1. Dejá en `ApoyoDialog.vue` sólo la rama del brazo ganador y en `sin-publicidad.vue` su
   `founderPath` fijo. Con `sin diferencia` queda `a`.
2. Sacá `apoyo` de `AB_TESTS` (`app/utils/abTests.ts`), de `PREPAINT_AB_SCRIPT` (`app/nuxt.config.ts`) y
   de `SCOPES` (`scripts/oneoff/ab_report.ts`). El contador y el aviso quedan.
3. En `docs/analytics/AB_TESTS.md`, pasala a cerradas con el veredicto en palabras, sin cifras de pagos.
4. Sacá su punto de `scripts/agente-diario/prompt.md`.
