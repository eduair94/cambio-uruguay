# ¿El teléfono del contacto tiene WhatsApp?

Las dos mesas de contactos (`/contactos-inmobiliarios-uruguay` y `/contactos-autos-uruguay`)
listan teléfonos que salen de los avisos: el texto del vendedor, la página de contacto de una
automotora, el botón de InfoCasas y la sesión de Mercado Libre (ver `PROPERTY_LEADS.md` y
`AUTOS_CONTACTOS.md`). Que un número esté bien escrito no dice si contesta por WhatsApp, que es como
se contacta acá. Este barrido lo pregunta.

## Job `currency-wa-check` (`sync_wa_check.ts`, cada hora a los :42)

1. Junta los números que hoy muestra alguna mesa: `carcontacts.phones.value`,
   `carcontactml.phones.value` y `propertycontacts.phone`, todos en la forma `+598…`. Un número con
   baja pedida (`carcontactoptouts`) no se consulta: la baja es "no usen mi número" y preguntarle a
   WhatsApp también es usarlo. El 0800 no se consulta.
2. Elige a quién le toca (`classes/wacheck/verdict.ts`, `pickDue`): primero los nunca consultados,
   después los vencidos. Un **sí** se revisa a los 60 días, un **no** a los 30 (un número puede
   activar WhatsApp). Una consulta sin veredicto se reintenta a la hora, a las 6 h, a las 24 h y
   después cada 3 días.
3. Pregunta al WhatsApp Checker (`POST /bulk_check?noBanStatus=1`, lotes de 250, un pedido cada
   0,7 s; `classes/wacheck/client.ts`). 429/5xx se reintentan con espera creciente y un lote que
   sigue fallando se parte en dos, tres veces como mucho. Un 401/403 corta la corrida: la clave no
   sirve.
4. Guarda en APP DB **`phonewachecks`**, un documento por NÚMERO (índice único en `phone`):
   `status` (`yes`/`no`), `type` (MOBILE/FIXED_LINE), `checkedAt`, `attemptAt`, `failures`,
   `lastError`. Va aparte de `carcontacts` porque `sync_autos` reescribe esa colección entera en cada
   publicación. La salud de la corrida queda en `phonewacheckmetas` (`key: uy-contact-whatsapp`).

Tope por corrida `WA_CHECK_MAX` (6.000), reloj `WA_CHECK_MAX_MINUTES` (40), pausa
`WA_CHECK_GAP_MS` (700); `WA_CHECK_ENABLED=0` lo apaga. Tres lotes seguidos sin ningún veredicto
cortan la corrida, que sale con 1 (Sentry abre el issue). `--dry-run` consulta 20 números y no
escribe; `--limit=N`.

## Cómo se lee la respuesta (la trampa)

`success: false` **no** quiere decir "no tiene WhatsApp". El checker lo pone también cuando el
número sí tiene WhatsApp pero el veredicto salió de la re-verificación por sesión (`rechecked`) o
de su propia base (`db`). Medido con la clave nueva el 2026-12-08: un celular con WhatsApp volvió
`{success:false, hasWhatsapp:true, rechecked:true}`. El veredicto vale si `success`, `rechecked` o
`db` es true, y entonces lo dice `hasWhatsapp`; si no, la consulta falló (`unverified`,
`NUMBER_UNAVAILABLE`, sin instancia libre) y el número queda para otra corrida. Es el mismo
criterio que usa el checker para decidir si un lote falló (`bulkCheckFailureStatus` en
`base-repo/api/services/BulkCheckService.ts`). **Una consulta fallida nunca borra un veredicto
guardado.**

## En las mesas

`app/server/utils/leadWhatsapp.ts` cruza cada fila con `phonewachecks` por `phone`
(`$lookup` con `localField`/`foreignField`: el Mongo del VPS no acepta `pipeline` junto con ellos).
Cada fila de `/api/property-leads` y `/api/car-leads` trae `whatsapp` (`true`/`false`/`null` =
todavía sin consultar) y `whatsappCheckedAt`. Filtro `wa=yes|no|unknown`: con filtro el cruce va
antes de paginar (si no, la página traería menos filas y el total no coincidiría); sin filtro, sólo
sobre la página. Los dos CSV suman la columna `whatsapp` (`si`/`no`/`sin verificar`). El
veredicto no revela el número, así que viaja igual con el teléfono censurado.

## La clave

Clave propia de este sitio en el WhatsApp Checker (rol `mega`, grant ilimitado `by owner`, emitida
el 2026-12-08 con `issue_key` de `base-repo/api`, vence 2036-12-06). Vive en el `.env` del servidor
como `WHATSAPP_CHECKER_KEY` (y opcional `WHATSAPP_CHECKER_URL`, por defecto
`https://whatsapp-proxy.checkleaked.cc`) y en la copia del dueño `~/.secrets/whatsapp-checker-cambio.env`.
**Nunca** en el repo, en un log ni en la respuesta de `/api-key-stats` (que la devuelve entera). Sin
la variable el job sale con 0 y una línea en el log. Para revocarla o emitir otra, ver
`base-repo/docs/ops/whatsapp-checker-owner-key.md`.

Lo que el checker hace con los números: los resultados enriquecen su propia base (política pública
en `whatsapp.checkleaked.cc/privacy`). Son teléfonos que los propios avisos publican, del mismo
dueño en los dos lados.
