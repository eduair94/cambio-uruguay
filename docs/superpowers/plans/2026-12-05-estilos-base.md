# Estilos base (ola 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tokens + primitivas `cu-*` + migración de las piezas más repetidas + trinquete, sin cambio visible.

**Architecture:** `app/assets/css/tokens.css` (valores, por tema) y `app/assets/css/primitives.css` (clases sin capa, 0,1,0) cargadas antes que el resto de los globales. Las páginas borran su copia y llevan la clase. `app/tests/unit/styleDebt.test.ts` cuenta la deuda restante por archivo.

**Tech Stack:** Nuxt 4.4, Vuetify 4.2, CSS plano, vitest, Playwright (CI).

**Spec:** `docs/superpowers/specs/2026-12-05-estilos-base-design.md`

## Global Constraints

- Cero cambio visible. Normalización permitida: ≤ 0,02 de alfa en fondo/borde de recuadro; listada en el PR.
- Primitivas SIN `@layer`, un solo selector de clase (0,1,0). Tokens en `:root, .v-theme--dark, .v-theme--light` (convención de `--cu-primary-ink`).
- Donde Vuetify ya tiene la utilidad se usa la de Vuetify (`d-sr-only`, `mt-0`, `text-none`).
- Un `margin-top: 0` de un `<p>` NO es redundante (el sitio no resetea `p`): pasa a `mt-0` en la plantilla, salvo que otra regla sin capa de la página ya fije ese margen.
- Plantillas en kebab y Pascal: buscar `<v-card` y `<VCard`.
- Nunca correr `nuxt build`/`nuxt dev` en el árbol compartido; la verificación visual va por el CI.

## Review Focus

1. Elemento con una utilidad `mt-*`/`mb-*`/`pa-*` que la regla con alcance pisaba: al pasar a primitiva (sin capa) la sigue pisando; a `mt-0` (en capa) la utilidad de la plantilla ya no compite — revisar duplicados `mt-0 mt-4`.
2. Selector compartido (`.warn-card, .body-card`) del que sólo una parte es la pieza: queda la regla con lo que aparta a las otras.
3. Reglas `:deep()` o de componente hijo que apuntan a la clase vieja (`.lead`) desde otro archivo: buscar el nombre viejo en todo `app/` antes de borrarlo.
4. Tema claro: un par `.v-theme--light X` que además cambia otra propiedad (no sólo la del token) se conserva con esa propiedad.
5. Specs e2e o tests unitarios que buscan la clase vieja (`.lead`, `.sr-only`): actualizarlos.

---

### Task 1: Tokens y primitivas

**Files:** Create `app/assets/css/tokens.css`, `app/assets/css/primitives.css`; Modify `app/nuxt.config.ts` (`css`: los dos primeros después de `variables.scss`); Test `app/tests/unit/stylePrimitives.test.ts`.

**Produces (catálogo, nombres exactos):** tokens `--cu-radius-{xs,sm,md,lg,pill}` = 4/8/12/16/999px; `--cu-space-{1..6}` = 4/8/12/16/24/40px; `--cu-font-{label,meta,list,secondary,body,lead,title,stat}` = .75/.8/.875/.95/1/1.075/1.25/1.5rem; `--cu-measure` = 72ch; por tema `--cu-ink-soft` (255,.82 | 0,.76), `--cu-panel-fill` (255,.03 | 0,.02), `--cu-panel-stroke` (255,.08 | 0,.08).
Primitivas: `.cu-panel` (bg, 1px línea, radio md), `.cu-callout` (rgba(33,150,243,.1), borde rgba(33,150,243,.28), radio md), `.cu-lead` (font lead, lh 1.65, max-width measure), `.cu-ink-soft` (color --cu-ink-soft), `.cu-eyebrow` (--cu-primary-ink, .75rem, 800, .08em, mayúsculas, mb 4px), `.cu-list` (padding-left 1.1rem), `.cu-sources` (.9rem, lh 1.8), `.cu-sources-stack` (flex columna, gap 6px, .85rem, sin viñetas, margin/padding 0), `.cu-measure` (max-width measure), `.cu-num` (tabular, derecha, nowrap), `.cu-term` (on-surface .06, radio sm, padding 4px 10px), `.cu-honeypot` (absoluta, -9999px, 1px, opacidad 0), `.cu-stretched-link::after` (content '', absolute, inset 0).

- [ ] Test: `stylePrimitives.test.ts` parsea `primitives.css` con postcss y afirma: ningún `@layer`; cada selector es `.cu-[a-z-]+` (o `::after` de uno); cada clase del catálogo existe; `nuxt.config.ts` carga tokens antes que primitives y ambos antes que `critical.css`.
- [ ] Correrlo (FAIL), escribir los archivos, correrlo (PASS). Commit.

### Task 2: Trinquete de deuda

**Files:** Create `app/tests/unit/styleDebt.test.ts`.

Cuenta por archivo (`pages|components|layouts/**/*.vue`): `ownSrOnly` (regla cuyo selector termina en `.sr-only` o `-sr-only` con `clip`), `mirrorPanel` (regla `.v-theme--light …` con `background: rgba(0, 0, 0, 0.02)`), `mirrorLead` (`.v-theme--light .lead` con `rgba(0, 0, 0, 0.76)`), `copiedPanel` (bloque con `background: rgba(255, 255, 255, 0.03)` + `border-radius: 12px`), `copiedCallout` (bloque `rgba(33, 150, 243, 0.1)` + `0.28`). `DEBT` = mapa `archivo → {clave: n}` que tiene que dar EXACTO (falla si sube y si baja sin actualizar).
- [ ] Escribir con `DEBT` vacío, correr para obtener los conteos reales, pegarlos, PASS. Commit.

### Task 3: Migración (subagentes por lotes de archivos disjuntos)

Por archivo: borrar la copia, poner la clase, dejar sólo lo propio, `margin-top:0` → `mt-0`. Lotes: archivos con `copiedPanel|mirrorLead` (páginas guía), archivos con `ownSrOnly`, el resto (callout, eyebrow, sources, num, term, honeypot, stretched). Al terminar cada lote: bajar `DEBT`, `npx vitest run tests/unit/styleDebt.test.ts tests/unit/scopedStyles.test.ts`, `npx eslint <archivos>`, commit.

### Task 4: Verificación por estilos computados

**Files:** Create `app/tests/e2e/style-snapshot.spec.ts`, `app/tests/e2e/style-snapshot.routes.json`.
- [ ] Spec: se saltea salvo `E2E_SPEC` que lo nombre; por ruta × {360,1280} × {light,dark} (localStorage `cu_theme`), `reducedMotion: 'reduce'`, espera `networkidle`, guarda `test-results/style-snapshot/<ruta>__<w>__<tema>.json` = lista de `{path, cls, styles}` de elementos visibles con ~45 propiedades.
- [ ] Rama `refactor/estilos-base-ref` = base de la rama + spec; `gh workflow run e2e.yml --ref <rama> -f spec=tests/e2e/style-snapshot.spec.ts` en las dos; bajar artefactos; diff con `scratchpad/style-diff.mjs`. Toda diferencia: en la lista de normalizaciones o se arregla.

### Task 5: Guía y cierre

**Files:** Create `docs/app/ESTILOS.md`; Modify `app/AGENTS.md` (una línea), `DESIGN.md` (sección «Writing styles» que apunta a ESTILOS.md). PR con normalizaciones listadas; automerge.
