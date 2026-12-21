# Directorio de repuestos: plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Un PR por etapa.

**Goal:** publicar `/repuestos-de-autos-uruguay` con ~45.000 avisos enlazados al directorio de autos.

**Architecture:** `sync_repuestos.ts` lee cinco fuentes en paralelo, cada una produce `RawPart[]`,
`buildPartRow` las identifica contra el diccionario de autos y `saveParts` escribe sólo lo que cambió. El
app sirve `/api/repuestos` sobre índices propios.

**Spec:** `docs/superpowers/specs/2026-12-21-directorio-repuestos-design.md`

## Global Constraints

- Nada de teléfonos ni nombres de particulares. Enlace al original con `nofollow`.
- Gil: 2,5 s entre páginas, 330 por corrida, agente `CambioUruguayBot`. Nunca su API.
- Puente ML: sólo entre :11 y :13 al arrancar, 9 min, 1,5 s entre pedidos, corte a los 3 fallos.
- `slug`/`id`, nunca un campo llamado `key` con dígitos (gitleaks).
- Español, copy sin cifras de ingreso.

## Review Focus

- «2008», «208» y «3008» son modelos, no años. Una pieza de 208 no puede quedar con año 2008.
- «Farol Peugeot 206/207»: dos modelos. Debe salir al filtrar por cualquiera de los dos.
- Un aviso con teléfono en el título: el teléfono no llega a la base.
- Gil caído o con otra maquetación: cero tarjetas es una falla, no un catálogo vacío.
- Filtro por año con avisos sin años: aparecen y lo dicen.

## Etapa 1: datos (PR 1)

- [ ] **Task 1: taxonomía** `classes/repuestos/pieces.ts`: `classifyPart(title): { system, piece, side, position }`,
  `PART_PIECES`, `PART_SYSTEMS`. Test con títulos reales de las cuatro fuentes.
- [ ] **Task 2: identidad y fila** `classes/repuestos/build.ts`: `identifyCars(text, dictionary, brandHint)`,
  `honestPrice(uyu)`, `cleanTitle(title)`, `buildPartRow(raw, context)`.
- [ ] **Task 3: fuentes** `classes/repuestos/sources/{gil,woo,mercadolibre,vehicles}.ts`: parsers puros con
  fixture real + `harvest*` con `fetchPage` inyectable.
- [ ] **Task 4: store y modelos** `classes/repuestos/store.ts`, `classes/models/CarPart{Listing,Meta}.ts`,
  espejos en `app/server/models/`, paridad. `planWrites(existing, rows)` separa lo que cambió.
- [ ] **Task 5: job** `sync_repuestos.ts` (`--dry-run`, `--json=`), pm2, `OTHER_APPS`, AGENTS.md,
  `docs/app/REPUESTOS.md`. Medir con la lectura real: % con marca, con modelo, con pieza.

## Etapa 2: directorio (PR 2)

- [ ] **Task 6**: `app/utils/repuestos.ts` (consulta, match, orden, etiquetas) con tests.
- [ ] **Task 7**: `/api/repuestos` y `/api/repuestos/modelo/<slug>`, medidos con el volumen real.
- [ ] **Task 8**: página, página de marca, filtros, tarjeta, vista rápida.
- [ ] **Task 9**: enlaces desde la ficha, la vista rápida y la página de precios del modelo.
- [ ] **Task 10**: nav, temas, sitemap, llms, `/novedades`, `experiments.json`; e2e a 360, 740 y 1440.

## Etapa 3: vehículos por partes (PR 3)

- [ ] **Task 11**: `sources/vehicles.ts` ya deja las filas; acá su pestaña, la tarjeta y el enlace desde
  `/autos-chocados-y-con-deuda-uruguay`.
