<template>
  <VContainer class="page py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Precios de supermercado', disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <header class="hero on-dark mb-8">
      <p class="eyebrow">Precios de góndola · {{ freshnessLabel }}</p>
      <h1 class="text-h4 text-md-h3 font-weight-bold mb-3">Precios de supermercado en Uruguay</h1>
      <p v-if="hasData" class="hero-lead text-body-1 mb-4">
        Compará el precio de <strong>{{ articleCount }} artículos</strong> en supermercados,
        autoservicios y farmacias de {{ departmentsLabel }}, con lo que los comercios declaran al
        <strong>SIPC</strong>, el sistema oficial de precios del Ministerio de Economía y Finanzas.
        Cada precio dice de qué día es.
      </p>
      <p v-else class="hero-lead text-body-1 mb-4">
        Compará precios de góndola con lo que los comercios declaran al <strong>SIPC</strong>, el
        sistema oficial de precios del Ministerio de Economía y Finanzas.
      </p>
      <div class="d-flex flex-wrap ga-2 cu-actions">
        <VBtn color="white" variant="flat" size="small" prepend-icon="mdi-magnify" href="#buscador">
          Buscar un producto
        </VBtn>
        <VBtn
          v-if="hasSummary"
          variant="outlined"
          size="small"
          prepend-icon="mdi-trophy-outline"
          href="#resumen"
        >
          Qué súper es más barato
        </VBtn>
        <VBtn variant="outlined" size="small" prepend-icon="mdi-basket-outline" href="#canasta">
          La canasta
        </VBtn>
        <VBtn variant="text" size="small" prepend-icon="mdi-scale-balance" href="#metodo">
          Cómo se mide
        </VBtn>
      </div>
    </header>

    <VAlert
      v-if="!hasData"
      type="info"
      variant="tonal"
      density="comfortable"
      icon="mdi-database-clock-outline"
      class="mb-8"
    >
      Todavía no hay una lectura guardada. El barrido corre una vez por día; cuando termine, esta
      página muestra los precios y la canasta.
    </VAlert>

    <template v-else>
      <!-- Resumen: la respuesta en frases, antes que las tablas -->
      <section v-if="hasSummary" id="resumen" class="mb-10">
        <h2 class="text-h5 font-weight-bold mb-2">Qué supermercado es más barato</h2>
        <p class="text-body-2 text-medium-emphasis mb-4">
          Lectura del {{ summary.dayLabel }}, con la canasta de {{ basket?.basketItems }} artículos
          contra la mediana del país.
        </p>
        <div class="precios-kpis mb-4">
          <div v-if="summary.chains" class="cu-panel pa-4 precios-kpi">
            <StatTile
              label="Cadena más barata"
              :value="namesLabel(summary.chains.lowest.names)"
              :note="preciosLevelText(summary.chains.lowest.ratio)"
            />
            <a href="#cadenas" class="cu-link precios-kpi__link">Ver la tabla</a>
          </div>
          <div v-if="summary.depts" class="cu-panel pa-4 precios-kpi">
            <StatTile
              label="Departamento más barato"
              :value="namesLabel(summary.depts.lowest.names)"
              :note="preciosLevelText(summary.depts.lowest.ratio)"
            />
            <a href="#departamentos" class="cu-link precios-kpi__link">Ver la tabla</a>
          </div>
          <div v-if="summary.cheapestStore" class="cu-panel pa-4 precios-kpi">
            <StatTile
              label="Local más barato"
              :value="summary.cheapestStore.label"
              :note="
                [summary.cheapestStore.department, preciosLevelText(summary.cheapestStore.ratio)]
                  .filter(Boolean)
                  .join(' · ')
              "
            />
            <a
              v-if="cheapestStoreRow"
              :href="localePath(storePagePath(cheapestStoreRow))"
              class="cu-link precios-kpi__link"
              aria-haspopup="dialog"
              @click.prevent="openStore(cheapestStoreRow)"
            >
              Ver el local
            </a>
          </div>
          <div v-if="summary.basketCost" class="cu-panel pa-4 precios-kpi">
            <StatTile
              label="La canasta"
              :value="preciosPesos(summary.basketCost.total)"
              :note="basketKpiNote"
            />
            <a href="#canasta-articulos" class="cu-link precios-kpi__link">
              Ver artículo por artículo
            </a>
          </div>
        </div>

        <VExpansionPanels multiple class="precios-method">
          <VExpansionPanel eager>
            <VExpansionPanelTitle>El resumen en frases</VExpansionPanelTitle>
            <VExpansionPanelText>
              <ul class="precios-resumen text-body-1 mb-0">
                <li v-if="summaryLines.chains">
                  <strong>Por cadena:</strong> {{ summaryLines.chains }}
                  <a href="#cadenas">Ver la tabla</a>
                </li>
                <li v-if="summaryLines.depts">
                  <strong>Por departamento:</strong> {{ summaryLines.depts }}
                  <a href="#departamentos">Ver la tabla</a>
                </li>
                <li v-if="summaryLines.montevideo">
                  <strong>Montevideo:</strong> {{ summaryLines.montevideo }}
                </li>
                <li v-if="summaryLines.cheapest">
                  <strong
                    >El local comparable más barato<template v-if="basket?.qualifiedStores">
                      de {{ basket.qualifiedStores }}</template
                    >:</strong
                  >
                  {{ summaryLines.cheapest }}
                </li>
                <li v-if="summaryLines.basket">
                  <strong>La canasta:</strong> {{ summaryLines.basket }}
                  <a href="#canasta-articulos">Ver artículo por artículo</a>
                </li>
              </ul>
            </VExpansionPanelText>
          </VExpansionPanel>
          <VExpansionPanel eager>
            <VExpansionPanelTitle
              >Qué es el nivel de precios y por qué la mediana</VExpansionPanelTitle
            >
            <VExpansionPanelText>
              <p class="text-body-2 mb-0 cu-measure">
                El nivel de precios compara lo que cobra cada local por los artículos de la canasta
                que declara con la mediana del país de esos mismos artículos. La mediana de cada
                artículo se calcula con todos los comercios que lo declaran, también farmacias y
                autoservicios, y no sólo con los locales comparables<template v-if="nationalLevel"
                  >; el local comparable mediano queda {{ nationalLevel }}</template
                >. Se usa la mediana y no el promedio porque el precio de un mismo producto llega a
                abrirse {{ maxSpreadLabel }} entre el local más barato y el más caro.
              </p>
            </VExpansionPanelText>
          </VExpansionPanel>
          <VExpansionPanel eager>
            <VExpansionPanelTitle>
              La canasta de {{ basket?.basketItems }} artículos y el 70 % de cobertura
            </VExpansionPanelTitle>
            <VExpansionPanelText>
              <p class="text-body-2 mb-0 cu-measure">
                <template v-if="basket?.qualifiedStores">
                  <strong>{{ basket.qualifiedStores }}</strong> locales declaran al menos el 70 % de
                  una canasta fija de {{ basket.basketItems }} artículos y son los que se comparan
                  entre sí.
                </template>
                Un local que declara menos no recibe un nivel parecido: sumar sólo lo que declara le
                bajaría el total por faltarle productos, no por ser barato.
                <template v-if="mostDeclared">
                  El artículo más declarado del catálogo lo informan {{ mostDeclared }} locales.
                </template>
              </p>
            </VExpansionPanelText>
          </VExpansionPanel>
          <VExpansionPanel eager>
            <VExpansionPanelTitle>Vale para esta canasta y este día</VExpansionPanelTitle>
            <VExpansionPanelText>
              <p class="text-body-2 mb-0 cu-measure">
                Es un nivel de precios sobre la canasta y la lectura del {{ summary.dayLabel }}, no
                un veredicto sobre una cadena ni sobre todo lo que vende un local. Mañana, con otra
                lectura, el orden puede cambiar.
              </p>
            </VExpansionPanelText>
          </VExpansionPanel>
          <VExpansionPanel eager>
            <VExpansionPanelTitle>Precios de más de dos semanas</VExpansionPanelTitle>
            <VExpansionPanelText>
              <p class="text-body-2 mb-0 cu-measure">
                Cada precio dice <strong>de qué día es</strong>: una góndola que no se actualiza
                hace más de dos semanas se muestra con su fecha, pero no puede encabezar un «más
                barato» ni cuenta para el nivel de un local.
              </p>
            </VExpansionPanelText>
          </VExpansionPanel>
        </VExpansionPanels>
      </section>

      <!-- Buscador -->
      <section id="buscador" class="mb-10">
        <h2 class="text-h5 font-weight-bold mb-2">Buscá un producto</h2>
        <p class="text-body-2 text-medium-emphasis mb-3">
          {{ articleCount }} artículos con precio mínimo, mediana y máximo del país. La diferencia
          entre el más barato y el más caro del mismo producto llega a
          <strong>{{ maxSpreadLabel }}</strong
          >, así que la mediana dice más que el promedio. Tocá cualquier columna para ordenar.
        </p>

        <div class="d-flex flex-wrap align-center ga-2 mb-4">
          <span class="text-caption text-medium-emphasis mr-1">Atajos:</span>
          <VBtn
            v-for="preset in articlePresets"
            :key="preset.label"
            size="small"
            variant="tonal"
            color="primary"
            :prepend-icon="preset.icon"
            @click="applyPreset(preset.state)"
          >
            {{ preset.label }}
          </VBtn>
        </div>

        <div class="precios-toolbar mb-3">
          <VTextField
            v-model="articleTable.q"
            label="Aceite, yerba, pañales, shampoo…"
            prepend-inner-icon="mdi-magnify"
            variant="outlined"
            density="comfortable"
            clearable
            hide-details
            class="precios-toolbar__search"
            @click:clear="articleTable.q = ''"
          />
          <div class="precios-toolbar__sort">
            <VSelect
              :model-value="articleTable.orden"
              :items="articleSortItems"
              label="Ordenar por"
              variant="outlined"
              density="comfortable"
              hide-details
              @update:model-value="selectArticleSort"
            />
            <VBtn
              variant="outlined"
              :icon="articleTable.dir === 'asc' ? 'mdi-sort-ascending' : 'mdi-sort-descending'"
              :aria-label="
                articleTable.dir === 'asc'
                  ? 'De menor a mayor. Tocá para invertir.'
                  : 'De mayor a menor. Tocá para invertir.'
              "
              @click="articleTable.dir = articleTable.dir === 'asc' ? 'desc' : 'asc'"
            />
          </div>
        </div>

        <VChipGroup
          :model-value="articleTable.rubro || undefined"
          column
          filter
          selected-class="text-primary"
          aria-label="Filtrar por rubro"
          class="mb-1"
          @update:model-value="setRubro"
        >
          <VChip
            v-for="category in categoryChips"
            :key="category.id"
            :value="category.id"
            size="small"
            variant="outlined"
          >
            {{ category.label }} · {{ category.count }}
          </VChip>
        </VChipGroup>

        <VSwitch
          v-model="articleTable.muestra"
          color="primary"
          density="compact"
          hide-details
          inset
          class="mb-2"
          :label="`Sólo artículos que declaran ${PRECIOS_MIN_OBSERVATIONS} locales o más`"
        />

        <p class="text-body-2 mb-3 d-flex flex-wrap align-center ga-2" aria-live="polite">
          <span>
            <strong>{{ filteredArticles.length }}</strong> de {{ articleCount }} artículos ·
            ordenados por {{ articleSortSummary }}
          </span>
          <VBtn
            v-if="articleFiltersActive"
            variant="text"
            size="small"
            prepend-icon="mdi-filter-remove-outline"
            @click="resetArticleTable"
          >
            Limpiar filtros
          </VBtn>
        </p>

        <!-- Siete columnas no entran en un teléfono acostado: tarjetas hasta 960 px (cu-stack-md).
             El orden lo da la barra de arriba («Ordenar por» y el sentido), que sirve igual con la
             tabla apilada; por eso no es un VDataTable, que traería un segundo selector de orden. -->
        <div class="table-scroll">
          <VTable density="comfortable" class="cu-mobile-cards cu-stack-md cu-roomy">
            <thead>
              <tr>
                <PreciosSortTh
                  v-for="column in articleColumns"
                  :key="column.key"
                  :label="column.label"
                  :sort-key="column.key"
                  :current="articleTable.orden"
                  :dir="articleTable.dir"
                  :align="column.key === 'nombre' ? 'left' : 'right'"
                  @sort="headerArticleSort"
                />
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in visibleArticles" :key="row.articleId">
                <td data-label="">
                  <div class="precios-name">
                    <PreciosArticleThumb
                      :image="row.image"
                      :name="row.name"
                      @open="openArticle(row)"
                    />
                    <div>
                      <NuxtLink
                        class="cu-target"
                        :to="localePath(`/precio/${preciosSlug(row.name)}`)"
                      >
                        {{ row.name }}
                      </NuxtLink>
                      <span class="d-block text-caption text-medium-emphasis">
                        {{
                          [row.unitRaw, preciosCategoryLabel(preciosCategory(row))]
                            .filter(Boolean)
                            .join(' · ')
                        }}
                      </span>
                      <VChip
                        v-if="bestInGroup.has(row.articleId)"
                        size="x-small"
                        color="success"
                        variant="tonal"
                        prepend-icon="mdi-trophy-outline"
                        class="mt-1"
                      >
                        mejor precio por {{ perUnitShort(row) }} de
                        {{ bestInGroup.get(row.articleId) }}
                        marcas
                      </VChip>
                    </div>
                  </div>
                </td>
                <td data-label="Más barato" class="text-right">{{ money(row.min) }}</td>
                <td data-label="Mediana" class="text-right font-weight-medium">
                  {{ money(row.p50) }}
                </td>
                <td data-label="Más caro" class="text-right">{{ money(row.max) }}</td>
                <td data-label="Por litro o kilo" class="text-right">{{ perUnitLabel(row) }}</td>
                <td data-label="Ahorro buscando" class="text-right">
                  {{ savingsLabel(row) }}
                  <span
                    v-if="row.p10 && hasSavings(row)"
                    class="d-block text-caption text-medium-emphasis"
                  >
                    {{ money(row.p10) }} en el 10 % más barato
                  </span>
                </td>
                <td data-label="Locales" class="text-right">
                  {{ row.n }}
                  <span
                    v-if="(row.n ?? 0) < PRECIOS_MIN_OBSERVATIONS"
                    class="d-block text-caption text-medium-emphasis"
                  >
                    muestra chica
                  </span>
                </td>
              </tr>
            </tbody>
          </VTable>
        </div>

        <p v-if="filteredArticles.length > visibleArticles.length" class="mt-3">
          <VBtn variant="text" size="small" @click="showAll = true">
            Ver los {{ filteredArticles.length }} artículos
          </VBtn>
        </p>
        <p v-if="!filteredArticles.length" class="text-body-2 text-medium-emphasis mt-3">
          Ningún artículo del catálogo oficial coincide con esos filtros.
          <a href="#buscador" @click.prevent="resetArticleTable">Ver todos</a>.
        </p>
        <p class="text-caption text-medium-emphasis mt-3 mb-0" style="max-width: 75ch">
          <strong>Por litro o kilo</strong>: la mediana llevada a la misma unidad, para comparar
          envases distintos. <strong>Ahorro buscando</strong>: cuánto menos que la mediana paga
          quien compra en el 10 % de locales más baratos. Se mide contra ese 10 % y no contra el
          mínimo, porque el mínimo puede ser una góndola quieta o un error de carga.
        </p>
      </section>

      <AssistantCta topic="super" class="mb-10" />

      <!-- Canasta -->
      <section v-if="basket" id="canasta" class="mb-10">
        <h2 class="text-h5 font-weight-bold mb-2">La canasta, y qué se puede comparar</h2>
        <p class="text-body-2 text-medium-emphasis mb-4">
          Una canasta fija de <strong>{{ basket.basketItems }} artículos</strong> fijada el
          {{ preciosDayLabel(basket.basketPinnedAt) }}. Se calcula sólo con precios observados:
          <strong>{{ basket.qualifiedStores }} locales</strong> declaran al menos el 70 % de ella y
          por eso entran en la comparación; los demás dicen "muestra insuficiente" en lugar de un
          número que parece comparable y no lo es.
        </p>

        <template v-if="summary.basketCost">
          <h3 id="canasta-articulos" class="text-subtitle-1 font-weight-bold mb-2">
            Qué hay en la canasta y cuánto cuesta
          </h3>
          <p class="text-body-2 mb-3" style="max-width: 75ch">
            <template v-if="summary.basketCost.itemsPriced < summary.basketCost.items">
              {{ summary.basketCost.itemsPriced }} de los {{ summary.basketCost.items }} artículos
              tienen precio en la lectura del {{ summary.dayLabel }} y suman
              <strong>{{ preciosPesos(summary.basketCost.total) }}</strong> a precio mediano del
              país: es un total <strong>parcial</strong
              ><template v-if="basketTotals?.missing.length">
                (falta {{ basketTotals.missing.join(', ') }})</template
              >.
            </template>
            <template v-else>
              Los {{ summary.basketCost.items }} artículos de la canasta cuestan
              <strong>{{ preciosPesos(summary.basketCost.total) }}</strong> a precio mediano del
              país en la lectura del {{ summary.dayLabel
              }}<template v-if="summary.basketCost.foodItems && summary.basketCost.nonFoodItems"
                >: {{ preciosPesos(summary.basketCost.food) }} los
                {{ summary.basketCost.foodItems }} alimentos y
                {{ preciosPesos(summary.basketCost.nonFood) }} los
                {{ summary.basketCost.nonFoodItems }} de limpieza e higiene</template
              >.
            </template>
            Para cada necesidad se eligió el artículo que más locales declaraban el
            {{ preciosDayLabel(basket.basketPinnedAt) }}, y las cantidades son un supuesto fijo,
            pensado como el consumo de un mes de dos personas.
            <strong>No es lo que gasta un hogar:</strong> la canasta no tiene leche, pan fresco ni
            legumbres, y las cantidades sirven para comparar locales, no para presupuestar.
          </p>

          <div v-if="basketTotals" class="table-scroll mb-3">
            <VTable density="comfortable" class="cu-mobile-cards cu-roomy">
              <thead>
                <tr>
                  <th class="text-left">Artículo</th>
                  <th class="text-right">Precio mediano</th>
                  <th class="text-right">Cantidad</th>
                  <th class="text-right">Subtotal</th>
                  <th class="text-right">Locales</th>
                </tr>
              </thead>
              <tbody v-for="group in basketGroups" :key="group.label">
                <tr class="precios-basket__group">
                  <td data-label="" colspan="5">
                    {{ group.label }} · {{ group.lines.length }} artículos ·
                    {{ preciosPesos(group.subtotal) }}
                  </td>
                </tr>
                <tr v-for="line in group.lines" :key="line.articleId">
                  <td data-label="">
                    <div class="precios-name">
                      <PreciosArticleThumb
                        :image="articleById.get(line.articleId)?.image"
                        :name="line.name"
                        :size="40"
                        @open="openArticle(articleById.get(line.articleId))"
                      />
                      <div>
                        <NuxtLink v-if="line.slug" :to="localePath(`/precio/${line.slug}`)">
                          {{ line.name }}
                        </NuxtLink>
                        <template v-else>{{ line.name }}</template>
                        <span v-if="line.pack" class="d-block text-caption text-medium-emphasis">
                          {{ line.pack }}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td data-label="Precio mediano" class="text-right">
                    {{ line.median === null ? 'sin precio' : money(line.median) }}
                  </td>
                  <td data-label="Cantidad" class="text-right">× {{ line.qty }}</td>
                  <td data-label="Subtotal" class="text-right font-weight-medium">
                    {{ line.subtotal === null ? '—' : money(line.subtotal) }}
                  </td>
                  <td data-label="Locales" class="text-right">{{ line.n || '—' }}</td>
                </tr>
              </tbody>
              <tbody>
                <tr class="precios-basket__group">
                  <td data-label="" colspan="5">
                    Total{{ basketTotals.missing.length ? ' parcial' : '' }}:
                    {{ preciosPesos(summary.basketCost.total) }}
                  </td>
                </tr>
              </tbody>
            </VTable>
          </div>
          <p class="text-body-2 text-medium-emphasis mb-3" style="max-width: 75ch">
            La Canasta Básica Alimentaria la calcula el INE con otra metodología. Para armar un
            presupuesto, usá la
            <NuxtLink :to="localePath('/herramientas/costo-de-vida')"
              >calculadora de costo de vida</NuxtLink
            >.
          </p>
          <p v-if="workedExample" class="text-body-2 mb-5" style="max-width: 75ch">
            <strong>Cómo se lee el nivel de un local:</strong> {{ workedExample }}
          </p>
        </template>

        <VAlert
          type="info"
          variant="tonal"
          density="comfortable"
          icon="mdi-information-outline"
          class="mb-5"
        >
          <p class="mb-1 font-weight-medium">Por qué no hay un total por supermercado</p>
          <p class="text-body-2 mb-0">
            Ningún local del país declara los {{ basket.basketItems }} artículos. Sumar sólo lo que
            cada uno declara le baja el total al que le <em>faltan</em> productos, no al que es
            barato: medido, la correlación entre cobertura y total crudo es <strong>0,842</strong>,
            y de los diez "más baratos" por total sólo uno sigue estando entre los diez más baratos
            cuando se compara bien. Así que se publica cuánto cobra cada local por
            <strong>los artículos que sí declara</strong>, contra la mediana del país de
            <strong>esos mismos</strong> artículos.
          </p>
        </VAlert>

        <h3 id="locales-canasta" class="text-subtitle-1 font-weight-bold mb-2">
          Dónde la canasta sale más barata
        </h3>
        <div class="precios-toolbar mb-3">
          <VSelect
            v-model="storeDept"
            :items="storeDeptItems"
            label="Departamento"
            prepend-inner-icon="mdi-map-marker-outline"
            variant="outlined"
            density="comfortable"
            hide-details
            class="precios-toolbar__search"
          />
          <div class="precios-toolbar__sort">
            <VSelect
              :model-value="storeSort.orden"
              :items="storeSortItems"
              label="Ordenar por"
              variant="outlined"
              density="comfortable"
              hide-details
              @update:model-value="selectStoreSort"
            />
            <VBtn
              variant="outlined"
              :icon="storeSort.dir === 'asc' ? 'mdi-sort-ascending' : 'mdi-sort-descending'"
              :aria-label="
                storeSort.dir === 'asc'
                  ? 'De menor a mayor. Tocá para invertir.'
                  : 'De mayor a menor. Tocá para invertir.'
              "
              @click="storeSort.dir = storeSort.dir === 'asc' ? 'desc' : 'asc'"
            />
          </div>
        </div>
        <p class="text-body-2 text-medium-emphasis mb-3" aria-live="polite">{{ storeListNote }}</p>
        <!-- Los encabezados ordenables no parten renglón y a 640 px la tabla medía 576 px en 569:
             tarjetas hasta 960 px, con el orden de la barra de arriba, como la de artículos. -->
        <div class="table-scroll mb-2">
          <VTable density="comfortable" class="cu-mobile-cards cu-stack-md cu-roomy">
            <thead>
              <tr>
                <PreciosSortTh
                  v-for="column in storeColumns"
                  :key="column.key"
                  :label="column.label"
                  :sort-key="column.key"
                  :current="storeSort.orden"
                  :dir="storeSort.dir"
                  :align="column.align"
                  @sort="headerStoreSort"
                />
              </tr>
            </thead>
            <tbody>
              <tr v-for="store in visibleStores" :key="store.storeId">
                <td data-label="">
                  <a
                    :href="localePath(storePagePath(store))"
                    class="cu-link"
                    aria-haspopup="dialog"
                    @click.prevent="openStore(store)"
                    >{{ store.storeName }}</a
                  >
                  <span v-if="store.address" class="d-block text-caption text-medium-emphasis">
                    {{ store.address }}
                  </span>
                </td>
                <td data-label="Departamento">{{ store.department || '—' }}</td>
                <td data-label="Nivel de precios" class="text-right">
                  <strong>{{ preciosLevelLabel(store.ratio) }}</strong>
                </td>
                <td data-label="Cobertura" class="text-right">
                  {{ Math.round(store.coverage * 100) }} %
                </td>
              </tr>
            </tbody>
          </VTable>
        </div>
        <p v-if="sortedStores.length > visibleStores.length" class="mb-6">
          <VBtn variant="text" size="small" @click="showAllStores = true">
            Ver los {{ sortedStores.length }} locales
          </VBtn>
        </p>
        <p v-else-if="!sortedStores.length" class="text-body-2 text-medium-emphasis mb-6">
          Ningún local de {{ storeDept }} declara hoy el 70 % de la canasta.
        </p>
        <div v-else class="mb-6" />

        <h3 id="departamentos" class="text-subtitle-1 font-weight-bold mb-2">Por departamento</h3>
        <p class="text-body-2 text-medium-emphasis mb-3">
          {{ rankedDepartments.length }} de 19 departamentos tienen muestra suficiente. Los otros
          {{ unrankedDepartments.length }} no: el catálogo oficial tiene
          {{ thinnestDepartmentNote }}, y con eso no hay ranking honesto.
        </p>
        <div class="table-scroll mb-4">
          <VTable density="comfortable" class="cu-mobile-cards cu-roomy">
            <thead>
              <tr>
                <PreciosSortTh
                  v-for="column in scopeColumns('Departamento')"
                  :key="column.key"
                  :label="column.label"
                  :sort-key="column.key"
                  :current="deptSort.orden"
                  :dir="deptSort.dir"
                  :align="column.align"
                  @sort="sortDepts"
                />
                <th v-if="hasRankedStores">Local más barato</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="scope in rankedDepartments" :key="scope.scope">
                <td data-label="">{{ scopeName(scope.scope) }}</td>
                <td data-label="Nivel de precios" class="text-right">
                  {{ preciosLevelLabel(scope.median) }}
                </td>
                <td data-label="Locales" class="text-right">{{ scope.stores }}</td>
                <td v-if="hasRankedStores" data-label="Local más barato">
                  <template v-if="cheapestByDept.get(scopeName(scope.scope))">
                    <a
                      :href="localePath(storePagePath(cheapestByDept.get(scopeName(scope.scope))!))"
                      class="cu-link"
                      aria-haspopup="dialog"
                      @click.prevent="openStore(cheapestByDept.get(scopeName(scope.scope))!)"
                      >{{ cheapestByDept.get(scopeName(scope.scope))?.storeName }}</a
                    >
                    <span class="d-block text-caption text-medium-emphasis">
                      {{ preciosLevelLabel(cheapestByDept.get(scopeName(scope.scope))?.ratio) }}
                    </span>
                  </template>
                  <VBtn
                    variant="text"
                    size="small"
                    density="comfortable"
                    append-icon="mdi-arrow-right"
                    class="cu-btn-flush"
                    @click="showDeptStores(scopeName(scope.scope))"
                  >
                    Ver locales
                  </VBtn>
                </td>
              </tr>
            </tbody>
          </VTable>
        </div>
        <p v-if="unrankedDepartments.length" class="text-body-2 text-medium-emphasis mb-6">
          Sin muestra suficiente:
          {{ unrankedDepartments.map(s => `${scopeName(s.scope)} (${s.stores})`).join(', ') }}.
        </p>

        <h3 id="cadenas" class="text-subtitle-1 font-weight-bold mb-2">Por cadena</h3>
        <p class="text-body-2 text-medium-emphasis mb-3">
          Sólo las cadenas con al menos 5 locales que declaren el 70 % de la canasta. Es un nivel de
          precios sobre esta canasta y este día, no un veredicto sobre la cadena.
        </p>
        <div class="table-scroll">
          <VTable density="comfortable" class="cu-mobile-cards">
            <thead>
              <tr>
                <PreciosSortTh
                  v-for="column in scopeColumns('Cadena')"
                  :key="column.key"
                  :label="column.label"
                  :sort-key="column.key"
                  :current="chainSort.orden"
                  :dir="chainSort.dir"
                  :align="column.align"
                  @sort="sortChains"
                />
              </tr>
            </thead>
            <tbody>
              <tr v-for="scope in rankedChains" :key="scope.scope">
                <td data-label="">
                  {{ preciosChainLabel(scopeName(scope.scope), rankedStores) }}
                </td>
                <td data-label="Nivel de precios" class="text-right">
                  {{ preciosLevelLabel(scope.median) }}
                </td>
                <td data-label="Locales" class="text-right">{{ scope.stores }}</td>
              </tr>
            </tbody>
          </VTable>
        </div>
      </section>

      <!-- Quien compara la góndola también compara lo que pide: Antojo, precios de platos -->
      <AntojoPromo placement="supermercado" content="precios-de-supermercado" class="mb-10" />

      <!-- Método -->
      <section id="metodo" class="mb-10">
        <h2 class="text-h5 font-weight-bold mb-3">Cómo se mide, y qué se descarta</h2>
        <VRow>
          <VCol v-for="card in methodCards" :key="card.title" cols="12" md="6">
            <VCard variant="outlined" class="pa-4 h-100">
              <p class="text-subtitle-2 font-weight-bold mb-1">{{ card.title }}</p>
              <p class="text-body-2 mb-0" v-html="card.body" />
            </VCard>
          </VCol>
        </VRow>
      </section>

      <FaqSection :items="faqItems" heading="Preguntas frecuentes" :expanded="true" class="mb-10" />

      <section class="mb-4">
        <h2 class="text-h5 font-weight-bold mb-3">Seguí con el resto del presupuesto</h2>
        <VRow>
          <VCol v-for="link in relatedLinks" :key="link.to" cols="12" sm="6" md="4">
            <VCard variant="outlined" class="pa-4 h-100" :to="localePath(link.to)">
              <p class="text-subtitle-2 font-weight-bold mb-1">{{ link.title }}</p>
              <p class="text-body-2 text-medium-emphasis mb-0">{{ link.body }}</p>
            </VCard>
          </VCol>
        </VRow>
      </section>
    </template>

    <PreciosArticleDialog v-model:open="articleOpen" :article="articleShown" :day="data?.day" />
    <PreciosStoreDialog v-model:open="storeOpen" :store="storeShown" />
  </VContainer>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { DIRECTORIOS_HUB, directoriosHubListItem } from '~/utils/directorios'
import type { FaqItem } from '~/utils/faqAnswers'
import {
  PRECIOS_MIN_OBSERVATIONS,
  preciosSlug,
  preciosSpread,
  type PreciosArticleRow,
} from '~/utils/preciosCatalog'
import {
  PRECIOS_ARTICLE_SORTS,
  PRECIOS_ARTICLE_TABLE_DEFAULTS,
  PRECIOS_CATEGORIES,
  PRECIOS_RANKED_SORTS,
  preciosArticleQueryFromState,
  preciosArticleStateFromQuery,
  preciosBestPerUnitInGroup,
  preciosCategory,
  preciosCategoryCounts,
  preciosCategoryLabel,
  preciosFilterArticles,
  preciosMedianPerUnit,
  preciosSavings,
  preciosSortArticles,
  preciosSortBy,
  preciosSortRankedStores,
  type PreciosArticleSortKey,
  type PreciosArticleTableState,
  type PreciosCategoryId,
  type PreciosRankedSortKey,
  type PreciosRankedStore,
  type PreciosSortDir,
} from '~/utils/preciosTable'
import {
  PRECIOS_BASKET_ITEMS,
  PRECIOS_BASKET_VERSION,
  preciosBasketLines,
  preciosBasketMatches,
  preciosBasketTotals,
} from '~/utils/preciosBasket'
import {
  PRECIOS_ARCHIVE_SINCE,
  preciosBasketCostSentence,
  preciosChainLabel,
  preciosChainsSentence,
  preciosCheapestSentence,
  preciosDayLabel,
  preciosDecimal,
  preciosDeptsSentence,
  preciosHubSummary,
  preciosLevelText,
  preciosMontevideoSentence,
  preciosPesos,
  preciosWorkedExample,
} from '~/utils/preciosSummary'
import { preciosLevelLabel, preciosStorePath } from '~/utils/preciosStores'
import type { PreciosStoreDialogRow } from '~/components/precios/StoreDialog.vue'

const localePath = useLocalePath()
const route = useRoute()

// Server-rendered: los números SON la página. Un crawler y alguien con mala
// conexión tienen que recibirlos en el HTML, no después de un round trip.
const { data } = await useFetch<any>('/api/precios', {
  key: 'precios-hub',
  default: () => null,
})

const articles = computed<PreciosArticleRow[]>(() => data.value?.articles ?? [])
const basket = computed<any>(() => data.value?.basket ?? null)
const hasData = computed(() => articles.value.length > 0)

const articleCount = computed(() => articles.value.length)
// El artículo que más locales declaran. Los 373 de la canasta son OTRA cifra: los locales que
// declaran al menos el 70 % de ella, que son los únicos que se comparan entre sí.
const mostDeclared = computed(() =>
  articles.value.reduce((best, row) => Math.max(best, row.n ?? 0), 0)
)
const departmentsLabel = computed(() => {
  const count = (basket.value?.scopes ?? []).filter((s: any) => s.scope?.startsWith('dept:')).length
  if (count === 19) return 'los 19 departamentos'
  return count ? `${count} departamentos` : 'todo el país'
})

const freshnessLabel = computed(() =>
  data.value?.day ? `lectura del ${preciosDayLabel(data.value.day)}` : 'sin lectura'
)

// ---------------------------------------------------------------------------
// Resumen fechado y canasta artículo por artículo
// ---------------------------------------------------------------------------

const summary = computed(() => preciosHubSummary(data.value))
const summaryLines = computed(() => ({
  chains: preciosChainsSentence(summary.value.chains),
  depts: preciosDeptsSentence(summary.value.depts),
  montevideo: preciosMontevideoSentence(summary.value.montevideo),
  cheapest: preciosCheapestSentence(summary.value.cheapestStore),
  basket: preciosBasketCostSentence(summary.value.basketCost),
}))
const hasSummary = computed(() => hasData.value && Object.values(summaryLines.value).some(Boolean))
const nationalLevel = computed(() => preciosLevelText(summary.value.nationalRatio))
const workedExample = computed(() => preciosWorkedExample(summary.value.cheapestStore))

const namesLabel = (names: string[]): string =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`

const basketKpiNote = computed(() => {
  const cost = summary.value.basketCost
  if (!cost) return ''
  return cost.itemsPriced < cost.items
    ? `${cost.itemsPriced} de ${cost.items} artículos a precio mediano (parcial)`
    : `${cost.items} artículos a precio mediano del país`
})

// ---------------------------------------------------------------------------
// Popups: la ficha de un artículo y la de un local
// ---------------------------------------------------------------------------

const articleById = computed(() => new Map(articles.value.map(row => [row.articleId, row])))
const articleOpen = ref(false)
const articleShown = ref<PreciosArticleRow | null>(null)
function openArticle(row?: PreciosArticleRow | null) {
  if (!row) return
  articleShown.value = row
  articleOpen.value = true
}

const storeOpen = ref(false)
const storeShown = ref<PreciosStoreDialogRow | null>(null)
function openStore(row: PreciosStoreDialogRow) {
  storeShown.value = row
  storeOpen.value = true
}
const storePagePath = (row: PreciosStoreDialogRow): string =>
  preciosStorePath({ id: row.storeId, name: row.storeName, department: row.department })

// El local más barato del resumen, con lo que el popup necesita para abrirse sin esperar.
const cheapestStoreRow = computed<PreciosStoreDialogRow | null>(() => {
  const store = summary.value.cheapestStore
  if (!store?.storeId) return null
  return {
    storeId: store.storeId,
    storeName: store.storeName,
    department: store.department,
    ratio: store.ratio,
    coverage: store.coverage,
  }
})

/**
 * Las filas de la canasta, sólo si suman lo mismo que el total que publicó el backend para ESE
 * día y esa versión. Si no coinciden (la copia de la canasta quedó vieja, o el catálogo y la
 * canasta son de lecturas distintas) la tabla no se dibuja y queda la frase con el total oficial.
 */
const basketTotals = computed(() => {
  const current = basket.value
  if (!current || current.day !== data.value?.day) return null
  if (current.basketVersion !== PRECIOS_BASKET_VERSION) return null
  const lines = preciosBasketLines(articles.value)
  const totals = preciosBasketTotals(lines)
  return preciosBasketMatches(totals, current.nationalCost) ? { ...totals, lines } : null
})
const basketGroups = computed(() => {
  const lines = basketTotals.value?.lines ?? []
  return [
    { label: 'Alimentos', food: true },
    { label: 'Limpieza e higiene', food: false },
  ]
    .map(group => {
      const members = lines.filter(line => line.food === group.food)
      return {
        label: group.label,
        lines: members,
        subtotal: members.reduce((sum, line) => sum + (line.subtotal ?? 0), 0),
      }
    })
    .filter(group => group.lines.length)
})

// ---------------------------------------------------------------------------
// Tabla de artículos
// ---------------------------------------------------------------------------

// El estado sale de la URL también en el servidor: un enlace compartido
// ("?q=aceite&orden=unidad") llega ya filtrado y ordenado en el HTML, no se
// reordena delante de quien lo abre después de hidratar.
const articleTable = reactive<PreciosArticleTableState>(preciosArticleStateFromQuery(route.query))
const showAll = ref(false)

const articleSortItems = Object.entries(PRECIOS_ARTICLE_SORTS).map(([value, sort]) => ({
  title: sort.label,
  value,
}))

const articleColumns: Array<{ key: PreciosArticleSortKey; label: string }> = [
  { key: 'nombre', label: 'Artículo' },
  { key: 'barato', label: 'Más barato' },
  { key: 'mediana', label: 'Mediana' },
  { key: 'caro', label: 'Más caro' },
  { key: 'unidad', label: 'Por litro o kilo' },
  { key: 'ahorro', label: 'Ahorro buscando' },
  { key: 'locales', label: 'Locales' },
]

/** El encabezado alterna: la misma columna invierte, otra columna arranca en su orden natural. */
function headerArticleSort(key: string) {
  const next = key as PreciosArticleSortKey
  if (!(next in PRECIOS_ARTICLE_SORTS)) return
  if (articleTable.orden === next) {
    articleTable.dir = articleTable.dir === 'asc' ? 'desc' : 'asc'
    return
  }
  articleTable.orden = next
  articleTable.dir = PRECIOS_ARTICLE_SORTS[next].defaultDir
}

/**
 * El selector NO alterna. Vuetify re-emite el valor mientras monta, y un toggle
 * acá invertiría el orden de una URL compartida sin que nadie tocara nada.
 */
function selectArticleSort(key: unknown) {
  const next = key as PreciosArticleSortKey
  if (!(next in PRECIOS_ARTICLE_SORTS) || next === articleTable.orden) return
  articleTable.orden = next
  articleTable.dir = PRECIOS_ARTICLE_SORTS[next].defaultDir
}

function setRubro(value: unknown) {
  articleTable.rubro =
    typeof value === 'string' && PRECIOS_CATEGORIES.some(category => category.id === value)
      ? (value as PreciosCategoryId)
      : ''
}

const articleFiltersActive = computed(
  () => Object.keys(preciosArticleQueryFromState(articleTable)).length > 0
)

function resetArticleTable() {
  Object.assign(articleTable, PRECIOS_ARTICLE_TABLE_DEFAULTS)
  showAll.value = false
}

const articlePresets: Array<{
  label: string
  icon: string
  state: Partial<PreciosArticleTableState>
}> = [
  {
    label: 'Aceites por litro',
    icon: 'mdi-bottle-tonic-outline',
    // Con muestra amplia: por litro, un artículo que declaran 13 locales encabezaba
    // con la mitad de la mediana de los que declaran 300.
    state: { q: 'aceite', orden: 'unidad', dir: 'asc', muestra: true },
  },
  {
    label: 'Yerbas por kilo',
    icon: 'mdi-leaf',
    state: { q: 'yerba', orden: 'unidad', dir: 'asc', muestra: true },
  },
  {
    label: 'Dónde conviene buscar precio',
    icon: 'mdi-cash-fast',
    state: { orden: 'ahorro', dir: 'desc', muestra: true },
  },
  {
    label: 'Lo que más locales declaran',
    icon: 'mdi-store-outline',
    state: { orden: 'locales', dir: 'desc' },
  },
]

function applyPreset(state: Partial<PreciosArticleTableState>) {
  Object.assign(articleTable, PRECIOS_ARTICLE_TABLE_DEFAULTS, state)
  showAll.value = false
}

const filteredArticles = computed(() =>
  preciosSortArticles(
    preciosFilterArticles(articles.value, articleTable),
    articleTable.orden,
    articleTable.dir
  )
)

// Con una búsqueda escrita se muestra todo lo que coincide: nadie busca
// "aceite" para ver 25 de 30 aceites.
const visibleArticles = computed(() =>
  showAll.value || articleTable.q.trim()
    ? filteredArticles.value
    : filteredArticles.value.slice(0, 25)
)

const categoryCounts = computed(() => preciosCategoryCounts(articles.value))
const categoryChips = computed(() =>
  PRECIOS_CATEGORIES.map(category => ({
    ...category,
    count: categoryCounts.value[category.id] || 0,
  })).filter(category => category.count > 0)
)

const articleSortSummary = computed(() => {
  const asc = articleTable.dir === 'asc'
  const direction =
    articleTable.orden === 'nombre'
      ? asc
        ? 'de la A a la Z'
        : 'de la Z a la A'
      : asc
        ? 'de menor a mayor'
        : 'de mayor a menor'
  return `${PRECIOS_ARTICLE_SORTS[articleTable.orden].label.toLowerCase()}, ${direction}`
})

const bestInGroup = computed(() => preciosBestPerUnitInGroup(articles.value))

const maxSpreadLabel = computed(() => {
  let best = 0
  for (const row of articles.value) {
    const spread = preciosSpread(row)
    if (spread && spread > best) best = spread
  }
  return best ? `${preciosDecimal(best)} veces` : '—'
})

const perUnitLabel = (row: PreciosArticleRow): string => {
  const perUnit = preciosMedianPerUnit(row)
  return perUnit ? `${money(perUnit.value)} / ${perUnit.label}` : '—'
}
const perUnitShort = (row: PreciosArticleRow): string =>
  preciosMedianPerUnit(row)?.label ?? 'unidad'

/** Por debajo de medio punto no hay nada que ganar recorriendo locales. */
const hasSavings = (row: PreciosArticleRow): boolean => (preciosSavings(row) ?? 0) >= 0.005
const savingsLabel = (row: PreciosArticleRow): string => {
  const savings = preciosSavings(row)
  if (savings === null) return '—'
  return hasSavings(row) ? `${Math.round(savings * 100)} %` : 'casi nada'
}

// ---------------------------------------------------------------------------
// Canasta: locales, departamentos y cadenas
// ---------------------------------------------------------------------------

const rankedStores = computed<PreciosRankedStore[]>(() => basket.value?.rankedStores ?? [])
// Un documento de canasta anterior al 2026-09-19 no trae la lista por
// departamento: la tabla cae a los 25 más baratos del país y lo dice.
const hasRankedStores = computed(() => rankedStores.value.length > 0)

const storeDept = ref(typeof route.query.depto === 'string' ? route.query.depto.slice(0, 40) : '')
const showAllStores = ref(false)
const storeSort = reactive<{ orden: PreciosRankedSortKey; dir: PreciosSortDir }>({
  orden: 'nivel',
  dir: 'asc',
})

const deptScopes = computed<any[]>(() =>
  (basket.value?.scopes ?? []).filter((s: any) => s.scope.startsWith('dept:'))
)

const storeDeptOptions = computed(() => {
  const pool = hasRankedStores.value ? rankedStores.value : (basket.value?.cheapestStores ?? [])
  const names = new Set<string>()
  for (const store of pool) if (store.department) names.add(store.department)
  return [...names].sort((a, b) => a.localeCompare(b, 'es'))
})

const storeDeptItems = computed(() => [
  { title: 'Todo el país', value: '' },
  ...storeDeptOptions.value.map(name => {
    const scope = deptScopes.value.find(s => scopeName(s.scope) === name)
    return {
      title: scope ? `${name} (${scope.stores} ${scope.stores === 1 ? 'local' : 'locales'})` : name,
      value: name,
    }
  }),
])

// Un departamento de la URL que hoy no tiene locales comparables se ignora en
// vez de dejar la tabla vacía sin explicación.
watch(
  storeDeptOptions,
  options => {
    if (storeDept.value && options.length && !options.includes(storeDept.value)) {
      storeDept.value = ''
    }
  },
  { immediate: true }
)

watch(storeDept, () => {
  showAllStores.value = false
})

const storeColumns: Array<{ key: PreciosRankedSortKey; label: string; align: 'left' | 'right' }> = [
  { key: 'local', label: 'Local', align: 'left' },
  { key: 'departamento', label: 'Departamento', align: 'left' },
  { key: 'nivel', label: 'Nivel de precios', align: 'right' },
  { key: 'cobertura', label: 'Cobertura', align: 'right' },
]

const storeSortItems = Object.entries(PRECIOS_RANKED_SORTS).map(([value, sort]) => ({
  title: sort.label,
  value,
}))

function headerStoreSort(key: string) {
  const next = key as PreciosRankedSortKey
  if (!(next in PRECIOS_RANKED_SORTS)) return
  if (storeSort.orden === next) {
    storeSort.dir = storeSort.dir === 'asc' ? 'desc' : 'asc'
    return
  }
  storeSort.orden = next
  storeSort.dir = PRECIOS_RANKED_SORTS[next].defaultDir
}

function selectStoreSort(key: unknown) {
  const next = key as PreciosRankedSortKey
  if (!(next in PRECIOS_RANKED_SORTS) || next === storeSort.orden) return
  storeSort.orden = next
  storeSort.dir = PRECIOS_RANKED_SORTS[next].defaultDir
}

const addressById = computed(
  () => new Map(rankedStores.value.map(store => [store.storeId, store.address || '']))
)

const storePool = computed<PreciosRankedStore[]>(() => {
  // Todo el país: los 25 más baratos de verdad. La lista por departamento viene
  // recortada a los primeros de CADA uno, así que en Montevideo le faltarían
  // locales que sí están entre los más baratos del país.
  if (!storeDept.value || !hasRankedStores.value) {
    const national: PreciosRankedStore[] = (basket.value?.cheapestStores ?? []).map(
      (store: any) => ({ ...store, address: addressById.value.get(store.storeId) || '' })
    )
    return storeDept.value
      ? national.filter(store => store.department === storeDept.value)
      : national
  }
  return rankedStores.value.filter(store => store.department === storeDept.value)
})

const sortedStores = computed(() =>
  preciosSortRankedStores(storePool.value, storeSort.orden, storeSort.dir)
)
const visibleStores = computed(() =>
  showAllStores.value ? sortedStores.value : sortedStores.value.slice(0, 12)
)

const storeListNote = computed(() => {
  if (!storeDept.value) {
    return `Los ${storePool.value.length} locales con la canasta más barata del país. Elegí un departamento para ver los del tuyo.`
  }
  const scope = deptScopes.value.find(s => scopeName(s.scope) === storeDept.value)
  const total = scope?.stores ?? storePool.value.length
  if (!hasRankedStores.value) {
    return `Sólo los de ${storeDept.value} que están entre los 25 más baratos del país: la lista completa por departamento se publica desde la próxima lectura.`
  }
  if (storePool.value.length < total) {
    return `Los ${storePool.value.length} locales con la canasta más barata de ${storeDept.value}, de ${total} comparables.`
  }
  return `${total === 1 ? 'El único local' : `Los ${total} locales`} de ${storeDept.value} con canasta comparable.`
})

const cheapestByDept = computed(() => {
  const out = new Map<string, PreciosRankedStore>()
  for (const store of rankedStores.value) {
    const current = out.get(store.department)
    if (!current || store.ratio < current.ratio) out.set(store.department, store)
  }
  return out
})

function showDeptStores(dept: string) {
  storeDept.value = dept
  storeSort.orden = 'nivel'
  storeSort.dir = 'asc'
  if (import.meta.client) {
    document
      .getElementById('locales-canasta')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

type ScopeSortKey = 'nombre' | 'nivel' | 'locales'
const SCOPE_SORTS: Record<ScopeSortKey, { defaultDir: PreciosSortDir; value: (s: any) => any }> = {
  nombre: { defaultDir: 'asc', value: s => scopeName(s.scope) },
  nivel: { defaultDir: 'asc', value: s => s.median },
  locales: { defaultDir: 'desc', value: s => s.stores },
}

const scopeColumns = (first: string) => [
  { key: 'nombre', label: first, align: 'left' as const },
  { key: 'nivel', label: 'Nivel de precios', align: 'right' as const },
  { key: 'locales', label: 'Locales', align: 'right' as const },
]

const deptSort = reactive<{ orden: ScopeSortKey; dir: PreciosSortDir }>({
  orden: 'nivel',
  dir: 'asc',
})
const chainSort = reactive<{ orden: ScopeSortKey; dir: PreciosSortDir }>({
  orden: 'nivel',
  dir: 'asc',
})

function toggleScopeSort(state: { orden: ScopeSortKey; dir: PreciosSortDir }, key: string) {
  const next = key as ScopeSortKey
  if (!(next in SCOPE_SORTS)) return
  if (state.orden === next) {
    state.dir = state.dir === 'asc' ? 'desc' : 'asc'
    return
  }
  state.orden = next
  state.dir = SCOPE_SORTS[next].defaultDir
}
const sortDepts = (key: string) => toggleScopeSort(deptSort, key)
const sortChains = (key: string) => toggleScopeSort(chainSort, key)

const sortScopes = (rows: any[], state: { orden: ScopeSortKey; dir: PreciosSortDir }) =>
  preciosSortBy(rows, SCOPE_SORTS[state.orden].value, state.dir, s => scopeName(s.scope))

const rankedDepartments = computed(() =>
  sortScopes(
    deptScopes.value.filter((s: any) => s.qualified),
    deptSort
  )
)
const unrankedDepartments = computed(() =>
  deptScopes.value.filter((s: any) => !s.qualified).sort((a: any, b: any) => b.stores - a.stores)
)
const rankedChains = computed(() =>
  sortScopes(
    (basket.value?.scopes ?? []).filter((s: any) => s.scope.startsWith('chain:') && s.qualified),
    chainSort
  )
)

const thinnestDepartmentNote = computed(() => {
  const thin = unrankedDepartments.value[unrankedDepartments.value.length - 1]
  if (!thin) return 'pocas bocas en varios de ellos'
  return `${thin.stores} ${thin.stores === 1 ? 'boca' : 'bocas'} con canasta comparable en ${scopeName(thin.scope)}`
})

usePreciosQuerySync(() => ({
  ...preciosArticleQueryFromState(articleTable),
  ...(storeDept.value ? { depto: storeDept.value } : {}),
}))

const money = (value?: number): string =>
  value === undefined || value === null
    ? '—'
    : `$ ${value.toLocaleString('es-UY', { maximumFractionDigits: 2 })}`

const scopeName = (scope: string): string => scope.replace(/^(dept|chain):/, '')

const methodCards = [
  {
    title: 'La fuente es el Estado, no nosotros',
    body: 'Los precios los declaran los comercios al SIPC, el Sistema de Información de Precios al Consumidor del Ministerio de Economía y Finanzas (Unidad Defensa del Consumidor). Informar es obligatorio y diario para los minoristas de alimentos que integran una cadena de dos o más locales o tienen al menos tres cajas, y para las farmacias de cadenas de tres o más locales. <code>precios.gub.uy</code> redirige a <a href="https://www.precios.uy/" target="_blank" rel="noopener">precios.uy</a>: es el mismo sistema oficial. Acá no se releva ningún precio a mano.',
  },
  {
    title: 'Una góndola vieja no encabeza',
    body: 'Cada fila trae la fecha que declara el local. Si pasaron más de dos semanas se marca y <strong>no puede ganar el "más barato"</strong>. No se borra: una góndola quieta puede ser un precio real. Pero el titular no se lo lleva.',
  },
  {
    title: 'El precio absurdo se marca, no se borra',
    body: 'La banda se calcula con los percentiles del propio artículo, porque la distancia entre el más barato y el más caro cambia mucho según el producto: el 07/09/2026 iba de 1,58 a 4,86 veces, y un factor fijo no sirve para los dos. Lo que queda muy por debajo del resto se muestra marcado y tampoco encabeza.',
  },
  {
    title: 'El histórico: el oficial y el de acá',
    body: `El SIPC guarda desde 2007 los precios de 219 presentaciones (85 productos) y los publica como <a href="https://catalogodatos.gub.uy/organization/defensa-del-consumidor" target="_blank" rel="noopener">datos abiertos</a>: una serie de 2007 a 2022 y, desde 2023, un conjunto por año con los precios diarios, que se actualiza cada tres meses (el de 2026, actualizado el 10/11/2026, llega hasta setiembre). Su comparador muestra los locales que informaron el producto en los últimos tres días, con el precio y la fecha. La diferencia con lo de acá es el momento: la lectura de cada día se guarda ese mismo día, desde el ${preciosDayLabel(PRECIOS_ARCHIVE_SINCE)}, y la ficha de cada artículo muestra su serie sin esperar a que se actualice el archivo oficial.`,
  },
  {
    title: 'Las ofertas cuentan',
    body: 'Una de cada diez filas viene declarada como <em>oferta</em>, y es 7,8 % más barata que el precio normal del mismo artículo. Descartarlas empujaría todos los promedios para arriba y borraría del ranking a los locales que están haciendo promoción, así que se leen y se etiquetan.',
  },
  {
    title: 'Lo que no se publica',
    body: 'El comparador oficial completa los huecos de su tabla con un promedio nacional marcado <code>(*)</code>. Para un artículo con 28 precios reales llega a mostrar el mismo número en 722 locales. Nada de eso entra: sin precio propio y sin fecha propia, no es una observación.',
  },
  {
    title: 'Esto no es el IPC',
    body: 'Es una canasta fija propia, con cantidades supuestas, útil para comparar locales entre sí. El índice de precios al consumo lo publica el INE y se calcula de otra manera.',
  },
]

const relatedLinks = [
  {
    to: '/herramientas/costo-de-vida',
    title: 'Costo de vida',
    body: 'Cuánto necesitás por mes según con quién vivís y dónde.',
  },
  {
    to: '/descuentos-con-tarjeta-uruguay',
    title: 'Descuentos con tarjeta',
    body: 'Qué día conviene comprar y con qué tarjeta.',
  },
  {
    to: '/meal-prep-uruguay',
    title: 'Viandas para la semana',
    body: 'Cuatro platos que se cocinan en un día, y la lista de compras con precios de supermercado.',
  },
  {
    to: '/herramientas/calculadora-sueldo-liquido',
    title: 'Sueldo líquido',
    body: 'De lo que dice el contrato a lo que llega a la cuenta.',
  },
  {
    to: '/alquileres-uruguay',
    title: 'Alquileres',
    body: 'La otra mitad grande del presupuesto, aviso por aviso.',
  },
]

const comparableStoresLabel = computed(() => {
  const n = basket.value?.qualifiedStores
  return typeof n === 'number' && n > 0 ? `${n} locales` : 'locales'
})

const masBaratoAnswer = computed(() => {
  const { cheapestStore, chains, dayLabel } = summary.value
  const parts: string[] = []
  if (cheapestStore) {
    parts.push(
      `En la lectura del ${dayLabel}, entre los ${comparableStoresLabel.value} comparables, el de nivel de precios más bajo es ${preciosCheapestSentence(cheapestStore)}`
    )
  }
  const chainLine = preciosChainsSentence(chains)
  if (chainLine) parts.push(`Por cadena, ${chainLine}`)
  if (!parts.length) {
    return 'Depende del día y del departamento. Esta página compara lo que cobra cada local por los artículos de una canasta fija con la mediana del país de esos mismos artículos, y publica cada día cuál queda más abajo.'
  }
  return `${parts.join(' ')} Vale para esta canasta y este día: el nivel compara cada local con la mediana del país de los artículos que declara.`
})

const canastaCostoAnswer = computed(() => {
  const cost = summary.value.basketCost
  const assumption =
    'Las cantidades son un supuesto fijo, pensado como el consumo de un mes de dos personas, y la canasta no tiene leche, pan fresco ni legumbres: sirve para ver precios concretos y comparar locales, no como presupuesto ni como lo que gasta un hogar.'
  if (!cost) {
    return `Se calcula cada día con la mediana nacional de cada artículo por su cantidad. ${assumption}`
  }
  const split =
    cost.foodItems && cost.nonFoodItems
      ? `: ${preciosPesos(cost.food)} los ${cost.foodItems} alimentos y ${preciosPesos(cost.nonFood)} los ${cost.nonFoodItems} de limpieza e higiene`
      : ''
  const head =
    cost.itemsPriced < cost.items
      ? `En la lectura del ${summary.value.dayLabel}, ${cost.itemsPriced} de los ${cost.items} artículos tienen precio y suman ${preciosPesos(cost.total)} a precio mediano del país (total parcial)`
      : `En la lectura del ${summary.value.dayLabel} cuestan ${preciosPesos(cost.total)} a precio mediano del país`
  return `${head}${split}. ${assumption}`
})

// Las preguntas son fijas: el FAQPage se identifica por ellas (useFaqSchema). Las respuestas
// pueden llevar la lectura del día porque viajan en el payload, no salen del reloj.
const faqItems = computed<FaqItem[]>(() => [
  {
    id: 'mas-barato',
    question: '¿Cuál es el supermercado más barato de Uruguay?',
    answer: masBaratoAnswer.value,
  },
  {
    id: 'canasta-costo',
    question: `¿Cuánto cuestan los ${PRECIOS_BASKET_ITEMS.length} artículos de la canasta?`,
    answer: canastaCostoAnswer.value,
  },
  {
    id: 'fuente',
    question: '¿De dónde salen estos precios?',
    answer:
      'Los declaran los propios comercios al SIPC, el Sistema de Información de Precios al Consumidor del Ministerio de Economía y Finanzas (Unidad Defensa del Consumidor). Informar es obligatorio para los minoristas de alimentos que integran una cadena de dos o más locales o tienen al menos tres cajas, y para las farmacias de cadenas de tres o más locales. Es información pública y oficial; acá se lee todos los días, se guarda y se compara.',
  },
  {
    id: 'impuestos',
    question: '¿Los precios incluyen impuestos?',
    answer:
      'Sí. El Decreto 503/006 (artículo 2) manda informar el precio de venta al público con impuestos incluidos, y las ofertas con su vigencia.',
  },
  {
    id: 'fecha-vieja',
    question: '¿Por qué un local aparece con un precio de la semana pasada?',
    answer:
      'Porque es la fecha que el propio local declaró. Los comercios obligados tienen que informar sus precios todos los días, pero en los datos hay locales cuya última fecha tiene días o semanas. La fecha se muestra siempre, y una fila de más de dos semanas no puede aparecer como el precio más barato.',
  },
  {
    id: 'historico',
    question: '¿Dónde está el histórico de precios?',
    answer: `El SIPC guarda desde 2007 los precios de 219 presentaciones (85 productos) y los publica como datos abiertos en el catálogo del Estado (catalogodatos.gub.uy): una serie de 2007 a 2022 y, desde 2023, un conjunto por año con los precios diarios, que se actualiza cada tres meses (el de 2026, actualizado el 10/11/2026, llega hasta setiembre). Su comparador muestra los locales que informaron el producto en los últimos tres días. Acá la lectura de cada día se guarda ese mismo día, desde el ${preciosDayLabel(PRECIOS_ARCHIVE_SINCE)}, y la ficha de cada artículo muestra su serie.`,
  },
  {
    id: 'canasta-completa',
    question: '¿Por qué no dicen cuánto cuesta la canasta completa en cada supermercado?',
    answer:
      'Porque ningún local declara todos los artículos de la canasta, y sumar sólo lo que cada uno declara favorece al que tiene menos productos cargados en lugar de al más barato. En vez de eso se compara cuánto cobra cada local por los artículos que sí declara, contra la mediana del país de esos mismos artículos.',
  },
  {
    id: 'sin-ranking',
    question: '¿Por qué mi departamento no tiene ranking?',
    answer:
      'Porque el catálogo oficial tiene muy pocas bocas ahí. Con dos o tres locales, un "más barato del departamento" diría más sobre quién carga precios que sobre los precios. Cuando no hay muestra suficiente se dice, en vez de publicar el número igual.',
  },
  {
    id: 'comparar-marcas',
    question: '¿Cómo comparo marcas que vienen en envases distintos?',
    answer:
      'Con la columna "Por litro o kilo": lleva el precio mediano de cada artículo a la misma unidad, así un aceite de 900 ml y uno de 1,5 litros se comparan directo. Buscá el producto (por ejemplo "aceite") y ordená por esa columna. Cuando dos o más marcas del mismo producto tienen muestra amplia, la que sale menos por unidad lleva la marca "mejor precio".',
  },
  {
    id: 'ahorro-buscando',
    question: '¿En qué productos conviene recorrer supermercados?',
    answer:
      'En los que tienen el "ahorro buscando" más alto: es cuánto menos que la mediana paga quien compra en el 10 % de locales más baratos de ese artículo. Hay productos donde casi no hay diferencia entre locales y otros donde pasa del 40 %. Se mide contra ese 10 % y no contra el precio mínimo, porque el mínimo puede ser una góndola que no se actualiza o un error de carga.',
  },
  {
    id: 'no-es-ipc',
    question: '¿Es el mismo dato que el índice de precios del INE?',
    answer:
      'No. El IPC lo calcula el Instituto Nacional de Estadística con su propia canasta y su propia metodología. Lo de esta página es una canasta fija propia, con cantidades supuestas, que sirve para comparar locales entre sí en un mismo día.',
  },
])

// 34 caracteres: con el sufijo del sitio el titulo renderizado queda en 51 y
// entra completo en el SERP. El presupuesto de titulos del repo tolera 33
// pasados de 60 y no hace falta gastar el 34 aca.
const title = 'Precios de supermercado en Uruguay'
const description =
  'Precios de góndola declarados al SIPC (MEF), local por local y con la fecha que declara cada uno: una góndola de más de dos semanas no encabeza.'
const canonicalUrl = 'https://cambio-uruguay.com/precios-de-supermercado-uruguay'

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

// La tarjeta social responde lo mismo que las tarjetas de arriba de la página: qué cadena y qué
// departamento salen más baratos y cuánto cuesta la canasta, con el día de la lectura.
defineOgImageComponent('Precios', {
  title: 'Qué supermercado es más barato',
  eyebrow: () =>
    summary.value.dayLabel ? `Uruguay · lectura del ${summary.value.dayLabel}` : 'Uruguay',
  subtitle: () =>
    basket.value?.basketItems
      ? `Canasta de ${basket.value.basketItems} artículos contra la mediana del país`
      : 'Precios oficiales del SIPC, local por local',
  stats: () =>
    [
      summary.value.chains
        ? { label: 'Cadena más barata', value: namesLabel(summary.value.chains.lowest.names) }
        : null,
      summary.value.depts
        ? { label: 'Depto. más barato', value: namesLabel(summary.value.depts.lowest.names) }
        : null,
      summary.value.basketCost
        ? { label: 'La canasta', value: preciosPesos(summary.value.basketCost.total) }
        : null,
    ].filter(stat => stat !== null),
  footer: 'SIPC (MEF)',
})

const datasetDay = computed(() =>
  preciosDayLabel(data.value?.day) ? (data.value.day as string) : ''
)

// El #webpage que arma el módulo habla del sitio; esta página es sobre el conjunto de precios.
useSchemaOrg([
  defineWebPage({
    about: { '@id': `${canonicalUrl}#dataset` },
    mainEntity: { '@id': `${canonicalUrl}#dataset` },
    primaryImageOfPage: `https://cambio-uruguay.com/__og-image__/image/precios-de-supermercado-uruguay/og.png`,
    dateModified: () => datasetDay.value || undefined,
  }),
])

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Dataset',
        '@id': `${canonicalUrl}#dataset`,
        name: 'Precios de supermercado en Uruguay (SIPC)',
        description,
        url: canonicalUrl,
        inLanguage: 'es-UY',
        isAccessibleForFree: true,
        creator: { '@type': 'Organization', name: 'Cambio Uruguay' },
        isBasedOn: 'https://www.precios.uy/',
        spatialCoverage: { '@type': 'Place', name: 'Uruguay' },
        // El día de la lectura viaja en el payload: no hay reloj en el head.
        ...(datasetDay.value
          ? {
              dateModified: datasetDay.value,
              temporalCoverage: `${PRECIOS_ARCHIVE_SINCE}/${datasetDay.value}`,
            }
          : {}),
        distribution: [
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: 'https://api.cambio-uruguay.com/precios/articles',
          },
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: 'https://api.cambio-uruguay.com/precios/basket',
          },
        ],
      }),
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Inicio',
            item: 'https://cambio-uruguay.com/',
          },
          directoriosHubListItem(2),
          { '@type': 'ListItem', position: 3, name: 'Precios de supermercado', item: canonicalUrl },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.table-scroll {
  overflow-x: auto;
}
/* "Ver locales" y los enlaces del resumen desplazan hasta acá: sin margen, el título queda bajo
   la barra fija. */
#resumen,
#locales-canasta,
#canasta-articulos,
#departamentos,
#cadenas {
  scroll-margin-top: 88px;
}
.precios-resumen {
  padding-left: 1.25rem;
  max-width: 75ch;
}
.precios-resumen li + li {
  margin-top: 0.5rem;
}
.precios-kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(160px, 100%), 1fr));
  gap: 12px;
}
.precios-kpi {
  display: grid;
  align-content: space-between;
  gap: 8px;
}
.precios-kpi__link {
  font-size: 0.875rem;
  font-weight: 600;
}
.precios-name {
  display: flex;
  align-items: center;
  gap: 12px;
}
.precios-basket__group td {
  font-weight: 600;
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.precios-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.precios-toolbar__search {
  flex: 1 1 280px;
  max-width: 520px;
}
.precios-toolbar__sort {
  display: flex;
  gap: 8px;
  align-items: center;
  flex: 0 1 300px;
  min-width: 0;
}
.precios-toolbar__sort :deep(.v-select) {
  min-width: 0;
}
@media (max-width: 599px) {
  .precios-toolbar__search,
  .precios-toolbar__sort {
    flex-basis: 100%;
    max-width: none;
  }
}
</style>
