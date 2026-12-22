<!--
  Links to buying questions, each with how many adverts meet it today. The pages exist in Spanish only,
  so the path goes without locale.
-->
<template>
  <RowList>
    <RowItem v-for="link in links" :key="link.slug" :to="carQuestionPath(link.slug)">
      {{ link.label }}
      <span v-if="link.total !== null" class="text-medium-emphasis">
        · {{ carQuestionAdverts(link.total) }}
      </span>
    </RowItem>
  </RowList>
</template>

<script setup lang="ts">
import { carQuestionAdverts, carQuestionPath, type CarQuestionLink } from '~/utils/carQuestions'

defineProps<{ links: readonly CarQuestionLink[] }>()
</script>
