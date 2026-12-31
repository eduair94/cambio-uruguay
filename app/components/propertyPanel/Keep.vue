<!-- Keeps an estimate in the panel of the account, to come back to it when the prices move. -->
<template>
  <div class="cu-actions">
    <VBtn
      v-if="!kept"
      variant="tonal"
      color="primary"
      prepend-icon="mdi-bookmark-outline"
      :loading="saving"
      data-testid="panel-keep"
      @click="keep"
      >Guardar en mi panel</VBtn
    >
    <VBtn
      v-else
      variant="tonal"
      color="success"
      prepend-icon="mdi-check"
      :to="localePath(PROPERTY_PANEL_PATH)"
      >Guardada: ver mi panel</VBtn
    >
    <p v-if="error" class="text-error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { propertyEstimateParams, type PropertyEstimateQuery } from '~/utils/propertyEstimate'
import { PROPERTY_PANEL_PATH } from '~/utils/propertyPanel'
import { serverMessage } from '~/utils/serverMessage'

const props = defineProps<{ query: PropertyEstimateQuery }>()
const auth = useAuthStore()
const { authFetch } = useAuthFetch()
const localePath = useLocalePath()
const track = useTrack()
const saving = ref(false)
const kept = ref(false)
const error = ref('')
const params = computed(() => propertyEstimateParams(props.query))
watch(
  () => JSON.stringify(params.value),
  () => {
    kept.value = false
    error.value = ''
  }
)

async function keep() {
  if (!auth.isLoggedIn || auth.user?.isAnonymous) {
    auth.openDialog('account')
    return
  }
  saving.value = true
  error.value = ''
  try {
    await authFetch('/api/me/panel/seguir', {
      method: 'POST',
      body: { kind: 'draft', params: params.value },
    })
    kept.value = true
    track('panel_follow', { follow_kind: 'draft' })
  } catch (failure) {
    error.value = serverMessage(failure, 'No pudimos guardarla. Probá de nuevo.')
  } finally {
    saving.value = false
  }
}
</script>
