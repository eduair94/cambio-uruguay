# ¿El teléfono del contacto tiene WhatsApp? Y qué muestra su perfil

Las mesas de contactos (`/contactos-inmobiliarios-uruguay`, `/contactos-autos-uruguay` y
`/contactos-productos-uruguay`) listan teléfonos que salen de los avisos: el texto del vendedor, la página de contacto de una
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

## El perfil (desde el 9/12/2026)

Después de los veredictos, la misma corrida lee el **perfil** de los números con WhatsApp
(`GET /number/{n}`, `fetchProfile` en `client.ts`): hasta `WA_PROFILE_MAX` (150) por corrida, uno
cada `WA_PROFILE_GAP_MS` (1,5 s), dentro del mismo reloj. Primero los nunca leídos y después los
de más de 30 días; una lectura fallida espera 6 h, 24 h y después 3 días, y nunca borra el perfil
guardado. Cinco seguidas sin respuesta cortan el paso (se sigue la hora que viene). Se guarda en el
mismo documento de `phonewachecks` (`profile`, `profileAt`, `profileAttemptAt`,
`profileFailures`, `profileError`) con `$set` y sin upsert, así nunca pisa el veredicto.

`pickProfile` (`classes/wacheck/profile.ts`) es una **lista blanca** campo por campo:

- de toda cuenta: nombre de perfil, «info» y sus últimas cinco versiones con fecha, la foto
  (`urlImage`, la copia estable del checker; nunca la URL firmada de `pps.whatsapp.net`, que vence),
  si es cuenta de empresa, empresa grande o verificada;
- de una cuenta de empresa: nombre comercial, descripción, rubros, correo, sitios (sólo URLs http/s
  de verdad: el campo lo escribe la empresa y trae correos), dirección, la ubicación SÓLO si la
  empresa la marcó (el checker manda 0,0 y un geocodificado de la dirección que no se publica como
  si fuera suyo), horario (sin «specific_hours» vacío, que es «no lo cargó»), desde cuándo es
  empresa, nivel de verificación, si es oficial y si está vinculada a Facebook.

**Nunca** se guarda el análisis facial del checker (edad, género y etnia que una IA infiere de la
foto: el propio checker se lo saca a sus clientes de RapidAPI), ni las marcas internas, filtraciones,
operador u otras búsquedas. El log del dry-run imprime la clase de cuenta, no nombres ni «info».

## El popup

En las mesas, el botón de WhatsApp de cada fila (verde si el número tiene WhatsApp) abre
`components/LeadWhatsappDialog.vue`, que pide `/api/lead-whatsapp?vertical=viviendas|autos&id=…`.
La fila se identifica por su aviso (`listingId` de viviendas, `key` de autos) y el teléfono se
resuelve en el servidor, como en la tabla; el pedido va con el token de la sesión (`authFetch`).
`whatsappDetail` (`app/server/utils/leadWhatsapp.ts`) aplica **el mismo permiso que el teléfono**:

- con el número completo (aporte sin anuncios o cuenta del equipo): el perfil entero y el botón
  «Escribir por WhatsApp» (`wa.me`, con un primer mensaje que nombra el aviso);
- censurado: sólo el veredicto, el tipo de línea, la fecha de la consulta y si es cuenta de empresa
  — nada que identifique al número ni a la persona — y el botón apagado con la invitación al aporte.

El perfil de un número que dejó de tener WhatsApp no se muestra. Los datos van en la grilla
compartida `components/FactsGrid.vue` (la misma de la vista rápida de los directorios). La mesa
filtra además por veredicto (selector «WhatsApp», `wa=yes|no|unknown`).

Con el número completo el pie suma «Llamar» (`tel:`) al lado de «Escribir por WhatsApp».

**La ficha de un auto** abre el mismo popup como «Ver quién es» (desde el 2026-12-12), con
`detail-url` = `/api/cars/contact/<key>/whatsapp?phone=…`: ahí el número ya es público (lo muestra
«Ver teléfono del vendedor» a cualquiera), así que por la misma regla el perfil va completo. Sólo
acepta un celular que la ficha publica de ese aviso. Ver `AUTOS_CONTACTOS.md`.

**Los directorios de negocios** (`/negocios-uruguay`) lo abren con «Contactar» (desde el 28/12/2026): el teléfono es el
que el negocio publica en Google Maps y el veredicto lo guarda su propio job, no este. Ver `NEGOCIOS.md`, «Contactar».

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
