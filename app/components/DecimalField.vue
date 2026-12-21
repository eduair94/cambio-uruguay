<template>
  <VTextField
    v-bind="$attrs"
    :model-value="text"
    type="text"
    inputmode="decimal"
    autocomplete="off"
    @update:model-value="onInput"
  />
</template>

<script setup lang="ts">
// Campo con decimales que no pierde lo que se teclea: ver utils/decimalInput.ts. Todo atributo de
// VTextField pasa tal cual (label, prefix, suffix, hint, clearable, density…).
import { formatDecimalInput, parseDecimalInput, sameDecimal } from '~/utils/decimalInput'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue?: number | string | null
    /** Un monto: «1.000» es mil, no uno. */
    thousands?: boolean
  }>(),
  { modelValue: null, thousands: false }
)
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()

const text = ref(formatDecimalInput(props.modelValue, props.thousands))

function onInput(value: string | null) {
  text.value = value ?? ''
  emit('update:modelValue', parseDecimalInput(text.value, props.thousands))
}

watch(
  () => props.modelValue,
  value => {
    if (!sameDecimal(value, text.value, props.thousands))
      text.value = formatDecimalInput(value, props.thousands)
  }
)
</script>
