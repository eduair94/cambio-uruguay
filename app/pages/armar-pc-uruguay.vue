<!--
THESIS: decís para qué la querés y cuánto tenés, y ves la PC que podés comprar hoy, pieza por pieza,
con el aviso de cada una. Cambiás la que quieras y te avisamos si algo no entra.
OWN-WORLD: tres controles, el total con lo que rinde, y las ocho piezas. Después, cuánto cambia con
otro presupuesto y qué PC armada usada se consigue por la misma plata.
La dirección ES el armado (`utils/pcBuilder.ts`): se comparte, se guarda y «Atrás» deshace.
Los armados los calcula sync_computadoras.ts una vez por hora (docs/app/COMPUTADORAS.md).
-->
<template>
  <VContainer :class="['pcb', { 'pcb--beside': assistantOpen }]">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Computadoras usadas', to: localePath(COMPUTADORAS_PATH) },
        { title: 'Armar una PC', disabled: true },
      ]"
      class="px-0 pb-2"
    />

    <PageHead title="Armar una PC gamer o de trabajo en Uruguay" align="start">
      Decinos para qué la querés y cuánto tenés. Buscamos la combinación que más rinde entre las
      ofertas de hoy de Marketplace, Mercado Libre y tiendas uruguayas, con piezas que entran entre
      sí. Después cambiás lo que quieras.
      <template #share><ShareButtons corner :url="shareUrl" /></template>
    </PageHead>

    <section class="cu-panel pcb-controls" aria-label="Qué PC buscás">
      <div>
        <p :id="`${uid}-uso`" class="pcb-label">¿Para qué la querés?</p>
        <VBtnToggle
          :model-value="query.uso"
          mandatory
          color="primary"
          class="cu-btn-grid"
          :aria-labelledby="`${uid}-uso`"
          @update:model-value="uso => auto({ uso })"
        >
          <VBtn v-for="uso in PC_USES" :key="uso" :value="uso" :data-testid="`pc-uso-${uso}`">
            {{ PC_USE_LABEL[uso] }}
          </VBtn>
        </VBtnToggle>
        <p class="pcb-hint">{{ PC_USE_NOTE[query.uso] }}</p>
      </div>
      <div>
        <p :id="`${uid}-modo`" class="pcb-label">¿Piezas usadas también?</p>
        <VBtnToggle
          :model-value="query.modo"
          mandatory
          color="primary"
          class="cu-btn-grid"
          :aria-labelledby="`${uid}-modo`"
          @update:model-value="modo => auto({ modo })"
        >
          <VBtn v-for="modo in PC_MODES" :key="modo" :value="modo" :data-testid="`pc-modo-${modo}`">
            {{ PC_MODE_LABEL[modo] }}
          </VBtn>
        </VBtnToggle>
      </div>
      <div class="pcb-budget">
        <label :for="`${uid}-plata`" class="pcb-label">¿Cuánto tenés?</label>
        <VSlider
          :id="`${uid}-plata`"
          v-model="step"
          name="Presupuesto"
          :min="0"
          :max="PC_BUDGETS.length - 1"
          :step="1"
          color="primary"
          hide-details
          data-testid="pc-presupuesto"
          :aria-valuetext="computerUsd(PC_BUDGETS[step]!)"
          @end="setBudget"
          @keyup="setBudget"
        >
          <template #append>
            <output class="pcb-money">{{ computerUsd(PC_BUDGETS[step]!) }}</output>
          </template>
        </VSlider>
      </div>
    </section>

    <VAlert v-if="payload.status === 'preparing'" type="info" variant="tonal" class="my-6">
      Estamos juntando las ofertas de hoy. Mientras tanto, podés ver
      <NuxtLink :to="localePath(COMPUTER_COMPONENTS_PATH)">cuánto sale cada componente</NuxtLink>.
    </VAlert>
    <LoadError v-else-if="payload.status === 'unavailable'" class="my-6" @retry="refresh()" />

    <VAlert v-else-if="!slots" type="info" variant="tonal" class="my-6" data-testid="pc-no-alcanza">
      <p class="mb-3">
        Con {{ computerUsd(query.presupuesto) }} no se arma una PC completa
        {{ query.modo === 'nuevo' ? 'con todo nuevo' : 'con lo que se vende hoy'
        }}{{ query.tengo.length ? ' alrededor de lo que ya tenés' : '' }}.
      </p>
      <VBtn
        v-if="payload.minBudget && payload.minBudget > query.presupuesto"
        variant="flat"
        color="primary"
        @click="auto({ presupuesto: payload.minBudget })"
      >
        Ver desde {{ computerUsd(payload.minBudget) }}
      </VBtn>
      <VBtn v-else-if="query.tengo.length" variant="tonal" @click="go({ ...query, tengo: [] })">
        Empezar sin piezas propias
      </VBtn>
    </VAlert>

    <template v-else>
      <DirectoryResultsLoading :busy="pending" label="Buscando piezas…" :return-anchor="false">
        <section class="pcb-result" aria-labelledby="armado">
          <h2 id="armado" class="cu-section-title mt-0 mb-3">
            {{ custom ? 'Tu armado' : `La PC para ${PC_USE_LABEL[query.uso].toLowerCase()}` }}
          </h2>
          <StatRow :stats="stats" data-testid="pc-total" />

          <div v-if="notices.length || missing.length || payload.gone" class="pcb-notices">
            <VAlert v-if="payload.gone" type="info" variant="tonal" density="comfortable">
              {{
                payload.gone === 1
                  ? 'Una de las piezas de este armado ya no está publicada: elegí otra.'
                  : `${payload.gone} piezas de este armado ya no están publicadas: elegí otras.`
              }}
            </VAlert>
            <VAlert
              v-for="issue in notices"
              :key="issue.id"
              :type="issue.level"
              variant="tonal"
              density="comfortable"
              :data-testid="`pc-issue-${issue.id}`"
            >
              <p class="mb-2">{{ issue.text }}</p>
              <VBtn size="small" variant="outlined" @click="openPicker(issue.fix)">
                {{ t('pcParts.change') }}: {{ t(`pcParts.${issue.fix}`) }}
              </VBtn>
            </VAlert>
          </div>
          <p v-else class="pcb-ok">
            <VIcon icon="mdi-check-circle-outline" size="20" color="success" aria-hidden="true" />
            Las piezas entran entre sí y la fuente alcanza.
          </p>

          <p v-if="plan && !totals.plan" class="mt-4 mb-0" data-testid="pc-import-hint">
            Trayendo parte de EE.UU. bajás {{ computerUsd(plan.savingUsd) }}.
            <a class="cu-link" href="#traer">Ver qué piezas y la cuenta</a>
          </p>
          <p class="cu-measure text-body-2 text-medium-emphasis mt-4 mb-4">
            ¿Ya tenés alguna pieza? Tocá «Cambiar», buscá tu modelo y marcá «Ya la tengo»: no suma
            al total. <span v-if="!custom">El resto se rearma con toda la plata.</span>
          </p>
          <div class="pcb-bench">
            <PcTower
              ref="tower"
              v-model:current="marked"
              class="pcb-tower"
              :slots="slots"
              :missing="missing"
              @change="openPicker"
            />
            <div class="pcb-slots">
              <PcSlotCard
                v-for="role in PC_ROLES"
                :key="role"
                :role="role"
                :piece="slots[role] ?? null"
                :missing="missing.includes(role)"
                :removable="removable(role)"
                @change="openPicker(role)"
                @own="act('tengo', role, pcOwn(query, slots!, role, slots![role]!.offer.slug))"
                @unown="act('no_tengo', role, pcUnown(query, slots!, role))"
                @drop="act('sacar', role, pcDrop(query, slots!, role))"
                @visit="track('pc_builder_offer', { content_path: PC_BUILDER_PATH, piece: role })"
              />
            </div>
          </div>

          <div class="cu-actions mt-4">
            <VBtn v-if="custom || query.tengo.length" variant="tonal" @click="reset">
              Volver al armado sugerido
            </VBtn>
            <ShareButtons :url="shareUrl" variant="tonal" color="primary" placement="builder" />
          </div>
        </section>
      </DirectoryResultsLoading>

      <PageSection
        v-if="importable"
        id="traer"
        class="cu-gap-above"
        title="Traer piezas de EE.UU. para gastar menos"
        :intro="importIntro"
      >
        <PcImportPanel
          :query="query"
          :slots="slots"
          :rules="regime"
          :brought="totals.plan"
          :too-big="totals.tooBig"
          @change="importChange"
        />
      </PageSection>

      <PageSection
        v-if="payload.curve.length > 1"
        id="presupuestos"
        class="cu-gap-above"
        title="Cuánto cambia con otro presupuesto"
        :intro="`${PC_USE_LABEL[query.uso]}, ${PC_MODE_LABEL[query.modo].toLowerCase()}. Tocá un presupuesto para verlo.`"
      >
        <FactTable
          :headers="CURVE_HEADERS"
          :items="payload.curve"
          caption="Rendimiento por presupuesto"
        >
          <template #item.budgetUsd="{ item }">
            <NuxtLink class="cu-link cu-target" :to="budgetLink(item.budgetUsd)">
              {{ computerUsd(item.budgetUsd) }}
            </NuxtLink>
          </template>
          <template #item.totalUsd="{ item }">{{ computerUsd(item.totalUsd) }}</template>
          <template #item.score="{ item }"><PcBar :value="item.score" :max="100" /></template>
        </FactTable>
        <p v-if="payload.other" class="cu-measure">
          {{ otherText }}
          <NuxtLink class="cu-link" :to="modeLink"> Ver ese armado </NuxtLink>
        </p>
      </PageSection>

      <PageSection
        v-if="payload.armed.length"
        id="armadas"
        title="Por la misma plata, ya armadas y usadas"
        intro="Las PC de escritorio usadas que más rinden sin pasarse de este total, sin fallas declaradas en el aviso."
      >
        <RowList>
          <RowItem
            v-for="pc in payload.armed"
            :key="pc.slug"
            :to="localePath(computerAvisoPath(pc.slug))"
          >
            {{ pc.title }}
            <template #subtitle>
              {{ computerMoney(pc.price, pc.currency) }} · rendimiento {{ pc.score }} de 100 ·
              {{ pc.specs.join(' · ') }}
            </template>
          </RowItem>
        </RowList>
        <p>
          {{ armedText }}
          <NuxtLink class="cu-link" :to="localePath(PC_ANALYSIS_PATH)">
            Mirá la comparación entera
          </NuxtLink>
        </p>
      </PageSection>

      <PcOfferPicker
        v-model:open="pickerOpen"
        :role="pickerRole"
        :current="slots[pickerRole]?.offer ?? null"
        :around="aroundPicker"
        @choose="offer => act('cambiar', offer.role, pcChoose(query, slots!, offer))"
        @own="slug => act('tengo', pickerRole, pcOwn(query, slots!, pickerRole, slug))"
      />
    </template>

    <PageSection id="antes-de-pagar" class="cu-gap-above" title="Antes de pagar">
      <StepList>
        <StepListItem :n="1" title="Confirmá stock y precio">
          Leemos los avisos varias veces por día y las tiendas una vez. En el medio, un aviso se
          puede vender.
        </StepListItem>
        <StepListItem :n="2" title="Lo usado, vélo andando">
          En una placa de video pedí diez minutos de un juego o una prueba de esfuerzo; en un disco,
          una captura con el porcentaje de vida.
        </StepListItem>
        <StepListItem :n="3" title="Medí el gabinete">
          Casi ningún aviso dice el largo de la placa ni el alto del cooler, así que eso no lo
          podemos comprobar: compará las medidas con las del gabinete antes de comprar.
        </StepListItem>
        <StepListItem :n="4" title="Sumá lo que falta">
          El total es sólo de la torre. Aparte van monitor, teclado, mouse, la licencia de Windows y
          la mano de obra si no la armás vos.
        </StepListItem>
      </StepList>
    </PageSection>

    <FaqSection :items="FAQ" heading="Preguntas frecuentes" :expanded="true" :ad="false" />
    <PageNextSteps :links="NEXT" class="cu-gap-above" />

    <AssistantBubble
      v-if="payload.status === 'ok' || assistantOpen"
      v-model:open="assistantOpen"
      :workspace="workspace"
      label="Armala con la IA"
      title="Armar la PC con la IA"
    >
      <p v-if="slots" class="pcb-live" aria-live="polite" data-testid="pc-live">
        <strong>{{ computerUsd(totals.usd) }}</strong>
        <span>{{ score ? `Rendimiento ${score} de 100` : 'Falta una pieza' }}</span>
        <span v-if="marked && slots[marked]">{{ slots[marked]!.offer.label }}</span>
      </p>
    </AssistantBubble>
  </VContainer>
</template>

<script setup lang="ts">
import { VSlider } from 'vuetify/components'
import {
  COMPUTADORAS_PATH,
  COMPUTER_COMPONENTS_PATH,
  computerAvisoPath,
  computerMoney,
  computerUsd,
} from '~/utils/computadoras'
import type { FaqItem } from '~/utils/faqAnswers'
import { isSellerRegistryEnforced } from '~/utils/importRules'
import { pcAssistantWorkspace } from '~/utils/pcAssistant'
import { pcFullTotals, pcImportPlan } from '~/utils/pcImport'
import type { PcOffersResponse } from '~/utils/pcOffers'
import { regimeRulesFromPayload } from '~/utils/regimeOverlay'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import {
  PC_ANALYSIS_PATH,
  PC_BUDGETS,
  PC_BUILDER_PATH,
  PC_MODES,
  PC_MODE_LABEL,
  PC_PARTS_PATH,
  PC_ROLES,
  PC_USES,
  PC_USE_LABEL,
  PC_USE_NOTE,
  pcBuilderParams,
  pcBuilderQuery,
  pcChoose,
  pcDrop,
  pcEmptyBuilder,
  pcIssues,
  pcMissing,
  pcOwn,
  pcPartsOf,
  pcRestart,
  pcScore,
  pcUnown,
  type PcBuilderQuery,
  type PcBuilderResponse,
  type PcRole,
} from '~/utils/pcBuilder'

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const { t } = useI18n()
const track = useTrack()
const uid = useId()

const query = computed(() => pcBuilderQuery(route.query as Record<string, unknown>))
const buildFor = (wanted: PcBuilderQuery) =>
  $fetch<PcBuilderResponse>('/api/computadoras/armar', { query: pcBuilderParams(wanted) })
const { data, pending, refresh } = await useAsyncData('armar-pc', () => buildFor(query.value), {
  watch: [query],
})
const payload = computed(() => data.value ?? pcEmptyBuilder('unavailable'))
const slots = computed(() => payload.value.slots)
const custom = computed(() => query.value.piezas.length > 0)

const parts = computed(() => pcPartsOf(slots.value ?? {}))
const missing = computed(() => pcMissing(parts.value))
/** Primero lo que impide que la PC ande. */
const notices = computed(() =>
  pcIssues(parts.value).sort(
    (a, b) => Number(a.level === 'warning') - Number(b.level === 'warning')
  )
)
// Las cifras del régimen, al día con la norma sin volver a desplegar.
const { data: aduana } = await useFetch('/api/aduana', { key: 'aduana-overlay' })
const regime = computed(() => regimeRulesFromPayload(aduana.value).rules)
/** Desde que rige el registro, la exención depende también de quién vende. */
const importIntro = computed(() => {
  const cap = regime.value.usaIvaExemptionUsd
  return isSellerRegistryEnforced(new Date(), regime.value)
    ? `Con franquicia, una compra de hasta US$ ${cap} a un vendedor registrado en la Aduana uruguaya entra sin impuestos. Las demás pagan el IVA, y a veces igual conviene. Los precios son de Amazon, eBay y otras tiendas de usados.`
    : `Con franquicia, una compra de hasta US$ ${cap} entra sin impuestos. Por encima se paga el IVA, y a veces igual conviene. Los precios son de Amazon, eBay y otras tiendas de usados.`
})
const importRules = computed(() => ({ rules: regime.value, used: query.value }))
const totals = computed(() => pcFullTotals(slots.value ?? {}, importRules.value))
/** Aunque sólo haya usadas y estén apagadas: el panel es donde se prenden. */
const importable = computed(() => Object.values(slots.value ?? {}).some(slot => slot.usOptions))
const plan = computed(() => pcImportPlan(slots.value ?? {}, importRules.value))
const score = computed(() => (missing.value.length ? null : pcScore(parts.value)))

const stats = computed(() => {
  const left = query.value.presupuesto - totals.value.usd
  return [
    {
      label: 'Total',
      value: computerUsd(totals.value.usd),
      note: `≈ ${computerMoney(totals.value.uyu, 'UYU')}, ${totals.value.toBuy} piezas`,
    },
    {
      label: 'Rendimiento',
      value: score.value ? `${score.value} de 100` : '—',
      note: score.value
        ? 'Índice propio para comparar entre sí'
        : 'Falta una pieza para calcularlo',
    },
    {
      label: left >= 0 ? 'Te quedan' : 'Te faltan',
      value: computerUsd(Math.abs(left)),
      note: `de un presupuesto de ${computerUsd(query.value.presupuesto)}`,
    },
  ]
})

// ── Los pasos: todos escriben la dirección ─────────────────────────────────
const go = (next: PcBuilderQuery) => router.push({ query: pcBuilderParams(next) })
/** Otro uso, otra plata u otro modo: se vuelve a buscar todo, menos lo que el lector ya tiene. */
function auto(change: Partial<PcBuilderQuery>) {
  track('pc_builder_change', { content_path: PC_BUILDER_PATH, action: Object.keys(change)[0] })
  void go(pcRestart(query.value, change))
}
function act(action: string, piece: PcRole, next: PcBuilderQuery) {
  track('pc_builder_change', { content_path: PC_BUILDER_PATH, action, piece })
  void go(next)
}
const reset = () => go(pcRestart(query.value, { tengo: [] }))
function importChange(action: string, next: PcBuilderQuery) {
  track('pc_builder_change', { content_path: PC_BUILDER_PATH, action })
  void go(next)
}
/** La pieza marcada en la torre. */
const marked = ref<PcRole | null>(null)
const tower = ref<{ reveal: () => void } | null>(null)

// ── El asistente: elige piezas con los mismos pasos, escribiendo la dirección ──
const assistantOpen = ref(false)
const workspace = pcAssistantWorkspace({
  query: () => query.value,
  answer: () => payload.value,
  rules: () => regime.value,
  build: buildFor,
  offers: params => $fetch<PcOffersResponse>('/api/computadoras/ofertas', { query: params }),
  show: async (next, changed) => {
    track('pc_builder_change', { content_path: PC_BUILDER_PATH, action: 'ia' })
    await go(next)
    marked.value = changed
    // Con las piezas nuevas ya puestas: hasta entonces cambia el alto de lo que hay arriba de la
    // torre, y el movimiento termina en otro lado.
    await nextTick()
    if (pending.value) await refresh({ dedupe: 'defer' })
    await nextTick()
    tower.value?.reveal()
  },
})
watch(assistantOpen, open => {
  if (open) track('pc_builder_change', { content_path: PC_BUILDER_PATH, action: 'ia_abrir' })
})

const stepOf = (budget: number) => Math.max(0, PC_BUDGETS.indexOf(budget))
const step = ref(stepOf(query.value.presupuesto))
watch(
  () => query.value.presupuesto,
  budget => (step.value = stepOf(budget))
)
function setBudget() {
  const presupuesto = PC_BUDGETS[step.value]!
  if (presupuesto !== query.value.presupuesto) auto({ presupuesto })
}

const removable = (role: PcRole) => {
  const piece = slots.value?.[role]
  if (!piece || piece.owned || (role !== 'gpu' && role !== 'cooler')) return false
  const { [role]: _out, ...rest } = parts.value
  return !pcMissing(rest).includes(role)
}

const pickerOpen = ref(false)
const pickerRole = ref<PcRole>('gpu')
function openPicker(role: PcRole) {
  pickerRole.value = role
  pickerOpen.value = true
}
const aroundPicker = computed(() =>
  Object.entries(parts.value)
    .filter(([role]) => role !== pickerRole.value)
    .map(([, offer]) => offer.id)
)

// ── Comparaciones ──────────────────────────────────────────────────────────
const CURVE_HEADERS = [
  { key: 'budgetUsd', title: 'Presupuesto' },
  { key: 'totalUsd', title: 'Se gasta', align: 'end' as const },
  { key: 'score', title: 'Rendimiento' },
]
const linkWith = (change: Partial<PcBuilderQuery>) => ({
  path: localePath(PC_BUILDER_PATH),
  query: pcBuilderParams(pcRestart(query.value, change)),
})
const budgetLink = (presupuesto: number) => linkWith({ presupuesto })
const modeLink = computed(() => linkWith({ modo: payload.value.other?.mode ?? query.value.modo }))
const otherText = computed(() => {
  const { other } = payload.value
  if (!other) return ''
  const what = other.mode === 'nuevo' ? 'Con todo nuevo' : 'Sumando piezas usadas'
  return `${what}, con el mismo presupuesto se llega a ${other.score} puntos por ${computerUsd(other.totalUsd)}.`
})
const armedText = computed(() => {
  const best = payload.value.armed[0]
  if (!best || !score.value) return ''
  return best.score > score.value
    ? 'La primera rinde más que este armado: conviene mirarla antes de comprar pieza por pieza.'
    : 'Ninguna rinde más que este armado, aunque ya la podés ver andando y te ahorrás el trabajo.'
})

const FAQ: FaqItem[] = [
  {
    id: 'como-elige',
    question: '¿Cómo se eligen las piezas?',
    answer:
      'Probamos las combinaciones de las ofertas publicadas y nos quedamos con la que más rinde para ese uso sin pasarse del presupuesto. Sólo entran avisos con un precio creíble para su pieza, y sólo si el procesador, la mother, la memoria y la fuente entran entre sí.',
  },
  {
    id: 'compatibilidad',
    question: '¿Puedo confiar en la compatibilidad?',
    answer:
      'Comprobamos el zócalo y el chipset, el tipo de memoria, los watts que pide la placa de video y si el procesador trae cooler o da imagen solo. No comprobamos las medidas del gabinete ni la cantidad de ranuras de la mother, porque los avisos no las dicen.',
  },
  {
    id: 'indice',
    question: '¿Qué quiere decir «59 de 100»?',
    answer:
      'Es un índice propio que ordena procesadores y placas por generación y gama, y suma algo por la memoria y el disco. Sirve para comparar dos armados entre sí; no dice cuántos cuadros por segundo vas a tener en un juego.',
  },
  {
    id: 'usado',
    question: '¿Qué piezas conviene comprar usadas?',
    answer:
      'En la placa de video y la memoria es donde más se ahorra. La fuente y el disco conviene comprarlos nuevos: una fuente mala puede romper lo demás y un disco usado ya tiene parte de su vida gastada.',
    link: { label: 'Ver cuánto se ahorra en cada pieza', to: PC_ANALYSIS_PATH },
  },
]
const NEXT = [
  {
    label: 'Todas las piezas publicadas hoy',
    to: PC_PARTS_PATH,
    note: 'Nuevas y usadas, con filtros por zócalo, memoria y precio.',
  },
  {
    label: '¿Conviene armarla o comprarla armada?',
    to: PC_ANALYSIS_PATH,
    note: 'Qué placa y qué procesador rinden más por dólar, y dónde se ahorra con lo usado.',
  },
  {
    label: 'Computadoras usadas',
    to: COMPUTADORAS_PATH,
    note: 'Ya armadas, con el valor de sus piezas al lado del precio.',
  },
]

// ── SEO: sólo el armado de entrada se indexa ───────────────────────────────
usePageSeo(() => ({
  path: PC_BUILDER_PATH,
  title: 'Armar una PC gamer en Uruguay por presupuesto',
  description:
    'Poné tu presupuesto y para qué la querés: te armamos la PC con ofertas de hoy de tiendas, Mercado Libre y Marketplace, con piezas compatibles.',
  crumb: 'Armar una PC',
  parents: [{ label: 'Computadoras usadas', path: COMPUTADORAS_PATH }],
  type: 'website',
  card: { subtitle: 'Piezas compatibles, con el aviso de cada una', tag: 'ARMADOR' },
  robots:
    payload.value.status !== 'ok' || Object.keys(pcBuilderParams(query.value)).length
      ? 'noindex, follow'
      : ROBOTS_INDEXABLE,
}))
const shareUrl = computed(() => {
  const search = new URLSearchParams(pcBuilderParams(query.value)).toString()
  return `https://cambio-uruguay.com${PC_BUILDER_PATH}${search ? `?${search}` : ''}`
})
</script>

<style scoped>
.pcb-controls {
  display: grid;
  gap: var(--cu-space-5);
  padding: var(--cu-space-4);
}
.pcb-label {
  display: block;
  margin: 0 0 var(--cu-space-2);
  font-weight: 600;
}
.pcb-hint {
  margin: var(--cu-space-2) 0 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
}
.pcb-money {
  min-width: 9ch;
  font-size: var(--cu-font-title);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: end;
}
.pcb-result {
  margin-top: var(--cu-block-gap);
}
.pcb-notices {
  display: grid;
  gap: var(--cu-space-3);
  margin-top: var(--cu-space-4);
}
.pcb-ok {
  display: flex;
  gap: var(--cu-space-2);
  align-items: center;
  margin: var(--cu-space-4) 0 0;
}
/* La torre al lado de sus tarjetas, y a la vista mientras se recorren. */
.pcb-bench {
  display: grid;
  gap: var(--cu-space-4);
}
.pcb-slots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: var(--cu-space-4);
}
.pcb-live {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--cu-space-3);
  margin: 0;
  font-size: var(--cu-font-list);
  font-variant-numeric: tabular-nums;
}
@media (min-width: 960px) {
  .pcb-controls {
    padding: var(--cu-space-5);
  }
  .pcb-bench {
    grid-template-columns: minmax(340px, 5fr) minmax(0, 7fr);
    align-items: start;
  }
  .pcb-tower {
    position: sticky;
    top: calc(var(--cu-header-offset) + var(--cu-space-3));
    transition: top var(--cu-header-motion);
  }
}
/* Con el asistente abierto, la página le deja su lugar: la torre y las piezas quedan a la vista. En
   el teléfono la torre entra entera en la franja que deja libre el panel (36dvh), también con la
   barra del sitio a la vista. */
@media (max-width: 959.98px) {
  .pcb--beside {
    --pc-tower-height: calc(36dvh - 84px);
  }
}
@media (min-width: 1280px) {
  .pcb--beside {
    /* Los 432 del panel, menos lo que ya queda libre al costado de la columna. */
    --pcb-aside: max(0px, 432px - (100vw - 1280px) / 2);
    width: calc(100% - var(--pcb-aside));
    margin-inline-end: var(--pcb-aside);
  }
  /* La columna de anuncios (300, su hueco y el margen) ya es casi todo ese lugar. */
  .container_custom--rail > .pcb--beside {
    --pcb-aside: max(0px, 80px - (100vw - 1280px) / 2);
  }
}
</style>
