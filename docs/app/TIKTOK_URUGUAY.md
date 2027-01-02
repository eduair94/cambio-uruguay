# Videos de TikTok de Uruguay (`/videos-de-tiktok-uruguay`)

Desde el 1/1/2027. Una lista de clips vinculados a Uruguay, por sección, que se llena sola. Es aparte de la
sección de TikTok de `/videos-de-economia-uruguay` (`VIDEOS_TIKTOK.md`): aquélla es la del bolsillo, con
pocas cuentas elegidas a mano.

`currency-tiktok-uy` (`sync_tiktok_uy.ts`, minuto 54 de 01, 07, 13 y 19 UTC) hace tres cosas.

1. **Busca cuentas.** Hay tres orígenes: la lista leída a mano (`classes/tiktokuy/seeds.ts`, 103 cuentas),
   las búsquedas de `queries.ts` y las cuentas que nombra un clip ya aceptado. Las búsquedas las hace la
   OMEN 15 con la API propia de TikTok, 4 por hora.
2. **Lee las que tocan** con la inserción del creador (`classes/tiktok/creator.ts`, sin clave). Una cuenta
   que no contesta espera cada vez más. Si las diez primeras no contestan, el que falla es TikTok: la
   corrida corta y ninguna cuenta paga.
3. **Juzga cada clip nuevo** con Claude (el plan del dueño), de a 25: que sea de Uruguay y que le sirva a
   alguien. El código decide con eso (`judge.ts`).

## Qué queda afuera

`REJECT_REASONS`: lo que no es de Uruguay, política partidaria, policiales, deportes, vida privada,
publicidad, promesas de ganancia, clips sin contenido y lo ofensivo. El rechazo se guarda con su motivo, así
no se pregunta dos veces.

Una cuenta con 8 clips juzgados y menos del 10 % aceptado deja de leerse por 60 días.

## Colecciones (APP DB)

- `tiktokaccounts`: cada cuenta, de dónde salió, cuántos clips se juzgaron y cuándo toca leerla.
- `tiktokclips`: cada clip juzgado. Los publicados tienen `ok: true`, sección, una oración nuestra (`about`)
  y nuestra copia de la portada (`fotos.cambio-uruguay.com/tt/…`): las de TikTok vencen en horas.

`/api/videos/tiktok` sirve los últimos 60 días. Un clip aceptado entra además a la cola de
`VIDEO_PAGINAS.md` y puede tener su página.

## Qué no hace

- No baja ni vuelve a publicar videos: se ven en el reproductor de TikTok, que carga al tocarlos.
  Se abre en un popup (`VideosClipDialog`): en la tarjeta de un teléfono, de 145 px, encimaba sus botones.
- No dice que lo que muestra un clip sea cierto.

## Agregar o sacar una cuenta

- Sumar: una línea en `classes/tiktokuy/seeds.ts`. No hace falta leerla a mano: se juzga clip por clip.
- Sumar una búsqueda: `classes/tiktokuy/queries.ts`.
- Una sección nueva va en `classes/tiktokuy/sections.ts` y en su espejo `app/utils/tiktokUySections.ts`.

Tests: `tests/tiktokuy/`, `app/tests/unit/tiktokUy.test.ts`.
