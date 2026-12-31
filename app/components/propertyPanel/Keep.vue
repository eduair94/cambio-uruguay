<!--
  Adds something to the panel of the account: an estimate, to come back to it when the prices move, or
  the advert of the page that shows the button.

    <PropertyPanelKeep :follow="{ kind: 'property', id }" label="Seguirla en mi panel" />
-->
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
      >{{ label }}</VBtn
    >
    <VBtn
      v-else
      variant="tonal"
      color="success"
      prepend-icon="mdi-check"
      :to="localePath(PROPERTY_PANEL_PATH)"
      >Ver mi panel</VBtn
    >
    <p v-if="error" class="text-error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { PROPERTY_PANEL_PATH } from '~/utils/propertyPanel'
import { serverMessage } from '~/utils/serverMessage'

const props = withDefaults(
  defineProps<{
    follow: { kind: 'draft'; params: Record<string, string> } | { kind: 'property'; id: string }
    label?: string
  }>(),
  { label: 'Guardar en mi panel' }
)
const auth = useAuthStore()
const { authFetch } = useAuthFetch()
const localePath = useLocalePath()
const track = useTrack()
const saving = ref(false)
const kept = ref(false)
const error = ref('')
watch(
  () => JSON.stringify(props.follow),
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
    await authFetch('/api/me/panel/seguir', { method: 'POST', body: props.follow })
    kept.value = true
    track('panel_follow', { follow_kind: props.follow.kind })
  } catch (failure) {
    error.value = serverMessage(failure, 'No pudimos guardarla. Probá de nuevo.')
  } finally {
    saving.value = false
  }
}
</script>
