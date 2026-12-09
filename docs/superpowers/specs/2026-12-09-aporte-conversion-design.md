# Aporte: más conversión con técnicas probadas (2026-12-09)

Pedido del dueño: «usar técnicas psicológicas probadas para incrementar las ventas; libre de
modificar precios o agregar servicios; agregar contenido de valor bajo donación».

Este repositorio es público: acá van formas y proporciones, nunca montos cobrados ni conteos de
ventas (los números medidos quedan en la conversación con el dueño).

## Qué mostró el embudo (GA4 + base, 15 días desde la activación)

- La oferta se ve mucho (encabezado y etiqueta de anuncio, decenas de miles de impresiones) y se
  toca poco: ~0,1–0,2 % en el encabezado y la etiqueta. **El final del contenido convierte cinco a
  diez veces mejor** que el encabezado con una fracción de las impresiones.
- **La pérdida grande está en el inicio de sesión.** Un clic sin sesión abría el popup de cuenta
  ANTES de mostrar la oferta (`useAdFreeOffer`); de los que lo vieron, casi nadie llegó al pago.
  Baymard mide 19–26 % de abandono por "obligar a crear cuenta" en tiendas; acá era peor porque se
  pedía antes de que la persona supiera qué compraba.
- 88 % del tráfico es nuevo (una visita desde Google): para esa persona "sin anuncios" vale poco.
  Quien paga es quien vuelve o quien usa los datos para trabajar.
- El precio no era la barrera (nadie llegó a verlo), pero sí estaba mal segmentado: el mismo aporte
  mínimo daba lo de un lector (sin anuncios) y lo de un profesional (los teléfonos de las mesas).

## Técnicas elegidas (y las descartadas)

| Técnica | Evidencia | Cómo se aplica |
|---|---|---|
| Quitar fricción antes del pago | Baymard (cuenta obligatoria), Fogg (capacidad > motivación) | El clic va directo a la oferta; se paga **sin cuenta** y la cuenta se pide después, para activar |
| Compromiso y coherencia | Cialdini | Quien ya pagó inicia sesión para activarlo: el paso que antes frenaba ahora cierra |
| Segmentación de precio (versionado) | Shapiro y Varian, *Information Rules* | Tres planes por el uso: Lector, Completo, Empresa |
| Ancla y orden descendente | Tversky y Kahneman; Suk, Lee y Lichtenstein (2012): listar de mayor a menor sube el precio elegido | Las tarjetas van de Empresa a Lector; Empresa ancla a Completo |
| Opción recomendada y por defecto | Johnson y Goldstein (defaults) | Completo marcado «Recomendado»; preseleccionado sólo si se llega desde una mesa de contactos (`?plan=completo`), Lector si se llega desde un anuncio |
| Precio por período corto | Gourville, "pennies-a-day" | «$ 17 por mes» bajo cada plan, pagado una vez |
| Precio terminado en 9 | Thomas y Morwitz (efecto del dígito izquierdo) | Lector $ 199, Completo $ 590 (Empresa queda en el umbral que fijó el dueño, $ 2.000 / US$ 50) |
| Reciprocidad + recuento personal | The Guardian (recordatorio de artículos leídos), Wikipedia | La tarjeta del final del contenido dice cuántas páginas leyó la persona este mes, en este navegador, y pide en ese momento |
| Muestra gratis (dotación) | Kahneman, Knetsch y Thaler | Una fracción fija de los contactos de las mesas se ve completa para todos, marcada «muestra gratis»: prueba que los datos existen |

Descartadas por engañosas o por la ley (Ley 17.250, publicidad engañosa): cuentas regresivas,
"últimos lugares", "el más elegido" sin datos, avergonzar al que dice que no, renovación automática
escondida, prueba social inventada. Toda cifra que se muestre sale de la base o del navegador.

## Precios (decisión del dueño: libre de modificarlos)

Un aporte sigue siendo un pago único de 12 meses que se encadena; no se renueva solo. Lo que cambia
es qué destraba cada monto. Lo suma `tierUntil` por moneda (pesos y dólares nunca se convierten),
el mismo cálculo que ya tenía Empresa.

| Plan | Pesos | Dólares | Incluye |
|---|---|---|---|
| Lector | $ 199 | US$ 5 | Sin anuncios en todos los dispositivos (es también el mínimo) |
| Completo | $ 590 | US$ 15 | Lo anterior + teléfonos completos y descargas de las mesas de contactos, 3 avisos diarios de contactos nuevos, descarga en Excel de los directorios (PR aparte) |
| Empresa | $ 2.000 | US$ 50 | Lo anterior + plan business de la API, 20.000 filas por descarga, 20 avisos |

"Otro monto" queda: el plan es el que alcanza la suma. Los teléfonos de las mesas dejan de abrirse
con el mínimo y pasan a Completo; no hay aportantes previos a quienes respetar el beneficio viejo.

## Pago sin cuenta

1. `POST /api/me/ad-free/checkout` acepta la sesión opcional. Sin sesión crea una orden con
   `uid: null` y un **token de reclamo** aleatorio (se guarda sólo su SHA-256); la respuesta lo
   devuelve una vez y el navegador lo guarda en `localStorage` junto al id de la orden. Límite por IP.
2. Los pagos de una orden sin dueño se asientan igual (`uid: null`, y el correo del pagador que
   informa el proveedor, en minúsculas); no hay período que recalcular todavía.
3. Al volver, sin sesión, `POST /api/ad-free/guest-confirm` (orden + token) le pregunta al proveedor
   como el confirm de siempre y contesta el estado. Aprobado: «Último paso: iniciá sesión para
   activarlo».
4. Con sesión, `POST /api/me/ad-free/claim` (orden + token) pasa la orden y sus pagos a la cuenta,
   recalcula el período, sincroniza las claves de API y manda el correo de gracias. Un reclamo
   repetido no cambia nada; una orden ya de otra cuenta contesta como inexistente.
5. Respaldo si se perdió el token (otro dispositivo, otro navegador): `GET /api/me/ad-free` pasa a
   la cuenta los pagos aprobados sin dueño cuyo correo del pagador es el correo **verificado** de la
   sesión.

## Fuera de este cambio

- Descarga en Excel de los directorios (alquileres, ventas, autos) para Completo: PR siguiente.
- Prueba gratis de 7 días al crear la cuenta, aviso antes de que venzan los 12 meses y recordatorio
  de pago abandonado: ideas para después, con su propia medición.
