<!--
  An application asks for access to the reader's account (docs/api/OAUTH.md). The name is the one the
  application gave itself, so the page also shows where the answer goes, which cannot be made up.
  Never inside a frame (utils/frameGuard.ts), and the server reads the whole request again.
-->
<template>
  <VContainer class="py-6">
    <h1 class="cu-page-title mb-4">Conectar una aplicación con tu cuenta</h1>

    <LoadingState v-if="state === 'loading'" label="Leyendo el pedido…" min-height="280px" />
    <LoadError v-else-if="state === 'error'" @retry="load" />
    <VAlert v-else-if="state === 'invalid'" type="warning" variant="tonal">
      <p class="font-weight-bold mb-1">Este enlace no sirve</p>
      <p class="mb-0">
        La aplicación mandó un pedido incompleto o viejo. Volvé a la aplicación y conectala de
        nuevo.
      </p>
    </VAlert>
    <VAlert v-else-if="state === 'done'" type="success" variant="tonal" role="status">
      <p class="font-weight-bold mb-1">Listo: volvé a la aplicación</p>
      <p class="mb-0">Si no se abrió sola, cerrá esta página y abrila vos.</p>
    </VAlert>

    <VCard v-else-if="view" variant="outlined" class="oauth-ask">
      <div>
        <p class="oauth-ask__who mb-1">
          <b class="notranslate">{{ view.client }}</b> <span>quiere entrar a tu cuenta</span>
        </p>
        <p class="mb-0">
          <span>{{ DESTINATION[view.destination.kind] }}</span>
          <b class="notranslate oauth-ask__host">{{ view.destination.label }}</b>
        </p>
      </div>

      <VAlert v-if="!view.destination.known" type="warning" variant="tonal" density="compact">
        Seguí sólo si vos empezaste a conectar esta aplicación recién. El nombre lo eligió quien la
        hizo: nosotros no lo comprobamos.
      </VAlert>

      <div>
        <h2 class="cu-block-title mb-2">Va a poder ver</h2>
        <BulletList>
          <li>Las propiedades e inmobiliarias que seguís en el panel</li>
          <li>Tus avisos de precio y tus búsquedas guardadas</li>
          <li>Tus favoritos, tus tarjetas y tu carrito de importación</li>
          <li>Tu nombre y tu correo</li>
        </BulletList>
      </div>

      <VCheckbox v-if="canChange" v-model="allowChanges" hide-details>
        <template #label>
          <span>
            También puede hacer cambios: crear y borrar avisos, y seguir o dejar de seguir
            propiedades
          </span>
        </template>
      </VCheckbox>

      <p class="mb-0">
        Nunca ve tus pagos, tus claves ni tus conversaciones. Podés quitarle el acceso cuando
        quieras, desde tu cuenta.
      </p>

      <template v-if="!signedIn">
        <VBtn
          color="primary"
          size="large"
          :loading="store.sessionPending || !store.ready"
          @click="signIn"
        >
          Entrar a mi cuenta
        </VBtn>
      </template>
      <template v-else>
        <p class="mb-0">
          <span>Tu cuenta:</span> <b class="notranslate">{{ store.user?.email }}</b>
          <VBtn variant="text" size="small" color="link" :disabled="busy" @click="changeAccount">
            Usar otra
          </VBtn>
        </p>
        <VAlert v-if="failed" type="error" variant="tonal" density="compact" role="alert">
          No pudimos guardar tu respuesta. Probá de nuevo.
        </VAlert>
        <div class="oauth-ask__actions">
          <VBtn color="primary" size="large" :loading="busy" @click="decide(true)">Permitir</VBtn>
          <VBtn variant="outlined" size="large" :disabled="busy" @click="decide(false)">
            No permitir
          </VBtn>
        </div>
      </template>
    </VCard>
  </VContainer>
</template>

<script setup lang="ts">
import { signInToReach } from '~/composables/useAdFreeOffer'
import type { OAuthDestination, OAuthRequestView } from '~/utils/oauth'

useSeoMeta({ title: 'Conectar una aplicación', robots: 'noindex, nofollow' })

const DESTINATION: Record<OAuthDestination['kind'], string> = {
  web: 'La respuesta va al sitio',
  device: 'La respuesta va a un programa de esta computadora:',
  app: 'La respuesta va a la aplicación instalada',
}

const route = useRoute()
const router = useRouter()
const store = useAuthStore()
const { authFetch } = useAuthFetch()
const signedIn = computed(() => Boolean(store.user && !store.user.isAnonymous))

const state = ref<'loading' | 'ask' | 'invalid' | 'error' | 'done'>('loading')
const view = ref<OAuthRequestView | null>(null)
const allowChanges = ref(true)
const canChange = computed(() => view.value?.scopes.includes('account:write') === true)
const busy = ref(false)
const failed = ref(false)

/** The server answered where to go: it only names addresses registered for the application. */
function leave(redirectTo: string) {
  state.value = 'done'
  window.location.assign(redirectTo)
}

async function load() {
  state.value = 'loading'
  try {
    const answer = await $fetch<OAuthRequestView | { redirectTo: string }>('/api/oauth/request', {
      query: route.query,
    })
    if ('redirectTo' in answer) return leave(answer.redirectTo)
    view.value = answer
    state.value = 'ask'
  } catch (error) {
    state.value = (error as { statusCode?: number }).statusCode === 400 ? 'invalid' : 'error'
  }
}

const signIn = () => signInToReach(store, router, route.fullPath, 'account')
async function changeAccount() {
  // It refuses while it cannot take this device off the notices of the account: then nothing changes.
  if (
    await store.logout().then(
      () => true,
      () => false
    )
  )
    signIn()
}

async function decide(approve: boolean) {
  busy.value = true
  failed.value = false
  try {
    const { redirectTo } = await authFetch<{ redirectTo: string }>('/api/oauth/decision', {
      method: 'POST',
      body: { request: route.query, approve, allowChanges: allowChanges.value },
    })
    leave(redirectTo)
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.oauth-ask {
  display: grid;
  gap: 20px;
  padding: 20px;
}
.oauth-ask__who {
  font-size: 1.25rem;
  line-height: 1.35;
}
.oauth-ask__host {
  overflow-wrap: anywhere;
}
.oauth-ask__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.oauth-ask > .v-btn {
  justify-self: start;
}
@media (max-width: 599.98px) {
  .oauth-ask__actions > .v-btn,
  .oauth-ask > .v-btn {
    flex: 1 1 100%;
    justify-self: stretch;
  }
}
</style>
