import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { collectTests, verdict } from '../../scripts/e2e-merge-check.mjs'

// Desde el 2026-12-02 una falla nueva del e2e frena el merge automático. Antes la suite vivía en
// rojo (17 fallas viejas que nadie miraba) y #568 mergeó con 20 pruebas nuevas en rojo. Este test
// fija las piezas del contrato, porque si una se rompe el bloqueo desaparece sin avisar:
//   1. el job `automerge` espera la corrida COMPLETA del PR sobre el mismo commit ANTES de aprobar;
//   2. el e2e corre en todo PR que ese paso espera (o el paso esperaría 80 minutos a nada);
//   3. cada prueba tiene un reintento en CI, para que un corte de la API pública no frene un PR;
//   4. desde el 2026-12-03 la suite corre partida en cuatro: hay UN solo job «Playwright», que no
//      corre en el modo de un spec, y sólo da verde si las particiones cubrieron todo lo declarado.
const ROOT = join(__dirname, '..', '..', '..')
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')

describe('el e2e frena el merge automático', () => {
  const deploy = read('.github/workflows/deploy.yml')
  const automerge = deploy.slice(deploy.indexOf('\n  automerge:'))
  const e2e = read('.github/workflows/e2e.yml')

  it('el job automerge espera la corrida completa del PR antes de aprobar', () => {
    const wait = automerge.indexOf('name: Wait for the e2e suite (Playwright)')
    const approve = automerge.indexOf('name: Approve')
    const merge = automerge.indexOf('name: Merge')
    expect(wait).toBeGreaterThan(-1)
    expect(wait).toBeLessThan(approve)
    expect(approve).toBeLessThan(merge)
    const step = automerge.slice(wait, approve)
    // La corrida del PR, no «el último check llamado Playwright»: un dispatch de un spec también
    // corre sobre el mismo commit y no puede contar como la suite entera.
    expect(step).toContain('--workflow e2e.yml --event pull_request')
    expect(step).toContain('--commit "$HEAD_SHA"')
    expect(step).not.toContain('check_name=Playwright')
    expect(step).toMatch(/conclusion" = "success"/)
    // «Mark ready» dispara otra corrida que cancela la que estaba en curso: cancelada no es veredicto.
    expect(step).toContain('conclusion" = "cancelled" ]; then sleep 30; continue')
    expect(step).toContain("if: needs.changes.outputs.app == 'true'")
  })

  it('el e2e corre en todo PR que el filtro app del deploy marca', () => {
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

  it('hay un solo job «Playwright», junta las particiones y no corre en el modo de un spec', () => {
    expect(e2e.match(/^\s+name: Playwright\s*$/gm)).toHaveLength(1)
    const job = e2e.slice(e2e.indexOf('name: Playwright'), e2e.indexOf('\n  nightly-alert:'))
    expect(job).toContain('needs: [e2e-build, e2e-shard]')
    expect(job).toContain('!inputs.spec')
    expect(job).toContain('scripts/e2e-merge-check.mjs')
    expect(job).toContain('BUILD_RESULT: ${{ needs.e2e-build.result }}')
    expect(job).toContain('SHARDS_RESULT: ${{ needs.e2e-shard.result }}')
    // El modo de un spec tiene su propio nombre.
    const one = e2e.slice(e2e.indexOf('  e2e-one:'), e2e.indexOf('  e2e-build:'))
    expect(one).toContain('name: E2E (un spec)')
    expect(one).toContain('if: ${{ inputs.spec }}')
    // Las particiones no se cortan entre sí: una en rojo no cancela a las demás.
    expect(e2e).toContain('fail-fast: false')
  })

  it('el agregador sólo da verde si corrió exactamente lo declarado y nada en rojo', () => {
    const report = (statuses: Record<string, string>) => ({
      suites: [
        {
          specs: Object.entries(statuses).map(([title, status], i) => ({
            title,
            file: 'a.spec.ts',
            line: i + 1,
            column: 1,
            tests: [{ projectName: '', status }],
          })),
        },
      ],
    })
    const listed = collectTests(report({ uno: 'skipped', dos: 'skipped', tres: 'skipped' }))
    const all = collectTests(report({ uno: 'expected', dos: 'flaky', tres: 'skipped' }))
    expect(verdict(listed, all).ok).toBe(true)

    // Una partición que no corrió: falta «tres».
    const partial = collectTests(report({ uno: 'expected', dos: 'expected' }))
    const missing = verdict(listed, partial)
    expect(missing.ok).toBe(false)
    expect(missing.missing.map((t: { title: string }) => t.title)).toEqual(['tres'])

    // Una prueba en rojo.
    const red = verdict(
      listed,
      collectTests(report({ uno: 'expected', dos: 'unexpected', tres: 'expected' }))
    )
    expect(red.ok).toBe(false)
    expect(red.failed).toHaveLength(1)
  })
})
