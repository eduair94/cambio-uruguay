<template>
  <section ref="root" class="ine-demo" aria-labelledby="ine-demo-title">
    <div class="ine-demo__head">
      <h2 id="ine-demo-title" class="cu-section-title ine-h2">
        Probalo: las cinco llamadas, en vivo
      </h2>
      <p class="ine-demo__intro">
        Esto no es una simulación: cada paso le pregunta al servidor MCP real, que baja la planilla
        oficial del INE en el momento. Es exactamente lo que hace un asistente de IA, a la vista.
      </p>
    </div>

    <div class="ine-demo__ask" role="group" aria-label="Preguntas de ejemplo">
      <VBtn
        v-for="ex in INE_EXAMPLES"
        :key="ex.id"
        :variant="example?.id === ex.id ? 'flat' : 'tonal'"
        :color="example?.id === ex.id ? 'primary' : undefined"
        size="small"
        rounded="pill"
        :disabled="busy"
        :aria-pressed="example?.id === ex.id"
        @click="runExample(ex)"
      >
        {{ ex.label }}
      </VBtn>
    </div>
    <p v-if="example" class="ine-demo__question">«{{ example.question }}»</p>

    <div class="ine-demo__desk">
      <ol class="ine-demo__steps cu-list-reset">
        <li
          v-for="(step, i) in INE_STEPS"
          :key="step.tool"
          class="ine-step"
          :class="`ine-step--${status[i]}`"
          :aria-current="status[i] === 'active' ? 'step' : undefined"
        >
          <span class="ine-step__mark" aria-hidden="true">
            <VIcon v-if="status[i] === 'done'" icon="mdi-check" size="16" />
            <VProgressCircular
              v-else-if="status[i] === 'active'"
              indeterminate
              size="14"
              width="2"
            />
            <template v-else>{{ i + 1 }}</template>
          </span>
          <div class="ine-step__body">
            <div class="ine-step__title">
              {{ step.title }} <code class="ine-step__tool">{{ step.tool }}</code>
            </div>

            <!-- Step 1: operations -->
            <div v-if="i === 0 && operations.length" class="ine-step__choices">
              <VSelect
                v-model="operationId"
                :items="operations"
                item-title="Nombre"
                item-value="Id"
                density="compact"
                variant="outlined"
                hide-details
                label="Operación"
                :disabled="busy"
                @update:model-value="onOperation"
              />
            </div>

            <!-- Step 2: tables -->
            <div v-else-if="i === 1 && tables.length" class="ine-step__choices">
              <VSelect
                v-model="tableId"
                :items="tables"
                :item-title="tableTitle"
                item-value="Id"
                density="compact"
                variant="outlined"
                hide-details
                label="Tabla"
                :disabled="busy"
                @update:model-value="onTable"
              />
            </div>

            <!-- Step 3: variables -->
            <p v-else-if="i === 2 && groups.length" class="ine-step__note">
              {{ groups.map(g => `${g.Nombre} (${g.Valores})`).join(' · ') }}
              <template v-if="tablePeriod"> — {{ tablePeriod }}</template>
            </p>

            <!-- Step 4: one value per variable -->
            <div
              v-else-if="i === 3 && groups.length && Object.keys(valuesByGroup).length"
              class="ine-step__choices ine-step__choices--grid"
            >
              <VSelect
                v-for="g in groups"
                :key="g.Id"
                v-model="chosen[g.Id]"
                :items="valuesByGroup[g.Id] ?? []"
                item-title="Nombre"
                item-value="Id"
                density="compact"
                variant="outlined"
                hide-details
                :label="g.Nombre"
                :disabled="busy"
                @update:model-value="fetchData"
              />
            </div>

            <!-- Step 5: period -->
            <div
              v-else-if="i === 4 && Object.keys(chosen).length"
              class="ine-step__choices ine-step__period"
            >
              <span class="ine-step__note">Últimos</span>
              <VBtnToggle
                v-model="nult"
                density="compact"
                variant="outlined"
                mandatory
                divided
                :disabled="busy"
                @update:model-value="fetchData"
              >
                <VBtn v-for="n in [1, 12, 24, 60]" :key="n" :value="n" size="small">{{ n }}</VBtn>
              </VBtnToggle>
              <span class="ine-step__note">períodos</span>
            </div>

            <p v-else class="ine-step__note">{{ step.what }}</p>
          </div>
        </li>
      </ol>

      <aside class="ine-demo__log" aria-label="Registro de llamadas al servidor MCP">
        <div class="ine-log__head">
          <span>Registro de llamadas</span>
          <VBtn
            size="x-small"
            variant="text"
            prepend-icon="mdi-debug-step-over"
            :disabled="busy || !tableId"
            @click="skipSteps"
          >
            Saltear pasos
          </VBtn>
        </div>
        <ol ref="logList" class="ine-log" aria-live="polite">
          <li v-if="!log.length" class="ine-log__empty">
            Elegí una pregunta para ver las llamadas.
          </li>
          <li
            v-for="(entry, k) in log"
            :key="k"
            class="ine-log__entry"
            :class="`ine-log__entry--${entry.kind}`"
          >
            <span class="ine-log__call"
              >→ {{ entry.tool }}<span class="ine-log__args">{{ entry.args }}</span></span
            >
            <span class="ine-log__reply">← {{ entry.reply }}</span>
          </li>
        </ol>
      </aside>
    </div>

    <div v-if="error" class="ine-demo__error" role="alert">
      <VIcon icon="mdi-alert-circle-outline" size="18" />
      <span>{{ error }}</span>
    </div>

    <div v-if="result" class="ine-result">
      <div class="ine-result__figure">
        <span class="ine-result__label">{{ result.series }}</span>
        <strong class="ine-result__value">{{
          formatValue(result.latest.valor, result.unit, result.digits)
        }}</strong>
        <span class="ine-result__period">{{ result.latest.label }}</span>
        <a class="ine-result__source" :href="result.source.url" target="_blank" rel="noopener">
          <VIcon icon="mdi-file-excel-outline" size="16" />
          {{ result.source.archivo }} · INE
        </a>
        <a class="ine-result__source" :href="result.source.pagina" target="_blank" rel="noopener">
          <VIcon icon="mdi-open-in-new" size="16" />
          {{ result.source.operacion }}
        </a>
      </div>
      <div v-if="result.points.length > 1" class="ine-result__chart">
        <IneLineChart
          :title="result.series"
          :points="result.points"
          :format="(v: number) => formatValue(v, result!.unit, result!.digits)"
        />
        <CollapsibleSection
          class="ine-result__table"
          :title="`Ver los ${result.points.length} datos`"
        >
          <div class="ine-result__table-wrap">
            <VTable density="compact">
              <thead>
                <tr>
                  <th scope="col">Período</th>
                  <th scope="col">Valor</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in [...result.points].reverse()" :key="p.label">
                  <td>{{ p.label }}</td>
                  <td>{{ formatValue(p.valor, result.unit, result.digits) }}</td>
                </tr>
              </tbody>
            </VTable>
          </div>
        </CollapsibleSection>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { scrollMotion } from '~/utils/motionPresets'
import { createMcpClient, type McpClient } from '~/utils/geminiChat'
import {
  INE_EXAMPLES,
  INE_MCP_ENDPOINT,
  INE_STEPS,
  formatValue,
  periodLabel,
  pickByWords,
  unitOf,
  windowUntil,
  type IneExample,
} from '~/utils/ineMcp'

interface Op {
  Id: string
  Codigo: string
  Nombre: string
}
interface Table {
  Id: string
  Nombre: string
  Archivo: string
  Desde?: string
  Hasta?: string
  Periodicidad?: string
}
interface Group {
  Id: number
  Nombre: string
  Valores: number
}
interface Val {
  Id: number
  FK_Variable: number
  Nombre: string
}
type Status = 'idle' | 'active' | 'done'
interface LogEntry {
  tool: string
  args: string
  reply: string
  kind: 'ok' | 'blocked' | 'error'
}

const root = ref<HTMLElement | null>(null)
const logList = ref<HTMLElement | null>(null)
const busy = ref(false)
const error = ref('')
const example = ref<IneExample | null>(null)
const status = ref<Status[]>(['idle', 'idle', 'idle', 'idle', 'idle'])
const log = ref<LogEntry[]>([])

const operations = ref<Op[]>([])
const operationId = ref<string | null>(null)
const tables = ref<Table[]>([])
const tableId = ref<string | null>(null)
const groups = ref<Group[]>([])
const tablePeriod = ref('')
const valuesByGroup = ref<Record<number, Val[]>>({})
const chosen = ref<Record<number, number>>({})
const nult = ref(24)
const result = ref<{
  series: string
  unit: string
  digits?: number
  latest: { label: string; valor: number }
  points: { label: string; valor: number }[]
  source: { url: string; pagina: string; archivo: string; operacion: string }
} | null>(null)

let client: McpClient | null = null
let ready: Promise<unknown> | null = null

function mcp(): McpClient {
  if (!client) {
    client = createMcpClient((input, init) => fetch(input, init), INE_MCP_ENDPOINT)
    ready = client.initialize()
  }
  return client
}

function short(args: Record<string, unknown>): string {
  const s = JSON.stringify(args)
  return s.length > 140 ? `${s.slice(0, 137)}…` : s
}

async function call(
  tool: string,
  args: Record<string, unknown>,
  summarize: (r: any) => string,
  c = mcp()
) {
  await ready
  const res = await c.callTool(tool, args)
  const data = res.data ?? JSON.parse(res.text)
  const first = (data.results?.[0] ?? {}) as { error?: string }
  const blocked = typeof first.error === 'string' && first.error.startsWith('BLOCKED')
  log.value.push({
    tool,
    args: ` ${short(args)}`,
    reply: first.error ? first.error.slice(0, 220) : summarize(data),
    kind: blocked ? 'blocked' : first.error ? 'error' : 'ok',
  })
  await nextTick()
  logList.value?.scrollTo({ top: logList.value.scrollHeight, behavior: scrollMotion() })
  if (first.error && !blocked) throw new Error(first.error)
  return data
}

function setStatus(upTo: number, active: number | null) {
  status.value = status.value.map((_, i) => (i < upTo ? 'done' : i === active ? 'active' : 'idle'))
}

function tableTitle(t: Table): string {
  return t.Nombre.length > 90 ? `${t.Nombre.slice(0, 88)}…` : t.Nombre
}

const countLabel = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

async function guard(fn: () => Promise<void>) {
  busy.value = true
  error.value = ''
  try {
    await fn()
  } catch (err) {
    error.value =
      err instanceof TypeError
        ? 'No se pudo conectar con el servidor MCP. Probá de nuevo en un momento.'
        : `El servidor respondió: ${err instanceof Error ? err.message : String(err)}`
    status.value = status.value.map(s => (s === 'active' ? 'idle' : s))
  } finally {
    busy.value = false
  }
}

async function runExample(ex: IneExample) {
  example.value = ex
  nult.value = ex.nult
  result.value = null
  await guard(async () => {
    setStatus(0, 0)
    const r1 = await call('ine_select_operation', { queries: ex.search }, d =>
      countLabel(d.operations.length, 'operación', 'operaciones')
    )
    operations.value = r1.operations
    const op = r1.operations.find((o: Op) => o.Codigo === ex.operation) ?? r1.operations[0]
    if (!op) throw new Error('el catálogo no devolvió operaciones')
    operationId.value = op.Id
    await loadTables(ex)
  })
}

async function onOperation() {
  await guard(() => loadTables(null))
}

async function loadTables(ex: IneExample | null) {
  setStatus(1, 1)
  const r2 = await call(
    'ine_select_multiple_tables',
    { requests: [{ operation_id: operationId.value }] },
    d => countLabel(d.results[0].tables.length, 'tabla disponible', 'tablas disponibles')
  )
  tables.value = r2.results[0].tables
  const t = pickByWords(tables.value, ex?.table ?? [], tt => `${tt.Nombre} ${tt.Archivo}`)
  if (!t) throw new Error('la operación no tiene tablas legibles')
  tableId.value = t.Id
  await loadVariables(ex)
}

async function onTable() {
  await guard(() => loadVariables(null))
}

async function loadVariables(ex: IneExample | null) {
  setStatus(2, 2)
  const r3 = await call('ine_select_multiple_table_groups', { table_ids: [tableId.value] }, d => {
    const g = d.results[0].groups as Group[]
    return `${g.length} variables: ${g.map(x => x.Nombre).join(', ')}`
  })
  groups.value = r3.results[0].groups
  const per = r3.results[0].periodo
  tablePeriod.value = per?.desde ? `${periodLabel(per.desde)} a ${periodLabel(per.hasta)}` : ''
  setStatus(3, 3)
  const r4 = await call(
    'ine_select_multiple_values',
    { requests: groups.value.map(g => ({ table_id: tableId.value, group_id: String(g.Id) })) },
    d => (d.results as { values: Val[] }[]).map(r => `${r.values.length} valores`).join(' · ')
  )
  const byGroup: Record<number, Val[]> = {}
  const pick: Record<number, number> = {}
  r4.results.forEach((r: { group: { Id: number; Nombre: string }; values: Val[] }) => {
    byGroup[r.group.Id] = r.values
    const words =
      ex?.values[r.group.Nombre] ?? (r.group.Nombre === 'Periodicidad' ? ['mensual'] : [])
    const v = pickByWords(r.values, words, x => x.Nombre)
    if (v) pick[r.group.Id] = v.Id
  })
  valuesByGroup.value = byGroup
  chosen.value = pick
  await loadData()
}

async function fetchData() {
  await guard(loadData)
}

async function loadData() {
  setStatus(4, 4)
  const tv = groups.value.map(g => `${g.Id}:${chosen.value[g.Id]}`)
  // A daily series asked "today" gets a window that ends today; everything else, the last N periods.
  const period = example.value?.untilToday
    ? { date: windowUntil(new Date(), Math.max(7, nult.value)) }
    : { nult: nult.value }
  const r5 = await call(
    'ine_select_multiple_table_data',
    { requests: [{ table_id: tableId.value, tv, ...period }] },
    d => {
      const s = d.results[0].series?.[0]
      return s
        ? `${s.observaciones.length} datos, último ${s.observaciones.at(-1)?.periodo}`
        : 'sin datos'
    }
  )
  const res = r5.results[0]
  const s = res.series?.[0]
  if (!s) throw new Error('esos filtros no devolvieron ninguna serie')
  const points = (s.observaciones as { periodo: string; etiqueta?: string; valor: number }[]).map(
    o => ({
      label: periodLabel(o.periodo),
      valor: o.valor,
    })
  )
  const op = operations.value.find(o => o.Id === operationId.value)
  result.value = {
    series: s.nombre,
    unit: unitOf(s.nombre, example.value?.unit ?? ''),
    digits: example.value?.digits,
    latest: points[points.length - 1]!,
    points,
    source: {
      url: res.source.table.url,
      pagina: res.source.operation.Url,
      archivo: res.source.table.Archivo,
      operacion: op?.Nombre ?? res.source.operation.Nombre,
    },
  }
  setStatus(5, null)
}

/** What a careless assistant would do: jump to step 5 from a fresh session. */
async function skipSteps() {
  await guard(async () => {
    const fresh = createMcpClient((input, init) => fetch(input, init), INE_MCP_ENDPOINT)
    await fresh.initialize()
    const tv = groups.value.map(g => `${g.Id}:${chosen.value[g.Id] ?? 1}`)
    await call(
      'ine_select_multiple_table_data',
      { requests: [{ table_id: tableId.value, tv }] },
      () => 'sin datos',
      fresh
    )
  })
}

// Start the first example once the demo scrolls into view (never on the server, never for a
// visitor who does not reach it).
onMounted(() => {
  if (!root.value || typeof IntersectionObserver === 'undefined') return
  const io = new IntersectionObserver(
    entries => {
      if (entries.some(e => e.isIntersecting)) {
        io.disconnect()
        if (!example.value) runExample(INE_EXAMPLES[0]!)
      }
    },
    { rootMargin: '0px 0px -20% 0px' }
  )
  io.observe(root.value)
  onBeforeUnmount(() => io.disconnect())
})
</script>

<style scoped>
.ine-demo {
  --hairline: rgba(var(--v-border-color), 0.12);
  --engraving-ink: rgb(21, 101, 192);
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: 40px;
  border: 1px solid var(--hairline);
  border-radius: 16px;
  background: rgba(var(--v-theme-on-surface), 0.02);
  font-variant-numeric: tabular-nums;
}

.v-theme--dark .ine-demo {
  --engraving-ink: rgb(100, 181, 246);
}

/* The desk's watermark: a guilloche rosette cut by the panel's corner, past the end of the
   68ch heading and intro, so it is felt and never sits behind a line of text. */
.ine-demo::before {
  content: '';
  position: absolute;
  z-index: -1;
  top: -120px;
  right: -120px;
  width: 360px;
  height: 360px;
  background-color: var(--engraving-ink);
  opacity: 0.1;
  -webkit-mask: url('/img/grabados/guilloche.webp') no-repeat center / contain;
  mask: url('/img/grabados/guilloche.webp') no-repeat center / contain;
  pointer-events: none;
}

@media (max-width: 1099px) {
  .ine-demo::before {
    display: none;
  }
}

@media (max-width: 599px) {
  .ine-demo {
    padding: 24px 16px;
  }
}

.ine-demo__head {
  margin-bottom: 16px;
}

.ine-demo__intro {
  max-width: 68ch;
  margin: 8px 0 0;
  color: rgba(var(--v-theme-on-surface), 0.76);
}

.ine-demo__ask {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ine-demo__question {
  margin: 16px 0 0;
  font-size: 1.075rem;
  font-weight: 300;
}

.ine-demo__desk {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 24px;
  margin-top: 24px;
}

@media (max-width: 959px) {
  .ine-demo__desk {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* ── Steps ── */
.ine-demo__steps {
  display: grid;
  gap: 8px;
}

.ine-step {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--hairline);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  transition:
    border-color 0.24s cubic-bezier(0.2, 0, 0, 1),
    background-color 0.24s cubic-bezier(0.2, 0, 0, 1);
}

.ine-step--active {
  border-color: rgba(var(--v-theme-primary), 0.6);
}

.ine-step__mark {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid var(--hairline);
  font-size: 0.8rem;
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.ine-step--done .ine-step__mark {
  background: rgb(var(--v-theme-primary));
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}

.ine-step--active .ine-step__mark {
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-link));
}

.ine-step__body {
  min-width: 0;
}

.ine-step__title {
  font-weight: 600;
  line-height: 28px;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
}

.ine-step__tool {
  font-size: 0.75rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  overflow-wrap: anywhere;
}

.ine-step__note {
  margin: 4px 0 0;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.76);
}

.ine-step__choices {
  margin-top: 8px;
}

.ine-step__choices--grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 8px;
}

.ine-step__period {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.ine-step__period .ine-step__note {
  margin: 0;
}

/* ── Log ── */
.ine-demo__log {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--hairline);
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.03);
  overflow: hidden;
}

.ine-log__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 8px 8px 8px 16px;
  border-bottom: 1px solid var(--hairline);
  font-size: 0.8rem;
  font-weight: 700;
}

.ine-log {
  list-style: none;
  margin: 0;
  padding: 12px 16px;
  max-height: 420px;
  overflow: auto;
  display: grid;
  align-content: start;
  gap: 12px;
  /* The log is code (tool calls and their JSON): the browser's own code face, as the site's <pre>. */
  font-family: monospace;
  font-size: 0.75rem;
  line-height: 1.5;
}

.ine-log__empty {
  font-family: inherit;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.ine-log__entry {
  display: grid;
  gap: 4px;
  overflow-wrap: anywhere;
}

.ine-log__call {
  color: rgb(var(--v-theme-link));
}

.ine-log__args {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.ine-log__reply {
  color: rgba(var(--v-theme-on-surface), 0.82);
}

.ine-log__entry--blocked .ine-log__reply,
.ine-log__entry--error .ine-log__reply {
  color: var(--cu-error-ink);
  font-weight: 600;
}

.ine-demo__error {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin-top: 16px;
  color: var(--cu-error-ink);
  font-size: 0.875rem;
}

/* ── Result ── */
.ine-result {
  display: grid;
  grid-template-columns: minmax(0, 260px) minmax(0, 1fr);
  gap: 24px 40px;
  margin-top: 24px;
  padding: 24px;
  border: 1px solid var(--hairline);
  border-radius: 16px;
  background: rgb(var(--v-theme-surface));
}

@media (max-width: 759px) {
  .ine-result {
    grid-template-columns: minmax(0, 1fr);
  }
}

.ine-result__figure {
  display: grid;
  align-content: start;
  gap: 8px;
  min-width: 0;
}

.ine-result__label {
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.76);
  overflow-wrap: anywhere;
}

/* The Number Breathes, at the Display step: the figure the demo exists to answer. */
.ine-result__value {
  font-size: var(--cu-font-page);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.ine-result__period {
  font-size: 0.95rem;
  margin-bottom: 8px;
}

.ine-result__source {
  display: inline-flex;
  gap: 8px;
  align-items: flex-start;
  font-size: 0.8rem;
  color: rgb(var(--v-theme-link));
  text-underline-offset: 3px;
  overflow-wrap: anywhere;
}

.ine-result__chart {
  min-width: 0;
}

.ine-result__table {
  margin-top: 16px;
}

.ine-result__table-wrap {
  max-height: 240px;
  overflow: auto;
  font-size: 0.875rem;
}

.ine-result__table td:last-child,
.ine-result__table th:last-child {
  text-align: right;
}
</style>
