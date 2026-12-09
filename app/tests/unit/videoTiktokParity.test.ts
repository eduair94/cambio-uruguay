import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TIKTOK_MAX_AGE_DAYS } from '../../utils/videoTopics'

// The app cannot import classes/videos/tiktok.ts (another package, and that module pulls the bucket
// client), so the number the page prints is a hand copy. Read the backend's literal instead.
describe('TikTok window stays in sync between backend and app', () => {
  it('TIKTOK_MAX_AGE_DAYS matches classes/videos/tiktok.ts', () => {
    const source = readFileSync(resolve(__dirname, '../../../classes/videos/tiktok.ts'), 'utf8')
    const match = /export const TIKTOK_MAX_AGE_DAYS = (\d+);/.exec(source)
    expect(match, 'constante no encontrada en el backend').not.toBeNull()
    expect(TIKTOK_MAX_AGE_DAYS).toBe(Number(match![1]))
  })
})
