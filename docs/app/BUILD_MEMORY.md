# La memoria del build

El `nuxt build` corre en un runner de GitHub de 16 GB con 14 GB de heap (`deploy.yml`, job `build-app`). No hay
más lugar para subirlo: cuando un build muere con `Reached heap limit`, lo que falta es que el build pida menos.
Cada deploy imprime su pico: `nuxt build: pico de memoria N MB de 16.000`.

## Qué la ocupa (medido el 29/12/2026, sitio entero, heap vivo después de un gc)

| Momento | MB vivos |
| --- | --- |
| Antes de Vite | 176 |
| Terminado el build del cliente | 5.026 |
| Terminado el build del servidor | 10.505 |
| Lo mismo, sin lo que guardaba el compilador de Vue | 7.945 |
| Nitro terminado (ya sin eso) | 12.644 |

Los dos builds de Vite terminaron cuando empieza Nitro, pero casi toda su memoria sigue viva. Los picos de esos
días eran de 14.250 a 14.381 MB: cualquier página nueva podía cortar el deploy de todos.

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
diez minutos, en el runner y en la OMEN 15. Es la próxima reserva si el pico vuelve a subir.
