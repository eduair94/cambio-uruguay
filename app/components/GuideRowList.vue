<template>
  <!-- Plain anchors, one delegated click handler and the icon font's own class: no component per
       row. See the note in the script. -->
  <ul class="guide-rows cu-list-reset" @click="onRowClick">
    <li v-for="row in rows" :key="row.slug">
      <a :href="localePath(`/guias/${row.slug}`)" class="guide-row" :data-testid="rowTestid">
        <span class="guide-row-main">
          <span class="guide-row-title">{{ row.title.replace(/ %/g, '\u00A0%') }}</span>
          <span class="guide-row-desc">{{ row.description }}</span>
        </span>
        <span class="guide-row-meta">
          <span v-if="showTheme && row.themeLabel" class="guide-row-theme">{{
            row.themeLabel
          }}</span>
          <span
            v-if="showTheme && row.themeLabel && showDate"
            class="guide-row-sep"
            aria-hidden="true"
            >·</span
          >
          <span v-if="showDate" class="guide-row-date">{{ rowDate(row.updatedAt) }}</span>
        </span>
        <i class="mdi mdi-arrow-right guide-row-arrow" aria-hidden="true" />
      </a>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { GuideIndexRow } from '~/utils/guideIndex'
import { createSpaLinkHandler } from '~/utils/spaLinks'

/**
 * A list of guides as rows: title, one line of its description, and its theme and date.
 *
 * One definition for the two places that list guides this way: the index (/guias) and the
 * "most read" block at the foot of every guide. A row is one whole link, so it carries no
 * underline: it tints and its arrow steps forward (DESIGN.md, «Links»).
 *
 * NO COMPONENT PER ROW. The index lists every guide (166), and a row made of a NuxtLink and a
 * VIcon is three component instances (NuxtLink, RouterLink, VIcon): ~500 that the page had to
 * hydrate before it answered a tap. Measured on the published index with the CPU slowed 4x, like
 * a phone (2026-12-03): starting the VIcons alone took ~0.4 s, for an arrow the phone layout
 * hides. So a row is a plain anchor (same href for crawlers, no-JS, middle click and "open in a
 * new tab"), the whole list has ONE click handler that navigates client-side
 * (`utils/spaLinks.ts`, as the footer and the mobile menu do), and the arrow is the icon font's
 * own class.
 */
withDefaults(
  defineProps<{
    rows: readonly GuideIndexRow[]
    /** The guide's theme. Off when the list is already one theme. */
    showTheme?: boolean
    /** When the guide was last updated. */
    showDate?: boolean
    /** `data-testid` of each row. */
    rowTestid?: string
  }>(),
  { showTheme: false, showDate: false, rowTestid: undefined }
)

const { locale } = useI18n()
const localePath = useLocalePath()
const onRowClick = createSpaLinkHandler(path => navigateTo(path))

// A guide's date is a calendar day (`YYYY-MM-DD`), so it reads the same for every reader. The long
// month, not the short one: abbreviations differ between the server's ICU and each browser's
// ("dic" / "dic."), and the row would change under the reader on hydration.
//
// One formatter for the whole list: `toLocaleDateString` with options builds an
// `Intl.DateTimeFormat` on every call, and 166 of them took ~0.2 s on the same measurement.
const formatters = new Map<string, Intl.DateTimeFormat>()
const rowDate = (iso: string): string => {
  const timeZone = siteTimeZone(iso)
  const id = `${locale.value}|${timeZone}`
  let formatter = formatters.get(id)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(dateLocale(locale.value), {
      timeZone,
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
    formatters.set(id, formatter)
  }
  return formatter.format(new Date(iso))
}
</script>

<style scoped>
.guide-rows {
  --guide-row-muted: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  --guide-row-line: rgba(var(--v-border-color), var(--v-border-opacity));

  border-top: 1px solid var(--guide-row-line);
}

.guide-rows > li {
  border-bottom: 1px solid var(--guide-row-line);
}

.guide-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 176px 20px;
  align-items: center;
  column-gap: 24px;
  margin-inline: -12px;
  padding: 12px;
  border-radius: 8px;
  color: inherit;
  text-decoration: none;
  transition: background-color 0.15s ease-out;
}

.guide-row:hover {
  background: rgba(var(--v-theme-on-surface), 0.04);
}

.guide-row-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.guide-row-title {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
}

.guide-row-desc {
  overflow: hidden;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--guide-row-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.guide-row-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  font-size: 0.8rem;
  line-height: 1.4;
}

.guide-row-theme {
  font-weight: 600;
}

.guide-row-date {
  color: var(--guide-row-muted);
  font-variant-numeric: tabular-nums;
}

.guide-row-sep {
  display: none;
}

/* The box a `VIcon size="18"` drew, on a plain element. */
.guide-row-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  font-size: 18px; /* glyph */
  line-height: 1;
  color: var(--guide-row-muted);
  transition:
    transform 0.15s ease-out,
    color 0.15s ease-out;
}

.guide-row:hover .guide-row-arrow {
  color: rgb(var(--v-theme-link));
  transform: translateX(4px);
}

/* Phone: one column, the theme and the date on one line under the description. */
@media (max-width: 599.98px) {
  .guide-row {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 4px;
    margin-inline: -8px;
    padding: 12px 8px;
  }

  .guide-row-desc {
    display: -webkit-box;
    white-space: normal;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .guide-row-meta {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 0 8px;
  }

  .guide-row-theme {
    font-weight: 400;
    color: var(--guide-row-muted);
  }

  .guide-row-sep {
    display: inline;
    color: var(--guide-row-muted);
  }

  .guide-row-arrow {
    display: none;
  }
}
</style>
