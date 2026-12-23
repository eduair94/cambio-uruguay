<!-- «Copiar para mi IA»: the evaluation as a brief, ready to paste. -->
<template>
  <VBtn
    color="primary"
    variant="tonal"
    :prepend-icon="copied ? 'mdi-check' : 'mdi-content-copy'"
    @click="copy"
  >
    {{ copied ? 'Copiada' : 'Copiar para mi IA' }}
  </VBtn>
</template>

<script setup lang="ts">
import { ideaBrief, type IdeaDetail } from '~/utils/ideaEvaluation'

const props = defineProps<{ idea: IdeaDetail }>()
const copied = ref(false)
watch(
  () => props.idea.key,
  () => (copied.value = false)
)

async function copy() {
  try {
    await navigator.clipboard.writeText(ideaBrief(props.idea))
    copied.value = true
  } catch {
    // Without clipboard permission the texts stay on screen, ready to select.
  }
}
</script>
