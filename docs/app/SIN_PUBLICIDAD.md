# Aporte para navegar sin anuncios (`/cuenta/sin-publicidad`)

Un aporte único deja la cuenta sin anuncios 12 meses (decisión del 23/11/2026). Desde el 11/12/2026
también se puede aportar todos los meses (suscripción): ver «Aporte mensual».
Diseño: `docs/superpowers/specs/2026-11-23-sin-publicidad-design.md`. Planes y pago sin cuenta
(9/12/2026): `docs/superpowers/specs/2026-12-09-aporte-conversion-design.md`.

## Cómo funciona

1. La persona elige plan (o monto) y medio en `/cuenta/sin-publicidad`, **con o sin sesión** (ver
   «Pago sin cuenta»).
2. `POST /api/me/ad-free/checkout` crea una orden en `adfreeorders` (APP DB) y le pide al proveedor
   una página de pago alojada: preferencia de Checkout Pro (Mercado Pago, UYU) u orden de la Orders
   API v2 (PayPal, USD). El navegador va a esa página. Con tarjeta en pesos no hace falta salir: ver
   «Tarjeta en la página».
3. Al volver (`?orden=<id>`), la página llama `POST /api/me/ad-free/confirm`, que le PREGUNTA al
   proveedor (MP: `/v1/payments/search?external_reference=<orden>`; PayPal: la orden guardada, y la
   captura si quedó aprobada). Nunca se cree en la URL de vuelta.
4. Los webhooks cubren lo que la vuelta no ve: efectivo (Abitab/RedPagos) que se acredita después,
   la pestaña cerrada antes de volver, reembolsos y contracargos.
5. Cada pago leído se valida contra su orden (moneda, monto, referencia) y se guarda en
   `adfreedonations` (`mp:<id>` / `pp:<captura>`). `User.adFreeUntil` se recalcula entero desde los
   aprobados: cada uno suma 12 meses desde que se aprobó o desde que termina el anterior.
6. En el navegador, `plugins/ad-free.client.ts` decide si el loader de AdSense entra
   (`utils/adFree.ts` → `decideFromHint`). Sin sesión de Firebase guardada: entra apenas hidrata,
   como siempre. Donante con marca `cu_adfree_v1` vigente: no entra.

## Configuración (en `app/.env` del VPS, se hornea en el build)

Sin estas variables el medio de pago no aparece en la página y su endpoint contesta 503.

### Antes que nada: Cloudflare

`/api/payments/*` recibe POST de los servidores de Mercado Pago y de PayPal. Si una regla WAF, el
modo de pelea contra bots o un desafío los alcanza, los avisos no llegan (la vuelta del checkout y
la revisión de respaldo de `GET /api/me/ad-free` siguen confirmando, pero tarde). Agregar una regla
`skip` para `starts_with(http.request.uri.path, "/api/payments/")`.

### Mercado Pago

1. <https://www.mercadopago.com.uy/developers/panel/app> → crear aplicación («Pagos online»,
   Checkout Pro).
2. **Credenciales de producción** → `Access Token` → `MERCADOPAGO_ACCESS_TOKEN`.
3. **Webhooks** → URL de producción `https://cambio-uruguay.com/api/payments/mercadopago/webhook`,
   evento **Pagos**. Copiar la **clave secreta** → `MERCADOPAGO_WEBHOOK_SECRET` (con ella se
   verifica `x-signature`; sin ella el aviso igual se re-lee de la API, que es lo que lo hace seguro).
4. La preferencia ya manda su propio `notification_url` con `?source_news=webhooks` (sólo el
   formato webhook; el IPN trae una firma que no se valida con el secreto), así que el paso 3 es la
   firma, no la ruta. Un aviso con firma inválida se registra pero NO se rechaza: rechazarlo hace
   que Mercado Pago reintente durante días, y el pago se relee igual de la API.
5. Probar con credenciales de prueba antes de cargar el secreto de producción.

### Respaldo si un aviso no llega

`GET /api/me/ad-free` (lo pide el sitio en cada carga con sesión) vuelve a preguntar al proveedor
por las órdenes de la cuenta de los últimos 3 días sin pago asentado, como mucho cada 2 minutos por
orden y con 2 s de tope. Un pago en efectivo acreditado días después se ve en la próxima visita
aunque el webhook nunca haya llegado.

### PayPal

1. <https://developer.paypal.com/dashboard/applications/live> → crear app → `Client ID` y `Secret`
   → `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`.
2. En la app → **Webhooks** → `https://cambio-uruguay.com/api/payments/paypal/webhook`, eventos
   `Checkout order approved`, `Payment capture completed`, `Payment capture pending`,
   `Payment capture denied`, `Payment capture refunded`, `Payment capture reversed`. Copiar el
   **Webhook ID** → `PAYPAL_WEBHOOK_ID`.
3. `PAYPAL_ENV=sandbox` para probar con las credenciales de sandbox (por defecto `live`).

Después: `app/scripts/deploy.sh` (o cualquier push que toque `app/`) para que el build hornee las
variables. Verificar en `/cuenta/sin-publicidad` que aparezcan los medios.

## Cuentas del sitio sin anuncios

Las cuentas de `NUXT_ADMIN_EMAILS` y de `NUXT_AD_FREE_EMAILS` (lista aparte, para dueños que no
tienen que ver los tableros privados) navegan sin anuncios sin pagar, siempre que el correo esté
verificado: un alta con contraseña puede escribir cualquier dirección hasta abrir el enlace de
verificación. No se guarda nada en la base: `GET /api/me/ad-free` lo decide en cada pedido
(`server/utils/adFreeOwners.ts`), así que sacar la dirección de la lista lo termina. Se hornea en el
build como el resto del `runtimeConfig`.

## Devoluciones

Se ofrece la devolución completa (Ley 17.250, art. 16). El plazo es de 10 días corridos para los pagos
desde el 1/1/2027 (Ley 20.531, art. 108), o de 5 días hábiles para los anteriores. Se hace desde el
panel del proveedor; el webhook (`refunded` / `PAYMENT.CAPTURE.REFUNDED`) termina el período solo.
Un contracargo (`charged_back` / `REVERSED`) también. El admin recibe aviso por Telegram de cada
aporte nuevo y de cada devolución.

El comprador la pide con el «Botón de arrepentimiento» (`/boton-de-arrepentimiento`). El enlace está
arriba en la portada y en `/cuenta/sin-publicidad`, y en el menú y el pie de todas las páginas. No va en la
barra: molestaba en todo el sitio (dueño, 31/12/2026). La ley no define «primer acceso»; se toma la portada. Desde el 1/1/2027 la Ley 17.250, art. 16, obliga a mostrarlo con ese nombre
exacto, a la vista en el primer acceso. El pedido cuenta como medio fehaciente. El nombre no se traduce.

1. `POST /api/arrepentimiento` guarda el pedido en `withdrawalrequests`, antes de mandar ningún correo.
2. Salen dos correos: la constancia al comprador, con número, fecha y hora, y el aviso al dueño
   (`feedback.to`, más Telegram sin datos personales).
3. Lo que no salió lo reintenta la tarea `withdrawal:notices`, cada 30 minutos: la constancia un día, el
   aviso 30 días (`server/utils/withdrawalDelivery.ts`).

El sitio no devuelve plata, no cancela suscripciones y no cambia planes: lo hace el dueño a mano. La
respuesta nunca dice si un correo tiene una compra.

## Planes (desde el 9/12/2026)

Los pagos únicos se encadenan por períodos de 12 meses. También se puede contratar el plan
mensual, detallado más abajo. La tabla toma los mínimos de pago único de `AD_FREE_PLAN_MIN`
en `app/utils/adFree.ts`.

| Plan     | Pesos   | Dólares | Nivel (`tier`) | Da                                                                            |
| -------- | ------- | ------- | -------------- | ----------------------------------------------------------------------------- |
| Lector   | $ 199   | US$ 5   | `aporte`       | Sin anuncios en todos los dispositivos (es el mínimo)                         |
| Completo | $ 590   | US$ 15  | `completo`     | + teléfonos completos y descargas de las mesas de contactos, 3 avisos diarios |
| Empresa  | $ 2.000 | US$ 50  | `empresa`      | + plan `business` de la API, 20.000 filas por descarga, 20 avisos             |

Los pagos únicos aprobados se suman por moneda durante 12 meses (`tierUntil`, `completoUntil`,
`empresaUntil`). Los cobros mensuales dan el plan contratado durante su período y no se suman. Los
permisos preguntan `tierAtLeast(tier, 'completo')`, nunca por igualdad. «Otro monto» queda: la página
dice qué plan alcanza (`planForAmount`).

## Contratación y medición por plan

En las mesas de contactos, el botón principal abre `?plan=completo` y el enlace mensual suma
`&periodo=mes`. La página de empresas, las claves gratuitas en uso y el monitor con la prueba
vencida permiten abrir `?plan=empresa`. Se mantiene el contacto por correo para los acuerdos de
redistribución y los cupos a medida.

Ambas entradas muestran el plan elegido con sus beneficios, la moneda, la frecuencia y el total.
El ahorro del pago único compara los 12 pagos mensuales del mismo plan en la misma moneda. Se
puede volver a comparar los tres planes. La oferta general conserva el precio de fundador para
Lector cuando está abierto. El inicio de sesión de una suscripción conserva plan, medio y frecuencia.
Si se cancela en PayPal, la pestaña recuerda la última selección para esa orden. Reintentar siempre
requiere confirmar de nuevo.

### Cómo medir el resultado

- En GA4, compará `view_promotion` y `select_promotion` por `creative_slot` (`empresas`, `api-keys`,
  `monitor`, `lead-desk`). Los candados de cada fila son accesos adicionales sin impresión propia.
- Seguí `view_item` → `begin_checkout` → `purchase` por sesión. El artículo distingue pago único y
  mensual. `item_variant` guarda la elección y `item_category3` identifica al fundador. La compra usa
  la orden confirmada por el servidor. En pagos únicos, `oneTimeChoice` registra la opción del
  formulario y nunca decide permisos. No se deduce de un monto ni se completa en órdenes antiguas.
- Contrastá dos ventanas cerradas de igual duración antes y después de publicar. Medí el importe
  neto por cada mil visitas a las páginas de entrada, por moneda, descontando comisiones y devoluciones.
  Separá altas de renovaciones. Para el neto usá las liquidaciones de los proveedores. GA4 puede
  omitir pagos acreditados sin el navegador presente y no registra renovaciones automáticas.
  La serie anterior a este cambio agrupaba ambas modalidades como pago único.
- Revisá también los errores de pago y las cancelaciones. Una suba de clics o de inicios de pago
  por sí sola no demuestra una mejora de ingresos.

## Tarjeta en la página (desde el 30/12/2026)

El pago único en pesos se hace con el formulario de Mercado Pago (Card Payment Brick) dentro de
`/cuenta/sin-publicidad`, sin cuenta y sin salir del sitio. Saldo de Mercado Pago, Abitab y RedPagos
siguen en su página, que también es el respaldo si el formulario no carga.

1. `components/account/CardPayment.vue` baja `sdk.mercadopago.com/js/v2` recién al abrirse. La tarjeta se
   escribe en marcos de Mercado Pago; el sitio recibe un token de un solo uso.
2. `POST /api/me/ad-free/checkout` con `method: 'card'` crea la orden, sin pedir ninguna página.
3. `POST /api/me/ad-free/card` (orden, token de reclamo si no hay cuenta, y lo que dio el formulario)
   cobra con `/v1/payments`. **El monto es el de la orden.** La respuesta entra por
   `applyProviderPayment`, como cualquier pago; el webhook llega después y no cambia nada.
4. **Nunca dos cobros**: `takeCardAttempt` toma la orden con una escritura condicional por 10 minutos y la
   suelta sólo una respuesta definitiva de ese mismo intento, ya anotada. Cada intento lleva su clave de
   idempotencia, y desde el segundo se mira antes si ya hay uno aprobado o pendiente (`chargedStatus`:
   primero `adfreedonations`, después la búsqueda de Mercado Pago, que puede venir atrasada).
   Si Mercado Pago no contesta, `orderStatus` dice `unknown` mientras dure el candado: nunca «no se te
   cobró» de un cobro que puede existir. El navegador guarda la orden ANTES de mandar la tarjeta
   (`cu_adfree_card`, `utils/adFreeClaim.ts`): al recargar, o en otra pestaña, pregunta por ésa en vez de
   crear otra. Queda un hueco conocido: dos pestañas que mandan en el mismo segundo.
5. **Tarjetas robadas**: cinco intentos por orden, diez por hora por dirección, sesenta por hora por
   proceso, y sólo desde el propio sitio.

Configuración: `MERCADOPAGO_PUBLIC_KEY` (Credenciales de producción → Public Key de la MISMA aplicación
que el Access Token). Es pública por diseño, viaja al navegador y no permite cobrar, así que desde el
29/12/2026 va como valor por defecto en `nuxt.config.ts`. Renovar las credenciales en el panel obliga a
cambiar las dos. Sin ella la página ofrece sólo la de Mercado Pago. El mensual sigue
pidiendo cuenta y la página de Mercado Pago.

El correo de quien paga sin cuenta se escribe a mano y nadie lo verifica. Si el dominio parece mal
escrito (`utils/emailTypo.ts`, «gmial.com»), el primer intento no cobra y muestra la corrección; el mismo
correo por segunda vez paga. Pagado, «Falta un paso» muestra el correo escrito: es el último momento para
activar desde ese navegador si está mal. El aviso de activar le dice a quien no pagó que lo ignore.

## Pago sin cuenta (desde el 9/12/2026)

Pedir la cuenta ANTES de mostrar la oferta perdía a casi todos los que tocaban «Quitar anuncios»,
así que el botón va directo a la oferta (`useAdFreeOffer().start`) y se paga sin sesión:

1. Sin sesión (o con sesión de invitado, que es un navegador y no una persona) el checkout crea una
   orden con `uid: null` y un **token de reclamo** de 48 hex; se guarda sólo su SHA-256
   (`claimHash`) y la respuesta lo devuelve UNA vez. El navegador lo guarda en `localStorage`
   (`cu_adfree_claims`, `utils/adFreeClaim.ts`, 60 días). Tope por IP: 10 órdenes por hora.
2. Los pagos de esa orden se asientan igual, con `uid: null` y el correo del pagador que informa el
   proveedor (`payerEmail`, en minúsculas): no hay período que recalcular todavía.
3. A la vuelta, `POST /api/ad-free/guest-confirm` (orden + token) le pregunta al proveedor como el
   confirm de siempre. Aprobado: «Último paso: iniciá sesión para activarlo» (`signInThen`).
4. Con sesión, `POST /api/me/ad-free/claim` (orden + token) pasa la orden y sus pagos a la cuenta
   (`claimOrderForUser`: condicional sobre `uid: null`), recalcula el período, sincroniza las claves
   de API y manda el correo de gracias. Repetirlo no cambia nada; una orden de otra cuenta contesta
   404, igual que un token equivocado.
5. Token perdido (otro dispositivo, navegador limpio): `GET /api/me/ad-free` pasa a la cuenta los
   pagos aprobados sin dueño cuyo `payerEmail` es el correo **verificado** de la sesión
   (`claimByPayerEmail`); lo mismo hace `POST /api/me/ad-free/confirm` con una orden sin dueño, para
   quien vuelve del pago en otro navegador. Si la orden no es de esa cuenta la página lo dice («No
   encontramos ese pago en esta cuenta») en vez de ofrecer pagar de nuevo.
6. «Volver al sitio» en Mercado Pago sin pagar trae `status=null`: la página ofrece pagar otra vez
   apenas Mercado Pago confirma que esa orden no tiene ningún pago. La dirección sola no decide nada.

Los topes por conexión usan `visitorIp()` (`server/utils/ipRateLimit.ts`): sólo `X-Real-IP`, que
escribe nginx. `X-Forwarded-For` y `CF-Connecting-IP` los puede mandar cualquiera. Las páginas de
`/cuenta` y `/conectar` no se abren dentro del marco de otro sitio (`utils/frameGuard.ts`).

La tarjeta del final del contenido (`AdFreeNudge`) dice cuántas páginas leyó la persona este mes en
este navegador (`cu_adfree_month`, desde 3) y pide en ese momento, con el precio del plan Lector.

Preguntar por un pago (`guest-confirm`, `claim` y `confirm`, sumados) tiene un tope de 60 pedidos cada 10
minutos por red y por proceso (`server/utils/adFreeQuestions.ts`). La página toma ese 429 como «todavía no
hay respuesta», nunca como «no se cobró».

## Plan Empresa (desde el 9/12/2026)

El mismo aporte, por encima de un umbral: si lo aprobado en los últimos 12 meses suma
`AD_FREE_EMPRESA_MIN` (`app/utils/adFree.ts`: $ 2.000 o US$ 50, decidido por el dueño el
9/12/2026) en UNA moneda, la cuenta es Empresa. Pesos y dólares nunca se convierten entre sí.
`empresaUntil()` suma los aportes más nuevos hasta llegar al umbral; el más viejo de ese grupo decide
cuándo vence (es el primero que sale de la ventana). `adFreeSummary` devuelve `tier`
(`none`/`aporte`/`completo`/`empresa`), `completoUntil` y `empresaUntil`; una cuenta del equipo es
Empresa sin fecha.

Qué da:

- **Descargas de las mesas de contactos**: hasta 20.000 filas y 50 por hora (contra 5.000 y 10),
  `LEAD_EXPORT_LIMITS` en `app/utils/propertyLeads.ts`.
- **Las claves de la API pasan al plan `business`** (y con él, el monitor de competencia). El plan
  vive en la base del backend y los aportes en la del app, así que el app lo mueve por la ruta de
  administración y anota qué claves movió en `apikeyplangrants` (`server/utils/apiKeyPlanSync.ts`):
  SÓLO esas vuelven a `free` cuando el nivel vence. Una clave que el dueño puso en `business` a mano,
  o que movió a otro plan después, nunca se toca. Se sincroniza al cambiar un pago, al crear o listar
  claves, al abrir el monitor y todos los días a las 06:37 UTC (tarea `adfree:empresa`). El cupo
  Empresa que da el aporte NO incluye redistribuir el dato: eso sigue siendo un acuerdo por correo
  (`/empresas`, condiciones).

La página del aporte dice si el monto elegido llega al umbral, sumado a lo aportado en el año.

## Avisos de vencimiento y pago que no se completó (desde el 11/12/2026)

La tarea `adfree:reminders` (13:40 UTC, `server/tasks/adfree/reminders.ts`, reglas puras en
`utils/adFreeReminders.ts`) manda tres correos de servicio, con la plantilla única:

- **Antes de que venza el período**: 30 y 3 días antes de `User.adFreeUntil`. El aporte no se renueva
  solo, así que sin este aviso el lector se entera cuando vuelven los anuncios. Es información del
  servicio comprado (no promoción): no pide permiso aparte. El reclamo queda en
  `User.adFreeReminded` como `<fecha de fin>:<30|3>`, así que una renovación (otra fecha de fin) arma
  su propio par, y el aviso de 3 días reclama también el de 30: nadie recibe dos seguidos.
- **Pago que no se completó**: UNO, entre 20 y 68 horas después de la orden, sólo si la persona marcó
  «Si el pago no se completa, avisame una vez por correo» (casilla sin marcar, sólo con cuenta y
  correo: una orden sin cuenta no tiene a quién escribir; `AdFreeOrder.remindIfUnpaid`). No sale si la
  orden tiene un pago aprobado o pendiente, ni si la persona pagó otra orden después.
  `unpaidRemindedAt` se reclama antes de mandar.
- **Pago sin cuenta que nadie activó** (desde el 29/12/2026): UNO, al menos una hora después de
  acreditado, al correo que informó el medio de pago: iniciar sesión con ese mismo correo lo activa.
  Usa el mismo reclamo, así que una orden recibe un correo o el otro, nunca los dos.

Los dos workers corren la tarea; cada envío se reclama con una escritura condicional y un envío
fallido devuelve el reclamo para el día siguiente.

## Aporte mensual (desde el 11/12/2026)

Los mismos tres planes, cobrados todos los meses hasta que la persona cancela. Precios del dueño
(`AD_FREE_MONTHLY_PRICE` en `app/utils/adFree.ts`): Lector $ 49 / US$ 2, Completo $ 99 / US$ 4,
Empresa $ 299 / US$ 9. Doce meses cuestan dos a tres veces el pago único a propósito: el único sigue
siendo el barato y el mensual baja el primer paso. Sólo esos montos (nada de «otro monto»), y sólo
con cuenta: la suscripción se ve y se cancela en la página.

- **Cada cobro es un aporte de un mes** (`AdFreeDonation.months: 1`, `plan`). Se encadena como los
  de 12 meses (`computeAdFreeUntil`) y, si la cadena termina en un cobro mensual, suma
  `AD_FREE_MONTHLY_GRACE_DAYS` (5) al final: el medio de pago reintenta un cobro fallido durante días.
- **El plan de un cobro mensual vale su mes**: no se suma a los umbrales anuales (`tierUntil`), así
  que doce cobros de Lector nunca llegan a Completo, y un mes de Completo es Completo ese mes.
- **Mercado Pago**: un plan (`preapproval_plan`) hecho para CADA orden; su página deja suscribirse a
  cualquier cuenta de Mercado Pago. La suscripción sin plan pide de antemano el correo de la cuenta
  de Mercado Pago del pagador, que para mucha gente no es el del sitio. La orden guarda el id del plan
  (`providerRef`) y la suscripción (preapproval) lleva ese id: así se une sin referencia propia. Los
  cobros salen de `authorized_payments/search` → el pago (`mapMpPayment` con la orden y el plan).
- **PayPal**: un producto y un plan de facturación por precio, creados la primera vez y guardados en
  `adfreeproviderplans`; la suscripción lleva la orden en `custom_id`. Los cobros salen de
  `/v1/billing/subscriptions/<id>/transactions` (el id de la venta es el del aporte, así que una
  devolución cae sobre el mismo).
- `adfreesubscriptions` guarda el estado (pendiente, activa, en pausa, cancelada) y el próximo cobro.
  No da nada por sí misma: dice si la cuenta sigue pagando (el aviso de vencimiento no le llega a quien
  tiene una activa) y qué revisa la tarea.
- **Cancelar**: `POST /api/me/ad-free/subscription/cancel` (por la orden, nunca un id del proveedor) la
  cancela en el medio de pago; lo ya pagado sigue hasta el final de su mes. También se puede cancelar
  desde Mercado Pago o PayPal: el aviso o la tarea lo ven.
- **Avisos y red**: el webhook de Mercado Pago atiende `subscription_preapproval` y
  `subscription_authorized_payment`, el de PayPal `BILLING.SUBSCRIPTION.*` y `PAYMENT.SALE.*`. La tarea
  `adfree:subscriptions` (01:29 y 13:29 UTC) vuelve a preguntar por cada suscripción activa o en pausa
  y por las órdenes mensuales de los últimos 3 días, así que un aviso perdido se ve en horas.
- El correo de gracias sale con el primer cobro, no todos los meses; Telegram avisa cada cobro.

### Configuración (una vez, en los paneles)

- **Mercado Pago**: la credencial de siempre ya permite suscripciones (verificado el 11/12/2026). En
  la app → Webhooks, sumar los eventos **Planes y suscripciones** (`subscription_preapproval`,
  `subscription_authorized_payment`). El panel pide aprobar el cambio con el celular. Sin esos eventos
  los cobros se ven igual, por la tarea.
- **PayPal**: en la app Live, activar **Subscriptions** (sin eso la API de planes contesta 403
  `NOT_AUTHORIZED`). En el webhook, sumar `Billing subscription activated`, `cancelled`, `suspended`,
  `expired`, `payment failed`, y `Payment sale completed`, `refunded`, `reversed`.

## Socio fundador (lanzamiento del aporte mensual, desde el 11/12/2026)

Pedido del dueño: «stock limitado, tiempo limitado, generar urgencia» para conseguir los primeros
aportantes. Los límites son **reales y los hace cumplir el servidor**; ninguna cuenta regresiva que
se reinicia ni contador inventado (además de quemar la confianza, es publicidad engañosa según la
Ley 17.250).

- **Oferta** (`AD_FREE_FOUNDER` en `app/utils/adFree.ts`): el plan Lector mensual a $ 29 / US$ 1,50
  en vez de $ 49 / US$ 2, para los primeros 100, hasta el 31/1/2027 a las 24:00 de Uruguay. El
  precio se mantiene mientras la suscripción siga viva; un aporte nuevo después de cancelar va al
  precio normal. US$ 1,50 y no US$ 1: la comisión fija de PayPal se come casi todo un dólar.
- **También en un solo pago, desde el 30/12/2026** (`AD_FREE_FOUNDER_ONCE`): el pago único de Lector
  ($ 199 / US$ 5, y cualquier monto libre por debajo de Completo) da **24 meses en vez de 12**. Comparte
  los 100 lugares y el cierre. Los meses salen de la orden (`orderMonths`), se guardan en el aporte
  (`months: 24`) y no cambian los umbrales de Completo y Empresa, que siguen sumando 12 meses. Cuál de
  las dos ofertas va primero lo decide la prueba `apoyo` (`docs/app/APOYO_BLOQUEADOR.md`).
- **Lugares**: uno se ocupa con el **primer cobro aprobado** de una orden `founder: true`, nunca con
  una orden abierta y abandonada (`server/utils/adFreeFounders.ts`). Quien cancela después conserva
  el lugar ocupado. Cuenta por proceso, recordada un minuto; el checkout cuenta en fresco y responde
  409 si la oferta cerró o se completó. Dos procesos pueden vender el último lugar a la vez: queda un
  fundador de más, honrado, nunca uno de menos.
- **API pública** `GET /api/ad-free/founders`: abierta, lugares, ocupados, cierre, días que faltan y
  cuándo se sumó el último (sólo si fue en la última semana). Se lee desde el navegador
  (`useFounderOffer`): un número horneado en una página cacheada estaría viejo. Deja ver cuántos
  aportan; el dueño eligió el contador visible.
- **Dónde se ofrece**: la tarjeta del final del contenido (`AdFreeNudge`) y su enlace corto, el botón
  de la portada (`DonationCard`, sólo en español) y un bloque arriba de `/cuenta/sin-publicidad`
  (no para quien ya aporta todos los meses ni al volver de un pago). La tarjeta del plan Lector
  mensual muestra el precio normal tachado y «Precio fundador». La suscripción de un fundador lleva
  la insignia «Socio fundador» en su cuenta.
- **Técnicas, todas verdaderas**: escasez (100, con barra de progreso), plazo fijo («cierra en N
  días», «cierra mañana», «cierra hoy»), ancla (el precio normal tachado), aversión a la pérdida
  verdadera (el precio vale sólo mientras siga), identidad («socio fundador»), prueba social («el
  último se sumó hace 3 horas», sólo si pasó), reciprocidad («leíste N páginas este mes») y precio
  por día («menos de $ 1 por día», sólo en pesos). Debajo de 5 fundadores no se imprime «quedan 97
  de 100», que se lee como «nadie se sumó»: se imprime el límite («sólo para los primeros 100»).
  Sin «avergonzar» al que dice que no: el botón sigue siendo «Ahora no».
- **Medición**: `view_promotion` / `select_promotion` con `promotion_id: socio-fundador` (los
  mismos eventos del embudo, otra promoción) y `ad_free_founder_choose` al elegirlo en la página.
- **Anuncio por IFTTT** (`app/utils/founderPosts.ts`): en X (`/feeds/x.xml`, @cambio_uruguay) el
  lanzamiento el 11/12 a las 18:00 y recordatorios el 15/1, el 29/1 y el 31/1; en LinkedIn
  (`/feeds/linkedin.xml`) el lanzamiento el 15/12 y un recordatorio el 26/1, cada uno en lugar del
  post de ese día. Salen sólo si la oferta sigue abierta, con el conteo real (debajo de 5, «es para
  los primeros 100»). La tarjeta usa el grabado `socio-fundador`, con escena escrita a mano.
- **Al cerrar** (31/1 o 100 lugares) todo vuelve solo a la oferta normal, sin deploy: la API
  contesta `open: false` y cada lugar deja de mostrar el bloque.

## Qué no hace

- No oculta anuncios ya cargados (política de AdSense): un donante que inicia sesión a mitad de la
  visita, con el loader ya corriendo, recibe una recarga.
- No emite factura: eso lo resuelve el dueño fuera del sitio.
