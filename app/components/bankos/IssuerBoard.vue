<!--
  «Descuentos por banco»: la comparación entre emisores de /descuentos-con-tarjeta-uruguay.

  Tres piezas, de la más general a la más particular, todas dibujadas en el servidor (son lo que el
  buscador lee para «¿qué tarjeta tiene descuento en más comercios?»):
    1. las cifras de la lectura (cuántas marcas, cuántas con local, quién lidera);
    2. la tabla por emisor, con una barra en «Marcas» para comparar de un vistazo;
    3. una ficha por emisor con lo que la tabla no puede decir: en qué rubros tiene más, el texto
       de beneficio más repetido y las puertas a su guía y a sus tarjetas.

  Hasta el 21/12/2026 las mismas cifras se leían tres veces (un párrafo arriba, la tabla y una
  oración en cada ficha), la tabla cargaba una columna de prosa («Donde más tiene») y debajo había
  dos párrafos de letra chica. Ahora cada dato está una vez, la prosa de la tabla son fichas de
  rubro y las aclaraciones se abren a pedido.

  Emite `select` con el id del emisor: la página suma sus tarjetas y sube al mapa.
-->
<template>
  <section id="comparacion-por-emisor" class="issuer-board mt-8">
    <h2 class="text-h6 font-weight-bold mb-1">Descuentos por banco</h2>
    <p class="text-body-2 text-medium-emphasis mb-3" style="max-width: 75ch">
      <template v-if="readLabel"
        >Cobertura de cada emisor en la lectura del {{ readLabel }}. </template
      >Tocá «Ver en el mapa» en tu banco para sumar sus tarjetas; se combinan con las que ya tengas.
    </p>

    <template v-if="hub.issuers.length">
      <div class="issuer-board__facts cu-panel mb-4">
        <StatTile label="Marcas con descuento" :value="fmt(hub.totals.brands)" :note="brandsNote" />
        <StatTile label="Locales en el mapa" :value="fmt(hub.totals.locations)" />
        <StatTile
          v-if="byBrands"
          label="Más marcas"
          :value="byBrands.name"
          :note="`${fmt(byBrands.brands)} marcas`"
        />
        <StatTile
          v-if="byLocations"
          label="Más locales"
          :value="byLocations.name"
          :note="`${fmt(byLocations.locations)} locales`"
        />
      </div>

      <VTable class="cu-mobile-cards">
        <thead>
          <tr>
            <th scope="col">Emisor</th>
            <th scope="col" class="cu-num">Marcas</th>
            <th scope="col" class="cu-num">Locales</th>
            <th scope="col" class="cu-num">Con débito</th>
            <th scope="col" class="cu-num">Sólo ese emisor</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in hub.issuers" :key="row.bankId">
            <td data-label="">
              <span class="bank-dot mr-2" :style="{ background: row.color }" aria-hidden="true" />
              <a
                v-if="cardBankIds.has(row.bankId)"
                class="cu-link"
                :href="`#descuentos-${row.bankId}`"
                >{{ row.name }}</a
              >
              <template v-else>{{ row.name }}</template>
            </td>
            <td class="cu-num" data-label="Marcas">
              <BankosShareBar :value="row.brands" :max="maxBrands" />
              <span class="issuer-board__count">{{ fmt(row.brands) }}</span>
            </td>
            <td class="cu-num" data-label="Locales">{{ fmt(row.locations) }}</td>
            <td class="cu-num" data-label="Con débito">
              {{ row.debit === null ? '—' : fmt(row.debit) }}
            </td>
            <td class="cu-num" data-label="Sólo ese emisor">{{ fmt(row.exclusive) }}</td>
          </tr>
        </tbody>
      </VTable>

      <CollapsibleSection title="Cómo leer esta tabla" icon="mdi-information-outline" class="my-4">
        <ul class="issuer-board__notes text-body-2">
          <li>
            <strong>Sólo ese emisor:</strong> las marcas que ningún otro emisor del mapa descuenta.
          </li>
          <li>
            <strong>Es cobertura, no ahorro:</strong> el catálogo trae el texto de cada beneficio y
            no un porcentaje comparable, así que la tabla cuenta marcas y locales.
          </li>
          <li v-if="hub.singleMedium.length">
            <strong>Sin débito aparte:</strong> {{ joinNames(hub.singleMedium) }}
            {{ hub.singleMedium.length === 1 ? 'tiene' : 'tienen' }} un solo medio de pago en el
            catálogo.
          </li>
          <li v-if="hub.withoutDiscounts.length">
            <strong>Sin descuentos vigentes en esta lectura:</strong>
            {{ joinNames(hub.withoutDiscounts) }}.
          </li>
          <li>
            Las gráficas y las marcas exclusivas de cada emisor están en
            <NuxtLink :to="analysisPath" class="cu-link">¿Qué banco tiene más descuentos?</NuxtLink>
          </li>
        </ul>
      </CollapsibleSection>
    </template>

    <v-row dense>
      <v-col v-for="bank in banks" :key="bank.id" cols="12" sm="6" md="4">
        <v-card :id="`descuentos-${bank.id}`" variant="outlined" class="issuer-card h-100">
          <h3 class="issuer-card__title text-subtitle-1 font-weight-medium">
            <span class="bank-dot" :style="{ background: bank.color }" aria-hidden="true" />
            <!-- El título es el link a la página del emisor: es el ancla más fuerte que este hub
                 le puede pasar, y la que un lector busca primero. -->
            <NuxtLink v-if="bankPagePath(bank.id)" class="cu-link" :to="bankPagePath(bank.id)">
              Descuentos {{ bank.name }}
            </NuxtLink>
            <span v-else>Descuentos {{ bank.name }}</span>
          </h3>
          <div class="issuer-card__body text-body-2">
            <template v-if="issuerById[bank.id]">
              <p class="issuer-card__counts mb-0">{{ issuerCounts(issuerById[bank.id]!) }}</p>
              <div
                v-if="issuerById[bank.id]!.topCategories.length"
                class="issuer-card__rubros"
                :aria-label="`Rubros donde ${bank.name} tiene más marcas`"
              >
                <v-chip
                  v-for="c in issuerById[bank.id]!.topCategories"
                  :key="c.category"
                  size="small"
                  variant="tonal"
                  :prepend-icon="bankosCategoryIcon(c.category)"
                >
                  {{ c.label }}<span class="issuer-card__chip-count">{{ fmt(c.brands) }}</span>
                </v-chip>
              </div>
              <figure
                v-for="q in issuerQuotes(issuerById[bank.id]!)"
                :key="q.medium + q.text"
                class="issuer-card__quote"
              >
                <figcaption class="text-caption text-medium-emphasis">
                  Lo más repetido{{ q.medium ? ` con ${q.medium}` : '' }}, en {{ plural(q.brands) }}
                </figcaption>
                <blockquote>“{{ q.text }}”</blockquote>
              </figure>
            </template>
            <p v-else-if="hub.totals.brands" class="mb-0">
              En esta lectura no hay descuentos vigentes de {{ bank.name }}.
            </p>
            <p v-else class="mb-0">
              Elegí tus tarjetas {{ bank.name }} para ver sus comercios en el mapa.
            </p>
          </div>
          <div class="issuer-card__actions">
            <v-btn size="small" variant="tonal" color="primary" @click="emit('select', bank.id)">
              Ver en el mapa
            </v-btn>
            <v-btn
              v-if="bankPagePath(bank.id)"
              size="small"
              variant="text"
              :to="bankPagePath(bank.id)"
            >
              Guía completa
            </v-btn>
          </div>
          <!-- La otra mitad de la decisión: el descuento lo da el mapa, pero cuánto acumula y
               cuánto cuesta la tarjeta lo contestan las fichas del ranking. -->
          <div
            v-if="creditFichaPath(bank.id) || debitFichaPath(bank.id)"
            class="issuer-card__fichas text-caption"
          >
            <NuxtLink
              v-if="creditFichaPath(bank.id)"
              class="cu-link"
              :to="creditFichaPath(bank.id)"
            >
              <v-icon size="x-small" class="mr-1">mdi-credit-card-multiple-outline</v-icon>
              Tarjeta de crédito {{ bank.name }}
            </NuxtLink>
            <NuxtLink v-if="debitFichaPath(bank.id)" class="cu-link" :to="debitFichaPath(bank.id)">
              <v-icon size="x-small" class="mr-1">mdi-credit-card-outline</v-icon>
              Débito {{ bank.name }}
            </NuxtLink>
          </div>
        </v-card>
      </v-col>
    </v-row>
  </section>
</template>

<script setup lang="ts">
import { BANKOS_BANKS, BANKOS_CARD_PAGE_ANCHORS } from '~/utils/bankos'
import { joinNames, type HubIssuer, type HubSummary } from '~/utils/bankosHub'
import { bankPageForBankId, bankosCategoryIcon } from '~/utils/bankosPages'

const props = defineProps<{
  hub: HubSummary
  /** La fecha de la lectura, ya en palabras. */
  readLabel: string
}>()
const emit = defineEmits<{ select: [bankId: string] }>()

const localePath = useLocalePath()
const analysisPath = computed(() => localePath('/que-banco-tiene-mas-descuentos-uruguay'))
const banks = BANKOS_BANKS
/** Las tarjetas de emisor que tienen ficha en la grilla: la tabla sólo enlaza a ésas. */
const cardBankIds = new Set(banks.map(b => b.id))

const byBrands = computed(() => props.hub.leaders.byBrands)
const byLocations = computed(() => props.hub.leaders.byLocations)
const issuerById = computed<Record<string, HubIssuer>>(() =>
  Object.fromEntries(props.hub.issuers.map(i => [i.bankId, i]))
)

const numberFormat = new Intl.NumberFormat('es-UY')
function fmt(n: number): string {
  return numberFormat.format(n)
}
function plural(n: number): string {
  return `${fmt(n)} marca${n === 1 ? '' : 's'}`
}

/** «3.423 con local y 379 sin local en el mapa», o nada si todas tienen local. */
const brandsNote = computed(() => {
  const { brands, withoutLocation } = props.hub.totals
  const located = brands - withoutLocation
  if (withoutLocation <= 0 || located <= 0) return undefined
  return `${fmt(located)} con local y ${fmt(withoutLocation)} sin local en el mapa`
})

/** La barra de «Marcas» se mide contra el emisor que más tiene, nunca contra el total (una marca
 *  puede estar en varios emisores). */
const maxBrands = computed(() => Math.max(1, ...props.hub.issuers.map(i => i.brands)))

/** La página propia de este emisor, o vacío si todavía no tiene una. */
function bankPagePath(bankId: string): string {
  const bankPage = bankPageForBankId(bankId)
  return bankPage ? localePath(`/descuentos-con-tarjeta-uruguay/${bankPage.slug}`) : ''
}

/**
 * Ficha del banco en las páginas de tarjetas (vacío si ese emisor no está rankeado). El ancla la
 * arma el id del catálogo de la otra página, que `BANKOS_CARD_PAGE_ANCHORS` guarda como string
 * suelto para no importar acá dos archivos de datos grandes.
 */
function creditFichaPath(bankId: string): string {
  const id = BANKOS_CARD_PAGE_ANCHORS[bankId]?.credit
  return id ? localePath(`/tarjetas-de-credito-uruguay#programa-${id}`) : ''
}
function debitFichaPath(bankId: string): string {
  const id = BANKOS_CARD_PAGE_ANCHORS[bankId]?.debit
  return id ? localePath(`/tarjetas-de-debito-uruguay#tarjeta-${id}`) : ''
}

/**
 * Lo que dice la ficha de cada emisor, contado de la lectura (no una frase de plantilla: Club El
 * País, Mercado Pago y Prex no tienen «tarjeta de débito», el catálogo los da como tarjeta a secas
 * o QR).
 */
function issuerCounts(issuer: HubIssuer): string {
  const parts = [`${fmt(issuer.brands)} marcas`, `${fmt(issuer.locations)} locales`]
  if (issuer.debit !== null) parts.push(`${fmt(issuer.debit)} con débito`)
  return parts.join(' · ')
}

interface IssuerQuote {
  /** «crédito», «débito», o vacío cuando el emisor tiene un solo medio de pago. */
  medium: string
  text: string
  brands: number
}
/** El texto más repetido de cada medio de pago, citado tal cual lo publica el emisor. */
function issuerQuotes(issuer: HubIssuer): IssuerQuote[] {
  if (issuer.singleMedium) {
    const only = issuer.topCredit ?? issuer.topDebit
    return only ? [{ medium: '', text: only.text, brands: only.brands }] : []
  }
  const out: IssuerQuote[] = []
  if (issuer.topCredit) out.push({ medium: 'crédito', ...issuer.topCredit })
  if (issuer.topDebit) out.push({ medium: 'débito', ...issuer.topDebit })
  return out
}
</script>

<style scoped>
/* Cuatro cifras: en una fila donde entran, de a dos en un teléfono (apiladas ocupaban media
   pantalla antes de la tabla). */
.issuer-board__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding: 16px;
}
@media (min-width: 700px) {
  .issuer-board__facts {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px 24px;
  }
}
.issuer-board__notes {
  display: grid;
  gap: 8px;
  margin: 0;
  padding-inline-start: 20px;
  max-width: 75ch;
}
/* Un ancho fijo para la cifra: sin él, cada barra arrancaba en un lugar distinto. */
.issuer-board__count {
  display: inline-block;
  min-width: 5ch;
}
.bank-dot {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex: 0 0 auto;
}

/* La ficha de un emisor: título, lo que tiene, las acciones al pie aunque la ficha sea corta. */
.issuer-card {
  display: flex;
  flex-direction: column;
  /* El borde de la tabla de arriba, también en el tema oscuro (el de la tarjeta delineada de
     Vuetify es el color del texto: blanco pleno al lado de una tabla de borde tenue). */
  border-color: rgba(var(--v-border-color), var(--v-border-opacity));
}
.issuer-card__title {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 16px 0;
  line-height: 1.4;
}
.issuer-card__body {
  display: grid;
  align-content: start;
  gap: 12px;
  flex: 1 1 auto;
  padding: 8px 16px 12px;
}
.issuer-card__counts {
  font-variant-numeric: tabular-nums;
}
.issuer-card__rubros {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.issuer-card__chip-count {
  margin-inline-start: 6px;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
}
.issuer-card__quote {
  margin: 0;
}
.issuer-card__quote blockquote {
  margin: 2px 0 0;
  font-style: italic;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.issuer-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 0 12px 12px;
}
.issuer-card__fichas {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  padding: 0 16px 12px;
}
</style>
