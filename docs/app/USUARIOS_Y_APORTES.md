# Usuarios, listas de correo y aportes

Qué se mide de la gente que se registra, qué correos se le pueden mandar y cómo pedirle un aporte sin
romper la ley ni su confianza. Lo lee el ejecutor diario (`docs/seo/daily-improvement-agent.md`) cuando el
plan privado trae una señal de usuarios o aportes.

Este repositorio es público: acá van formas y reglas. Los conteos medidos viven en el plan privado y en
la conversación con el dueño.

## Qué se mide y dónde

`npm run agent_plan` (VPS) imprime la sección «Usuarios, listas y aportes», armada por
`classes/audience/` sobre la base del app. Sólo conteos, nunca un correo ni un monto:

- **Cuentas**: total, con correo, altas en 7 y 30 días, altas por mes.
- **Activación**: cuentas con al menos una acción real después de entrar. Real quiere decir que la
  persona la hizo: una alerta activa, un cálculo guardado, tarjetas cargadas en Bankos, un carrito con
  productos, una zona vigilada, push, Telegram, un monitor de competencia, un aporte. Los documentos
  que el sitio crea vacíos al primer inicio de sesión (preferencias de Bankos, carrito, lista de
  cotizaciones) no cuentan: con ellos casi todas las cuentas parecían activas.
- **Listas**: newsletter, avisos por tema y alertas sin cuenta, confirmados contra sin confirmar.
- **Aportes**: pagos iniciados y aprobados en 30 días (y cuántos sin cuenta), aprobados en total,
  cuentas aportantes, períodos sin anuncios vigentes y los que vencen en 30 días.

Después vienen las señales en palabras («más de la mitad no confirma el correo», «la mayoría de las
cuentas no hace nada después de entrar»…). Una señal es un motivo para mirar, no un veredicto.

En GA4 el embudo del aporte es `ad_free_sign_in_prompt` → checkout → `purchase` (evento clave, con
valor y moneda); los demás eventos clave están en `KEY_EVENTS` (`app/utils/siteAnalytics.ts`).

## Qué correos se pueden mandar

Todo correo sale por el SMTP de Brevo (`app/server/utils/mailer.ts`) y con la plantilla única
(`app/utils/emailTemplate.ts`). Desde el 11/12/2026 existe además un **permiso aparte para
promociones** (`app/utils/marketingConsent.ts`, colección `marketingconsents`): es la única lista que
habilita novedades, promociones propias o de empresas que apoyan el sitio, y pedidos de aporte por
correo. Cada dirección dio permiso para lo suyo y nada más:

| Lista | Para qué dio el correo | Prueba del permiso |
|---|---|---|
| Newsletter | el newsletter diario de cotizaciones | doble confirmación |
| Avisos por tema | el aviso de ese tema | doble confirmación |
| Alertas (con y sin cuenta) | esa alerta | cuenta con correo verificado, o doble confirmación |
| Cuenta del sitio | iniciar sesión | Firebase |
| Aportantes | el recibo, el período pagado y el aviso de vencimiento | el pago |
| **Promociones** | novedades, promociones (propias o de empresas que apoyan el sitio) y pedidos de aporte, como mucho dos por mes | casilla aparte sin marcar; desde el formulario, doble confirmación; desde la cuenta, correo verificado. Se guarda el texto exacto, su versión, dónde y cuándo |

Reglas (Ley 18.331 de protección de datos, arts. 9 y 21, y su Decreto 414/009; Ley 17.250 de
defensa del consumidor):

- **Transaccional, siempre**: confirmaciones, alertas pedidas, recibo, y avisar que el período pagado
  está por vencer (es información del servicio que la persona compró, sin cargo automático).
- **Promoción o pedido de aporte por correo, sólo con consentimiento propio**: una casilla aparte, sin
  marcar, con el texto exacto de lo que va a recibir; se guarda cuándo, desde dónde y con qué texto,
  y cada correo trae la baja en un clic (`List-Unsubscribe`, que `sendMail` ya agrega). Un permiso no
  se estira a otra lista: quien pidió una alerta del dólar no pidió promociones.
- **Dentro del newsletter**, un pedido de aporte es parte del contenido editorial siempre que el
  formulario lo diga antes de suscribirse («incluye, de vez en cuando, cómo apoyar el sitio»). Sin
  esa línea no se agrega.
- Nada de urgencia o escasez inventadas, prueba social sin datos, ni renovación automática escondida
  (ver `docs/superpowers/specs/2026-12-09-aporte-conversion-design.md`).

### El permiso para promociones, en concreto

- **Dónde se pide**: una casilla sin marcar debajo del formulario del newsletter
  (`components/NewsletterSignup.vue`) y un interruptor en la cuenta, pestaña de alertas, junto a los
  canales (`components/account/MarketingPanel.vue`). El texto de la casilla es, palabra por palabra,
  `MARKETING_CONSENT_TEXT` de la versión vigente, y eso se guarda con cada permiso. Cambiar lo que
  promete exige una versión nueva; los permisos viejos conservan el texto que aceptaron. Desde el
  22/12/2026 es más corto (dos renglones): la baja la dice la línea bajo el botón y cada correo.
- **Cuándo vale**: desde el formulario queda `pending` hasta que la persona abre el enlace de
  confirmación del newsletter (el correo lo dice); desde la cuenta, al toque si el correo está
  verificado. Retirarlo (cuenta, enlace de cada correo `/api/marketing/unsubscribe` o la baja de una
  campaña de Brevo) siempre gana y nunca lo deshace un enlace viejo.
- **Brevo**: la tarea `marketing:brevo-sync` (cada 30 min) sube a la lista SÓLO direcciones
  `granted`, saca las retiradas y aprende las bajas hechas desde una campaña. Las campañas se
  escriben y se mandan desde Brevo; cada una lleva su propia baja, que la tarea trae de vuelta.
  - **Cuenta y lista** (11/12/2026): la cuenta Brevo del sitio (la del SMTP), lista «Cambio Uruguay ·
    Promociones», id 11 (`BREVO_MARKETING_LIST_ID` en `server/utils/brevo.ts`; no es secreto). Los
    atributos `IDIOMA`, `ORIGEN` y `PERMISO` se crean solos la primera vez.
  - **La clave** es de sólo contactos («cambio-uruguay-promociones», vence el 11/12/2027 y Brevo la
    da de baja tras 90 días sin uso; la tarea la usa cada 30 min). Viaja por la CI: secreto de
    GitHub `BREVO_API_KEY` → stdin de `scripts/deploy-backend.sh` → archivo `brevo_api_key` en la
    raíz del repo del VPS (0600, gitignored), que el app lee en cada corrida. Nunca va al
    `app/.env`, que se hornea en el bundle. Sin ese archivo la tarea devuelve `brevo-off`.
  - **Rotarla**: crear la nueva en Brevo (sólo «contacto»), `gh secret set BREVO_API_KEY` y correr el
    deploy; el app la toma en ≤ 10 min sin reiniciar. Brevo sólo acepta llamadas desde IPs
    autorizadas: la del VPS ya está.
- **Lo que promete el texto y hay que cumplir a mano**: como mucho dos correos por mes y nunca
  compartir la lista. Una promoción de una empresa la manda el sitio; la empresa no recibe direcciones.
- **Dentro del newsletter**: el formulario avisa que el resumen «incluye, de vez en cuando, cómo
  apoyar el sitio», y el número en español trae una línea con el precio real del plan Lector.

## Cómo convertir usuarios en aportantes

El orden sale de dónde está la pérdida, no de qué técnica suena mejor. Primero lo que destraba a las
demás:

1. **Que la lista exista.** Una suscripción que no confirma es una persona que quiso y se perdió. Se
   mira el asunto y el remitente del correo de confirmación, la página de «revisá tu correo» (decir en
   qué bandeja buscar, reenviar) y el tiempo hasta que llega. Recién después, más formularios.
   *11/12/2026: el «revisá tu correo» dice que mire en Spam o Promociones. Las tres suscripciones
   pendientes son anteriores a la autenticación del dominio en Brevo (22/11), así que su correo de
   confirmación probablemente nunca llegó; no se reenvió nada.*
   *15/12/2026: el aviso por tema (`components/TopicSubscribe.vue`) no tenía ese arreglo. Ahora dice
   a qué dirección salió el correo y con qué asunto, manda a mirar en spam o promociones y ofrece
   «Corregir el correo» (evento `topic_subscribe_fix`); el asunto nombra el tema
   (`TOPIC_CONFIRM_SUBJECT`) en vez de un «Confirmá el aviso» genérico. Tiene que subir la
   proporción de confirmados de «Avisos por tema» en el plan.*
2. **Un primer paso después de registrarse.** Una cuenta sin una alerta ni nada guardado no vuelve.
   Al crear la cuenta, ofrecer la acción de la página de donde vino (la alerta de esa moneda, la
   búsqueda de alquiler con sus filtros) en un toque. Lo que vuelve es lo que después paga: el 88 %
   del tráfico llega una vez desde Google.
   *Hecho el 11/12/2026: `components/FirstStepDialog.vue`. Lo dispara la primera sesión de una cuenta
   creada hace menos de 15 minutos (`utils/firstStep.ts`, con los metadatos de Firebase), una vez por
   cuenta y navegador, nunca en `/cuenta` ni tras el ingreso que lleva al pago sin anuncios. Ofrece la
   alerta que declara la página (`useFollowUpAlert`) o, si no hay, la del dólar. Eventos
   `first_step_view`, `first_step_click` (`step`: `page_alert`/`rate_alert`) y `first_step_dismiss`;
   lo que tiene que moverse es la activación del resumen de audiencia.*
3. **Pedir en el momento de valor** (reciprocidad; The Guardian y Wikipedia piden justo después de que
   la persona usó lo que buscaba). Acá: cuando el conversor muestra cuánto se ahorra en la mejor casa,
   cuando llega una alerta que se cumplió, cuando una búsqueda de alquiler encuentra avisos nuevos.
   Una línea, con el monto real del ahorro que la persona acaba de ver, y el enlace al aporte.
   *Hecho el 11/12/2026 en el conversor de la portada: debajo de «Ahorrás $ X», sólo en español y
   sólo cuando el ahorro ya paga el plan más barato (`savingsAskShown`). Va por `AdFreeLink`, así que
   no aparece a quien aportó ni sin medio de pago. Se mide como promoción con `creative_slot`
   `converter-savings` (`view_promotion` → `select_promotion` → `purchase`). Las alertas cumplidas y
   las búsquedas de alquiler quedan para después.*
4. **Avisar antes de que venza el período** (30 y 3 días antes). Un aporte de 12 meses que nadie
   recuerda renovar es un aportante perdido. Es transaccional: no necesita consentimiento extra.
   *Hecho el 11/12/2026: tarea `adfree:reminders`, ver `SIN_PUBLICIDAD.md`.*
5. **Pago que no terminó**: si la persona inició el pago con sesión y no se aprobó, un solo correo al
   día siguiente, únicamente si marcó «avisame si no se completa» al pagar. Nunca más de uno.
   *Hecho el 11/12/2026, en la misma tarea.*
6. **Aporte mensual** como opción además del pago único: los aportes recurrentes suman más en el año
   que los únicos (Wikipedia, NPR). Necesita suscripciones de Mercado Pago y el permiso de
   Subscriptions en la app de PayPal, que hoy no tiene.
   *Hecho el 11/12/2026: «Todos los meses» en `/cuenta/sin-publicidad` (Lector $ 49 / US$ 2, Completo
   $ 99 / US$ 4, Empresa $ 299 / US$ 9), con cuenta, cancelable desde la página. Ver
   `docs/app/SIN_PUBLICIDAD.md`, «Aporte mensual».*
7. **Agradecer y mostrar a quién sostiene el sitio**: el correo de gracias ya existe; un recuento real
   de aportantes («lo sostienen N personas») sólo cuando N sale de la base y no es chico.
8. **Diciembre**: el aguinaldo y el fin de año concentran las donaciones en línea. Un pedido de
   temporada vale si dice lo que es; nada de cuentas regresivas.
   *Hecho el 11/12/2026: la tarjeta de `AdFreeNudge` se titula «¿Empezás 2027 sin anuncios?» en
   diciembre y «¿Arrancás 2027 sin anuncios?» hasta el 15 de enero (`seasonalNudgeTitle`, hora de
   Uruguay); el resumen diario ya lleva su línea fija de apoyo. Sin plazos ni afirmaciones sobre lo
   que hacen otros lectores.*

Cada cambio de este tipo se mide en GA4 (el evento de su paso y `purchase`) y en la sección del plan:
no lleva fila en `docs/seo/experiments.json`, que mide clics de búsqueda. El cuerpo del PR dice qué
evento y qué conteo tiene que moverse, y la corrida siguiente lo mira.
