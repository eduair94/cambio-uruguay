# Itaú ↔ Prex en las dos direcciones, con el plan de transferencias — diseño

Fecha: 2026-12-05 · Página: `/cambiar-dolares-itau-prex-uruguay` (publicada el 4/12, PR #641) ·
Diseño anterior: `docs/superpowers/specs/2026-12-04-itau-prex-ahorro-design.md`.

## Intención

La página cuenta hoy una sola operación: «tengo dólares en Itaú y quiero pesos», que conviene hacer en
Prex porque Prex compra el dólar más caro. El dueño quiere también la operación inversa, «tengo pesos y
quiero dólares», que conviene por el mismo motivo: Prex vende el dólar más barato. Con las pizarras del
5/12/2026 la diferencia es la misma en los dos sentidos ($ 890 cada US$ 1.000: compra 39,90 vs 40,79,
venta 42,50 vs 41,61). Quiere ver la ganancia **en pesos y en dólares** en las dos direcciones.

Y quiere que la página diga **cómo hacerlo para que todo llegue al instante**: como la transferencia
instantánea corta en $ 22.000 o US$ 500 *por transferencia*, mover más obliga a varias transferencias.
La página tiene que calcular cuántas, de cuánto y cuánto tiempo lleva hacerlas.

## Lo verificado (5/12/2026)

- El tope de la instantánea es **por transferencia**, no por día: $ 22.000 o US$ 500, en todos los
  bancos (El Observador 15/6/2023, BROU, Scotiabank). Ya está en `INSTANT_TRANSFER_CAP`.
- Itaú **no publica un tope diario de cantidad** de instantáneas: tienen «las mismas condiciones que las
  estándar» (El Observador). Lo que acota el total del día es el límite diario acordado con cada cliente y
  el token SMS hasta US$ 10.000 (ya en los `limits` de Itaú).
- Prex: carga desde banco hasta **USD 10.000 por día** y US$ 15.000 acumulados sin información adicional
  (`PREX_DAILY_LOAD_CAP_USD`, `PREX_CUMULATIVE_CAP_USD`). Una carga menor a US$ 50 o $ 1.500 se cobra
  (`PREX_SMALL_LOAD_USD`).
- Las dos vueltas son gratis en las dos monedas (tarifario Itaú §8.5: «Giros a IEDEs … PREX: sin costo de
  forma ilimitada»; cartilla Prex: «Las transferencias a Banco Itaú son GRATIS»).
- **Los dos topes de carga de Prex están escritos sólo en dólares** («Cada carga individual no podrá superar
  los USD 10.000 diarios», «El acumulado de cargas no podrá superar los USD 15.000»). La cartilla no dice
  cómo cuenta una carga en pesos.
- **Prex → Itaú es instantánea por dicho de Prex** (ficha de la App Store: «Mové tu plata al instante y
  transferí sin costo entre usuarios Prex y de Prex a cuentas Itaú»). **El tope por transferencia es el
  mismo que el de Itaú: $ 22.000 / US$ 500** (lo confirmó el dueño el 5/12/2026, que usa las dos cuentas;
  la cartilla no lo publica). La cartilla no habla de plazos. El corte de las 16 h de la transferencia común tiene fuente
  sólo para lo que sale de Itaú (Itaú empresas: «bancos locales hasta las 16 hs»).
- Instantáneas desde Itaú: 24 horas, todos los días, hasta US$ 500 / $ 22.000 (El Observador, 13/6/2023).
- **El borde guarda una copia por parámetro**: medido el 5/12, `?direccion=comprar` dio `MISS` y luego
  `HIT` con su propia edad. El servidor puede dibujar la dirección desde la URL sin parpadeo.

## Corrección a lo publicado

El paso 3 de la página (#641) dice «El mismo corte de la instantánea: hasta $ 22.000 llega al momento». El
tope es correcto (confirmado por el dueño el 5/12); sólo se completa con el de dólares (US$ 500) para que
valga en las dos direcciones.

## Objetivos

1. **Dos direcciones con un selector arriba** (`Tengo dólares | Tengo pesos`). La elegida manda en todo
   lo que depende de ella: h1, cifra del año, cuenta de hoy, plan, pasos. Por defecto «tengo dólares»
   (la búsqueda que ya trae la página). La elección viaja en la URL: `?direccion=comprar` (vender es el
   valor por defecto y no lleva parámetro).
2. **Ganancia en las dos monedas.** La cifra grande en la moneda que recibís, debajo la otra:
   - Vender US$ X: `+ $ X·(prexCompra − itauCompra)`; en dólares, lo que Itaú te pediría de más para darte
     los mismos pesos: `X·prexCompra/itauCompra − X` («es como cobrar US$ 22 más»).
   - Comprar US$ X: `$ X·(itauVenta − prexVenta)` menos; en dólares, lo que comprás de más con los mismos
     pesos: `X·itauVenta/prexVenta − X` («con los mismos $ 42.500 comprás US$ 1.021»).
3. **El plan para que llegue al instante**, armado con el monto del campo:
   - Tramos: vender = US$ Itaú→Prex (tope 500) · cambio en Prex · $ Prex→Itaú;
     comprar = $ Itaú→Prex (tope 22.000) · cambio · US$ Prex→Itaú.
   - **Los dos tramos se parten** con el mismo tope ($ 22.000 / US$ 500 en Itaú y en Prex): `n = ceil(monto / tope)` y **partes
     iguales**, nunca «tope + resto», así ninguna carga a Prex queda por debajo de US$ 50 / $ 1.500 (con
     n ≥ 2 cada parte es mayor que medio tope). Montos enteros: las partes difieren a lo sumo en una unidad
     y ninguna pasa el tope.
   - **La vuelta** (Prex→Itaú) se parte igual: Prex tiene el mismo tope por transferencia instantánea
     (dueño, 5/12/2026). Mismas reglas de partes iguales.
   - **Días, sólo en vender**: si los dólares que entran a Prex superan US$ 10.000, el plan se parte en días
     de hasta US$ 10.000 y lo dice; el cambio de cada día va a la pizarra de ese día y la página avisa que la
     cifra usa la de hoy. **En comprar no se parte por días** (el tope está escrito en dólares y no se sabe
     cómo cuenta una carga en pesos): cuando la carga en pesos pasa el equivalente de US$ 10.000 a la pizarra
     de hoy, la página lo dice tal cual («Prex fija su tope diario en USD 10.000 y no aclara cómo cuenta una
     carga en pesos: si vas a cargar más de $ X en un día, confirmalo con Prex»). Lo mismo con el acumulado
     de US$ 15.000: el aviso del mes N sale sólo en vender; en comprar, la misma frase de «no aclara».
   - **Tiempo estimado**: 1 minuto por transferencia, más 1 por el cambio, redondeado hacia arriba y rotulado
     «estimado» con el supuesto a la vista («contando el código por SMS»). La constante vive en `utils/`.
   - **La otra opción**: la ida en una sola transferencia común desde Itaú (el corte de las 16 h tiene fuente
     sólo para lo que sale de Itaú; para la vuelta desde Prex no hay horario publicado y se queda partida). Llega hoy si
     es día hábil y la hacés antes de las 16 h; si no, el próximo día hábil (con el día escrito: «el lunes
     7/12»). Sólo aparece cuando la ida pasa el tope de la instantánea.
4. **Pasos y topes** siguen la dirección: los textos de los pasos 1–3 cambian moneda y monto; la tabla de
   topes no cambia (ya tiene los dos topes).

## No objetivos

- Otros bancos o billeteras (la calculadora de `/comisiones-de-transferencia-uruguay` ya los cubre).
- Topes de conversión dentro de la app de Prex: no están publicados; no se inventan.
- Hacer las transferencias por la persona o guardar nada de lo que escribe.

## Anti-objetivos (lo que lo haría un fracaso aunque funcione)

- Una ganancia o un plan con una pizarra faltante: cada dirección tiene su propio estado
  `gain | worse | unknown` (venta para comprar, compra para vender) y sin cotización no hay cifra.
- «Llega hoy» servido desde caché: la página se cachea 6 h en el borde (`s-maxage=21600`), así que todo
  lo que depende de la hora (hoy/mañana, «antes de las 16 h te queda tiempo») se calcula **en el
  navegador después de montar**, nunca en el HTML del servidor. El servidor dibuja la regla («llega en el
  día si es hábil y antes de las 16 h»), el navegador la resuelve.
- Afirmar el límite diario de Itaú de cada persona: se dice que es el que acordó con el banco.
- Que el selector cambie el canonical o cree una página nueva para buscadores: canonical siempre la ruta
  sin parámetro.

## Enfoques considerados

- **A · Selector arriba (elegido).** Una historia por vez, la página no se alarga en el celular, la URL
  se comparte. Costo: quien busca «comprar dólares» llega a la versión de vender y tiene que tocar.
- **B · Las dos a la vez.** Se ven las dos cifras sin tocar, pero los pasos y el plan se duplican o se
  mezclan y a 360 px la página se duplica. Descartado.
- **C · Una página aparte para comprar.** Mejor para buscar «comprar dólares en Prex», pero parte la
  misma lección en dos y la página actual tiene una medición abierta. Queda como opción si los datos
  muestran demanda propia.

El dueño eligió seguir con las recomendaciones (A).

## Lo decidido sobre el cómo

- Base: el código de #641. `pickTransferQuote` pasa a devolver también `sell`; la cuenta de cada dirección
  vive en `utils/itauPrexCopy.ts` (o un archivo hermano) como funciones puras con test; el plan de
  transferencias y la estimación de tiempo, funciones puras con test (cantidad, partes iguales, días,
  minutos, próximo día hábil).
- El próximo día hábil sale de `calendarioDe(year)` (`utils/feriadosAnuales.ts`): lunes a viernes que no
  sean feriado. Conservador a propósito: si un feriado laborable no cierra los bancos, la página dice
  «mañana» cuando podía decir «hoy», nunca al revés.
- El campo «Por mes» sigue siendo el único monto: alimenta la proyección del año y el plan («lo que movés
  cada mes»). En «tengo pesos» el monto sigue en dólares (lo que querés comprar) y la página muestra
  cuántos pesos lleva.
- Componentes de Vuetify (VBtnToggle para el selector, el mismo que los atajos), `StepList` para el plan
  si queda como secuencia, sin controles nativos a mano; tablas sin scroll horizontal en el celular.
- **La dirección se dibuja en el servidor** desde `?direccion=` (el borde guarda una copia por parámetro):
  h1, cifras, plan y pasos llegan ya en la dirección elegida; al tocar el selector se reemplaza la URL
  (`router.replace`, sin agregar historial) y la página cambia sin recargar.
- **La versión por defecto queda como está en el `<head>`**: título, descripción y h1 de «tengo dólares»
  no cambian, para no ensuciar la medición abierta. Lo de comprar vive detrás del selector, debajo del
  héroe y en las preguntas frecuentes. `?direccion=comprar` lleva su propio título y h1, y canonical a la
  ruta sin parámetro.
- Medición: la página tiene la fila `itau-prex-pagina-dedicada` (4/12) y el trinquete de solape no deja
  abrir otra sobre la misma ruta. Este cambio entra en esa medición; si el test de filas lo permite, se
  suman a esa fila las consultas de compra («comprar dolares prex», «comprar dolares itau prex»), y si no,
  se deja como está.

## Lo que queda al constructor

- El texto exacto de cada estado en las dos direcciones, dentro del tono de la página actual.
- Dónde va la tarjeta del plan (debajo de las dos tarjetas del héroe o dentro de la del año), siempre que
  en el celular quede antes de los pasos.
- El redondeo de las cifras en dólares (un decimal no hace falta: US$ 21, US$ 22).
- Las pruebas e2e: el selector con `?direccion=comprar`, el plan visible con un monto mayor a US$ 500,
  capturas en claro y oscuro a 1440 y 360 px.
