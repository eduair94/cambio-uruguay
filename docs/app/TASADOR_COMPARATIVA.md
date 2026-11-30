# Comparativa de tasadores (`/comparativa-tasadores-de-autos-uruguay`)

Los mismos doce autos y ocho motos pasados por el tasador del sitio y por Usado Justo
(usadojusto.uy), con cada número fechado, de dónde sale cada diferencia y lo que eso hizo cambiar
en el nuestro. Nació de un pedido del 2026-11-30: comparar resultados con ejemplos, explicar las
diferencias y ver qué tenía para mejorar cada uno.

- Datos: `app/utils/valuationComparison.ts`. Página: `app/pages/comparativa-tasadores-de-autos-uruguay.vue`.
- **Es una foto fechada y no tiene job.** La página no le pide nada a ningún servidor (un test lo
  vigila). Para refrescarla hay que repetir la lectura a mano y cambiar `VALUATION_COMPARISON_DATE`.
- Las mejoras al tasador que salieron de acá están documentadas en `TASADOR.md`.

## Cómo se leyó la otra herramienta

- Sus páginas públicas por modelo y año (`/precio/<marca>-<modelo>-<año>`) y por modelo de moto
  (`/moto/<marca>-<modelo>`): están en su `sitemap.xml` y su `robots.txt` las permite. Traen la
  tasación entera con los km «típicos» de ese año: rango, patente y costo por mes.
- **No se le pidió nada a `/api/`**, que su `robots.txt` excluye. El formulario con km y precio
  propios llama a esa API, así que los ejemplos son los de sus páginas fijas y a nuestro tasador se
  le pasaron esos mismos km.
- Una página que nadie visitó hace un rato contesta «Buscando el precio…» y se arma sola en unos
  segundos: el pedido dispara una lectura de Mercado Libre del lado de ellos. Se pidieron unas 25
  páginas, de a una cada tres segundos, casi todas ya guardadas.
- Su método, citado de `https://usadojusto.uy/fuentes`: avisos del modelo de un año antes a uno
  después (tres si hay pocos), regresión de precio contra km y año, rango = mitad central de los
  comparables, «caro» a más de 8 % por fuera. Patente: 4,5 % del valor **sin IVA**.

## Cómo se leyó la nuestra

`GET /api/cars/tasar?modelo=&anio=&km=` y `GET /api/motos/tasar?marca=&modelo=&anio=&km=` de
producción, el mismo día. Los doce autos tienen año con muestra propia, así que sus números no
cambian con el escalón nuevo. Los de motos se recalcularon con el cambio de pesos sobre el catálogo
de ese día, para que quien repita la consulta vea lo mismo; la fila de la Yamaha FZ lleva también
lo que daba antes (`midBefore`).

## La prueba sobre los avisos

Sobre una copia de sólo lectura de `carcatalog` (19.144 avisos; 16.692 pasan el filtro del
snapshot de mercado; 16.316 con más de 1.000 km y de 2000 en adelante), cada aviso se tasa con
todos los demás y se compara con lo que pide:

| Método | Alcanza | Error mediano (mismos 10.982 avisos) |
|---|---|---|
| Mediana del año, sin km | 67,3 % | 8,7 % |
| Mediana del año, con km (el tasador hasta el 30/11) | 67,3 % | 8,0 % |
| Ídem con la versión cuando tiene muestra | 67,3 % | 7,6 % |
| Regresión lineal por modelo, ±1 año (±3 si hay menos de 8) | 90,5 % | 8,2 % |
| La misma sobre el logaritmo del precio | 90,5 % | 8,1 % |
| El tasador con el escalón de años vecinos y los años flacos | 90,5 % | 8,0 % (10,1 % en lo nuevo) |

(La primera pasada usó el filtro de «limpio» de la ficha y dio 16.375 sujetos, 67,9 % y 8,4 %; se
rehízo con el filtro del snapshot para que todas las filas salgan de los mismos avisos.)

- «Regresión» es una **reimplementación nuestra** de lo que describe su página, sobre NUESTROS
  avisos. No es su código ni su muestra, y la página lo dice con esas palabras. El umbral para
  ensanchar a ±3 no está publicado: con 8 y con 15 dio lo mismo.
- En los 3.785 avisos donde la cohorte se abstenía y la regresión no, la regresión queda a 11,1 %
  y el escalón nuevo a 10,1 %. Los dos alcanzan exactamente a los mismos 14.773 avisos: piden cinco
  del modelo a tres años o menos.
- La regresión lineal dio un precio cero o negativo en 6 de 14.773 casos; la logarítmica, nunca.
- Veredictos sobre los avisos reales: con nuestra regla (ya con km) 33 % «en precio», 43 % un
  escalón afuera y 24 % «muy»; con la suya aplicada al rango de la regresión, 79 % justo.
- Motos (1.185 avisos limpios, función real): modelo 11,8 % → 11,6 %; marca y cilindrada 16,1 % →
  14,6 %; ese escalón con todos los años, 18,9 % → 15,3 %.

Los guiones no están versionados (leen una copia de la base): medir de nuevo es bajar `carcatalog`,
`carreportsnapshots` y `motocatalog` por un túnel de sólo lectura y correr `estimateCarValue` /
`estimateMotoValue` con `excludeKey` o rearmando las filas por año sin el aviso que se tasa.

## La patente: quién acierta

- Texto Ordenado 2026, art. 2.1: usados «4,5% del valor de mercado vigente al 30/09/2025»; 0 km
  «5% del valor de mercado sin IVA». Art. 7: para los 0 km «se tomará el valor de dicha tabla sin
  IVA». El «sin IVA» no aparece para el usado a combustión.
- **La prueba**: un Suzuki Celerio comprado 0 km en 2024, publicado por su dueño copiando la
  consulta del SUCIVE (hilo «Patente 2026 para dummies», r/uruguay, 9/1/2026). 2024: imponible
  $ 622.394, patente $ 25.508 = 5 % del valor dividido 1,22. 2026: imponible $ 598.111, patente
  $ 26.915 = 4,5 % del valor entero. Las dos cuentas cierran al peso.
- Otros dos del hilo «Patente 2026» (8/1/2026): Kia Rio 2018 AT, aforo $ 719.000 y $ 25.900 con
  20 % de descuento; Onix HB 1.0T 2025, $ 40.467 sin descuentos.
- **El aforo queda por encima de los avisos**: US$ 14.300 contra 12.240 de mediana (Celerio 2024,
  +17 %); US$ 21.500 contra 18.900 (Onix Premier 1.0T AT 2025, +14 %). La tabla es de setiembre de
  2025 y los usados bajaron. Por eso cualquier patente estimada con avisos queda corta: la nuestra
  14 % en el Celerio, la suya 29 %.
- No existe una tabla pública de aforos 2026: la única consulta oficial pide matrícula y padrón.
  Hay un catálogo no oficial (controlciudadano.uy/patentes) que coincidió a 1–3 % en los tres casos
  confirmados; no se usa: no se pudo verificar de dónde sale y los valores son de una empresa
  (Autodata) con derechos sobre ellos.

## Lo que cambió en el sitio

| Cambio | Dónde | Medido |
|---|---|---|
| Escalón de años vecinos, con los años flacos | `carsValuation.ts`, `classes/autos/market.ts` | Alcance 67 % → 91 %; error 10 / 11 / 12 % |
| Veredicto con km | `carInsight.ts`, ficha y tasador | Lejos del km típico: 13 % → 10 % |
| Pesos por cercanía de año en motos | `motoValuation.ts` | Marca y cilindrada 16 % → 15 % |
| Aviso de que la patente estimada es un piso | `/calculadora-de-patente-uruguay` | Aforo +14 % a +17 % sobre los avisos |
| Respaldo de combustibles al día | `combustiblesFallback.ts`, `baseline.ts` | Llevaba dos ajustes de atraso |

## Por qué contestábamos menos (revisión pedida el 2026-11-30)

La pregunta fue si el menor alcance era una razón válida o un problema del lector de avisos.

- **No es el lector.** Mercado Libre: 16.283 leídos de 16.825 informados, cero páginas falladas.
  Aflojar los filtros del snapshot (pesos, sin km) suma menos de un punto de alcance.
- **Era la regla**: cinco avisos del MISMO año. El 8,8 % de los avisos vigentes es de modelos que
  tienen avisos pero repartidos; otro 5,8 % queda a más de tres años de un año con muestra. Sumando
  los avisos sueltos de los años vecinos se contesta el 91 %, lo mismo que el otro método.
- **Lo que queda sin respuesta es válido**: 5,1 % son modelos con menos de cinco avisos en total.
- **Dos fuentes con problemas, ninguna explica la diferencia**: Dueño Directo no entrega avisos
  desde el 20/11/2026 porque el certificado TLS de `vehiculos.dueñodirecto.com.uy` venció ese día
  (el sitio contesta, pero no se saltea la validación: se recupera solo cuando lo renueven); y
  Facebook Marketplace falla algunas corridas horarias porque otro job tiene tomado el navegador
  («el navegador de Facebook estaba ocupado por otra lectura»), que es el candado funcionando.

## Reglas de la página

- Cada número ajeno enlaza a la página de donde salió; cada número nuestro, a la consulta.
- Lo que se dice de su método es cita de su página. Lo medido se rotula como reimplementación.
- Tiene una sección de lo que hace mejor cada uno, y la de ellos va primero.
- Sin adjetivos sobre la otra herramienta y sin enlaces con seguimiento.
- Si su autor avisa de un error, se corrige y se anota con fecha.
