<template>
  <VContainer class="car-page py-6 py-md-10">
    <ListingTopbar :breadcrumbs="breadcrumbs" :back="sequence.neighbors.value?.back">
      <ShareButtons
        v-if="car"
        compact
        variant="tonal"
        color="link"
        :url="canonical"
        :text="title"
        :description="`${formatCarKm(car.km)} · ${priceText}`"
      />
    </ListingTopbar>
    <!-- Vino de una búsqueda: anterior, siguiente y volver, como en la vista rápida. -->
    <ListingSequenceNav
      v-if="sequence.neighbors.value"
      :neighbors="sequence.neighbors.value"
      :to="sequenceTo"
      noun="auto"
      @step="direction => sequence.trackStep(direction, 'bar')"
    />

    <template v-if="!data || !car">
      <h1 class="cu-section-title mb-3">
        {{
          failureCode === 404
            ? 'Este aviso ya no está en el directorio'
            : 'No pudimos cargar el aviso'
        }}
      </h1>
      <p class="text-body-1 mb-4">
        {{
          failureCode === 404
            ? 'Los avisos de autos vencen o se venden rápido. Buscá autos parecidos en el directorio.'
            : 'Probá de nuevo en unos minutos.'
        }}
      </p>
      <VBtn color="primary" :to="localePath(CARS_PATH)">Ir al directorio</VBtn>
    </template>

    <template v-else>
      <!-- Rediseño del 12/12/2026 (comp: ver docs/app/AUTOS.md, «La ficha»). Clarity y GA4: en el
           celular se lee en promedio el 23 % de la página y el veredicto sobre el precio estaba a
           ~7.000 px. Arriba va lo que decide: fotos, datos clave, precio con su veredicto y el
           paso siguiente; abajo, cada análisis en el orden en que la gente lo usa, con un índice
           fijo para llegar a cualquiera sin deslizar. -->
      <!-- El que ya no se ofrece conserva su ficha: qué le pasó, y sin nada que sea para comprarlo. -->
      <ClosedNotice v-if="closed" :closed="closed" rubro="autos" page="autos" class="mb-6" />
      <div class="car-page__hero">
        <div class="car-page__media">
          <DirectoryGallery
            v-model:index="photo"
            framed
            priority
            :pictures="gallery"
            :title="car.title"
            no-photo-icon="mdi-car-outline"
            data-testid="car-gallery"
          />
          <ListingPresentationButton
            v-if="!closed"
            :source="{ kind: 'car', car, cohort: data.cohort }"
          />
        </div>

        <div class="car-page__summary">
          <header class="car-page__heading cu-keep-together">
            <h1 class="cu-section-title cu-listing-title">{{ car.title }}</h1>
            <ListingKeyFacts :facts="keyFacts" label="Datos clave del auto" />
          </header>

          <div ref="priceEl" class="car-page__price" data-testid="car-price-block">
            <p v-if="closed" class="car-page__price-note">Último precio que pedía</p>
            <p class="cu-listing-price ma-0">{{ priceText }}</p>
            <p v-if="car.priceFrom" class="car-page__price-note">{{ CAR_PRICE_FROM_NOTE }}</p>
            <p
              v-if="carListedPriceNote(car)"
              class="car-page__price-note"
              data-testid="car-listed-price"
            >
              {{ carListedPriceNote(car) }}
            </p>
            <p v-if="car.priceConverted" class="car-page__price-note">
              ≈ {{ formatCarUsd(car.priceUsd) }} a la cotización del día
            </p>
            <p v-if="car.priceDrop" class="car-page__price-note">
              Bajó de
              {{ formatCarPrice({ price: car.priceDrop.from, currency: car.priceDrop.currency }) }}
              el {{ formatCarDate(car.priceDrop.since) }}.
            </p>
            <p v-if="car.newPrice" class="car-page__price-note" data-testid="car-hero-new-price">
              <strong>{{ carNewPriceLabel(car.newPrice) }}</strong>
              ({{ carNewPriceAmount(car.newPrice) }})
            </p>
            <p v-if="car.usedPrice" class="car-page__price-note" data-testid="car-hero-used-price">
              Usado, del mismo año:
              <strong>{{ carNewGapLabel(car.usedPrice.gap).toLowerCase() }}</strong>
              ({{ formatCarUsd(car.usedPrice.priceUsd) }})
            </p>
            <div v-if="verdict" class="car-page__verdict" data-testid="car-hero-verdict">
              <CarsVerdictBadge :verdict="verdict.verdict" />
              <p class="car-page__verdict-text">
                {{ verdict.text }}
                <a href="#precio" class="cu-link">Ver el análisis</a>
              </p>
            </div>
          </div>

          <div v-if="notices.length" class="car-page__notices">
            <VAlert
              v-for="notice in notices"
              :key="notice.text"
              :type="notice.type"
              variant="tonal"
              density="compact"
            >
              {{ notice.text }}
              <a v-if="notice.href" :href="notice.href" class="cu-link">{{ notice.link }}</a>
            </VAlert>
          </div>

          <div ref="actionsEl" class="cu-actions car-page__actions">
            <VBtn
              v-if="car.permalink && (!closed || closedLinkWorks(closed))"
              color="primary"
              class="cu-cta-btn"
              :href="car.permalink"
              target="_blank"
              rel="nofollow noopener"
              append-icon="mdi-open-in-new"
            >
              Ver aviso en {{ carSourceLabel(car) }}
            </VBtn>
            <CarsCompareLink v-if="!closed" :car-key="car.key" size="default" class="cu-cta-btn" />
            <VBtn
              v-if="rivals && rivals.listed > 1"
              variant="outlined"
              class="cu-cta-btn"
              rel="nofollow"
              prepend-icon="mdi-car-multiple"
              :to="localePath(carRivalsLocation(car))"
              data-cta="car-same-year-hero"
            >
              Ver los {{ rivals.listed.toLocaleString('es-UY') }} {{ carRivalsName(car) }}
            </VBtn>
          </div>
          <CarsSellerPhone v-if="!closed" :car="car" />

          <section class="car-page__facts" aria-labelledby="car-facts-title">
            <h2 id="car-facts-title" class="d-sr-only">Datos del auto</h2>
            <FactsGrid :facts="specFacts">
              <template #action="{ fact }">
                <CarsEconomyUnitSwitch v-if="fact.label === CAR_CONSUMPTION_FACT" />
              </template>
            </FactsGrid>
            <p v-if="specEstimated" class="car-page__fine">
              ≈ estimado: lo declaran otros avisos del mismo modelo, no este.
            </p>
            <p v-if="rangeSource" class="car-page__fine">
              <span>{{ rangeSource }}</span>
              <template v-if="isNew">En uso real, sobre todo en ruta, es menos.</template>
              <template v-else-if="closed">En uso real, y con los años, es menos.</template>
              <template v-else>
                En uso real, y con los años, es menos: pedí el estado de la batería.
              </template>
            </p>
          </section>
        </div>
      </div>
      <!-- Debajo de las dos columnas: al costado de las fotos la alargaba y dejaba media pantalla vacía. -->
      <DirectoryAdvertFacts
        :facts="car.advert"
        :closed="!!closed"
        heading-tag="h2"
        class="car-page__group"
      />

      <ListingSectionNav :items="sections" top-label="Fotos y precio" class="car-page__nav" />

      <div class="car-page__sections">
        <section
          v-if="sellerText"
          id="descripcion"
          class="car-page__section"
          aria-labelledby="car-description-title"
          data-testid="car-description"
        >
          <h2 id="car-description-title" class="cu-block-title mb-4">Descripción del aviso</h2>
          <ListingDescription :text="sellerText" :source="carSourceLabel(car)" />
        </section>

        <!-- Sólo si hay algo que decir del precio: vacía, dejaba 80 px en blanco bajo el índice. -->
        <section
          v-if="hasPriceSection"
          id="precio"
          class="car-page__section"
          data-testid="car-price-section"
        >
          <div :class="{ 'car-page__price-grid': data.insight }">
            <div>
              <CarsPriceInsight
                v-if="data.insight"
                :insight="data.insight"
                :car="car"
                :cohort="data.cohort"
                :picks="false"
              />
              <template v-else-if="data.cohort">
                <h2 class="cu-block-title mb-4">¿Cómo está el precio?</h2>
                <p class="text-body-1 mb-0">
                  Para {{ car.brand }} {{ car.model }} {{ data.cohort.trim || '' }}
                  {{ car.year }} hay {{ data.cohort.n }} avisos comparables: la mitad pide menos de
                  <strong>{{ formatCarUsd(data.cohort.median) }}</strong> y el rango central va de
                  {{ formatCarUsd(data.cohort.p25) }} a {{ formatCarUsd(data.cohort.p75) }}, con
                  {{ formatCarKm(data.cohort.kmMedian) }} de mediana.
                  {{ closed ? 'Este aviso pedía' : 'Este aviso pide' }}
                  {{ formatCarUsd(car.priceUsd) }}.
                </p>
              </template>
              <p v-if="car.reference" class="car-page__fine car-page__reference">
                {{ referenceText }}
              </p>
            </div>
            <!-- Al lado del precio, lo que ayuda a decidir si esperar: los iguales más baratos, cuánto
                 tarda en venderse y el historial, éste con un solo título (2026-12-12). -->
            <div
              v-if="againstOther || rivals || saleSpeed || data.priceHistory"
              :class="data.insight ? 'car-page__side' : 'car-page__pair car-page__group'"
            >
              <CarsNewPrice v-if="againstOther" :car="car" />
              <CarsRivals v-if="rivals" id="iguales" :rivals="rivals" :car="car" />
              <CarsSaleSpeed v-if="saleSpeed" :speed="saleSpeed" />
              <PriceHistoryBlock
                v-if="data.priceHistory"
                id="car-price-history"
                :series="data.priceHistory"
                title="Cómo cambió su precio"
                data-testid="car-price-history"
              />
            </div>
          </div>
        </section>

        <DirectoryInterest
          v-if="!isNew && !closed"
          id="interes"
          directory="autos"
          :item="car.key"
          :links="[car.permalink]"
          class="car-page__section"
        />

        <!-- La unidad intermedia de la ficha, en el primer corte después de lo que la persona vino
             a ver (fotos, precio, contacto y si el precio está bien). La ficha es densidad normal:
             con el cierre del layout son dos, el tope de maxAdSlots. Ver
             docs/seo/adsense-growth-loop.md, decimotercera iteración. -->
        <AdSlot placement="in-article" />

        <section
          v-if="hasCheck"
          id="antes-de-senar"
          class="car-page__section car-page__check"
          aria-labelledby="car-check-title"
        >
          <EngravedHead art="ficha-senar">
            <h2 id="car-check-title" class="cu-block-title mb-0">
              {{ closed ? 'Lo que decía el aviso' : 'Antes de señar' }}
            </h2>
          </EngravedHead>
          <VAlert
            v-for="flag in car.flags"
            :key="flag"
            type="warning"
            variant="tonal"
            density="compact"
          >
            {{ CAR_FLAG_LABELS[flag] }}.
          </VAlert>
          <div v-if="car.risks?.length" class="car-declared">
            <h3 v-if="!closed" class="car-page__subtitle">Lo que declara este aviso</h3>
            <ul class="cu-panel cu-list-reset car-declared__list">
              <li v-for="risk in car.risks" :key="risk.category" class="car-declared__item">
                <VIcon
                  :icon="CAR_RISK_ICONS[risk.category]"
                  size="24"
                  class="car-declared__icon"
                  aria-hidden="true"
                />
                <div class="car-declared__body">
                  <p class="car-declared__label">{{ CAR_RISK_GUIDE[risk.category].label }}</p>
                  <blockquote class="car-declared__quote">
                    <q>{{ risk.quote }}</q>
                    <span class="car-page__fine">
                      — {{ risk.from === 'title' ? 'título del aviso' : 'descripción del aviso' }}
                    </span>
                  </blockquote>
                  <p class="text-body-2 ma-0">{{ CAR_RISK_GUIDE[risk.category].meaning }}</p>
                  <p v-if="!closed" class="car-declared__check">
                    <VIcon icon="mdi-clipboard-check-outline" size="20" aria-hidden="true" />
                    <span>{{ CAR_RISK_GUIDE[risk.category].check }}</span>
                  </p>
                </div>
              </li>
            </ul>
            <p class="text-body-2 mb-0">
              Lo dice el vendedor, no nosotros. Más avisos así, y cuánto descuenta el mercado por
              cada motivo, en
              <NuxtLink :to="localePath(CAR_RISKS_PATH)">autos con deuda o chocados</NuxtLink>.
            </p>
          </div>
          <CarsRecalls
            v-if="recalls.length"
            :recalls="recalls"
            :name="`${car.brand} ${car.model}`"
            advert
          />
          <StepList v-if="isNew">
            <StepListItem :n="1" title="Pedí el precio final por escrito">
              Con el IVA, el empadronamiento, la gestoría y la patente: cada vendedor incluye cosas
              distintas.
            </StepListItem>
            <StepListItem :n="2" title="Dejá anotados la versión, el año y la entrega">
              La versión exacta, si es modelo de este año o del anterior, la fecha en que te lo dan
              y qué pasa con la seña si no llega.
            </StepListItem>
            <StepListItem :n="3" title="Leé la garantía">
              Cuántos años o kilómetros cubre y qué services tenés que hacer en la red oficial para
              no perderla. Mirá dónde están los
              <NuxtLink :to="localePath(officialServicesLink(car.brandSlug).to)"
                >services oficiales</NuxtLink
              >. Más, en la
              <NuxtLink :to="localePath('/guias/comprar-auto-0km-o-usado-uruguay')"
                >guía para elegir entre 0 km y usado</NuxtLink
              >.
            </StepListItem>
          </StepList>
          <StepList v-else-if="!closed">
            <StepListItem :n="1" title="Pedí la libreta y el número de chasis">
              Tienen que coincidir con el auto que estás mirando.
            </StepListItem>
            <StepListItem :n="2" title="Revisá las deudas">
              La patente impaga la hereda quien compra.
              <NuxtLink :to="localePath('/comprar-auto-con-deuda-uruguay')"
                >Cómo revisar las deudas antes de señar</NuxtLink
              >.
            </StepListItem>
            <StepListItem :n="3" title="Llevalo a un mecánico de confianza">
              Antes de la seña, no después. Si no tenés uno, buscá entre los
              <NuxtLink :to="localePath(WORKSHOPS_PATH)">talleres mecánicos</NuxtLink> o los
              <NuxtLink :to="localePath(officialServicesLink(car.brandSlug).to)"
                >services oficiales de la marca</NuxtLink
              >.
            </StepListItem>
          </StepList>
          <div v-if="electricChecklist" class="cu-callout pa-4 pa-md-5">
            <p class="mb-3">
              <strong>Es eléctrico: mirá también la batería, el enchufe y dónde lo cargás.</strong>
              Tenés una lista para ir marcando.
            </p>
            <VBtn
              color="primary"
              variant="tonal"
              prepend-icon="mdi-clipboard-check-outline"
              :to="localePath(electricChecklist)"
              >Abrir la lista</VBtn
            >
          </div>
        </section>

        <div v-if="data.insight?.costs" id="costos" class="car-page__section">
          <CarsOwnershipCosts
            :car="car"
            :costs="data.insight.costs"
            :care="data.care"
            :preference="carCostChoiceFor(costPreference, car.key)"
          />
        </div>

        <!-- Los mismos bloques que la vista rápida del directorio (components/cars/). -->
        <section
          v-if="figures.length"
          id="seguridad-y-medidas"
          class="car-page__section"
          aria-labelledby="car-figures-title"
          data-testid="car-figures"
        >
          <h2 id="car-figures-title" class="cu-block-title mb-4">{{ figuresTitle }}</h2>
          <div class="car-figures">
            <div class="car-figures__stack">
              <CarsSafety :safety="car.safety" />
              <CarsElectricRange v-if="hasElectric" :car="car" :registered="registeredElectric" />
              <CarsParts :car="car" />
              <CarsPartsForSale
                :brand-slug="car.brandSlug"
                :model-slug="car.marketSlug"
                :year="car.year"
                @available="partsForSale = $event"
              />
            </div>
            <div class="car-figures__stack">
              <CarsDimensions
                v-if="car.dimensions"
                :dimensions="car.dimensions"
                :body="car.body?.type"
                :size="car.size"
              />
              <CarsConsumption
                v-if="hasConsumption"
                :fuel="car.fuel"
                :economy="car.fuelEconomy"
                :costs="data.insight?.costs"
              />
              <CarsOwnerReviews
                :slug="car.marketSlug"
                :name="`${car.brand} ${car.model}`"
                :grade="car.review"
              />
            </div>
          </div>
          <CarsModelFacts :facts="car.modelFacts" class="mt-4" />
        </section>
        <CarsModelFacts v-else :facts="car.modelFacts" class="car-page__section" />

        <section
          v-if="car.specs && hasSpecSheet"
          id="ficha-tecnica"
          class="car-page__section"
          aria-labelledby="car-specs-title"
          data-testid="car-specs"
        >
          <h2 id="car-specs-title" class="cu-block-title mb-2">Ficha técnica</h2>
          <p class="text-body-2 text-medium-emphasis mt-0 mb-4">
            Según la ficha del aviso en {{ carSourceLabel(car) }}, leída el
            {{ formatCarDate(car.specs.readAt) }}. La cargó el vendedor; no la verificamos.
          </p>
          <div class="car-specs">
            <div v-if="specTables.mechanics.length > 1">
              <h3 class="car-page__subtitle">Motor y mecánica</h3>
              <FactsGrid :facts="specTables.mechanics" />
            </div>
            <div v-if="specTables.dimensions.length > 1">
              <h3 class="car-page__subtitle">Medidas y capacidad</h3>
              <FactsGrid :facts="specTables.dimensions" />
            </div>
            <div v-if="specTables.deal.length">
              <h3 class="car-page__subtitle">Condiciones del aviso</h3>
              <FactsGrid :facts="specTables.deal" />
            </div>
          </div>
          <div v-if="equipmentGroups.length" class="car-page__equipment">
            <h3 class="car-page__subtitle">Equipamiento</h3>
            <p class="text-body-2 text-medium-emphasis mb-3">
              Lo que el vendedor marcó en la ficha. Tachado, lo que marcó que el auto no tiene.
            </p>
            <div
              v-for="group in equipmentGroups"
              :key="group.title"
              class="mb-4"
              data-testid="car-equipment-group"
            >
              <h4 class="text-body-2 font-weight-bold mb-2">{{ group.title }}</h4>
              <ul class="car-equipment">
                <li v-for="label in group.has" :key="label" class="car-equipment__item">
                  <VIcon size="16" aria-hidden="true">mdi-check</VIcon>
                  {{ label }}
                </li>
                <li
                  v-for="label in group.lacks"
                  :key="`no-${label}`"
                  class="car-equipment__item car-equipment__item--missing"
                >
                  <VIcon size="16" aria-hidden="true">mdi-close</VIcon>
                  <s>{{ label }}</s>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <!-- Una automotora toma usados: por un 0 km no hay oferta que estimar. -->
        <CarsDealerOffer
          v-if="!isNew && !closed"
          id="automotora"
          :car="car"
          class="car-page__section"
        />

        <section
          v-if="data.opportunity"
          id="oportunidad"
          class="car-page__section"
          aria-labelledby="car-opp-title"
        >
          <h2 id="car-opp-title" class="cu-block-title mb-4">Por qué aparece como oportunidad</h2>
          <CarsOpportunityCard :item="data.opportunity" hide-subject-link />
        </section>

        <CarsOwnershipInsight
          v-if="data.insight && hasOwnership"
          id="valor"
          :insight="data.insight"
          :car="car"
          class="car-page__section"
        />

        <CarsModelInfo
          v-if="data.modelInfo"
          id="modelo"
          :info="data.modelInfo"
          for-advert
          class="car-page__section"
        />

        <!-- Las alternativas, juntas y al final: lo mejor del mismo modelo y de otros por la misma
             plata (CarsInsightPicks) y después los parecidos que no aparecieron ya arriba. -->
        <section
          v-if="hasPicks || similar.length"
          id="alternativas"
          class="car-page__section"
          aria-labelledby="car-similar-title"
        >
          <h2 id="car-similar-title" class="cu-block-title mb-4">Alternativas</h2>
          <CarsInsightPicks
            v-if="hasPicks && data.insight"
            :insight="data.insight"
            :car="car"
            :shown="rivalKeys"
          />
          <template v-if="similar.length">
            <h3
              class="text-subtitle-1 font-weight-bold mb-2"
              :class="{ 'car-page__group': hasPicks }"
            >
              Más {{ car.brand }} {{ car.model }} {{ isNew ? '0 km' : 'parecidos' }}
            </h3>
            <div class="cu-listing-grid">
              <CarsListingCard v-for="other in similar" :key="other.key" :car="other" />
            </div>
          </template>
        </section>

        <ListingSequenceNav
          v-if="sequence.neighbors.value"
          :neighbors="sequence.neighbors.value"
          :to="sequenceTo"
          noun="auto"
          variant="cards"
          @step="direction => sequence.trackStep(direction, 'cards')"
        />

        <p v-if="closed" class="car-page__fine car-page__provenance">
          Datos del aviso que estuvo publicado en {{ carSourceLabel(car) }}: lo vimos por primera
          vez el {{ formatCarDate(car.firstSeen) }} y lo leímos por última vez el
          {{ formatCarDate(car.lastSeen) }}. Es el precio que pedía; por cuánto se cerró no lo
          publica nadie.
        </p>
        <p v-else class="car-page__fine car-page__provenance">
          Datos del aviso publicado en {{ carSourceLabel(car) }}: lo vimos por primera vez el
          {{ formatCarDate(car.firstSeen) }} y lo leímos por última vez el
          {{ formatCarDate(car.lastSeen) }}. Es un precio pedido, no una tasación;
          {{
            isNew
              ? 'confirmá la versión, los gastos y la entrega antes de pagar.'
              : 'confirmá estado, papeles y deudas del vehículo antes de pagar.'
          }}
        </p>
      </div>

      <ListingMobileBar
        v-if="car.permalink && !closed"
        :price="priceText"
        :note="verdict?.label ?? null"
        :note-class="verdict ? `car-page__bar-note--${verdictTone}` : undefined"
        :hide-while="[priceEl, actionsEl]"
      >
        <VBtn
          color="primary"
          :href="car.permalink"
          target="_blank"
          rel="nofollow noopener"
          append-icon="mdi-open-in-new"
          data-cta="car-advert-bar"
        >
          Ver aviso
        </VBtn>
      </ListingMobileBar>
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { WORKSHOPS_PATH, officialServicesLink } from '~/utils/officialServices'
import { carRivalsLocation, carRivalsName, carRivalsText } from '~/utils/carRivals'
import { carSheetSections, joinFigures } from '~/utils/carSheetSections'
import { CAR_COST_DEFAULT } from '~/utils/carOwnership'
import { carElectricText, carRecallsFor, matchesElectricGeneration } from '~/utils/carCare'
import { CAR_RISKS_PATH, CAR_RISK_GUIDE, CAR_RISK_ICONS } from '~/utils/carsRisk'
import { carConsumptionFigure } from '~/utils/carConsumption'
import { carNewGapLabel, carNewPriceAmount, carNewPriceLabel } from '~/utils/carNewPrice'
import {
  CAR_CONSUMPTION_FACT,
  carKeyFacts,
  carRangeFactSource,
  carSpecFacts,
  carSpecFactsEstimated,
  carVerdictSummary,
} from '~/utils/carDetailHead'
import {
  CAR_BODY_LABELS,
  CAR_COLOR_LABELS,
  CAR_FLAG_LABELS,
  CAR_FUEL_LABELS,
  CAR_PRICE_FROM_NOTE,
  CAR_TRANSMISSION_LABELS,
  CARS_NEW_PATH,
  CARS_PATH,
  carSourceLabel,
  carTitleWithYear,
  carMarketPath,
  carPath,
  formatCarDate,
  formatCarKm,
  formatCarPrice,
  carListedPriceNote,
  formatCarUsd,
  type CarDetailResponse,
} from '~/utils/cars'
import {
  CAR_DRIVETRAIN_LABELS,
  carEquipmentGroups,
  carHasSpecSheet,
  carSpecTables,
} from '~/utils/carsSpecs'
import { carCostChoiceFor, carCostItems, vehicleCostSummary } from '~/utils/vehicleCosts'
import { closedPage } from '~/utils/closedPages'
import { evChecklistLocation } from '~/utils/electricCarChecklistLink'
import { closedLinkWorks } from '~/utils/closedScope'
import { facebookGallery } from '~/utils/facebookItem'
import type { PublicCarListing } from '~/utils/carsPublic'

// Una clave que no tiene forma de clave (`ml-MLU1; drop`) es un 404 ANTES de tocar la base y
// antes de que nuxt-og-image vuelva a pedir la página para leer su payload: `validate` corre
// fuera de setup, igual que en equipar/productos. La macro sólo ve imports, nunca constantes.
definePageMeta({
  validate: async route => {
    const catalogue = await import('~/utils/cars')
    return catalogue.carKeyValid(String(route.params.key ?? ''))
  },
})

const route = useRoute()
const localePath = useLocalePath()
const costPreference = useCarCostPreference()
const key = computed(() => String(route.params.key || ''))
/** La búsqueda de la que vino (utils/listingSequence.ts): anterior, siguiente y volver. */
const sequenceTo = (other: string) => localePath(carPath(other))
const sequence = useListingNeighbors({
  // «Los dos» y los usados son una lista; los 0 km, la suya.
  feeds: ['autos', 'autos-0km'],
  key: () => key.value,
  to: sequenceTo,
})
const { data, error } = await useAsyncData<CarDetailResponse>(
  () => `car-${key.value}`,
  () => $fetch<CarDetailResponse>(`/api/cars/ficha/${encodeURIComponent(key.value)}`)
)
const failureCode = computed(() => {
  const failure = error.value as { statusCode?: number; data?: { statusCode?: number } } | null
  return failure?.statusCode === 404 || failure?.data?.statusCode === 404 ? 404 : 503
})
if (import.meta.server && (error.value || !data.value)) {
  const event = useRequestEvent()
  if (event) {
    setResponseStatus(event, failureCode.value)
    useResponseHeader('cache-control').value = 'no-store, max-age=0'
  }
}
// `null` cuando el aviso ya no está, nunca `data.value!`: el 22/9/2026 una lectura ansiosa
// (`ref(gallery.value[0])`) sobre un aviso vencido tiraba TypeError dentro de setup y Nitro
// pisaba el 404 recién puesto con un 500 "Server Error", en los tres idiomas y también en el
// endpoint /__og-image__ que vuelve a pedir la página. Todo lo que cuelga de `car` tiene que
// seguir vivo con `car.value === null`; `tests/unit/carsDetailPageStatus.test.ts` lo vigila.
const car = computed(() => data.value?.car ?? null)
/** Qué le pasó, si ya no se ofrece: la misma ficha, sin lo que sirve para comprarlo. */
const closed = computed(() => car.value?.closed ?? null)
/** Un 0 km: la misma ficha, sin lo que sólo dice algo de un usado (docs/app/AUTOS.md, «Autos 0 km»). */
const isNew = computed(() => car.value?.condition === 'new')
/** What to check in an electric car, for its kind. An advert that closed has nothing left to check. */
const electricChecklist = computed(() =>
  car.value?.fuel === 'electrico' && !closed.value
    ? evChecklistLocation(isNew.value ? '0km' : 'usado')
    : null
)
const priceText = computed(() =>
  car.value ? `${car.value.priceFrom ? 'Desde ' : ''}${formatCarPrice(car.value)}` : ''
)
/** Contra el mismo auto del otro estado; en un 0 km el bloque también dice por qué no hay con qué. */
const againstOther = computed(() => !!car.value?.newPrice || car.value?.usedPrice !== undefined)
const { unit: economyUnit } = useCarEconomyUnit()
/** El bloque de consumo tiene algo que decir (la unidad no cambia eso). */
const hasConsumption = computed(
  () =>
    !!car.value &&
    !!carConsumptionFigure({
      fuel: car.value.fuel,
      economy: car.value.fuelEconomy,
      costs: data.value?.insight?.costs,
      unit: 'distance',
    })
)
const partsForSale = ref(false)
/** Lo registrado en URSEA para el modelo: el respaldo cuando el aviso no dice su autonomía. */
const registeredElectric = computed(() =>
  car.value?.fuel === 'electrico' && !car.value.ev?.range && matchesElectricGeneration(car.value)
    ? (data.value?.care?.electric ?? null)
    : null
)
const hasElectric = computed(() => !!car.value?.ev || !!registeredElectric.value)
const rangeSource = computed(() =>
  car.value ? carRangeFactSource(car.value, !!registeredElectric.value) : null
)
/** Los bloques que hay en «Seguridad, consumo y medidas»: su título y su entrada en el índice. */
const figures = computed(() =>
  [
    car.value?.safety ? 'seguridad' : null,
    hasElectric.value ? 'autonomía' : null,
    (car.value && (car.value.parts || !closed.value)) || partsForSale.value ? 'repuestos' : null,
    hasConsumption.value ? 'consumo' : null,
    car.value?.dimensions ? 'medidas' : null,
    car.value?.review ? 'opiniones de dueños' : null,
  ].filter((part): part is string => !!part)
)
const figuresTitle = computed(() => joinFigures(figures.value))
// The advert's own gallery when its page was read; the search-card cover otherwise. A Facebook
// Marketplace card carries ONE 261 px crop: the photos `currency-fb-photos` copied from the advert's
// page (960 px, all of them) replace it. They travel with the advert, so the gallery is whole from
// the first paint; an advert not read yet is asked for from the browser, which queues the read
// (docs/app/FB_FOTOS.md).
const facebook = useFacebookItem(
  () => car.value?.permalink,
  () => true,
  () => data.value?.facebook
)
/** Lo que escribió el vendedor: el de un aviso de Facebook llega con sus fotos. */
const sellerText = computed(() => data.value?.description || facebook.value?.description || null)
const gallery = computed(() => {
  const own = car.value?.pictures ?? []
  return facebookGallery(
    own.length ? own : car.value?.picture ? [car.value.picture] : [],
    facebook.value
  )
})
// Otra galería (las fotos copiadas de Facebook llegan después) empieza en su primera foto.
const photo = ref(0)
watch(gallery, () => {
  photo.value = 0
})
const specTables = computed(() =>
  car.value ? carSpecTables(car.value) : { mechanics: [], dimensions: [], deal: [] }
)
const equipmentGroups = computed(() => carEquipmentGroups(car.value?.specs))
const hasSpecSheet = computed(() => !!car.value && carHasSpecSheet(car.value))
const recalls = computed(() =>
  car.value && !closed.value ? carRecallsFor(data.value?.care, car.value.year) : []
)
const hasOwnership = computed(() => {
  const insight = data.value?.insight
  return !!insight && !!(insight.depreciation || insight.parts)
})
/** La tira bajo el título y la grilla de datos: lo mismo que la vista rápida, sin repetirse. */
const keyFacts = computed(() => (car.value ? carKeyFacts(car.value) : []))
// Sólo Facebook dice cuándo se publicó el aviso, y se sabe aunque su ficha todavía no se haya leído.
const published = usePublishedText(() => (facebook.value ?? data.value?.facebook)?.publishedAt)
const specFacts = computed(() => {
  if (!car.value) return []
  const facts = carSpecFacts(car.value, {
    economyUnit: economyUnit.value,
    electricRange: registeredElectric.value ? carElectricText(registeredElectric.value) : null,
  })
  return published.value ? [...facts, { label: 'Publicado', value: published.value }] : facts
})
const specEstimated = computed(() => carSpecFactsEstimated(specFacts.value))
/** El veredicto en una línea junto al precio; el análisis entero sigue en «¿Vale lo que piden?». */
// Las alternativas que arma el análisis, y los parecidos sin repetir los que ya están ahí.
const rivals = computed(() => data.value?.insight?.rivals ?? null)
/** La Guía de Mercado Libre, entera en el script: partida en la plantilla dejaba «US$ 13.500 .». */
const referenceText = computed(() => {
  const reference = car.value?.reference
  if (!reference) return ''
  const scope = reference.basis === 'year' ? ' (promedio del año, todas las versiones)' : ''
  return `Guía de precios de Mercado Libre: ${formatCarUsd(reference.priceUsd)}${scope}.`
})
const rivalKeys = computed(() => rivals.value?.picks.map(pick => pick.car.key) ?? [])
/** Los del análisis que no están ya en «iguales», junto al precio. */
const newPicks = computed(() =>
  (data.value?.insight?.picks ?? []).filter(pick => !rivalKeys.value.includes(pick.car.key))
)
const hasPicks = computed(() => {
  const insight = data.value?.insight
  return !!insight && (insight.alternatives.length > 0 || newPicks.value.length > 0)
})
const similar = computed(() => {
  const shown = new Set([
    ...rivalKeys.value,
    ...(data.value?.insight?.picks.map(pick => pick.car.key) ?? []),
  ])
  return (data.value?.similar ?? []).filter(other => !shown.has(other.key))
})

// El precio y el botón de arriba: mientras alguno se ve, la barra fija del celular se esconde.
const priceEl = ref<HTMLElement | null>(null)
const actionsEl = ref<HTMLElement | null>(null)

const verdict = computed(() =>
  car.value ? carVerdictSummary(data.value?.insight, car.value) : null
)
const verdictTone = computed(() => {
  const value = verdict.value?.verdict
  return value === 'justo' ? 'fair' : value === 'bajo' || value === 'muy-bajo' ? 'low' : 'high'
})
/** Los motivos que declara el vendedor, sin repetir. */
const declared = computed(() => [
  ...new Set((car.value?.risks ?? []).map(risk => CAR_RISK_GUIDE[risk.category].label)),
])
/**
 * Lo que el aviso declara o lo que hay que revisar, arriba del botón: es lo primero que hay que
 * saber, como en la vista rápida. El detalle está en «Antes de señar».
 */
const notices = computed(() => {
  const value = car.value
  if (!value) return []
  const out: {
    type: 'warning' | 'info'
    text: string
    href?: string
    link?: string
  }[] = []
  if (declared.value.length)
    out.push({
      type: 'warning',
      text: `El vendedor declara: ${declared.value.join(', ').toLowerCase()}.`,
      href: '#antes-de-senar',
      link: closed.value ? 'Ver qué dice' : 'Qué revisar',
    })
  else if (value.flags.length)
    out.push({
      type: 'warning',
      text: `${CAR_FLAG_LABELS[value.flags[0]!]}.`,
      href: '#antes-de-senar',
      link: closed.value ? 'Ver más' : 'Qué revisar',
    })
  // Lo que sigue es para quien está por comprarlo.
  if (closed.value) return out
  if (recalls.value.length)
    out.push({
      type: 'warning',
      text:
        recalls.value.length === 1
          ? 'Hay una campaña de retiro que puede alcanzarlo.'
          : `Hay ${recalls.value.length} campañas de retiro que pueden alcanzarlo.`,
      href: '#antes-de-senar',
      link: 'Ver cuál',
    })
  // Lo que más le sirve a quien busca precio: hay uno igual que pide menos.
  const cheapest = rivals.value?.picks.find(pick => pick.kind === 'cheapest')
  if (rivals.value && cheapest)
    out.push({
      type: 'info',
      text: `${carRivalsText(rivals.value, value).title}, desde ${formatCarUsd(cheapest.car.priceUsd)}.`,
      href: '#iguales',
      link: 'Verlos',
    })
  if (value.currencyInferred)
    out.push({
      type: 'info',
      text: 'El aviso no dice la moneda: la dedujimos comparando con autos iguales.',
    })
  return out
})
/** Cuánto se estima que tarda en venderse: en uno que ya se fue, lo dice el aviso de arriba. */
const saleSpeed = computed(() => (closed.value ? null : (car.value?.saleSpeed ?? null)))
/** Los pasos antes de señar van siempre; en uno que ya no se ofrece, sólo lo que declaraba. */
const hasCheck = computed(
  () => !closed.value || !!(car.value?.risks?.length || car.value?.flags.length)
)
const hasPriceSection = computed(() => {
  const d = data.value
  const value = car.value
  return Boolean(
    d?.insight ||
    d?.cohort ||
    d?.priceHistory ||
    value?.reference ||
    saleSpeed.value ||
    againstOther.value
  )
})
/** El costo por mes con la misma cuenta con la que abre «Costos» (components/cars/OwnershipCosts.vue). */
const monthlyCost = computed(() => {
  const costs = data.value?.insight?.costs
  if (!costs) return null
  const choice = carCostChoiceFor(costPreference.value, key.value)
  const kmYear = choice?.km ?? costs.kmYear
  const items = carCostItems(costs, {
    kmYear,
    cover: choice?.cover ?? CAR_COST_DEFAULT.cover,
    ownInsuranceUyu: choice?.own?.annualUyu ?? 0,
    zone: choice?.zone ?? costs.insurance?.zone ?? null,
  })
  return vehicleCostSummary(items, kmYear).cashAnnualUyu / 12
})
/** El índice fijo: sólo las secciones que esta ficha tiene, con las mismas condiciones. */
const sections = computed(() => {
  const value = car.value
  const d = data.value
  if (!value || !d) return []
  return carSheetSections({
    description: !!sellerText.value,
    isNew: isNew.value,
    closed: !!closed.value,
    price: hasPriceSection.value
      ? { verdict: verdict.value?.label ?? null, cheaper: rivals.value?.cheaper ?? 0 }
      : null,
    check: hasCheck.value ? { declared: declared.value, recalls: recalls.value.length } : null,
    costs: d.insight?.costs ? { monthlyUyu: monthlyCost.value } : null,
    figures: figures.value,
    specs: value.specs && hasSpecSheet.value ? { equipment: !!equipmentGroups.value.length } : null,
    dealer: value.dealerOffer ?? null,
    opportunity: !!d.opportunity,
    ownership: hasOwnership.value
      ? { annualDrop: d.insight?.depreciation?.annualDrop ?? null }
      : null,
    modelInfo: d.modelInfo ? { videos: d.modelInfo.videos.length } : null,
    alternatives:
      hasPicks.value || similar.value.length
        ? { cars: newPicks.value.length + similar.value.length }
        : null,
  })
})
const breadcrumbs = computed(() => [
  isNew.value
    ? { title: 'Autos 0 km', to: localePath(CARS_NEW_PATH) }
    : { title: 'Autos usados', to: localePath(CARS_PATH) },
  ...(closed.value
    ? [{ title: 'Vendidos y retirados', to: localePath(closedPage('autos').path) }]
    : []),
  // Los precios del modelo son de usados.
  ...(data.value?.market && !isNew.value
    ? [
        {
          title: `${data.value.market.brand} ${data.value.market.model}`,
          to: localePath(carMarketPath(data.value.market.slug)),
        },
      ]
    : []),
  { title: data.value?.car.title ?? 'Aviso' },
])
const canonical = computed(() => `https://cambio-uruguay.com${carPath(key.value)}`)
/** Con su año, salvo un 0 km cuya web no lo dice. */
const nameOf = (value: PublicCarListing) =>
  value.yearInferred ? value.title : carTitleWithYear(value)
const title = computed(() => (car.value ? nameOf(car.value) : 'Aviso de auto'))
const description = computed(() =>
  car.value
    ? closed.value
      ? `${nameOf(car.value)}, ${formatCarKm(car.value.km)}: ya no se ofrece. Pedía ${priceText.value}.`
      : `${nameOf(car.value)}, ${formatCarKm(car.value.km)}: ${priceText.value}. Comparado contra avisos iguales en Uruguay.`
    : 'Aviso de auto en Uruguay.'
)

useSeoMeta({
  title: () => `${title.value} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonical,
  // An advert expires within weeks: the page helps decide, it does not belong in the index.
  robots: 'noindex, follow',
})

// Adverts are noindex, expire within weeks and number in the thousands: drawing a satori card per
// advert and per locale is the cost to avoid, so every advert shares the static autos card. It is
// set HERE and not as an `ogImage: { url }` route rule because nuxt-og-image 5.1.6 ignores `url`
// in route rules: its `app:rendered` plugin re-emits the generated per-page URL over it (see
// nuxt.config.ts and tests/unit/autosOgImage.test.ts). og-autos.png is 1200×630.
defineOgImage({ url: '/img/og-autos.png', width: 1200, height: 630 })

useHead(() => ({
  link: [{ rel: 'canonical', href: canonical.value }],
  script: car.value
    ? [
        {
          type: 'application/ld+json',
          innerHTML: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Car',
            name: car.value.title,
            brand: { '@type': 'Brand', name: car.value.brand },
            model: car.value.model,
            ...(car.value.yearInferred ? {} : { vehicleModelDate: String(car.value.year) }),
            ...(car.value.km !== null
              ? {
                  mileageFromOdometer: {
                    '@type': 'QuantitativeValue',
                    value: car.value.km,
                    unitCode: 'KMT',
                  },
                }
              : {}),
            ...(gallery.value.length ? { image: gallery.value } : {}),
            ...(car.value.body ? { bodyType: CAR_BODY_LABELS[car.value.body.type] } : {}),
            ...(car.value.color ? { color: CAR_COLOR_LABELS[car.value.color] } : {}),
            ...(car.value.doors ? { numberOfDoors: car.value.doors } : {}),
            ...(car.value.fuel ? { fuelType: CAR_FUEL_LABELS[car.value.fuel] } : {}),
            ...(car.value.transmission
              ? { vehicleTransmission: CAR_TRANSMISSION_LABELS[car.value.transmission] }
              : {}),
            ...(car.value.engine || car.value.specs?.powerHp
              ? {
                  vehicleEngine: {
                    '@type': 'EngineSpecification',
                    ...(car.value.engine ? { engineDisplacement: car.value.engine } : {}),
                    ...(car.value.specs?.powerHp
                      ? {
                          enginePower: {
                            '@type': 'QuantitativeValue',
                            value: car.value.specs.powerHp,
                            unitCode: 'BHP',
                          },
                        }
                      : {}),
                  },
                }
              : {}),
            ...(car.value.specs?.seats ? { seatingCapacity: car.value.specs.seats } : {}),
            ...(car.value.specs?.gears ? { numberOfForwardGears: car.value.specs.gears } : {}),
            ...(car.value.specs?.drivetrain
              ? { driveWheelConfiguration: CAR_DRIVETRAIN_LABELS[car.value.specs.drivetrain] }
              : {}),
            ...(car.value.specs?.fuelTankL
              ? {
                  fuelCapacity: {
                    '@type': 'QuantitativeValue',
                    value: car.value.specs.fuelTankL,
                    unitCode: 'LTR',
                  },
                }
              : {}),
            url: canonical.value,
            // Ya no hay oferta que declarar.
            ...(closed.value
              ? {}
              : {
                  offers: {
                    '@type': 'Offer',
                    price: car.value.price,
                    priceCurrency: car.value.currency,
                    url: car.value.permalink,
                    itemCondition: `https://schema.org/${isNew.value ? 'New' : 'Used'}Condition`,
                  },
                }),
          }),
        },
      ]
    : [],
}))
</script>

<style scoped>
/* La ficha arma su ritmo con un solo juego de distancias (DESIGN.md, Layout): 8 px dentro de un
   grupo, 24 px entre grupos de la cabecera, y una línea con 32 px de cada lado entre secciones. */
.car-page__hero {
  display: grid;
  gap: 24px;
}
.car-page__media {
  display: grid;
  gap: 12px;
  align-content: start;
  min-width: 0;
}
.car-page__summary {
  display: grid;
  gap: 24px;
  align-content: start;
  min-width: 0;
}
.car-page__heading {
  display: grid;
  gap: 12px;
}
.car-page__price {
  display: grid;
  gap: 4px;
}
.car-page__price-note {
  margin: 0;
  font-size: var(--cu-font-list);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-page__verdict {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-top: 8px;
}
.car-page__verdict-text {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.5;
}
.car-page__notices {
  display: grid;
  gap: 8px;
}
/* El de comparar trae el margen de las tarjetas; acá va a la altura del botón del aviso. */
.car-page__actions .car-compare-link {
  align-self: stretch;
  margin-top: 0;
}
.car-page__facts {
  display: grid;
  gap: 8px;
}
.car-page__fine {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-page__nav {
  margin-top: var(--cu-block-gap);
}
.car-page__section {
  margin-top: var(--cu-block-gap);
  padding-top: var(--cu-block-gap);
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.car-page__nav + .car-page__sections > .car-page__section:first-child {
  margin-top: 0;
  border-top: 0;
}
.car-page__subtitle {
  margin: 0 0 8px;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
}
.car-page__check {
  display: grid;
  gap: 16px;
}
/* En la grilla los márgenes no se colapsan: el margen de navegador del párrafo se sumaba al hueco. */
.car-page__check > p {
  margin-block: 0;
}
.car-page__provenance {
  margin-top: var(--cu-section-gap);
}
.car-page__reference {
  margin-top: 16px;
}
/* Un grupo dentro de una sección (el historial bajo el precio, los parecidos bajo las alternativas):
   el aire entre grupos, 24 px. */
.car-page__group {
  margin-top: 24px;
}
/* El precio contra los comparables y, al lado, los iguales que piden menos: en el teléfono, apilados. */
.car-page__price-grid,
.car-page__side,
.car-page__pair {
  display: grid;
  gap: 24px;
  align-items: start;
}
.car-page__equipment {
  margin-top: 24px;
}
.car-page :deep(.car-page__bar-note--low) {
  color: var(--cu-success-ink);
}
.car-page :deep(.car-page__bar-note--fair) {
  color: var(--cu-info-ink);
}
.car-page :deep(.car-page__bar-note--high) {
  color: var(--cu-warning-ink);
}
.car-declared {
  display: grid;
  gap: 16px;
}
.car-declared__list {
  overflow: hidden;
}
.car-declared__item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px;
  padding: 16px;
}
.car-declared__item + .car-declared__item {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.car-declared__icon {
  color: var(--cu-warning-ink);
}
.car-declared__body {
  display: grid;
  gap: 8px;
}
.car-declared__label {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.5;
}
.car-declared__quote {
  display: grid;
  gap: 4px;
  margin: 0;
  font-size: 0.95rem;
}
.car-declared__check {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px;
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
}
/* Seguridad y consumo apilados en la columna angosta, con el mismo aire que la grilla. */
.car-figures {
  display: grid;
  gap: 16px;
  align-items: start;
}
.car-figures__stack {
  display: grid;
  gap: 16px;
  align-content: start;
}
.car-figures__stack:empty {
  display: none;
}
.car-specs {
  display: grid;
  gap: 24px;
}
.car-equipment {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.car-equipment__item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px 4px 8px;
  font-size: 0.8rem;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 999px;
}
.car-equipment__item--missing {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
@media (min-width: 600px) {
  /* Los repuestos en venta llegan después: hasta que una columna tenga algo, la otra va entera. */
  .car-figures:not(:has(> .car-figures__stack:empty)) {
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  }
}
@media (min-width: 960px) {
  .car-page__hero {
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    gap: 40px;
  }
  /* La galería acompaña mientras se leen los datos de al lado. */
  .car-page__media {
    position: sticky;
    top: 80px;
  }
  .car-page__price-grid {
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    gap: 40px;
  }
  .car-page__pair {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  }
  .car-specs {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
    align-items: start;
  }
}
</style>
