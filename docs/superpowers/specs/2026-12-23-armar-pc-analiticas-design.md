# Armar tu PC y analíticas de computadoras — diseño

Pedido del dueño (23/12/2026): analíticas con los datos recabados sobre computadoras que ayuden a
decidir; ayudar al lector a armar su propia PC con componentes de Marketplace, Mercado Libre y
tiendas especializadas; y sumar las ofertas de esas tiendas al listado.

## Qué hay hoy

`currency-computadoras` lee cada día unas 3.300 ofertas de piezas nuevas (nueve tiendas y Mercado
Libre) para sacar medianas y **las descarta**. Lo que queda es `computerparts`: una fila por pieza
con mediana nueva y usada y un historial diario desde el 24/11/2026. El directorio publica usados.

## Qué se construye

1. **Las ofertas se guardan** (`computerpartoffers`, pública): una fila por aviso de pieza, nueva o
   usada, de tienda, Mercado Libre o Marketplace, con los datos que deciden si entra en la PC
   (socket, tipo de RAM, watts, gráficos propios, fuente que pide la placa).
2. **Dos tiendas nuevas**: Gamer.com.uy (una página con todos los componentes) y TCOMPONENTES (el
   catálogo público en CSV que carga su propia web; también vende usado).
3. **Armados** (`computermetas`, `uy-computadoras-armados`): la mejor PC por uso × presupuesto ×
   (todo nuevo | nuevo y usado), con ofertas reales. Los calcula el job.
4. **Análisis** (`computermetas`, `uy-computadoras-analisis`): cuánto se ahorra usado por pieza,
   rendimiento por dólar, cómo se movieron los precios, qué compra cada presupuesto y armar contra
   comprar una usada ya armada.
5. **Tres páginas** en español de la misma familia: `/armar-pc-uruguay` (configurador),
   `/componentes-pc-uruguay` (el listado de ofertas con filtros) y `/analisis-computadoras-uruguay`.

## Enfoques considerados

- **Dónde va el listado nuevo.** Mezclarlo en `/computadoras-usadas-uruguay` rompe su título, sus
  cohortes y el MCP, que dan por hecho que todo es usado. Meterlo en `/precios-componentes-pc-uruguay`
  deja un directorio debajo de siete tablas. Va en ruta propia, enlazado desde las dos.
- **Quién calcula el armado.** En el navegador habría que duplicar el algoritmo y mandar miles de
  ofertas. En cada pedido, se recalcula lo mismo para todos. Lo precalcula el job en una grilla de
  presupuestos (los pasos del control de la página son esa grilla) y el análisis reusa el resultado.
  El navegador sólo hace lo que depende del lector: cambiar una pieza, sumar y avisar si no entra.

## Reglas

- **Un armado usa ofertas de hoy**, no medianas: cada pieza tiene enlace, vendedor y precio.
- **Sólo se elige sola una oferta creíble**: su pieza tiene mediana publicada, pide al menos el 70 %
  de ella (50 % en usado), no declara falla y su moneda no fue deducida.
- **En «nuevo y usado», la fuente y el disco van nuevos**: son las piezas que se gastan y las que
  arrastran a las demás cuando fallan.
- **Un total existe si están todas las piezas.** Lo que el lector ya tiene se marca y sale del total.
- **Compatibilidad: se dice lo que se sabe.** Socket, tipo de RAM, gráficos y watts se verifican;
  medidas del gabinete, altura del disipador y BIOS quedan en una lista para confirmar.
- **El cooler es una pieza más** cuando el procesador no trae el suyo, con un nivel según lo que calienta.
- **Una placa sin drivers nuevos para juegos** (anterior a 2018) entra al armado sólo si rinde bastante
  más que las demás de su precio, y la página lo dice.
- **«Ya la tengo»** guarda el modelo, no el aviso: no suma y el resto se busca con toda la plata.
- **El rendimiento es el índice propio de la familia**, aproximado; nunca «benchmark».
- **Una pieza descatalogada no muestra ahorro.** Una GTX 1050 Ti «nueva» a US$ 773 no es una
  referencia: si hay otra nueva igual o mejor por 25 % menos, su precio nuevo no se usa.
- **Tendencias con la misma pieza contra sí misma**, con 14 días como mínimo y la fecha a la vista.
- **Armar contra comprar armada**: sólo PCs de escritorio usadas con procesador y placa declarados,
  sin fallas ni moneda deducida, y con 8 o más en la franja.
- Una tienda que no contesta conserva sus ofertas 4 días con su fecha; una que contestó las renueva
  enteras. Banifox (405) y Tecsys (403) rechazan la IP del servidor: afuera.
- Cifras y nombres del vendedor particular nunca se publican (Marketplace, como en el directorio).

## Fuera de alcance

Reservar o comprar, combos usados (mother + procesador + RAM) dentro del armado automático,
monitores y periféricos.

## Cómo se verifica

Tests de lectores con muestras recortadas, del armador (compatibilidad, presupuesto, creíble), del
análisis y de las rutas; corrida `--dry-run` con datos reales midiendo filas, tamaño y segundos;
capturas en CI a 360 px y escritorio en los dos temas; producción después de la corrida de las 17:17
UTC. Mientras no haya datos, las tres páginas dicen que el relevamiento está arrancando.
