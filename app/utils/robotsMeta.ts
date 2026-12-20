/**
 * The `robots` meta of every page that wants to be indexed.
 *
 * A page that sets its own `robots` REPLACES the site-wide tag, it does not add to it. Until
 * 2026-12-20 forty pages answered `'index, follow'` on their indexable branch, which dropped the
 * preview directives the site default carries: every guide, the used-car, motorbike and computer
 * directories and the patente calculator told Google it could only show a standard-size image
 * preview. `max-image-preview:large` is what allows the large image in search results and is a
 * requirement for the large card in Discover, and the site already publishes 1200 px images for
 * exactly that.
 *
 * Same string as @nuxtjs/robots' `robotsEnabledValue`, which is what a page without a `robots`
 * of its own serves, so every indexable page says the same thing whichever path set it.
 * Tripwire: tests/unit/robotsMetaContract.test.ts.
 */
export const ROBOTS_INDEXABLE =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
