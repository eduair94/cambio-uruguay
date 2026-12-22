# Paneles solares (`/paneles-solares-uruguay`)

Directorio de empresas que instalan o venden energía solar fotovoltaica, con los precios que
publican. Datos relevados a mano el 2026-12-21; no hay job. Sólo en español.

## Piezas

| archivo | qué hace |
|---|---|
| `app/utils/solarDirectoryData.json` | los datos: `companies` (34), `systems` (16 sistemas completos), `kits` (16 kits sin instalación) |
| `app/utils/solarDirectory.ts` | tipos, filtros, orden, rango de USD por kWp y textos; puro |
| `app/components/solar/*.vue` | filtros, fila de empresa, tablas de sistemas y de kits |
| `app/pages/paneles-solares-uruguay.vue` | la página |
| `app/tests/unit/solarDirectory.test.ts` | integridad de los datos y comportamiento de los filtros |
| `app/tests/e2e/paneles-solares.spec.ts` | anchos, filtros y capturas (`shots=true`) |

El hub `/directorios-uruguay` muestra el largo de la misma lista (`CURADOS`), con `SOLAR_REVIEWED`.

## Reglas para publicar un dato

- **Todo dato lleva su página y la fecha en que se leyó** (`sources`, `url`, `checkedAt`).
- **«No lo publica» no es «no lo tiene».** `does`, `serves`, `warranty` y `financing` guardan sólo lo
  que la empresa menciona. `installed: false` quiere decir que el vendedor no lo aclara.
- **El registro de UTE sólo se muestra cuando la empresa aparece.** Una ausencia no dice nada: la
  habilitación puede estar a nombre del técnico. Por eso no hay filtro por registro, y cuando la
  coincidencia fue por el correo no se nombra a la persona.
- **Sin nombres ni correos de particulares**, y sin contactos sin confirmar. Solco, Ingenius y
  Renovables Del Este van sin contacto; KPN Energy no se publica hasta confirmar que instala.
- **Sin puntajes ni reseñas.** El orden es: publica el precio de un sistema instalado, publica otros
  precios, el resto; en cada grupo, alfabético. Con un
  departamento elegido: base ahí, dice cubrirlo, muestra obras ahí, dice cubrir todo el país.

## Precios

- **USD por kWp sólo de 3 a 6 kWp** (`band3to6`): instalado y con alguna potencia publicada. Son 6
  precios de 4 vendedores, y la página dice en cuántos el IVA no está claro. Es mínimo y máximo, nunca
  un promedio. Con otros tamaños no hay datos para un rango.
- La cuenta usa los kWp de los paneles; si el vendedor no los publica, la potencia del inversor o la
  nominal del aviso, y la tabla lo dice en cada fila (`kwpBasis`).
- **«Instalado» sólo si lo dice la publicación o la página del vendedor.** El resumen de un buscador no
  alcanza: el sistema de 5,1 kWp de Alternativas Sustentables quedó en «Otros sistemas» por eso.
- **Los kits sin instalación van en su propia tabla** y nunca entran en el rango ni en la cifra que
  muestra la fila de una empresa.

## Enlaces pendientes

`SOLAR_RELATED_TOOLS` está vacío a propósito: cuando exista
`/herramientas/calculadora-paneles-solares`, se suma ahí y aparece en «En esta página».

## Para actualizar

Releer cada `sources`/`url`, corregir el JSON, poner la fecha nueva en `checkedAt` de cada registro y
en `SOLAR_REVIEWED` (el test exige que coincidan) y ajustar en el test el rango esperado.
