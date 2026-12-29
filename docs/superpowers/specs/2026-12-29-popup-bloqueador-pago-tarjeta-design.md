# Aviso a quien bloquea anuncios, tarjeta en la página y oferta fundadora de 24 meses

Pedido del dueño (29/12/2026): mostrar un aviso a quien usa un bloqueador con la
opción de pagar, cobrar con tarjeta por Mercado Pago con la menor fricción posible, dar a los primeros
un beneficio que se pierda si no lo toman ahora, probar con A/B cuál es el mejor camino y que la tarea
diaria lo revise cuando corresponda.

## Metas y límites

- Que quien bloquea tenga dos salidas claras: permitir los anuncios o apoyar.
- Que pagar sea elegir, escribir la tarjeta y listo: sin cuenta previa y sin salir del sitio.
- **No** es un muro: siempre se cierra y no vuelve en 30 días. Nada de contadores inventados ni plazos
  que se reinician (Ley 17.250): los límites son los del servidor.
- Los datos de la tarjeta no pasan por el sitio.

## Enfoques

1. **Tarjeta**
   - *Seguir con la página alojada* (Checkout Pro): cero código, pero cambia de sitio y ofrece
     entrar a una cuenta antes de la tarjeta.
   - *Formulario propio con campos seguros*: el mayor control, y todo el manejo de cuotas, emisores y
     errores a cargo nuestro.
   - **Card Payment Brick (elegido)**: el formulario de Mercado Pago dentro de la página; la tarjeta va
     en marcos de Mercado Pago y el sitio recibe un token de un solo uso. La página alojada queda para
     saldo, Abitab y RedPagos, y como respaldo si el formulario no carga.
2. **Beneficio de los primeros**
   - *Bajar más el mensual*: exige cuenta e iniciar sesión en Mercado Pago, el camino más largo.
   - *Descuento en el pago único*: con un mínimo de $ 199 la comisión se come la diferencia.
   - **El doble de tiempo por el mismo precio (elegido)**: $ 199 / US$ 5 una vez dan 24 meses en vez de
     12. Comparte los 100 lugares y el cierre del 31/1/2027 con el precio mensual fundador.
3. **Prueba A/B**
   - *Una prueba para el aviso y otra para la página*: con este tráfico ninguna de las dos juntaría
     muestra.
   - **Una sola, `apoyo`, para el camino entero (elegida)**: el brazo decide qué se pone primero en el
     aviso y en la página. Las dos opciones están siempre, al mismo precio para todos.

## Qué hace

- **Detección** (`utils/apoyo.ts`, `composables/useApoyo.ts`): dos señales. El cargador de anuncios no se
  puede pedir mientras el propio sitio sí contesta; o «cargó» sin dejar los objetos que el verdadero
  siempre crea. Una red caída nunca es un bloqueador. Ante la duda, no se muestra nada.
- **Aviso** (`components/ApoyoDialog.vue`): desde la segunda página con anuncios; nunca encima de otro
  popup, a un donante, en páginas sin anuncios ni en navegadores nuestros. «Permitir anuncios» explica
  cómo y recarga.
- **Brazo a**: primero «Permitir anuncios», después el mensual fundador. **Brazo b**: primero los 24
  meses por un pago, después permitir.
- **Pago con tarjeta**: `checkout` con `method: 'card'` crea la orden; `POST /api/me/ad-free/card` cobra.
  El monto sale de la orden, nunca del navegador. Una orden admite un cobro a la vez, cinco intentos, y
  antes de reintentar se le pregunta a Mercado Pago si ya se pagó.
- **Contador propio** (`apoyosteps`, un documento por día y brazo): GA4 no sirve, muchos bloqueadores lo
  bloquean. Una vez por navegador, día y paso; sin IP ni identificadores.
- **Revisión**: `npm run agent_plan` imprime la prueba y dice si toca decidir (cierre o muestra); el
  `prompt.md` del ejecutor diario dice qué hacer con cada veredicto.

## Queda afuera

- Mensual con tarjeta dentro de la página: sigue pidiendo cuenta (para verlo y cancelarlo) y la página
  de Mercado Pago.
