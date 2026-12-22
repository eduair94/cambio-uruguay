<!-- The `<ul>` of `LinkRows`: one component for the whole list, plain anchors inside. -->
<template>
  <ul class="cu-rows" :class="{ 'cu-rows--stack': stack }">
    <li v-for="item in items" :key="item.href" class="cu-row">
      <a :href="item.href" class="cu-row__link" @click="emit('pick', item)">
        <i v-if="item.icon" class="mdi cu-row__icon" :class="item.icon" aria-hidden="true" />
        <span class="cu-row__text">
          <span class="cu-row__title">{{ item.label }}</span>
          <span v-if="item.meta" class="cu-row__meta">{{ item.meta }}</span>
        </span>
        <i class="mdi mdi-chevron-right cu-row__go" aria-hidden="true" />
      </a>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { LinkRow } from '~/utils/linkRows'

withDefaults(defineProps<{ items: readonly LinkRow[]; stack?: boolean }>(), { stack: false })
const emit = defineEmits<{ pick: [item: LinkRow] }>()
</script>
