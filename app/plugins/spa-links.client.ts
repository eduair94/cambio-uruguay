// Plain `<a href>` to a page of this site navigates on the client, like a NuxtLink (utils/spaLink.ts
// decides which clicks qualify). Bubble phase on purpose: a NuxtLink has already called
// preventDefault by then and is skipped, and so is any component that handles its own click.
// The last check is the router's own table: a path no page answers (a Nitro route, a file the
// pattern missed) keeps the browser's full navigation.
import { spaTarget } from '~/utils/spaLink'

export default defineNuxtPlugin(() => {
  const router = useRouter()

  document.addEventListener('click', event => {
    const anchor = (event.target as Element | null)?.closest?.(
      'a[href]'
    ) as HTMLAnchorElement | null
    if (!anchor) return
    const to = spaTarget(
      {
        href: anchor.getAttribute('href'),
        target: anchor.getAttribute('target'),
        download: anchor.hasAttribute('download'),
        rel: anchor.getAttribute('rel'),
        optOut: !!anchor.closest('[data-no-spa]'),
        button: event.button,
        modified: event.metaKey || event.ctrlKey || event.shiftKey || event.altKey,
        defaultPrevented: event.defaultPrevented,
      },
      location.href
    )
    if (!to) return
    const resolved = router.resolve(to)
    if (!resolved.matched.length) return
    event.preventDefault()
    void navigateTo(to)
  })
})
