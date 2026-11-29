<template>
  <ol class="ine-steps" aria-label="Los cinco pasos del MCP del INE">
    <li v-for="(step, i) in INE_STEPS" :key="step.tool" class="ine-steps__item">
      <img
        class="ine-steps__art"
        :src="`/img/grabados/ine-paso-${i + 1}.webp`"
        alt=""
        width="320"
        height="256"
        loading="lazy"
        decoding="async"
      />
      <div class="ine-steps__body">
        <span class="ine-steps__num" aria-hidden="true">{{ i + 1 }}</span>
        <h3 class="ine-steps__title">{{ step.title }}</h3>
        <!-- Breaks only after an underscore ("…multiple_ / table_groups"), never mid-word. -->
        <code class="ine-steps__tool">
          <span v-for="(part, k) in toolParts[i]" :key="k">{{ part }}<wbr /></span>
        </code>
        <p class="ine-steps__what">{{ step.what }}</p>
      </div>
    </li>
  </ol>
</template>

<script setup lang="ts">
import { INE_STEPS } from '~/utils/ineMcp'

/** "ine_select_operation" → ["ine_", "select_", "operation"]: a <wbr> after each underscore. */
const toolParts = INE_STEPS.map(s => s.tool.split(/(?<=_)/))
</script>

<style scoped>
/* Five engraved vignettes in sequence: a row on wide screens, a numbered column on phones. The
   thread between the numbers is a 1px hairline, the only connector the sequence needs. */
.ine-steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 24px;
  position: relative;
}

.ine-steps::before {
  content: '';
  position: absolute;
  left: 10%;
  right: 10%;
  top: 140px; /* the numbers' centre line: 120px art + 8px gap + 12px half number */
  height: 1px;
  background: rgba(var(--v-border-color), 0.2);
}

.ine-steps__item {
  display: grid;
  grid-template-rows: 120px auto;
  gap: 8px;
  min-width: 0;
  text-align: center;
}

.ine-steps__art {
  justify-self: center;
  width: auto;
  max-width: 100%;
  height: 120px;
  object-fit: contain;
  opacity: 0.9;
}

.v-theme--dark .ine-steps__art {
  filter: brightness(0) invert(1);
  opacity: 0.55;
}

.ine-steps__body {
  display: grid;
  justify-items: center;
  align-content: start; /* rows keep their height; a taller neighbour must not stretch them */
  gap: 4px;
  min-width: 0;
}

.ine-steps__num {
  position: relative;
  z-index: 1;
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  font-size: 0.75rem;
  font-weight: 700;
  box-shadow: 0 0 0 4px rgb(var(--v-theme-background));
  margin-bottom: 4px;
}

.ine-steps__title {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.3;
  margin: 0;
}

.ine-steps__tool {
  font-size: 0.75rem;
  color: rgb(var(--v-theme-link));
  overflow-wrap: normal;
  background: none;
  padding: 0;
}

.ine-steps__what {
  font-size: 0.875rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), 0.76);
  margin: 4px 0 0;
}

/* Tablet: the row would squeeze five paragraphs into 130px each; two lines of cards instead. */
@media (max-width: 959px) {
  .ine-steps {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    row-gap: 40px;
  }
  .ine-steps::before {
    display: none;
  }
}

/* Phone: a numbered column, the vignette at the side, the thread running down the numbers. */
@media (max-width: 599px) {
  .ine-steps {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .ine-steps::before {
    display: block;
    left: 95px; /* 72px art + 12px gap + 11px to the number's centre */
    right: auto;
    top: 24px;
    bottom: 24px;
    width: 1px;
    height: auto;
  }
  .ine-steps__item {
    grid-template-columns: 72px minmax(0, 1fr);
    grid-template-rows: auto;
    gap: 12px;
    text-align: left;
    padding: 12px 0;
  }
  .ine-steps__art {
    height: 64px;
    align-self: start;
  }
  .ine-steps__body {
    justify-items: start;
    grid-template-columns: 24px minmax(0, 1fr);
    column-gap: 12px;
  }
  .ine-steps__num {
    grid-row: 1 / span 3;
    margin: 0;
  }
  .ine-steps__title,
  .ine-steps__tool,
  .ine-steps__what {
    grid-column: 2;
  }
}
</style>
