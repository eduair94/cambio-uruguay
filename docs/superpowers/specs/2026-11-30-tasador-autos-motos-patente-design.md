# Tasador de autos y motos, y calculadora de patente — diseño

Fecha: 2026-11-30. Estado: implementado (ver `docs/app/TASADOR.md`).

## El pedido

«Hacer ingeniería inversa e implementar en nuestro sitio una herramienta similar para autos, motos,
etc.», sobre usadojusto.uy. El dueño pidió hacerlo de punta a punta sin rondas de aprobación.

## Qué hace la referencia

Leído de sus páginas públicas y del JavaScript que sirve al navegador (su `robots.txt` excluye
`/api/` y no se le pidió nada a esa ruta: la forma de la respuesta ya está en el código del cliente).

- **Tasador**: marca, modelo, año, km y, opcional, el precio que te piden. Lee Mercado Libre en el
  momento (más dos concesionarias), toma los avisos de año ±1 (±3 si hay pocos), ajusta una
  regresión precio ~ km + año y da como rango justo los cuartiles de los residuos. Veredicto: más
  de 8 % fuera del rango es «caro» u «oportunidad».
- **Costo de tenerlo**: patente, seguro (SOA, terceros o total como porcentaje del valor),
  combustible, service, mantenimiento y depreciación; visible por mes, bimestre, año o km.
- **Calculadora de patente**, **tasador de motos**, comparador de dos vehículos, estadísticas y
  páginas por modelo y por año.

## Qué ya tenía este sitio

Casi todo el motor, repartido: el tasador del que vende (`carsValuation.ts`), el análisis «¿Vale lo
que piden?» de la ficha de cada aviso (`carInsight.ts`: veredicto contra avisos limpios, corrección
por km, costo de tenerlo, repuestos, Latin NCAP), el modelo de costos compartido
(`carOwnershipCosts`), la patente leída del Texto Ordenado del SUCIVE (`PATENTE_2026`), el
comparador de modelos, el informe del mercado y las páginas por modelo, sobre diez fuentes y no
tres. Lo que NO tenía: dónde preguntar por un auto que no está en el directorio, una calculadora de
patente, y nada para tasar una moto.

## Objetivos

- Que quien está por comprar pueda poner el precio que le piden y leer si está caro, para autos y
  para motos.
- Que el costo de tenerlo responda a los kilómetros de la persona.
- Una calculadora de patente con la fórmula de la norma, lista antes de enero.

No objetivos: tasar en vivo contra Mercado Libre (los datos ya se relevan cada hora), estimar el
seguro voluntario, páginas programáticas nuevas por modelo y año (ya existen).

Anti-objetivos: un número sin muestra detrás; dos páginas del sitio dando cifras distintas para el
mismo auto; un porcentaje inventado para lo que no tiene fórmula (patente de motos chicas, seguro).

## Enfoques considerados

1. **Copiar el método de la referencia** (regresión por pedido sobre avisos del modelo). Descartado
   para autos: el sitio ya tasa por cohorte y ya da un veredicto en cada ficha; un segundo método
   daría otra cifra para el mismo auto en la página de al lado.
2. **Un aviso sintético pasado al análisis de la ficha** (elegido para autos). El formulario arma
   un `PublicCarListing` con lo que la persona escribió y lo corre por `buildCarInsight`. Cero
   lógica de veredicto nueva y, por construcción, el mismo resultado que la ficha.
3. **Para motos, la cohorte de autos con otra colección.** Descartado midiendo: con ~1.200 avisos
   repartidos en cientos de modelos, la cohorte modelo + año alcanza al 3 % de los avisos.
4. **Para motos, una escalera medida** (elegido): modelo → marca + cilindrada ±10 % → abstenerse,
   llevando cada comparable al año y los km pedidos con coeficientes medidos sobre el propio
   catálogo. Se eligió comparando el error de cada método sobre los avisos reales (tabla en
   `docs/app/TASADOR.md`); el escalón «cualquier marca» se descartó por su error (28 %).

## Decisiones

- El tasador de autos se AMPLÍA en su URL (`/cuanto-vale-mi-auto-uruguay`) en vez de abrir otra
  página: es la misma intención de búsqueda y otra ruta la canibalizaría.
- Los costos se recalculan en el navegador (escalando lo que devolvió el servidor); un test prueba
  que escalar da lo mismo que volver a correr `carOwnershipCosts`.
- El veredicto de motos mira el rango y no la mediana, por el margen medido (12-16 %).
- La calculadora de patente publica 2027 con lo que el Congreso de Intendentes resolvió el
  15/11/2026 y dice qué falta publicar. Donde la referencia aplica «4,5 % sin IVA» a un usado, acá
  se sigue al texto ordenado: el «sin IVA» es de los 0 km y los eléctricos.
- Nada de esto agrega un job: los endpoints leen los catálogos que ya se publican.

## Para quien lo continúe

Pendientes y lo que hay que revisar cuando se publique el Texto Ordenado 2027: al final de
`docs/app/TASADOR.md`.
