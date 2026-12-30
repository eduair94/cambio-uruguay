<template>
  <!-- Logged out: a real CTA pill. Icon-only until xl, where the desktop nav +
       search pill finally leave room for the label; icon + label from xl up. While a saved session
       is loading it spins and does nothing: it is about to become the account's avatar. -->
  <VBtn
    v-if="!store.isLoggedIn"
    color="primary"
    variant="flat"
    rounded="pill"
    class="login-btn text-none px-3 px-xl-4"
    :loading="sessionPending"
    :aria-label="$t(sessionPending ? 'auth.sessionPending' : 'auth.login')"
    :title="$t(sessionPending ? 'auth.sessionPending' : 'auth.login')"
    @click="openLogin"
  >
    <VIcon size="20">mdi-account-circle</VIcon>
    <span class="d-none d-xl-inline ml-2">{{ $t('auth.login') }}</span>
  </VBtn>

  <VMenu v-else location="bottom end">
    <template #activator="{ props }">
      <VBtn icon v-bind="props" :aria-label="$t('auth.account')">
        <!-- The account's photo (its URL names the Google or Discord account) and initials, in
             the header of every page: masked for Microsoft Clarity. -->
        <VAvatar size="34" color="primary" class="account-avatar" data-clarity-mask="true">
          <VImg v-if="store.user?.photo" :src="store.user.photo" />
          <span v-else>{{ initials }}</span>
        </VAvatar>
      </VBtn>
    </template>
    <VList>
      <VListItem :to="localePath('/cuenta')">
        <template #prepend><VIcon>mdi-view-dashboard</VIcon></template>
        <VListItemTitle>{{ $t('auth.account') }}</VListItemTitle>
      </VListItem>
      <VListItem v-if="adFreeOn" :to="localePath('/cuenta/sin-publicidad')" @click="selectAdFree">
        <template #prepend><VIcon>mdi-cancel</VIcon></template>
        <VListItemTitle>{{ logoutCopy.adFree }}</VListItemTitle>
      </VListItem>
      <VDivider />
      <VListItem :disabled="loggingOut" @click="logout">
        <template #prepend><VIcon>mdi-logout</VIcon></template>
        <VListItemTitle>{{ $t('auth.logout') }}</VListItemTitle>
      </VListItem>
    </VList>
  </VMenu>
  <VSnackbar v-model="logoutFailed" :timeout="-1" color="error" location="bottom" role="alert">
    {{ logoutCopy.message }}
    <template #actions>
      <VBtn variant="text" :loading="loggingOut" @click="logout">{{ logoutCopy.retry }}</VBtn>
      <VBtn variant="text" @click="logoutFailed = false">{{ logoutCopy.close }}</VBtn>
    </template>
  </VSnackbar>
</template>

<script setup lang="ts">
import { isAuthHandoffUrl, loadFirebaseAuth } from '~/services/firebaseLazy'
import { withoutSignInHandoff } from '~/utils/analyticsUrl'
import { isExtraLocale } from '~/utils/locales'
import { adFreeOffered, promotionParams } from '~/utils/adFreeFunnel'

const store = useAuthStore()
const localePath = useLocalePath()
const { t, locale } = useI18n()
const loggingOut = ref(false)
const logoutFailed = ref(false)
// Only after mounting: the server never knows about a saved session, and the first client render
// has to match its HTML.
const mounted = ref(false)
onMounted(() => {
  mounted.value = true
})
const sessionPending = computed(() => mounted.value && store.sessionPending)
function openLogin() {
  // Vuetify's `loading` stops the pointer, not the Enter key of an already focused button.
  if (!sessionPending.value) store.openDialog()
}
const logoutCopy = computed(() => {
  const messages = {
    es: {
      message:
        'No pudimos desvincular las notificaciones de este dispositivo. Tu sesión sigue abierta. Comprobá la conexión y volvé a intentar.',
      retry: 'Reintentar',
      close: 'Cerrar',
      adFree: 'Sin anuncios',
    },
    en: {
      message:
        'We could not disconnect notifications on this device. You are still signed in. Check your connection and try again.',
      retry: 'Try again',
      close: 'Close',
      adFree: 'No ads',
    },
    pt: {
      message:
        'Não foi possível desvincular as notificações deste dispositivo. Sua sessão continua aberta. Verifique a conexão e tente novamente.',
      retry: 'Tentar novamente',
      close: 'Fechar',
      adFree: 'Sem anúncios',
    },
  }
  // The machine-translated locales read English: closer to them than Spanish.
  return messages[
    locale.value === 'en' || locale.value === 'pt'
      ? locale.value
      : isExtraLocale(locale.value)
        ? 'en'
        : 'es'
  ]
})

async function logout() {
  if (loggingOut.value) return
  loggingOut.value = true
  logoutFailed.value = false
  try {
    await store.logout()
  } catch {
    logoutFailed.value = true
  } finally {
    loggingOut.value = false
  }
}

const track = useTrack()
const adFreeOn = adFreeOffered(useRuntimeConfig().public.adFree as any)
function selectAdFree() {
  track('select_promotion', promotionParams('account-menu'))
}

const initials = computed(() => {
  const n = store.user?.name || store.user?.email || '?'
  return n.slice(0, 1).toUpperCase()
})

// Complete a magic-link sign-in when the user lands on the emailed URL. Only such a URL loads the
// Firebase SDK here; any other page leaves it unloaded.
const route = useRoute()
const router = useRouter()
onMounted(async () => {
  const href = window.location.href
  if (!isAuthHandoffUrl(href)) return
  let emailedLink = false
  try {
    const { fbAuth, isSignInWithEmailLink, signInWithEmailLink } = await loadFirebaseAuth()
    if (!isSignInWithEmailLink(fbAuth(), href)) return
    emailedLink = true
    let email = window.localStorage.getItem('cu_magic_email')
    if (!email) email = window.prompt(t('auth.email')) || ''
    if (email) {
      store.expectSession('handoffPending')
      await signInWithEmailLink(fbAuth(), email, href)
      window.localStorage.removeItem('cu_magic_email')
    }
  } catch {
    /* ignore – surfaced via the normal sign-in flow */
  } finally {
    // The link's one-time code leaves the address bar once used (or refused): analytics starts
    // only when it is gone (plugins/gtag-init.client.ts, utils/analyticsUrl.ts), and a bookmarked
    // or shared URL must not carry it. Firebase already got the original, `href` above.
    if (emailedLink) {
      await router
        .replace({ path: route.path, query: withoutSignInHandoff(route.query), hash: route.hash })
        .catch(() => {})
      store.handoffPending = false
    }
  }
})
</script>

<style scoped>
.login-btn {
  font-weight: 700;
  letter-spacing: 0.01em;
}
</style>
