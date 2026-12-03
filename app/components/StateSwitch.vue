<!--
  A switch whose state lives on the server: it moves with the finger, waits for `change`, and goes
  back by itself when the server refused. A bare `VSwitch` with `:model-value` left the browser's
  checkbox saying the opposite of what the screen showed (measured 2026-12-03).
-->
<template>
  <VSwitch
    :model-value="shown"
    :aria-label="label"
    :loading="loading || saving"
    :disabled="disabled || saving"
    hide-details
    @update:model-value="set(Boolean($event))"
  />
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: boolean
    label: string
    /** Saves the new state. The switch shows `modelValue` again once it settles. */
    change: (value: boolean) => Promise<unknown> | unknown
    loading?: boolean
    disabled?: boolean
  }>(),
  { loading: false, disabled: false }
)
const shown = ref(props.modelValue)
const saving = ref(false)
watch(
  () => props.modelValue,
  value => {
    if (!saving.value) shown.value = value
  }
)
async function set(value: boolean) {
  shown.value = value
  saving.value = true
  // Painted before saving, so going back is a change the browser's checkbox also receives.
  await nextTick()
  try {
    await props.change(value)
  } finally {
    saving.value = false
    await nextTick()
    shown.value = props.modelValue
  }
}
</script>
