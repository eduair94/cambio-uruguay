<template>
  <VContainer class="page py-6">
    <VBtn
      :to="localePath('/salud-financiera')"
      variant="text"
      size="small"
      class="cu-btn-flush mb-2"
    >
      <VIcon start icon="mdi-arrow-left" /> Salud financiera
    </VBtn>

    <VCard variant="elevated" class="hero pa-6 pa-md-8 mb-6" rounded="xl">
      <ShareButtons corner text="Saldar deudas en Uruguay: guía y comparativa de servicios" />
      <div class="eyebrow mb-2">Guía práctica · Uruguay</div>
      <h1 class="cu-page-title mb-3">
        Saldar deudas en Uruguay: cómo negociar, y si conviene ChauDeudas o MiDeuda
      </h1>
      <p class="hero-lead mb-0">
        Conseguiste trabajo y querés ponerte al día para mejorar tu historial. Esta guía te muestra
        qué hacer gratis primero, cómo negociar una quita vos mismo, y qué son realmente las
        plataformas de "solución de deudas" — con datos, no promesas.
      </p>
    </VCard>

    <!-- TL;DR -->
    <VCard variant="tonal" color="primary" class="pa-5 mb-6" rounded="lg">
      <h2 class="cu-block-title mb-2">La respuesta corta</h2>
      <p class="mb-2">
        ChauDeudas y MiDeuda no son estafa, pero rara vez son tu mejor opción: son plataformas de
        empresas de cobranza que te cobran gratis a vos porque le cobran al acreedor. Hacen —a
        cambio de tus datos— algo que podés hacer solo y gratis.
      </p>
      <p class="mb-0">
        <strong>Hacé esto primero, gratis:</strong> consultá tu situación en la Central de Riesgos
        del BCU (<a
          href="https://consultadeuda.bcu.gub.uy/consultadeuda/"
          target="_blank"
          rel="noopener"
          >consultadeuda.bcu.gub.uy</a
        >) y pedí tu informe de Clearing, que te toca gratis cada 6 meses. Lo que no figura en
        ninguno de los dos (patente, tributos, UTE, OSE, Antel) se mira acreedor por acreedor:
        <NuxtLink :to="localePath('/guias/como-saber-si-tengo-deudas-uruguay')"
          >cómo saber si tenés deudas</NuxtLink
        >. Recién ahí decidí.
      </p>
    </VCard>

    <section id="sueldo-y-deudas" aria-labelledby="sueldo-y-deudas-title">
      <h2 id="sueldo-y-deudas-title" class="cu-block-title section-heading">
        Si dejás de pagar, ¿pueden embargarte el sueldo?
      </h2>

      <p class="debt-reading-measure">
        <strong>Primero: no te castigues.</strong> Si la deuda nació por una necesidad y la cuota ya
        no te permite cubrir comida, vivienda o medicamentos, la refinanciación evidentemente no
        quedó adaptada a tu capacidad real de pago.
      </p>

      <VAlert type="info" variant="tonal" density="comfortable" class="my-4">
        <strong>La respuesta corta:</strong> dejar de pagar no borra la deuda, pero tampoco
        significa que cualquier acreedor pueda llamar a tu empleador y quedarse automáticamente con
        tu sueldo. Hay que distinguir un embargo judicial de una retención de haberes autorizada.
      </VAlert>

      <div class="salary-facts">
        <article v-for="fact in SALARY_DEBT_FACTS" :key="fact.title" class="salary-fact">
          <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ fact.title }}</h3>
          <p class="mb-2">{{ fact.detail }}</p>
          <p class="salary-fact-sources mb-0">
            <span v-for="(source, index) in fact.sources" :key="source.url">
              <span v-if="index" aria-hidden="true"> · </span>
              <a :href="source.url" target="_blank" rel="noopener">{{ source.label }}</a>
            </span>
          </p>
        </article>
      </div>

      <p class="debt-reading-measure mt-4">
        La casa tiene una figura propia, el
        <NuxtLink :to="localePath('/guias/bien-de-familia-uruguay')">bien de familia</NuxtLink>: una
        vez inscripto, el inmueble no se embarga por deudas contraídas después de su constitución,
        así que no frena una deuda que ya existía.
      </p>

      <VRow class="mt-2">
        <VCol cols="12" md="7">
          <h3 class="text-h6 font-weight-bold mb-2">
            Antes de dejar de pagar o firmar otra refinanciación
          </h3>
          <p class="mb-3">Pedí por escrito:</p>
          <ul class="debt-action-list">
            <li v-for="item in SALARY_DEBT_DOCUMENTS" :key="item">{{ item }}</li>
          </ul>
          <p class="mb-0 mt-4">
            No saques otro préstamo caro para tapar este: normalmente solo agranda el problema.
            Primero verificá
            <!-- eslint-disable-next-line vue/max-attributes-per-line -->
            <a href="https://consultadeuda.bcu.gub.uy/consultadeuda/" target="_blank" rel="noopener"
              >quién tiene actualmente la deuda en la Central de Riesgos</a
            >
            y negociá directamente.
          </p>
        </VCol>

        <VCol cols="12" md="5">
          <h3 class="text-h6 font-weight-bold mb-2">Datos que necesitás para revisar tu caso</h3>
          <p class="mb-3">Sin publicar información personal, anotá:</p>
          <ul class="debt-action-list">
            <li v-for="item in SALARY_DEBT_CASE_CHECKLIST" :key="item">{{ item }}</li>
          </ul>
        </VCol>
      </VRow>

      <VAlert type="warning" variant="tonal" density="comfortable" class="mt-5">
        Si la cuota te deja sin lo básico, podés iniciar sin costo una
        <a
          href="https://www.gub.uy/tramites/consulta-reclamo-yo-denuncia-materia-defensa-consumidor"
          target="_blank"
          rel="noopener"
          >consulta o mediación en Defensa del Consumidor</a
        >. Si recibís una intimación o demanda judicial, no la ignores: consultá de inmediato a un
        abogado o buscá la
        <!-- eslint-disable-next-line vue/max-attributes-per-line -->
        <a href="https://www.poderjudicial.gub.uy/oficinas" target="_blank" rel="noopener"
          >Defensoría Pública Civil de tu departamento</a
        >.
      </VAlert>
    </section>

    <!-- 4 verdades / myths -->
    <h2 class="cu-block-title section-heading">
      Antes de pagar un peso: 4 verdades que te ahorran plata
    </h2>
    <VRow>
      <VCol v-for="m in DEBT_MYTHS" :key="m.myth" cols="12" md="6">
        <VCard class="pa-4 h-100" variant="outlined" rounded="lg">
          <div class="text-medium-emphasis mb-1">{{ m.myth }}</div>
          <p class="mb-2">{{ m.truth }}</p>
          <div class="text-caption text-medium-emphasis">{{ m.norma }}</div>
        </VCard>
      </VCol>
    </VRow>

    <!-- Prescription tool -->
    <h2 class="cu-block-title section-heading">¿Tu deuda pudo prescribir?</h2>
    <VCard variant="outlined" class="pa-4 mb-2" rounded="lg">
      <VRow align="center">
        <VCol cols="12" md="6">
          <VSelect
            v-model="presType"
            :items="PRESCRIPTION_TYPES.map(t => ({ title: t.label, value: t.id }))"
            label="Tipo de deuda"
            density="comfortable"
            variant="outlined"
            hide-details
          />
        </VCol>
        <VCol cols="12" md="6">
          <VTextField
            v-model="presDate"
            type="date"
            label="Fecha del último pago o vencimiento"
            density="comfortable"
            variant="outlined"
            hide-details
          />
        </VCol>
      </VRow>

      <VAlert
        v-if="presResult"
        :type="presResult.mayHaveExpired ? 'success' : 'info'"
        variant="tonal"
        class="mt-4"
      >
        <div class="font-weight-bold mb-1">
          Plazo legal: {{ yearsMonths(presResult.months) }} · {{ presResult.norma }}
        </div>
        <div v-if="presResult.mayHaveExpired" class="mb-2">
          Pasaron {{ yearsMonths(presResult.monthsElapsed) }}: el plazo legal de cobro
          <strong>pudo</strong> haberse cumplido.
        </div>
        <div v-else class="mb-2">
          Pasaron {{ yearsMonths(presResult.monthsElapsed) }}; faltarían
          {{ yearsMonths(presResult.monthsRemaining) }} para cumplir el plazo.
        </div>
        <div class="text-body-2">{{ presResult.caveat }}</div>
      </VAlert>
    </VCard>

    <!-- Negotiation playbook -->
    <h2 class="cu-block-title section-heading">Cómo negociar una quita vos mismo</h2>
    <StepList class="mb-4">
      <StepListItem v-for="(s, i) in NEGOTIATION_STEPS" :key="s.title" :n="i + 1" :title="s.title">
        {{ s.detail }}
      </StepListItem>
    </StepList>
    <p class="text-caption text-medium-emphasis">
      Cifras de quita reportadas por usuarios de
      <!-- eslint-disable-next-line vue/max-attributes-per-line -->
      <a href="https://reddit.com/r/uruguay/comments/1dhwy89" target="_blank" rel="noopener"
        >r/uruguay</a
      >; no son garantía. ¿Varias deudas? Ordénalas con el
      <NuxtLink :to="localePath('/salir-del-clearing')">simulador de pago</NuxtLink>.
    </p>

    <!-- Usury cap note: from the BCU grid (dated baseline when the grid is unreachable) -->
    <VAlert type="info" variant="text" density="compact" class="mb-6 text-caption">
      Tope de usura para consumo sin autorización de descuento, menos de 10.000 UI:
      {{ usuryPct(cap.capPct) }}, vigente desde el {{ capSince }}
      <template v-if="cap.periodo">(tasas medias de {{ cap.periodo }})</template>. Si tu tasa real
      supera el tope, podés reclamar.
    </VAlert>

    <!-- Comparison table (computed rubric) -->
    <h2 class="cu-block-title section-heading">Las plataformas, comparadas</h2>
    <p class="mb-3 text-body-2 text-medium-emphasis">
      Puntaje 0–100 calculado con una rúbrica ponderada ({{
        RELIEF_RUBRIC.map(d => `${d.label} ${d.weight}\u00A0%`).join(' · ')
      }}). La línea base "negociar directo" es el patrón contra el que se miden las plataformas.
    </p>
    <VTable density="comfortable" class="cu-mobile-cards cu-stack-md">
      <thead>
        <tr>
          <th>#</th>
          <th>Servicio</th>
          <th>Quién está detrás</th>
          <th>¿Quién paga?</th>
          <th>¿BCU?</th>
          <th class="text-right">Puntaje</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="s in ranked" :key="s.id">
          <td data-label="Puesto">{{ medal(s.rank) || s.rank }}</td>
          <td class="font-weight-medium" data-label="">{{ s.name }}</td>
          <td class="text-caption" data-label="Quién está detrás">{{ s.operador }}</td>
          <td class="text-caption" data-label="¿Quién paga?">{{ s.quienPaga }}</td>
          <td data-label="¿BCU?">{{ s.bcuRegulado ? 'Sí' : 'No' }}</td>
          <td class="text-right font-weight-bold" data-label="Puntaje">{{ score(s.overall) }}</td>
        </tr>
      </tbody>
    </VTable>
    <VExpansionPanels variant="accordion" class="mt-3 mb-2">
      <VExpansionPanel v-for="s in ranked" :key="s.id">
        <VExpansionPanelTitle
          >{{ medal(s.rank) || `${s.rank}.` }} {{ s.name }} —
          {{ score(s.overall) }}/100</VExpansionPanelTitle
        >
        <VExpansionPanelText>
          <p class="mb-2">{{ s.transparencia }}</p>
          <div class="text-caption text-medium-emphasis mb-2">Qué documenta: {{ s.documenta }}</div>
          <div class="text-caption">
            Fuentes:
            <a
              v-for="src in s.sources"
              :key="src.url"
              :href="src.url"
              target="_blank"
              rel="noopener"
              class="mr-2"
              >{{ src.label }}</a
            >
          </div>
        </VExpansionPanelText>
      </VExpansionPanel>
    </VExpansionPanels>

    <!-- Verdict by case -->
    <h2 class="cu-block-title section-heading">Veredicto honesto, según tu caso</h2>
    <VRow>
      <VCol v-for="v in VERDICT_CASES" :key="v.situation" cols="12" md="6">
        <VAlert :type="verdictColor(v.tone)" variant="tonal" class="h-100" density="comfortable">
          <div class="font-weight-bold mb-1">{{ v.situation }}</div>
          <div>{{ v.advice }}</div>
        </VAlert>
      </VCol>
    </VRow>

    <!-- Credit rebuild -->
    <h2 class="cu-block-title section-heading">Reconstruir tu historial crediticio</h2>
    <VRow>
      <VCol v-for="s in CREDIT_REBUILD_STEPS" :key="s.title" cols="12" md="6">
        <VCard class="pa-4 h-100" variant="outlined" rounded="lg">
          <div class="font-weight-bold mb-1">{{ s.title }}</div>
          <p class="mb-0">{{ s.detail }}</p>
        </VCard>
      </VCol>
    </VRow>
    <p class="mt-3">
      ¿Necesitás consolidar? Compará opciones de refinanciación en
      <NuxtLink :to="localePath('/prestamos-uruguay')">préstamos en Uruguay</NuxtLink>.
    </p>
    <p>
      Leemos cada tasa una vez por semana en el sitio de la entidad. Las que llevan el signo ≈ son
      de julio de 2026 y hoy no las encontramos escritas. Lo que cambió cada una está en el
      <NuxtLink :to="localePath('/historial-tasas-prestamos-uruguay')" class="cu-link">
        historial de tasas de préstamos</NuxtLink
      >.
    </p>
    <VTable density="comfortable" class="mt-2 cu-mobile-cards cu-stack-md">
      <thead>
        <tr>
          <th>Institución</th>
          <th>Producto</th>
          <th>Tasa</th>
          <th>Nota</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in refinancing" :key="r.rateId">
          <td class="font-weight-medium" data-label="">{{ r.institucion }}</td>
          <td data-label="Producto">{{ r.producto }}</td>
          <td data-label="Tasa"><LenderRate :lender="r" /></td>
          <td class="text-caption cu-cell-prose" data-label="Nota">{{ r.nota }}</td>
        </tr>
      </tbody>
    </VTable>

    <!-- Rights -->
    <h2 class="cu-block-title section-heading">Tus derechos y dónde denunciar</h2>
    <VRow>
      <VCol cols="12" md="4">
        <VCard class="pa-4 h-100" variant="outlined" rounded="lg">
          <div class="font-weight-bold mb-1">Usura (Ley 18.212)</div>
          <p class="mb-0 text-body-2">
            Se compara la tasa real (TIR), no la nominal. El tope es la tasa media del BCU +
            55&nbsp;% (o + 80&nbsp;% en mora) para créditos chicos. Si te cobraron de más, caduca el
            derecho a cobrarte intereses y el juez lo releva de oficio.
          </p>
        </VCard>
      </VCol>
      <VCol cols="12" md="4">
        <VCard class="pa-4 h-100" variant="outlined" rounded="lg">
          <div class="font-weight-bold mb-1">Cobranza abusiva</div>
          <p class="mb-0 text-body-2">
            Una empresa de cobranza no puede divulgar tu deuda a familiares o a tu empleador para
            presionarte. Eso es distinto de tramitar una retención válida por el canal legal
            correspondiente. Tampoco puede amenazarte con cárcel. Denunciá en Defensa del
            Consumidor: 0800 7005.
          </p>
        </VCard>
      </VCol>
      <VCol cols="12" md="4">
        <VCard class="pa-4 h-100" variant="outlined" rounded="lg">
          <div class="font-weight-bold mb-1">Datos y Clearing</div>
          <p class="mb-0 text-body-2">
            Si figura un dato caduco o erróneo, pedí su rectificación o supresión. Si no cumplen,
            denunciá ante la URCDP.
          </p>
        </VCard>
      </VCol>
    </VRow>

    <!-- Sources + cross-links -->
    <h2 class="cu-block-title section-heading">Fuentes</h2>
    <VCard variant="outlined" class="pa-4 mb-6" rounded="lg">
      <ul class="mb-0">
        <li v-for="s in sources" :key="s.url">
          <a :href="s.url" target="_blank" rel="noopener">{{ s.label }}</a>
        </li>
      </ul>
    </VCard>

    <VRow>
      <VCol cols="12" md="4">
        <NuxtLink :to="localePath('/salir-del-clearing')" class="cross-link pa-4 h-100">
          <div class="font-weight-bold mb-1">Salir del Clearing</div>
          <div class="text-body-2 text-medium-emphasis">
            Simulador de pago de deudas y calculadora de la tasa real que te cobran.
          </div>
        </NuxtLink>
      </VCol>
      <VCol cols="12" md="4">
        <NuxtLink :to="localePath('/prestamos-uruguay')" class="cross-link pa-4 h-100">
          <div class="font-weight-bold mb-1">Préstamos en Uruguay</div>
          <div class="text-body-2 text-medium-emphasis">
            Compará tasas para refinanciar o consolidar deudas.
          </div>
        </NuxtLink>
      </VCol>
      <VCol cols="12" md="4">
        <NuxtLink :to="localePath('/salud-financiera')" class="cross-link pa-4 h-100">
          <div class="font-weight-bold mb-1">Salud financiera</div>
          <div class="text-body-2 text-medium-emphasis">
            Medí tu situación y armá un presupuesto que aguante.
          </div>
        </NuxtLink>
      </VCol>
    </VRow>

    <VAlert type="info" variant="tonal" class="mt-8" density="comfortable">
      Información con fines educativos, no asesoramiento financiero ni legal. Cada caso concreto
      requiere un abogado. Verificá siempre los datos en la fuente oficial.
    </VAlert>
  </VContainer>
</template>

<script setup lang="ts">
import {
  DEBT_MYTHS,
  NEGOTIATION_STEPS,
  VERDICT_CASES,
  CREDIT_REBUILD_STEPS,
  DEBT_RELIEF_BASELINE,
  PRESCRIPTION_TYPES,
  checkPrescription,
  RELIEF_RUBRIC,
  rankedServices,
  SALARY_DEBT_FACTS,
  SALARY_DEBT_DOCUMENTS,
  SALARY_DEBT_CASE_CHECKLIST,
  SALARY_DEBT_FAQ,
} from '~/utils/debtRelief'
import type { BcuCapRow } from '~/utils/cashAdvance'
import { consumoShortTermCap, usuryPct } from '~/utils/usuryCaps'

const localePath = useLocalePath()

const verdictColor = (tone: 'good' | 'neutral' | 'warn') =>
  tone === 'good' ? 'success' : tone === 'warn' ? 'warning' : 'info'

// --- Prescription tool state ---
const presType = ref(PRESCRIPTION_TYPES[0].id)
const presDate = ref('') // yyyy-mm-dd from <input type="date">
const presResult = computed(() => {
  if (!presDate.value) return null
  const today = new Date().toISOString().slice(0, 10)
  return checkPrescription(presType.value, presDate.value, today)
})
const yearsMonths = (months: number) => {
  const y = Math.floor(months / 12)
  const m = months % 12
  return (
    [y ? `${y} año${y === 1 ? '' : 's'}` : '', m ? `${m} mes${m === 1 ? '' : 'es'}` : '']
      .filter(Boolean)
      .join(' y ') || '0 meses'
  )
}

// --- Ranked services (computed from the rubric) ---
const ranked = rankedServices()
const score = (n: number) => n.toLocaleString('es-UY', { maximumFractionDigits: 1 })
const medal = (rank: number) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '')

// --- What each refinancing product charges (non-blocking, like the cap) ---
const { data: refinancingRates } = useLazyFetch('/api/refinancing-rates')
const refinancing = computed(() =>
  DEBT_RELIEF_BASELINE.refiRates.map(option => ({
    ...option,
    rate: refinancingRates.value?.[option.rateId],
  }))
)

// --- Usury cap (non-blocking) ---
// Do NOT await: awaiting makes this an async component (Suspense) and triggers the
// known first-click hydration bug. useLazyFetch is non-blocking by design.
// The BCU grid, same key as every other page that names a cap (memory: un-solo-tope-de-usura).
// Until 2026-11-22 this read /api/debt-relief, whose cap comes from a monthly web search, and
// printed 125,12 % "vigente" while the BCU's own table said 142,74 % from 1/11.
const { data: bcuGrid } = useLazyFetch<{
  periodo: string
  vigenteDesde: string
  rows: BcuCapRow[]
  live: boolean
}>('/api/bcu-rates', { key: 'bcu-rates', server: true, default: () => null })
const cap = computed(() => consumoShortTermCap(bcuGrid.value))
const capSince = computed(() => {
  const d = new Date(`${cap.value.since.slice(0, 10)}T12:00:00Z`)
  return Number.isNaN(d.getTime())
    ? cap.value.since
    : d.toLocaleDateString('es-UY', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
})

const sources = [
  {
    label: 'BCU — Consulta de deuda (Central de Riesgos)',
    url: 'https://consultadeuda.bcu.gub.uy/consultadeuda/',
  },
  {
    label: 'BCU — Tasas medias / topes de usura (Ley 18.212)',
    url: 'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/Tasas-Medias.aspx',
  },
  {
    label: 'Ley 18.331 (Protección de Datos) art. 22 — IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/18331-2008/22',
  },
  {
    label: 'Equifax Uruguay — informe personal gratis',
    url: 'https://www.equifax.uy/personales/faqs/',
  },
  {
    label: 'Ley 17.829 (retenciones sobre el sueldo) — IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/17829-2004/3',
  },
  {
    label: 'Código General del Proceso art. 381 (bienes inembargables) — IMPO',
    url: 'https://www.impo.com.uy/bases/codigo-general-proceso/15982-1988/381',
  },
  {
    label: 'Ley 19.210 art. 20 (salario acreditado en cuenta, 180 días) — IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/19210-2014/20',
  },
  {
    label: 'Constitución art. 52 (no hay prisión por deudas) — IMPO',
    url: 'https://www.impo.com.uy/bases/constitucion/1967-1967/52',
  },
  {
    label: 'Defensa del Consumidor — préstamos y retención de haberes',
    url: 'https://www.gub.uy/ministerio-economia-finanzas/politicas-y-gestion/preguntas-frecuentes-unidad-defensa-del-consumidor',
  },
  {
    label: 'Poder Judicial — oficinas de Defensoría Pública',
    url: 'https://www.poderjudicial.gub.uy/oficinas',
  },
  {
    label: 'Defensa del Consumidor (MEF) — 0800 7005',
    url: 'https://www.gub.uy/tramites/consulta-reclamo-yo-denuncia-materia-defensa-consumidor',
  },
  {
    label: 'URCDP — denuncias de datos personales',
    url: 'https://www.gub.uy/tramites/denuncias-unidad-reguladora-control-datos-personales-urcdp',
  },
]

const title = 'Saldar deudas: ChauDeudas o MiDeuda'
const description =
  'ChauDeudas y MiDeuda no son estafa: les paga el acreedor y hacen gratis lo que podés hacer solo. Pedí tu Clearing gratis cada 6 meses y negociá la quita.'
const canonicalUrl = 'https://cambio-uruguay.com/saldar-deudas-uruguay'

defineOgImageComponent('Cambio', {
  title: 'Saldar deudas en Uruguay',
  subtitle: 'Negociar, comparar servicios y reconstruir tu historial',
  tag: 'Guía',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  meta: [
    {
      name: 'keywords',
      content:
        'saldar deudas uruguay, embargo sueldo uruguay, retención de haberes, deuda préstamo uruguay, chaudeudas opiniones, mideuda vale la pena, negociar deuda uruguay, quita de deuda, prescripción deuda, clearing',
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              { '@type': 'ListItem', position: 2, name: 'Saldar deudas', item: canonicalUrl },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: [
              ...DEBT_MYTHS.map(m => ({
                '@type': 'Question',
                name: m.myth,
                acceptedAnswer: { '@type': 'Answer', text: m.truth },
              })),
              ...VERDICT_CASES.map(v => ({
                '@type': 'Question',
                name: v.situation,
                acceptedAnswer: { '@type': 'Answer', text: v.advice },
              })),
              {
                '@type': 'Question',
                name: SALARY_DEBT_FAQ.question,
                acceptedAnswer: { '@type': 'Answer', text: SALARY_DEBT_FAQ.answer },
              },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.hero {
  background: linear-gradient(
    135deg,
    rgba(var(--v-theme-primary), 0.16),
    rgba(var(--v-theme-primary), 0.04)
  );
  border: 1px solid rgba(var(--v-border-color), 0.16);
}
.eyebrow {
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--cu-primary-ink);
}

.hero-lead {
  font-size: var(--cu-font-lead);
  opacity: 0.9;
  max-width: 60ch;
}
.debt-reading-measure {
  max-width: 70ch;
  line-height: 1.65;
}
.salary-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-top: 1px solid rgba(var(--v-border-color), 0.18);
  border-bottom: 1px solid rgba(var(--v-border-color), 0.18);
}
.salary-fact {
  min-width: 0;
  padding: 1.25rem 1.5rem 1.25rem 0;
}
.salary-fact:nth-child(even) {
  padding-right: 0;
  padding-left: 1.5rem;
  border-left: 1px solid rgba(var(--v-border-color), 0.18);
}
.salary-fact:nth-child(n + 3) {
  border-top: 1px solid rgba(var(--v-border-color), 0.18);
}
.salary-fact p {
  line-height: 1.6;
}
.salary-fact-sources {
  font-size: 0.8rem;
}
.debt-action-list {
  padding-left: 1.25rem;
}
.debt-action-list li + li {
  margin-top: 0.5rem;
}
.section-heading {
  margin: 2rem 0 1rem;
}
.cross-link {
  display: block;
  border: 1px solid rgba(var(--v-border-color), 0.18);
  border-radius: 12px;
  transition: border-color 0.15s ease;
}
.cross-link:hover {
  border-color: rgb(var(--v-theme-primary));
}
@media (max-width: 599px) {
  .salary-facts {
    grid-template-columns: minmax(0, 1fr);
  }
  .salary-fact,
  .salary-fact:nth-child(even) {
    padding: 1rem 0;
    border-left: 0;
  }
  .salary-fact:nth-child(n + 2) {
    border-top: 1px solid rgba(var(--v-border-color), 0.18);
  }
}
</style>
