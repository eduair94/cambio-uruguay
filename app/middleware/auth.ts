export default defineNuxtRouteMiddleware(() => {
  // Client-only guard: auth state lives in the browser.
  if (import.meta.server) return
  const store = useAuthStore()
  const localePath = useLocalePath()
  if (store.ready && !store.isLoggedIn) {
    store.openDialog()
    const home = localePath('/')
    // Leaving while the server's HTML hydrates mounts the home inside this page's root: it kept the
    // private page's classes and the text came out white on the light theme.
    const nuxtApp = useNuxtApp()
    if (nuxtApp.isHydrating && nuxtApp.payload.serverRendered) {
      onNuxtReady(() => navigateTo(home))
      return
    }
    return navigateTo(home)
  }
})
