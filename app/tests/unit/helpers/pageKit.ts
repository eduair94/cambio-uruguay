/**
 * A page whose SEO the kit writes. `usePageSeo()` puts the title, the description, the canonical, the
 * social card and the breadcrumb of the page that calls it, and `<ContentPage>` calls it for the pages
 * it frames. There is nothing left to grep in the page, so what they write is asserted with values in
 * `pageSeo.test.ts`.
 */
export const usesPageKit = (source: string): boolean =>
  /\busePageSeo\s*\(|<ContentPage[\s/>]/.test(source)
