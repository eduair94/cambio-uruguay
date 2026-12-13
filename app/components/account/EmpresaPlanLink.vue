<template>
  <span v-if="offered && summary?.tier !== 'empresa'" ref="root">
    <NuxtLink
      class="cu-link"
      :to="offerUrl('empresa')"
      @click="track('select_promotion', promotionParams(placement))"
    >
      <slot />
    </NuxtLink>
  </span>
  <slot v-else name="fallback" />
</template>

<script setup lang="ts">
import { promotionParams } from '~/utils/adFreeFunnel'
import { observeFirstImpression } from '~/utils/newsletterFunnel'

const props = defineProps<{ placement: 'api-keys' | 'monitor' }>()
const { offered, offerUrl } = useAdFreeOffer()
const { summary } = useAdFree()
const track = useTrack()
const root = ref<HTMLElement | null>(null)
watch(root, (el, _, onCleanup) => {
  if (!el) return
  onCleanup(
    observeFirstImpression(el, () => track('view_promotion', promotionParams(props.placement)))
  )
})
</script>
