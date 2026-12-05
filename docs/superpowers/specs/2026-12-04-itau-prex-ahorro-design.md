# Página dedicada: cambiar dólares de Itaú por Prex (diseño corto)

Fecha: 2026-12-04 · Estado: propuesta, espera aprobación del dueño

## Intención

El truco Itaú → Prex → cambiar → volver los pesos es uno de los ahorros más concretos que publica el
sitio: las dos transferencias son gratis por nombre propio en los dos tarifarios, y Prex compra el
dólar por encima de Itaú (4/12/2026: Prex 40,99 contra Itaú 39,90, o sea **$ 1.090 más por cada
US$ 1.000**). Hoy está enterrado en `/comisiones-de-transferencia-uruguay`: el título y el h1 hablan de
comisiones, y el caso aparece recién en el segundo bloque. El dueño quiere una página **llamativa** y
**fácil de encontrar**.

## Objetivos

- Que quien busque «pasar dólares de Itaú a Prex», «cambiar dólares Prex Itaú» o «dónde cambiar
  dólares si tengo Itaú» llegue a una página que contesta con la cifra de hoy en el primer pantallazo.
- Que la persona vea en cinco segundos cuánto gana y en un minuto sepa cómo hacerlo.

## No objetivos

- No reemplaza al tarifario general: `/comisiones-de-transferencia-uruguay` sigue igual (sin cambio de
  título ni de h1) y suma un enlace destacado a la página nueva.
- No cubre otros pares de bancos. Para esos sigue estando la calculadora general.

## Antiobjetivos (fallaría aunque funcione)

- Decir «ganás $ X» un día en que Prex paga menos que Itaú. Si la diferencia es ≤ 0, el titular dice
  que hoy no conviene y muestra la cifra real.
- Inventar cifras o pasos: todo sale de las cotizaciones vivas y de las citas textuales de los
  tarifarios que ya están en `utils/transferFees.ts`.
- Copiar la lógica de la calculadora en un segundo archivo.

## Enfoques considerados

1. **Página nueva dedicada** (elegido por el dueño): apunta a otra búsqueda, no canibaliza lo que
   ya posiciona la página de comisiones, y se mide limpia en el libro de cambios.
2. Rehacer la página actual con el truco arriba: más barato, pero arriesga sus posiciones por
   «comisión transferencia», y el retoque de títulos de páginas existentes ya se midió en contra.

## Diseño

- **Ruta**: `/cambiar-dolares-itau-prex-uruguay`. Título ≤ 60 caracteres con la respuesta adentro
  (ej. «Itaú → Prex: hasta $ 1.090 más por US$ 1.000, gratis»: la cifra la arma el servidor).
  Descripción ≤ 155.
- **Arriba (hero)**: la ganancia de hoy sobre US$ 1.000 en grande, con las dos cotizaciones al lado
  para que se pueda chequear la resta, más la fecha y hora de la pizarra. Un campo de monto con
  atajos (500 / 1.000 / 5.000) recalcula en el acto.
- **Los 4 pasos** (`StepList`, regla del sitio): mandar los dólares de Itaú a Prex (gratis), vender
  en Prex, volver los pesos a Itaú (gratis) o pagar desde Prex, listo. Cada paso cita la fila del
  tarifario.
- **Por qué es gratis**: las dos citas textuales (Itaú §8.5, cartilla Prex) con enlace al documento.
- **Letra chica honesta**: la exoneración es una decisión comercial y puede cambiar con 30 días de
  preaviso; aviso de pizarra quieta (`useFrozenQuotes`) si la de Prex lleva días sin moverse; los
  límites de Prex si los hay en el catálogo.
- **FAQ** con FAQPage JSON-LD (¿cuánto tarda?, ¿hay tope?, ¿y si tengo otro banco? → enlace a la
  calculadora general).
- **Grabado** del set del sitio en el hero, para que se note sin salirse del sistema visual.

## Composición elegida (4/12/2026): A, «lo que dejás en un año»

Comps en el artifact «Itaú → Prex: tres comps». El dueño eligió **A**:

- h1 «¿Cobrás en dólares y tenés Itaú? Cambiá en Prex: $ X más cada US$ 1.000», con X calculado.
- Tarjeta izquierda «Si cambiás todos los meses»: monto por mes (campo y atajos 500 / 1.000 / 2.000 /
  5.000), doce barras que acumulan y la cifra anual en grande.
- Tarjeta derecha «La cuenta de hoy, por US$ 1.000»: Itaú te paga, Prex te paga, transferencias $ 0,
  te quedás de más, con las cotizaciones y la hora.
- Debajo, igual que en las tres comps: 4 pasos con grabados, citas de los tarifarios y letra chica.

## Topes de monto: que no haya imprevistos (pedido del dueño)

Van **dentro de la guía, al lado del paso al que afectan**, no sólo en la letra chica, y la calculadora
avisa cuando el monto los pisa (como `routeWarnings` de `utils/transferFees.ts`, que ya lo hace para la
página de comisiones). Cifras con fuente y fecha de lectura:

| Tope | Valor | Fuente |
|---|---|---|
| Transferencia instantánea, por transferencia | $ 22.000 / US$ 500. Por encima va por transferencia común: después de las 16 h o en día inhábil se acredita el siguiente día hábil | Cartilla OCA Blue (ya en `transferFees.ts`); El Observador, 15/6/2023 (Itaú: instantáneas hasta US$ 500 / $ 22.000); Itaú, página «Giros a IEDE» |
| Prex: carga desde banco | US$ 10.000 por día, por carga | Cartilla de uso Prex |
| Prex: acumulado de cargas | US$ 15.000; para pasarlo, Prex pide información adicional según la normativa | Cartilla de uso Prex (no dice el período) |
| Itaú: transferencias a terceros e IEDE | Límite diario que acuerda cada cliente con el banco; con token SMS hasta US$ 10.000, por encima hace falta token físico. Itaú no publica un tope mensual | Itaú, página «Transferencias» y formulario de cambio de tope |

Consecuencias que la página tiene que decir en voz alta:

- **Por encima de US$ 500 la ida no es instantánea.** O se parte en giros de hasta US$ 500, o se espera
  la transferencia común. Mientras tanto la pizarra se puede mover: la ganancia que muestra la página
  es la de la pizarra del momento, no una garantía.
- **El acumulado de US$ 15.000 de Prex choca con la proyección anual de A.** US$ 2.000 por mes son
  US$ 24.000 al año. La tarjeta anual avisa cuándo el monto pasa los US$ 15.000 («en el mes N Prex te
  va a pedir información adicional»), no lo esconde.
- **El límite de Itaú es personal.** La página no inventa una cifra: dice dónde verlo (app/Link) y que
  arriba de US$ 10.000 hace falta token físico.
- **Mensual:** ni Itaú ni Prex publican un tope mensual. La página lo dice así, en vez de callarlo.

## Aviso legal (pedido del dueño)

Un bloque propio, antes de la FAQ, en tono llano:

- Es información general, no asesoramiento financiero, legal ni tributario.
- La operación se hace entre cuentas propias. Aun así, bancos y emisoras de dinero electrónico están
  obligados por la normativa de prevención de lavado de activos (Ley 19.574) a controlar movimientos
  inusuales: pueden pedirte que justifiques el origen de los fondos y demorar o suspender una
  operación hasta recibirlo. Movimientos grandes o muy repetidos son los que más lo disparan.
- Las exoneraciones son decisiones comerciales de Itaú y de Prex y pueden cambiar (30 días de
  preaviso). Las cotizaciones son las publicadas: manda el número que ves al confirmar.
- Cada persona es responsable de cumplir sus obligaciones tributarias.

## Cómo se construye (lo decido yo, a corregir)

- La lógica compartida (cotización por canal `quoteFor`, `evaluateRoute`) pasa a un composable,
  `useTransferRoute`, que usan las dos páginas. La página vieja tiene que quedar idéntica (se
  verifica con sus tests y con una captura).
- Los topes viven en un solo lugar: los `limits` de Itaú y de Prex en `utils/transferFees.ts` (con
  fuente y fecha), y los avisos salen de `routeWarnings`, que se amplía con el corte instantáneo de
  US$ 500 / $ 22.000 y el acumulado de Prex. Así la página de comisiones gana los mismos avisos sin
  duplicar texto.
- Componentes Vuetify y del sitio (`StepList`, `CollapsibleSection`/`VExpansionPanels`,
  `RelatedInline`); nada de controles a mano.
- Alta en `siteNav.ts` y en el sitemap, enlace desde la página de comisiones, desde la de pasar dólares
  a pesos y desde la de Prex/Itaú en comparativas si encaja.
- Fila nueva en `docs/seo/experiments.json` en el mismo commit (ruta nueva + consultas objetivo).
- Antes de construir, **comp visual en claro y oscuro** (Artifact) para que el dueño apruebe el aspecto.

## Queda para el implementador

Textos finales, orden exacto de la FAQ y qué apps enlazar en «Seguí con».
