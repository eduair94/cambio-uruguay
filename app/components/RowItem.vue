<!-- One row of a `RowList`. With `to` or `href` the whole row is the link and ends in an arrow. -->
<template>
  <li class="cu-row">
    <VListItem v-bind="$attrs" :to="to" :href="href" :active="false" class="cu-row__item">
      <template v-if="icon" #prepend>
        <VIcon :icon="icon" :color="iconColor" aria-hidden="true" />
      </template>
      <VListItemTitle><slot /></VListItemTitle>
      <VListItemSubtitle v-if="$slots.subtitle"><slot name="subtitle" /></VListItemSubtitle>
      <template v-if="$slots.append || goIcon" #append>
        <slot name="append">
          <VIcon :icon="goIcon" size="20" class="cu-row__go" aria-hidden="true" />
        </slot>
      </template>
    </VListItem>
  </li>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  to?: RouteLocationRaw
  href?: string
  icon?: string
  /** Only when the colour says something: the amber star of a favourite. */
  iconColor?: string
}>()
const attrs = useAttrs()

/** Where the row goes: another page, another site, or further down this one. */
const goIcon = computed(() => {
  if (!props.to && !props.href) return ''
  if (attrs.target === '_blank') return 'mdi-open-in-new'
  const target = props.href ?? (typeof props.to === 'string' ? props.to : '')
  return target.startsWith('#') ? 'mdi-arrow-down' : 'mdi-chevron-right'
})
</script>
