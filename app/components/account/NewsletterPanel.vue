<!-- The daily newsletter as two rows of a `RowList`, one per channel. -->
<template>
  <RowItem icon="mdi-email-outline">
    {{ t('byEmail') }}
    <template #subtitle>{{ unverified ? $t('newsletterPanel.verifyEmail') : t('what') }}</template>
    <template #append>
      <VSwitch
        :model-value="email"
        :aria-label="t('byEmail')"
        hide-details
        :loading="busy"
        @update:model-value="save('email', $event)"
      />
    </template>
  </RowItem>
  <li v-if="unverified" class="cu-row newsletter-verify">
    <VBtn
      variant="tonal"
      color="link"
      :loading="sending"
      :disabled="sent"
      @click="sendVerification"
    >
      {{ $t('newsletterPanel.sendVerification') }}
    </VBtn>
    <p v-if="sent" role="status">{{ $t('newsletterPanel.verificationSent') }}</p>
  </li>
  <RowItem icon="mdi-send">
    {{ t('byTelegram') }}
    <template #subtitle>{{
      telegramLinked ? t('what') : $t('newsletterPanel.telegramHint')
    }}</template>
    <template #append>
      <VSwitch
        :model-value="telegram"
        :aria-label="t('byTelegram')"
        hide-details
        :disabled="!telegramLinked"
        :loading="busy"
        @update:model-value="save('telegram', $event)"
      />
    </template>
  </RowItem>
</template>

<script setup lang="ts">
const { authFetch } = useAuthFetch()
const auth = useAuthStore()
const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      byEmail: 'Newsletter por correo',
      byTelegram: 'Newsletter por Telegram',
      what: 'El resumen diario del mercado',
    },
    en: {
      byEmail: 'Newsletter by email',
      byTelegram: 'Newsletter on Telegram',
      what: 'The daily market summary',
    },
    pt: {
      byEmail: 'Newsletter por e-mail',
      byTelegram: 'Newsletter no Telegram',
      what: 'O resumo diário do mercado',
    },
  },
})
const email = ref(false)
const telegram = ref(false)
const telegramLinked = ref(false)
const busy = ref(false)
// The server subscribes an account's address only once Firebase has verified it (409).
const unverified = ref(false)
const sending = ref(false)
const sent = ref(false)

/** Firebase sends the verification mail; turning the switch on again re-reads the account. */
async function sendVerification() {
  sending.value = true
  try {
    sent.value = await auth.verifyEmail()
  } finally {
    sending.value = false
  }
}

type Prefs = { email: boolean; telegram: boolean; telegramLinked: boolean }

function apply(r: Prefs) {
  email.value = r.email
  telegram.value = r.telegram
  telegramLinked.value = r.telegramLinked
}

async function refresh() {
  const r = await authFetch<Prefs>('/api/me/newsletter').catch(() => ({
    email: false,
    telegram: false,
    telegramLinked: false,
  }))
  apply(r)
}

async function save(field: 'email' | 'telegram', value: boolean | null) {
  busy.value = true
  try {
    // A just-verified address only counts with a fresh ID token (the cached one is up to 1 h old).
    if (field === 'email' && value) await auth.refreshUser().catch(() => {})
    apply(
      await authFetch<Prefs>('/api/me/newsletter', {
        method: 'PUT',
        body: { [field]: Boolean(value) },
      })
    )
    if (field === 'email') unverified.value = false
  } catch (error) {
    const failure = error as {
      statusCode?: number
      statusMessage?: string
      data?: { statusMessage?: string }
    }
    unverified.value =
      field === 'email' &&
      failure?.statusCode === 409 &&
      (failure.statusMessage || failure.data?.statusMessage) === 'email-not-verified'
    // Revert the optimistic toggle on error (e.g. 409 telegram-not-linked).
    await refresh()
  } finally {
    busy.value = false
  }
}

onMounted(refresh)
/** Linking or unlinking Telegram changes what this panel can offer. */
defineExpose({ refresh })
</script>

<style scoped>
.cu-row.newsletter-verify {
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 16px;
}
.newsletter-verify p {
  margin: 0;
  font-size: 0.875rem;
}
</style>
