import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BREVO_KEY_FILE,
  BREVO_MARKETING_LIST_ID,
  brevoConfig,
  resetBrevoKeyCache,
} from '../../server/utils/brevo'

const APP = join(__dirname, '../..')
const ROOT = join(APP, '..')
// Shaped like a Brevo key, made up here, and assembled so no secret scanner reads it as one.
const KEY = ['xkeysib', '0'.repeat(64), 'TESTONLY'.repeat(2)].join('-')

let repo: string
let runtime: { apiKey?: string; marketingListId?: string }

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'brevo-'))
  mkdirSync(join(repo, 'app'))
  vi.spyOn(process, 'cwd').mockReturnValue(join(repo, 'app'))
  runtime = {}
  vi.stubGlobal('useRuntimeConfig', () => ({ brevo: runtime }))
  resetBrevoKeyCache()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  rmSync(repo, { recursive: true, force: true })
})

describe('the Brevo key reaches the app from the file CI writes', () => {
  it('stays inert with no key anywhere', async () => {
    expect(await brevoConfig()).toBeNull()
  })

  it('reads the key next to app/ and uses the promotional list', async () => {
    writeFileSync(join(repo, BREVO_KEY_FILE), `${KEY}\n`)
    expect(await brevoConfig()).toEqual({ apiKey: KEY, listId: BREVO_MARKETING_LIST_ID })
  })

  it('ignores a file that is not a Brevo key', async () => {
    writeFileSync(join(repo, BREVO_KEY_FILE), 'not-a-key\n')
    expect(await brevoConfig()).toBeNull()
  })

  it('lets the environment override the key and the list', async () => {
    runtime = { apiKey: KEY, marketingListId: '42' }
    expect(await brevoConfig()).toEqual({ apiKey: KEY, listId: 42 })
  })

  it('is delivered by CI on stdin, never through app/.env', () => {
    const deploy = readFileSync(join(ROOT, 'scripts/deploy-backend.sh'), 'utf8')
    expect(deploy).toMatch(/BREVO_API_KEY=\*\)[\s\S]*?write_ci_secret brevo_api_key/)
    const workflow = readFileSync(join(ROOT, '.github/workflows/deploy.yml'), 'utf8')
    expect(workflow).toContain('BREVO_API_KEY: ${{ secrets.BREVO_API_KEY }}')
    expect(workflow).toContain("printf 'BREVO_API_KEY=%s\\n'")
    expect(readFileSync(join(ROOT, '.gitignore'), 'utf8')).toContain('/brevo_api_key')
    expect(readFileSync(join(ROOT, 'scripts/tidy-root.mjs'), 'utf8')).toContain('"brevo_api_key"')
  })
})
