import { describe, expect, it } from 'vitest'
import { hasVisibleEmail } from '../../server/utils/emailNoTransform'
import { parseProductHtml } from '../../utils/productScrape'
import { normalizeRentalAnalysisQuery } from '../../utils/rentalAnalysis'
import { normalizeRentalReferenceLabel } from '../../utils/rentalDistance'
import { normalizeShareText } from '../../utils/sharedLinks'
import { stripTags } from '../../utils/stripTags'

// Text that somebody else writes and the site's one thread reads: the time has to grow with the
// length, not with its square. With the square, each of these takes minutes; in one pass, less than
// a second. The limit sits between the two, far from both.
const LIMIT_MS = 5000
const long = (piece: string, length: number) => piece.repeat(Math.ceil(length / piece.length))

describe('text from outside is read in one pass', () => {
  it.each<[string, () => unknown]>([
    ['stripTags', () => stripTags(long('<', 1_000_000))],
    [
      'the department of an estimate',
      () => normalizeRentalAnalysisQuery({ department: long('<', 1_000_000) }),
    ],
    ['the label of a reference point', () => normalizeRentalReferenceLabel(long('<', 1_000_000))],
    ['the text of a shared link', () => normalizeShareText(long('<', 1_000_000), 60)],
    ['an email in a page', () => hasVisibleEmail(`<p>${long('a', 500_000)}</p>`)],
    ...[
      '<meta ',
      '<meta name="og:title" ',
      '<meta content="',
      '<script ',
      '<script>',
      '<script type="application/ld+json">',
      '<title ',
      '<title>',
    ].map((piece): [string, () => unknown] => [
      `a product page made of ${piece}`,
      () => parseProductHtml(long(piece, 1_000_000)),
    ]),
  ])('%s', (_name, read) => {
    const start = performance.now()
    read()
    expect(performance.now() - start).toBeLessThan(LIMIT_MS)
  })
})
