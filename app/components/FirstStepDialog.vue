<!--
  El primer paso de una cuenta recién creada: una sola acción, la que hace que la cuenta sirva.
  Si la página declaró una alerta (avisos nuevos de alquiler, autos…, useFollowUpAlert), ésa; si no,
  la del dólar en el panel de la cuenta. Se ofrece una vez por cuenta y por navegador
  (utils/firstStep.ts) y nunca en /cuenta ni durante el pago sin anuncios.
-->
<template>
  <VDialog v-model="open" max-width="440" :aria-labelledby="titleId" @after-leave="done">
    <VCard variant="elevated" data-testid="first-step">
      <DialogHeader
        :title="t('title')"
        :title-id="titleId"
        :close-label="t('later')"
        @close="dismiss"
      />
      <VCardText>
        <p class="ma-0">{{ alert ? t('leadAlert') : t('leadRates') }}</p>
        <div class="first-step__actions">
          <RentalAlertButton
            v-if="alert"
            :kind="alert.kind"
            :filters="alert.filters"
            notify
            @click="act('page_alert')"
          />
          <VBtn
            v-else
            :to="localePath({ path: '/cuenta', query: { tab: 'alerts' } })"
            color="primary"
            variant="flat"
            prepend-icon="mdi-bell-outline"
            @click="act('rate_alert')"
          >
            {{ t('rates') }}
          </VBtn>
          <VBtn variant="text" color="link" @click="dismiss">{{ t('later') }}</VBtn>
        </div>
      </VCardText>
    </VCard>
  </VDialog>
  <!-- Outside the popup: the alert's own dialog opens as this one closes. -->
  <RentalAlertDialogHost v-if="alert && !alert.hasHost" />
</template>

<script setup lang="ts">
import RentalAlertButton from '~/components/rentals/RentalAlertButton.vue'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'
import { firstStepBlockedPath, firstStepKey } from '~/utils/firstStep'

const auth = useAuthStore()
const route = useRoute()
const localePath = useLocalePath()
const track = useTrack()
const alert = useFollowUpAlert()
const titleId = useId()
const open = ref(false)

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Listo, ya tenés cuenta',
      leadAlert:
        'Para que te sirva desde hoy: te avisamos por correo cuando aparezcan avisos nuevos como los de esta página.',
      leadRates:
        'Para que te sirva desde hoy: elegí una cotización y te avisamos cuando llegue al precio que buscás.',
      rates: 'Crear una alerta del dólar',
      later: 'Ahora no',
    },
    en: {
      title: 'Your account is ready',
      leadAlert: 'Make it useful today: we email you when new listings like these show up.',
      leadRates: 'Make it useful today: pick a rate and we tell you when it reaches your price.',
      rates: 'Create a dollar alert',
      later: 'Not now',
    },
    pt: {
      title: 'Pronto, sua conta está criada',
      leadAlert:
        'Para ela servir desde hoje: avisamos por e-mail quando aparecerem anúncios novos como estes.',
      leadRates:
        'Para ela servir desde hoje: escolha uma cotação e avisamos quando chegar ao preço que você quer.',
      rates: 'Criar um alerta do dólar',
      later: 'Agora não',
    },
  },
})

function seen(uid: string): boolean {
  try {
    return Boolean(window.localStorage.getItem(firstStepKey(uid)))
  } catch {
    // Without storage it would show on every page of the session: better not at all.
    return true
  }
}

function mark(uid: string) {
  try {
    window.localStorage.setItem(firstStepKey(uid), new Date().toISOString().slice(0, 10))
  } catch {
    // Nothing to keep.
  }
}

onMounted(() => {
  const uid = auth.user?.uid
  if (!uid || !auth.freshAccount || seen(uid)) return
  mark(uid)
  // The sign-in before removing ads goes straight to the offer: that is its next step.
  if (auth.dialogReason === 'ad-free' || firstStepBlockedPath(route.path)) return
  open.value = true
  track('first_step_view', { step: alert.value ? 'page_alert' : 'rate_alert' })
})

function act(step: 'page_alert' | 'rate_alert') {
  track('first_step_click', { step })
  // The page alert opens its own dialog; the account link navigates. Either way this one is done.
  open.value = false
}

function dismiss() {
  track('first_step_dismiss')
  open.value = false
}

function done() {
  auth.freshAccount = false
}
</script>

<style scoped>
.first-step__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 20px;
}
.first-step__actions .v-btn {
  min-height: 44px;
}
</style>
