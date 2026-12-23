<!-- The CV as it comes out: always black on white, because it shows a sheet of paper. -->
<template>
  <article class="cv-sheet" aria-label="Vista previa del currículum">
    <p class="cv-sheet__name">{{ sheet.name || 'Tu nombre' }}</p>
    <p>{{ sheet.contact || 'Teléfono · correo · barrio' }}</p>
    <p v-if="sheet.opening" class="cv-sheet__opening">{{ sheet.opening }}</p>
    <section v-for="section in sheet.sections" :key="section.title">
      <p class="cv-sheet__heading">{{ section.title }}</p>
      <div v-for="(item, index) in section.entries" :key="index" class="cv-sheet__entry">
        <p v-if="item.title" class="cv-sheet__title">{{ item.title }}</p>
        <p v-if="item.detail">{{ item.detail }}</p>
        <ul v-if="item.tasks.length">
          <li v-for="task in item.tasks" :key="task">{{ task }}</li>
        </ul>
      </div>
    </section>
  </article>
</template>

<script setup lang="ts">
import type { CvSheet } from '~/utils/cvBuilder'

defineProps<{ sheet: CvSheet }>()
</script>

<style scoped>
.cv-sheet {
  padding: clamp(20px, 6%, 40px);
  overflow-wrap: anywhere;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
  background: #fff;
  color: #1a1a1a;
  font-family: Helvetica, Arial, sans-serif;
  font-size: var(--cu-font-meta);
  line-height: 1.45;
}
.cv-sheet p {
  margin: 0;
}
.cv-sheet__name {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.25;
}
.cv-sheet .cv-sheet__opening {
  margin-top: var(--cu-space-2);
}
.cv-sheet .cv-sheet__heading {
  margin-top: var(--cu-space-4);
  padding-bottom: 2px;
  border-bottom: 1px solid #999;
  font-weight: 700;
  text-transform: uppercase;
}
.cv-sheet__entry {
  margin-top: var(--cu-space-2);
}
.cv-sheet__title {
  font-weight: 700;
}
.cv-sheet ul {
  margin: 0;
  padding-left: 1.1em;
}
</style>
