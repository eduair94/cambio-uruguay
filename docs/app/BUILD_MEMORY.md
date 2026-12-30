# La memoria del build

En GitHub el build corre en tres procesos (`app/scripts/ci-build.sh`), en un runner de 16 GB y 4 núcleos. Cada
corrida deja una línea en el log y en el resumen: `nuxt build: N s, pico de memoria N MB de 16.000, swap N MB`.
Si pasa de 420 s sale además un aviso, sin frenar nada.

## Los tres procesos

`nuxt build` hace tres cosas en fila y en un solo proceso: el paquete del navegador, el del servidor y Nitro. Cada
una trabaja con la memoria de las anteriores todavía viva: de los 490 s medidos el 29/12/2026, unos 200 eran V8
juntando basura.

Con `NUXT_PARALLEL_BUILD=1`, `app/modules/parallel-build.ts` lanza dos procesos (`scripts/build-part.mjs`) que cargan
el mismo proyecto y hacen un build de Vite cada uno, al mismo tiempo. El principal los espera, corre los hooks de Nuxt
sobre los archivos que dejaron y sigue con Nitro. La salida es la misma: comparados los 6.929 archivos de los dos
modos, sólo cambian dos fechas.

| | Un proceso | Tres |
| --- | --- | --- |
| Tiempo | 490 s | 234 a 348 s, según la CPU que toque |
| Pico de la máquina | 14,3 GB | 14,9 a 15,3 GB |

El build del navegador y el del servidor corren a la par, así que el reloj es el más lento de los dos (~2/3) más Nitro
(~1/3). Si la memoria se acerca a los 16 GB, el build usa swap y se pone lento antes de cortarse: ahí hay que bajar los
topes de cada proceso (`NUXT_BUILD_PART_HEAP_MB`, 7.168; el principal, en `ci-build.sh`) o sacarle trabajo.

Sin la variable (en el servidor, con `scripts/deploy.sh`, o en una PC) es el `nuxt build` de siempre, con 14 GB de heap.

## Dónde está el próximo recorte

- **`@scalar/api-reference`**, la referencia de `/desarrolladores`: 5.800 de los 14.000 módulos del navegador son
  suyos. Sin ella, el build tardó 23 s menos en la misma CPU y usó 1 GB menos.
- El compresor que sólo imprime tamaños en el log (`build.reportCompressedSize`): ~9 s del navegador, que hoy no se
  notan porque el servidor termina después.

## Qué ocupa la memoria en un solo proceso (medido el 29/12/2026, sitio entero, heap vivo después de un gc)

| Momento | MB vivos |
| --- | --- |
| Antes de Vite | 176 |
| Terminado el build del cliente | 5.026 |
| Terminado el build del servidor | 10.505 |
| Lo mismo, sin lo que guardaba el compilador de Vue | 7.945 |
| Nitro terminado (ya sin eso) | 12.644 |

Los dos builds de Vite terminaron cuando empieza Nitro, pero casi toda su memoria sigue viva. Los picos de esos
días eran de 14.250 a 14.381 MB: cualquier página nueva podía cortar el deploy de todos. En tres procesos no se suman:
cuando empieza Nitro, los otros dos ya no están.

## Lo que ya se libera

`app/modules/build-memory.ts` envuelve `vue/compiler-sfc`, el compilador que usa `@vitejs/plugin-vue`:

- el árbol de sintaxis del script se suelta apenas se compila (sólo lo compara la recarga en caliente de
  `nuxt dev`, donde el módulo no hace nada);
- en `nitro:build:before`, con los dos builds de Vite terminados, se vacía el resto (plantillas, bloques y código
  compilado) y la caché propia del compilador.

`tests/unit/buildMemory.test.ts` comprueba que el código compilado es el mismo y falla si una versión nueva de
`@vitejs/plugin-vue` empieza a leer esos árboles durante un build.

## Lo que queda

Unos 7,8 GB son los grafos de Rollup (módulos, árboles y ámbitos) de los dos builds de Vite. Algo los retiene y no
se encontró quién. `v8.writeHeapSnapshot` no sirve para buscarlo: con 380 MB vivos y dos páginas se colgó más de
diez minutos, en el runner y en la OMEN 15. Sólo importa ya para el build de un proceso.
