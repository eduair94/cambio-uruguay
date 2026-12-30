# Panel de propiedades para dueños e inmobiliarias

Fecha: 30/12/2026. Estado: **aprobado el 30/12/2026**. El mismo día el dueño del sitio pidió sumar el cruce de
inmobiliarias entre portales y los proyectos en pozo (piezas 6 y 7).

## Para qué

Quien alquila o vende (dueño o inmobiliaria) hoy pone el precio mirando avisos a mano. El sitio ya lee
el mercado entero todos los días. El panel le dice, por cada propiedad: cuánto piden las parecidas, si
la suya está por encima, cuánto suele tardar en salir y qué hace la competencia.

## Lo que decidió el dueño del sitio (30/12/2026)

- **Acceso:** gratis con tope; Completo y Empresa abren la cartera entera, varias inmobiliarias, la
  competencia por zona, la descarga y los avisos.
- **Seguir a una inmobiliaria:** cualquiera, sin verificar. Sólo datos de avisos públicos y
  estimaciones propias.
- **Banner de webs para casas de temporada:** lleva a un formulario del sitio; ningún teléfono público.
- **Precio del banner:** web con recorrido 3D incluido, USD 250 en total. Ejemplo: casaallegra.uy.
- El banner se cierra para siempre (localStorage) y aparece sólo a quien muestra que alquila lo suyo.

## Lo que hay y lo que falta

| Pieza | Hoy | Falta |
|---|---|---|
| Precio estimado | `classes/propertyyield/askingModel.ts`: error mediano 15 % en alquiler y 12,3 % en venta. Se usa sólo para la rentabilidad de las ventas | Estimar cada aviso publicado y una propiedad cargada a mano |
| Estimador del lector | `/analisis-alquileres-uruguay`, sólo alquiler, exige 8 avisos casi iguales | Venta, y contestar con más casos |
| Comparación | «Comparada con lo que hay cerca» en cada ficha | Verla para muchas a la vez |
| Inmobiliarias | Fichas públicas con sus avisos | Seguirlas y compararlas |
| Bajas de alquiler | `rentaldepartures`, 31.917 desde el 1/12/2026 | Convertirlas en tiempo estimado |
| Bajas de venta | 2.026 confirmadas en `propertysaleclosed` | Un registro propio como el de alquiler |

**Cobertura de inmobiliarias (corregido el 30/12/2026).** InfoCasas publica un identificador (697
con alquileres, 710 con ventas). El País, Casasweb y Mercado Libre publican el nombre; Mercado Libre,
sólo el de las tiendas oficiales, que son 2.596 de sus 14.623 apartamentos en alquiler. De los otros
avisos de Mercado Libre se puede deducir la inmobiliaria cuando el mismo aviso está en otro portal
(pieza 6). La cartera dice cuántos avisos son de nombre publicado y cuántos deducidos.

## Cómo lo resuelven otros

- **Zillow Rental Manager:** rango y estimación, con las parecidas al lado; más datos, mejor cifra.
- **Rentometer:** mediana, percentiles 25 y 75, mapa, tamaño de muestra y radio.
- **idealista/data:** testigos actuales y pasados, días en mercado, margen de negociación, y la cartera
  contra el promedio de su zona.
- **Rightmove Best Price Guide:** informe con comparables para mostrarle al dueño.

Se toma: rango con su muestra, comparables a la vista, cartera contra su zona, informe para compartir.
Una búsqueda no encontró un tasador automático de alquileres para Uruguay.

## Cuánto demora: qué se puede decir

Medido el 30/12/2026 sobre 76.148 avisos de alquiler de casas y apartamentos, con análisis de
supervivencia (cuenta también los que siguen publicados):

| Precio contra la mediana de su zona, tipo y dormitorios | La mitad ya no está a los |
|---|---|
| 15 % o más por debajo | 54 días |
| Entre 5 y 15 % por debajo | 51 días |
| Parejo | 65 días |
| Entre 5 y 15 % por encima | 73 días |
| 15 % o más por encima | 86 días |

Pedir de más demora; pedir muy por debajo no apura. Por aviso la predicción es débil: entrenada con
diez días y probada en los nueve siguientes ordena bien 56–62 de cada 100 pares. En Mercado Libre las
proporciones previstas y las reales coinciden; en InfoCasas y El País quedaron cortas en parte.

Reglas:

1. Se publica un **rango en semanas** («entre 4 y 14 semanas»), nunca un día.
2. Dice qué es: el tiempo hasta que el aviso se retira y no se vuelve a publicar. Suponemos que se
   alquiló; nadie lo confirma.
3. Por aviso va el tramo (rápido, normal, lento) y su muestra. Con poca muestra se usa la zona mayor,
   y si tampoco alcanza, «todavía no hay datos».
4. Un tramo se publica sólo si la prueba fuera de muestra de esa corrida queda a 5 puntos o menos de lo
   real. Si no, sólo el rango de la zona. Hay 30 días de bajas: arranca como «provisorio».
5. Mercado Libre se ajusta aparte: sus avisos pueden vencer a los 30 días.
6. **Venta:** se empieza a registrar ya. La cifra sale cuando pase la misma prueba, no antes.

## Caminos considerados

- **A. Panel sobre lo que ya hay (elegido, a confirmar).** Un job calcula una vez por día la estimación
  y el tiempo de cada aviso; el panel, las fichas y los directorios leen lo mismo. Una sola cifra en
  todo el sitio y páginas rápidas.
- **B. Calcular al abrir.** Menos piezas, pero una cartera de 1.182 avisos haría esperar a la persona.
- **C. Sistema de gestión (contratos, cobros, inquilinos).** Otro producto, con datos personales
  delicados. No es lo pedido.

## Qué se construye

### 1. La base (job `currency-property-panel`)

- Una fila por aviso vigente de alquiler y venta: precio, estimación con rango y muestra, diferencia,
  tiempo estimado, días publicado y cambios de precio. Al estimar se esconden el propio aviso, sus
  copias y los otros de la misma inmobiliaria.
- Registro de bajas de venta con las reglas de alquiler: no ver un aviso no prueba una baja; en
  InfoCasas y Casasweb se pregunta uno por uno.
- Guarda también los coeficientes del modelo, para que el sitio estime una propiedad cargada a mano sin
  recorrer el catálogo. Un test compara las dos versiones.
- Una corrida flaca no pisa la buena. Se mide con el volumen real antes de publicar.

### 2. Estimador: `/cuanto-vale-mi-propiedad-uruguay`

Se elige alquilar todo el año, alquilar en temporada o vender. Con zona, tipo, dormitorios, baños,
superficie y garaje responde: precio sugerido, rango, comparables enlazados, y qué cambia el tiempo si
se pide más o menos. Temporada usa los precios por período que ya se leen de InfoCasas. Se puede
guardar en el panel. El estimador actual de `/analisis-alquileres-uruguay` pasa a ser éste, no una
segunda versión.

### 3. Panel: `/panel-inmobiliario`

```
 Mis propiedades (12)      [+ Agregar]   Operación ▾  Zona ▾  Estado ▾
 ┌───────────────┬───────────────┬────────────────┬────────────────┐
 │ 5 por encima  │ 6 en precio   │ 1 por debajo   │ 3 llevan más   │
 │ del estimado  │               │                │ que su zona    │
 └───────────────┴───────────────┴────────────────┴────────────────┘
 Propiedad           Pide      Estimado (rango)      Dif.   Publicado  Suele tardar
 Pocitos, 2 dorm.    $ 42.000  $ 36.500 (32–41 mil)  +15 %  9 sem.     5–13 sem.
 Cordón, 1 dorm.     $ 24.000  $ 24.800 (22–28 mil)   −3 %  2 sem.     4–12 sem.
```
(cifras de ejemplo)

- **Agregar:** pegar el enlace de un aviso, buscar una inmobiliaria (toda la cartera o por operación,
  departamento y barrio) o cargar una propiedad sin publicar.
- **Propiedades:** la tabla de arriba; en el teléfono, tarjetas. Al abrir una: comparables, historial de
  precio y simulador «si pidiera…».
- **Competencia:** en las mismas zonas y tipos, quién publica más, qué entró, qué bajó de precio y qué
  se fue en 30 días.
- **Mercado:** mediana y tendencia de la zona, oferta, bajas y contratos firmados según el INE.
- **Informe:** página para imprimir o compartir con el dueño.
- Sin sesión se ve un ejemplo; seguir pide cuenta. Privado, `noindex`, sin anuncios.

| | Gratis | Completo | Empresa |
|---|---|---|---|
| Propiedades sueltas | 10 | 100 | 1.000 |
| Inmobiliarias | 1: resumen y sus 10 avisos más desviados | 5, cartera entera | 30, cartera entera |
| Competencia por zona | Resumen | Completa | Completa |
| Descarga y aviso semanal | No | Sí | Sí |

Los números los propuse yo, salvo los del plan gratis.

### 4. Fichas y directorios de alquiler y venta

- En la ficha, junto a la comparación actual: precio contra el estimado y tiempo estimado.
- En el directorio: filtro y orden por velocidad, como en autos. En venta, cuando haya cifra.

### 5. Webs para casas de temporada

- Página `/web-para-tu-casa-uruguay`: qué incluye, Casa Allegra como ejemplo, USD 250 con recorrido 3D y
  dominio .uy por un año, y un formulario corto (nombre, contacto, zona, enlace del aviso) que llega por
  correo y WhatsApp. Con freno de abuso como los formularios actuales.
- Banda dentro de la página, nunca flotante ni encima del contenido, una por visita.
- **Aparece** en las guías para dueños (alquiler de temporada, registro de alquiler turístico), en el
  estimador al elegir «temporada» y en el panel si hay una propiedad en zona turística.
- **No aparece** en los directorios ni a quien busca dónde vivir; tampoco a quien aporta para navegar
  sin anuncios.
- «No me interesa» la oculta para siempre en ese navegador. La señal de dueño no sale del navegador.

### 6. Una inmobiliaria, todos sus portales

Una identidad propia junta los nombres con que una inmobiliaria publica en cada portal.

- **Dos nombres son la misma inmobiliaria** cuando coinciden sin las palabras del rubro («Acsa» y
  «Acsa Inmobiliaria») **y** comparten al menos dos avisos. Un nombre parecido solo no alcanza, y una
  marca con muchas oficinas («RE/MAX» en InfoCasas) no se une a ninguna de ellas.
- **Dos avisos son el mismo** con igual departamento, barrio, tipo, dormitorios, precio y título. Si
  todos los candidatos son de una inmobiliaria, un aviso de Mercado Libre sin nombre se le atribuye.
  Medido con 2.811 avisos de respuesta conocida: 90,8 % de acierto, y 97 de los 101 errores son tres
  parejas de nombres que se repiten. Las parejas así no se unen: se listan para revisarlas a mano.
- El panel muestra en qué portales está cada propiedad, en cuáles falta y si el precio difiere entre
  ellos. Lo deducido se rotula y nunca pasa a la ficha pública como publicador.

### 7. Proyectos en pozo

Hoy hay 2.863 avisos marcados como proyecto entre 22.127 en venta, y quedan **fuera** de la
rentabilidad porque una vivienda terminada no describe a una sin construir.

- **Detectar:** lo que marca el portal, más el texto que dice «pozo» (37 sin marcar) y una entrega
  futura escrita (122 sin marcar). Se guardan la fecha de entrega (2.209 la dicen), los gastos de
  ocupación, las cuotas y si nombra la Ley 18.795 de Vivienda Promovida (3.029).
- **Evaluar para vivir:** precio con gastos de ocupación contra lo que se pide hoy por una parecida ya
  terminada, y cuántos meses hay que esperar.
- **Evaluar para alquilar:** alquiler que pediría hoy una terminada, rentabilidad bruta y neta contando
  los meses sin renta, y cuántos avisos parecidos compiten en la zona.
- **Decir lo que no se sabe:** los precios son pedidos, no de escritura; nadie garantiza la fecha; no
  se afirma que el precio vaya a subir. Es información, no asesoramiento de inversión.
- Una unidad sin superficie, sin entrega o con «desde» en el precio no recibe veredicto.
- Mercado Libre tiene unos 95.000 apartamentos en venta que el sitio no lee. Antes de sumarlos se mide
  cuántos pedidos cuesta; no bloquea esta pieza.

## Fuera de esta entrega

Contratos, cobros, contacto con inquilinos, publicar en portales, verificar titularidad, terrenos y
locales.

## Qué sería un fracaso

- Una cifra de tiempo presentada como promesa.
- Dos estimaciones distintas para la misma propiedad en dos páginas.
- Decirle a una inmobiliaria que vemos toda su cartera cuando sólo vemos un portal.
- Un banner de dueño a quien busca alquiler.

## Orden de entrega

Cada etapa se prueba, se publica y se mira en producción antes de la siguiente.

1. Tienda oficial de Mercado Libre leída de la tarjeta de búsqueda (sirve a todo lo demás).
2. Base: estimaciones, tiempo, registro de bajas de venta e identidad de inmobiliarias. Primero,
   porque lo no registrado se pierde.
3. Webs para casas de temporada: enero es el mes que importa.
4. Estimador.
5. Panel gratis y con aporte.
6. Fichas y directorios.
7. Proyectos en pozo: usa la estimación de la base, sobre las ventas que ya se leen.
8. Aviso semanal, descarga e informe.

Comprobaciones: tests de cada regla, error del precio y prueba fuera de muestra del tiempo con datos
reales, tiempos con el volumen de producción, páginas a 360, 740 y 1280 px en claro y oscuro, textos en
los 39 idiomas, y revisión independiente por tocar cuentas, planes y un job.
