import { defineConfig } from '@playwright/test'

// e2e using the system Chrome (no browser download).
//
// Locally it drives the dev server: start it yourself (npm run dev) or let Playwright start it.
//
// CI sets E2E_PROD_SERVER=1 and builds first, so the suite runs against `node .output/server/index.mjs`
// — what people actually get. The dev server compiles every route on its first visit, and on a CI
// runner that cold compile outgrew both vite-node's hardcoded 10 s module-request timeout and the
// 60 s test timeout: 50 of 251 tests went red on 2026-09-18 with the site healthy in production, and
// the half-rendered pages that timeout leaves behind were indistinguishable from real regressions.
const prodServer = process.env.E2E_PROD_SERVER === '1'
const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3311'

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  // Desde el 2026-12-02 una falla NUEVA del e2e frena el merge automático (deploy.yml, automerge).
  // La suite corre contra la API pública en vivo, así que en CI cada prueba tiene UN reintento: un
  // corte de red ajeno no frena un PR, y una prueba que pasa al segundo intento queda marcada
  // "flaky" en el reporte en vez de esconderse. Localmente, cero: lo que falla se ve.
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL,
    channel: 'chrome',
    headless: true,
    actionTimeout: 15_000,
    // Lo que falla deja con qué entenderlo: hasta el 2026-12-02 el reporte traía sólo el árbol de
    // accesibilidad, y fallas de diseño (un bloque que se fue de la primera pantalla) se arrastraron
    // semanas porque nadie podía verlas sin levantar el sitio. La traza, sólo del reintento.
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },
  // El agregador de la suite partida (e2e.yml) sólo lista pruebas y junta reportes: sin servidor.
  webServer:
    process.env.E2E_NO_SERVER === '1'
      ? undefined
      : {
          command: prodServer ? 'node .output/server/index.mjs' : 'npm run dev',
          url: baseURL,
          reuseExistingServer: true,
          timeout: 180_000,
          env: prodServer ? { PORT: '3311', NITRO_PORT: '3311' } : undefined,
        },
})
