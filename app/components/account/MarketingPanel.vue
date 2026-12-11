<!-- Promotional email, a permission of its own (utils/marketingConsent.ts): one row of the account's
     channels list. Off until the person turns it on; the row's text is word for word what is stored
     as agreed. Turning it on needs a verified address; turning it off never needs anything. -->
<template>
  <RowItem icon="mdi-bullhorn-outline">
    {{ t('title') }}
    <template #subtitle>{{ canGrant || on ? text : t('verify') }}</template>
    <template #append>
      <StateSwitch
        :model-value="on"
        :label="t('title')"
        :loading="loading"
        :disabled="!on && !canGrant"
        :change="save"
      />
    </template>
  </RowItem>
  <li v-if="error" class="cu-row marketing-error" role="status">{{ error }}</li>
</template>

<script setup lang="ts">
import { MARKETING_CONSENT_TEXT, marketingLang } from '~/utils/marketingConsent'

const { authFetch } = useAuthFetch()
const auth = useAuthStore()
const route = useRoute()
const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Novedades y promociones',
      verify: 'Verificá tu correo para activarlo.',
      failed: 'No pudimos guardar el cambio. Probá de nuevo.',
    },
    en: {
      title: 'News and offers',
      verify: 'Verify your email to turn this on.',
      failed: 'We could not save the change. Please try again.',
    },
    pt: {
      title: 'Novidades e promoções',
      verify: 'Verifique seu e-mail para ativar.',
      failed: 'Não conseguimos salvar a mudança. Tente de novo.',
    },
  },
})
const text = computed(() => MARKETING_CONSENT_TEXT[marketingLang(locale.value)])
const on = ref(false)
const canGrant = ref(false)
const loading = ref(true)
const error = ref('')

type Answer = { status: 'pending' | 'granted' | 'withdrawn' | null; canGrant?: boolean }

async function refresh() {
  try {
    const r = await authFetch<Answer>('/api/me/marketing-consent')
    on.value = r.status === 'granted'
    canGrant.value = Boolean(r.canGrant)
  } catch {
    // Nothing shown on: the switch stays off, which is the safe reading of a permission.
  } finally {
    loading.value = false
  }
}

async function save(value: boolean) {
  error.value = ''
  try {
    // A just-verified address only counts with a fresh ID token.
    if (value) await auth.refreshUser().catch(() => {})
    const r = await authFetch<Answer>('/api/me/marketing-consent', {
      method: 'POST',
      body: { granted: value, locale: locale.value, path: route.path },
    })
    on.value = r.status === 'granted'
  } catch {
    error.value = t('failed')
  }
}

onMounted(refresh)
</script>

<style scoped>
.cu-row.marketing-error {
  padding: 8px 16px;
  font-size: 0.875rem;
}
</style>
