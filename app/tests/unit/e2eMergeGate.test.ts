import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Desde el 2026-12-02 una falla nueva del e2e frena el merge automático. Antes la suite vivía en
// rojo (17 fallas viejas que nadie miraba) y #568 mergeó con 20 pruebas nuevas en rojo. Este test
// fija las tres piezas del contrato, porque si una se rompe el bloqueo desaparece sin avisar:
//   1. el job `automerge` espera a Playwright sobre el mismo commit ANTES de aprobar y mergear;
//   2. el e2e corre en todo PR que ese paso espera (o el paso esperaría 80 minutos a nada);
//   3. cada prueba tiene un reintento en CI, para que un corte de la API pública no frene un PR.
const ROOT = join(__dirname, '..', '..', '..')
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')

describe('el e2e frena el merge automático', () => {
  const deploy = read('.github/workflows/deploy.yml')
  const automerge = deploy.slice(deploy.indexOf('\n  automerge:'))

  it('el job automerge espera a Playwright antes de aprobar', () => {
    const wait = automerge.indexOf('name: Wait for the e2e suite (Playwright)')
    const approve = automerge.indexOf('name: Approve')
    const merge = automerge.indexOf('name: Merge')
    expect(wait).toBeGreaterThan(-1)
    expect(wait).toBeLessThan(approve)
    expect(approve).toBeLessThan(merge)
    const step = automerge.slice(wait, approve)
    expect(step).toContain('check_name=Playwright')
    expect(step).toContain('$HEAD_SHA')
    expect(step).toMatch(/conclusion" = "success"/)
    // «Mark ready» dispara otra corrida que cancela la que estaba en curso: cancelada no es veredicto.
    expect(step).toContain('conclusion" = "cancelled" ]; then sleep 30; continue')
    expect(step).toContain("if: needs.changes.outputs.app == 'true'")
  })

  it('el e2e corre en todo PR que el filtro app del deploy marca', () => {
    const e2e = read('.github/workflows/e2e.yml')
    const paths = e2e.slice(e2e.indexOf('pull_request:'), e2e.indexOf('schedule:'))
    const appFilter = deploy.slice(
      deploy.indexOf('            app:'),
      deploy.indexOf('# Test-only')
    )
    for (const path of appFilter.match(/- '([^']+)'/g) ?? []) expect(paths).toContain(path)
  })

  it('cada prueba tiene un reintento en CI y ninguno localmente', () => {
    const config = read('app/playwright.config.ts')
    expect(config).toMatch(/retries:\s*process\.env\.CI \? 1 : 0/)
  })
})
