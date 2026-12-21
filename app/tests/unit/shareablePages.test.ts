import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { shareInviteAllowed } from '../../utils/engagement'
import { normalizeSharePath } from '../../utils/sharedLinks'
import { EXCLUDED_ROUTES } from '../../utils/siteNav'

// Every public page can be shared. Until 20/12/2026 the 20 calculators (`/herramientas/<x>`, listed
// in the tools catalog and not in siteNav) and the Instagram business pages (a `cuenta` segment
// read as the private /cuenta) had no share button, while the end-of-page invitation asked for a
// link anyway.
const PAGES = fileURLToPath(new URL('../../pages', import.meta.url))

function routes(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) routes(path, out)
    else if (name.endsWith('.vue')) out.push(path)
  }
  return out
}

/** A page file as a sample URL: `[x]` and `[[x]]` become one plain segment. */
const sampleUrl = (file: string): string =>
  (
    '/' +
    file
      .slice(PAGES.length + 1)
      .replace(/\\/g, '/')
      .replace(/\.vue$/, '')
      .replace(/(^|\/)index$/, '')
      .replace(/\[[^\]]+\]\]?/g, 'ejemplo-1')
  ).replace(/\/$/, '') || '/'

// Private on purpose (a reader's own list) or not a page (a short link needs a real id).
const NOT_SHAREABLE = new Set(['/mi-lista', '/s/ejemplo-1'])

describe('every public page can be shared', () => {
  const pages = routes(PAGES)
    .map(sampleUrl)
    .filter(url => !EXCLUDED_ROUTES.some(r => url === r || url.startsWith(`${r}/`)))
    .filter(url => !NOT_SHAREABLE.has(url))

  it('scans the real page tree', () => {
    expect(pages.length).toBeGreaterThan(300)
    expect(pages).toContain('/herramientas/calculadora-aguinaldo')
  })

  it.each(pages)('%s has a share button', url => {
    expect(normalizeSharePath(url)).not.toBeNull()
  })

  it('the invitation never shows where the button cannot', () => {
    for (const url of [...pages, ...NOT_SHAREABLE, ...EXCLUDED_ROUTES])
      if (shareInviteAllowed(url)) expect(normalizeSharePath(url), url).not.toBeNull()
  })
})
