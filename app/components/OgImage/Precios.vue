<script setup lang="ts">
import type { CSSProperties } from 'vue'

// Social card (1200x630) of the supermarket-price pages: a store (/supermercado/<slug>) and an
// article (/precio/<slug>). The generic Cambio card printed the title and a cut description;
// someone who sees the preview wants the figures, so they go in tiles, and an article carries its
// own catalogue photo. Rendered by nuxt-og-image through satori, with the same constraints that
// Cambio.vue documents: flexbox only, `flex-row`/`flex-col` markers keep a row a row, explicit
// spacers instead of `auto` margins, and only the fonts registered in nuxt.config (Open Sans
// 400/600/800, Sora 700/800).
//
// Every string arrives already formatted from the page (prices, percentages, ranks): satori runs
// without i18n and the page already owns the wording.

type Tone = 'good' | 'bad' | ''

const props = withDefaults(
  defineProps<{
    title?: string
    /** Small uppercase line above the title: the kind and the place. */
    eyebrow?: string
    subtitle?: string
    /** Up to three figures. More would not fit at a readable size. */
    stats?: Array<{ label: string; value: string; tone?: Tone }>
    /** Absolute URL of a JPEG/PNG photo (the article's catalogue photo). */
    image?: string
    /** Line after the domain in the footer (source, date). */
    footer?: string
    /** nuxt-og-image passes the page description to every card; unused here. */
    description?: string
  }>(),
  { title: '', eyebrow: '', subtitle: '', stats: () => [], image: '', footer: '', description: '' }
)

// satori has no line clamp: a long string is cut here, at a word, with an ellipsis.
const clip = (text: string, max: number): string => {
  const value = String(text ?? '').trim()
  if (value.length <= max) return value
  const cut = value.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,·-]+$/, '')}…`
}
const title = clip(props.title, 110)
const subtitle = clip(props.subtitle, 120)
const eyebrow = clip(props.eyebrow, 60)
const footer = clip(props.footer, 90)
const stats = (props.stats ?? [])
  .filter(stat => stat && stat.label && stat.value)
  .slice(0, 3)
  .map(stat => ({
    label: clip(stat.label, 32),
    value: clip(stat.value, 22),
    tone: stat.tone ?? '',
  }))
// satori decodes PNG and JPEG; anything else (a GIF from the catalogue) would break the render.
const image = /^https:\/\/\S+\.(?:png|jpe?g)$/i.test(props.image) ? props.image : ''

const titleWidth = image ? 752 : 1072
const titleSize = (() => {
  const len = title.length
  const ramp = image ? [64, 54, 46, 40] : [76, 64, 54, 46]
  return len <= 24 ? ramp[0] : len <= 44 ? ramp[1] : len <= 70 ? ramp[2] : ramp[3]
})()
const valueSize = stats.some(stat => stat.value.length > 14) ? 38 : 48

const TONE_INK: Record<Tone, string> = { good: '#69f0ae', bad: '#ff8a80', '': '#ffffff' }

const root: CSSProperties = {
  width: '1200px',
  height: '630px',
  display: 'flex',
  flexDirection: 'column',
  position: 'relative',
  padding: '46px 64px 40px',
  backgroundColor: '#0a0e1a',
  backgroundImage: 'linear-gradient(158deg, #101a30 0%, #0a0e1a 54%, #070a12 100%)',
  fontFamily: 'Open Sans',
  overflow: 'hidden',
}
const brandBar: CSSProperties = {
  position: 'absolute',
  top: '0',
  left: '0',
  width: '1200px',
  height: '6px',
  backgroundImage: 'linear-gradient(90deg, #00e676 0%, #1976d2 100%)',
  display: 'flex',
}
const header: CSSProperties = { display: 'flex', flexDirection: 'row', alignItems: 'center' }
const brand: CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  fontSize: '26px',
  fontWeight: 800,
  letterSpacing: '2.4px',
  color: '#ffffff',
}
const dollarMark: CSSProperties = {
  display: 'flex',
  color: '#00e676',
  margin: '0 10px',
  fontSize: '30px',
  fontWeight: 800,
}
const spacer: CSSProperties = { display: 'flex', flexGrow: 1 }
const chip: CSSProperties = {
  display: 'flex',
  height: '38px',
  alignItems: 'center',
  padding: '0 18px',
  borderRadius: '999px',
  border: '1px solid rgba(100,181,246,0.42)',
  backgroundColor: 'rgba(25,118,210,0.16)',
  color: '#64b5f6',
  fontSize: '19px',
  fontWeight: 600,
  letterSpacing: '2px',
}
const main: CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  flexGrow: 1,
}
const textCol: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  width: `${titleWidth}px`,
}
const eyebrowStyle: CSSProperties = {
  display: 'flex',
  fontSize: '21px',
  fontWeight: 600,
  letterSpacing: '2.6px',
  textTransform: 'uppercase',
  color: '#90caf9',
  marginBottom: '12px',
}
const titleStyle: CSSProperties = {
  display: 'flex',
  fontFamily: 'Sora',
  fontWeight: 800,
  fontSize: `${titleSize}px`,
  lineHeight: 1.06,
  letterSpacing: '-0.02em',
  color: '#ffffff',
}
const subtitleStyle: CSSProperties = {
  display: 'flex',
  marginTop: '14px',
  fontSize: '27px',
  lineHeight: 1.3,
  color: '#b3bdcc',
}
const imageBox: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '268px',
  height: '268px',
  marginTop: '24px',
  marginLeft: '52px',
  flexShrink: 0,
  borderRadius: '24px',
  backgroundColor: '#ffffff',
  boxShadow: '0 24px 56px rgba(0,0,0,0.5)',
  overflow: 'hidden',
}
const imageStyle: CSSProperties = { width: '232px', height: '232px', objectFit: 'contain' }
const statsRow: CSSProperties = { display: 'flex', flexDirection: 'row', marginTop: '18px' }
const tile: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  flexGrow: 1,
  flexBasis: '0px',
  minWidth: '0px',
  padding: '18px 24px 20px',
  borderRadius: '18px',
  border: '1px solid rgba(255,255,255,0.09)',
  backgroundColor: '#121a2e',
}
const tileGap: CSSProperties = { display: 'flex', width: '16px', flexShrink: 0 }
const tileLabel: CSSProperties = {
  display: 'flex',
  fontSize: '19px',
  fontWeight: 600,
  letterSpacing: '2px',
  textTransform: 'uppercase',
  color: '#64b5f6',
}
const tileValue = (tone: Tone): CSSProperties => ({
  display: 'flex',
  marginTop: '8px',
  fontFamily: 'Sora',
  fontWeight: 800,
  fontSize: `${valueSize}px`,
  lineHeight: 1.05,
  letterSpacing: '-0.01em',
  color: TONE_INK[tone],
})
const footerRow: CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  marginTop: '22px',
  fontSize: '21px',
  color: '#7d8aa3',
}
const footerBrand: CSSProperties = { display: 'flex', color: '#ffffff', fontWeight: 600 }
const midDot: CSSProperties = { display: 'flex', padding: '0 11px', color: '#5b6678' }
</script>

<template>
  <div class="flex-col" :style="root">
    <div :style="brandBar" />

    <div class="flex-row" :style="header">
      <div class="flex-row" :style="brand">
        <span>CAMBIO</span>
        <span :style="dollarMark">$</span>
        <span>URUGUAY</span>
      </div>
      <div :style="spacer" />
      <div :style="chip">PRECIOS DE SUPERMERCADO</div>
    </div>

    <div class="flex-row" :style="main">
      <div class="flex-col" :style="textCol">
        <div v-if="eyebrow" :style="eyebrowStyle">{{ eyebrow }}</div>
        <div :style="titleStyle">{{ title }}</div>
        <div v-if="subtitle" :style="subtitleStyle">{{ subtitle }}</div>
      </div>
      <div v-if="image" :style="imageBox">
        <img :src="image" :style="imageStyle" width="232" height="232" />
      </div>
    </div>

    <div v-if="stats.length" class="flex-row" :style="statsRow">
      <template v-for="(stat, index) in stats" :key="stat.label">
        <div v-if="index > 0" :style="tileGap" />
        <div class="flex-col" :style="tile">
          <div :style="tileLabel">{{ stat.label }}</div>
          <div :style="tileValue(stat.tone)">{{ stat.value }}</div>
        </div>
      </template>
    </div>

    <div class="flex-row" :style="footerRow">
      <span :style="footerBrand">cambio-uruguay.com</span>
      <template v-if="footer">
        <span :style="midDot">·</span>
        <span>{{ footer }}</span>
      </template>
    </div>
  </div>
</template>
