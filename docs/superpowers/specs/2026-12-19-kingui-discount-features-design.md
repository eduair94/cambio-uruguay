# Kingui/Tengui + Bankos: diseño de implementación del buscador de descuentos

Fecha: 2026-12-19  
Audiencia: Claude u otro agente que implemente la siguiente etapa en `cambio-uruguay`.

## 1. Objetivo y por qué

Potenciar `/descuentos-con-tarjeta-uruguay` y toda su familia con una segunda fuente de beneficios, sin perder la estabilidad, las tarjetas guardadas, los favoritos, las páginas ni las alertas que ya existen.

La app solicitada como “Kingui” hoy se publica como **Tengui**, paquete `com.favageek.descuentos`. Su valor no es solamente visual: publica campos estructurados que Bankos no tiene y cobertura adicional medible.

El trabajo de scraping y cruce inicial YA está implementado en este cambio:

- `sync_kingui.ts` → job `currency-kingui`, diario 08:37 UTC.
- `classes/kingui/{client,parse,cross,refresh,types}.ts`.
- APP DB `kinguisnapshots`, documento único `key: "latest"`.
- Guardas de cobertura: una respuesta flaca, sin detalle, sin condiciones o sin cruce no reemplaza el snapshot anterior.
- `--dry-run` verificado en vivo, sin escribir MongoDB.

Este documento especifica la siguiente etapa: **proyectar esos datos en el sitio y adoptar las mejores funciones**.

## 2. Evidencia obtenida

### 2.1 APK y comportamiento

- Play Store: <https://play.google.com/store/apps/details?id=com.favageek.descuentos>
- Versión analizada: **1.3 (8)**, actualizada 2026-12-17/18.
- APKS: 4.138.387 bytes, SHA-256 `18efbb86ffd00c1664298839c795ff69f639bf1757339a831219ceaaf4dcbb66`.
- Firma verificada; 0/65 motores lo marcaron.
- Permisos relevantes: ubicación aproximada/precisa, red, notificaciones y wake lock. No hay pagos ni permisos de contactos/calendario/almacenamiento.
- Changelog: cuenta sincronizada para tarjetas, favoritos y departamentos de avisos.
- Capturas Play 1–6: tarjetas por emisor y gama, buscador con filtros, mapa con logo/rating/precio, detalle con topes y bases, aviso diario de beneficio nuevo y avisos por departamento.
- JADX abrió 4.854 clases (`inspect_android_package`, evidencia REA `ev_cf30eaa4d1a24064e9544584dc896192500c6fee4b9e6a60619876b3e67b632a`).
- Deep links: `https://tengui.app/local/…`; OAuth: `descuentos://auth`; canal `novedades`: “Cuando aparece un descuento nuevo para tus tarjetas. Como mucho un aviso por día.”
- El transporte nativo descarga `catalogo.json` y `bases.json`, usa Supabase para la cuenta, caché HTTP de 20 MB y persistencia local `Catalogo` (`ev_30a486381ce18fc8ef6cc336cd35b8ca9e4ab880e34e483139ca285d37a4a242`).

### 2.2 Recursos públicos encontrados

1. `https://tengui.app/buscar.json`
   - Catálogo compacto nacional.
   - `{ ids: string[], c: [nombre, rubro, logo, [índiceBanco, porcentaje, gama][], rating, opiniones][] }`.
   - Cacheado con `Last-Modified`, adecuado para actualizaciones completas baratas.
2. `https://descuentos-tarjetas.fab-kremer.workers.dev/catalogo.json`
   - Fuente nativa completa con `version`, `generado`, `productos`, `comercios`, `extranjeras` y `terminados`.
   - Por comercio: ID, descripción, web, Instagram, rubros, logo, precio y TODAS las sucursales con coordenadas, dirección, rating, opiniones, Maps y horario.
   - Por oferta: ID, emisor, porcentaje, días, alta/baja, titular, enlace oficial, condiciones, niveles por producto e historial.
   - Incluye 45 productos exactos de tarjeta, tarjetas extranjeras y beneficios terminados.
3. `https://descuentos-tarjetas.fab-kremer.workers.dev/bases.json`
   - Condiciones por id de oferta: `{ u: URL_oficial, l: [viñetas_de_bases] }`.

También se extrajeron estas reglas del JS público:

- Rating bayesiano: `(rating * opiniones + 4.3 * 50) / (opiniones + 50)`; sin rating queda fuera del ranking.
- “Nuevo”: `firstSeen > 2026-10-23` y dentro de 14 días.
- Orden disponible: mayor porcentaje, rating ajustado, más opiniones y más nuevos.
- Las condiciones muestran viñetas y enlace a bases; el porcentaje y la gama son datos, no texto parseado.

### 2.3 Resultado real de la extracción y el cruce

Captura validada el 2026-12-19:

| Métrica                              | Resultado |
| ------------------------------------ | --------: |
| Marcas Tengui normalizadas           |     3.090 |
| Beneficios únicos                    |     3.471 |
| Marcas cruzadas con Bankos           |     1.810 |
| Marcas nuevas                        |     1.280 |
| Beneficios cruzados con Bankos       |     1.879 |
| Beneficios nuevos                    |     1.592 |
| Ubicaciones Bankos reutilizadas      |     1.913 |
| Sucursales conservadas               |     5.038 |
| Beneficios con condiciones textuales |     3.247 |
| Beneficios con fin de vigencia       |     2.792 |
| Beneficios con desglose por producto |     3.174 |
| Ofertas con historial de cambios     |       503 |
| Productos exactos de tarjeta         |        45 |
| Beneficios terminados conservados    |       185 |
| Logos                                |     1.418 |
| Ratings agregables                   |       611 |
| Registros con volumen de opiniones   |       619 |
| Registros con nivel de precio        |       519 |
| Snapshot cruzado                     |  ~11,1 MB |

Beneficios nuevos por emisor:

- OCA: **599**.
- BROU: **522**.
- Itaú: **109**.
- Santander: **93**.
- Scotia: **51**.
- BBVA: **44**.
- Club El País: **170** (Bankos no aporta pares actualmente).
- Mercado Pago: **4**.

Rubros con mayor cobertura nueva: otros, supermercados/mercados, gastronomía, moda/accesorios, deco/hogar y viajes.

El bloque `extranjeras` conserva además 2 productos internacionales, 43 comercios y el beneficio IVA Cero de **18,03 %**, con su decreto y vigencia. No se mezcla con el catálogo de tarjetas uruguayas.

El cruce usa IDs Bankos cuando la identidad normalizada es inequívoca. Además de acentos, puntuación, espacios y `&`/`y`, admite un nombre contenido en el otro sólo cuando hay un único candidato a ≤10 m; los 108 pares de esa clase fueron revisados. La distancia o la similitud textual por sí solas nunca prueban identidad.

## 3. Lo que ya existe y NO se debe reconstruir

- Selección múltiple de tarjetas y sincronización con cuenta.
- Desde #884 (`app/utils/bankosBenefit.ts`): productos exactos por emisor, porcentaje en pines/lista, orden “Mayor descuento” y lista por zona del mapa, con productos persistidos en `bankos_card_products_v1` y cuenta.
- Mapa/lista, “cerca mío”, filtros por día y favoritos.
- Páginas por emisor, rubro, marca y local.
- Comparación de emisores y beneficios equivalentes.
- Resúmenes, fotos y enlaces de comercios mediante `currency-bankos-brands`.
- Alertas diarias email/push por nuevos pares `(bankId, brandId)`.
- Rating en tarjetas y páginas cuando Bankos lo aporta.

No copiar: mapa, favoritos, cuenta, páginas de comparación, flujo de login, enlaces a Maps ni panel de alertas.

## 4. Mejoras priorizadas

### P0 — Catálogo multi-fuente y beneficios estructurados

1. Integrar las 1.280 marcas y 1.592 ofertas nuevas.
2. Alimentar la selección exacta ya existente con los 45 IDs de `productos` y sus niveles; no volver a extraer del texto lo que Kingui ya entrega estructurado.
3. Conservar múltiples beneficios del mismo emisor sobre una marca, sus niveles por producto y su historial. El esquema Bankos actual sólo admite un texto crédito y uno débito: no hay que forzar Tengui dentro de ese molde.
4. Mostrar logo, rating con cantidad de opiniones, nivel de precio y vigencia cuando existan.

### P1 — Condiciones y ranking útil

6. Mostrar las viñetas de condiciones y el enlace “Ver bases” junto a cada oferta.
7. Resaltar líneas con `tope`, `máximo`, `cupo` o “sin tope”. No calcular todavía un tope numérico: “tope de compra”, “tope de descuento” y “tope de devolución” no son equivalentes.
8. Ordenar por rating bayesiano con la fórmula observada y permitir “Más opiniones” y “Nuevos”.
9. Mostrar fin de vigencia y badge “termina pronto” a 7 días; “nuevo” durante 14 días usando `firstSeenAt` como indicio, no como ledger.

### P2 — Alertas más precisas

10. Mantener las alertas actuales, pero incluir beneficios nuevos y cambios de porcentaje/gama/condiciones/vigencia.
11. Añadir departamentos de aviso a la preferencia de usuario; vacío significa todo Uruguay.
12. Push/email deben nombrar marca, porcentaje/gama cuando existan y conservar el límite de un resumen por emisor/día.

### P3 — Calidad y confianza

13. “Reportar un error” en la ficha de la oferta, reutilizando el buzón/feedback existente con brandId, bankId y source.
14. Provenance visible: Bankos, Tengui o ambas, con fecha de cada fuente.
15. Extender `currency-bankos-brands` para enriquecer marcas nuevas con el mismo estándar editorial; no crear páginas indexables masivamente sin cumplir las reglas actuales.

### P4 — Tarjetas extranjeras e historial

16. Crear `/descuentos-tarjetas-extranjeras-uruguay`: catálogo separado para los 43 comercios, con las tarjetas internacionales elegibles y una sección IVA Cero con el decreto y su vigencia. Enlazar desde la guía IVA existente y desde la familia de descuentos; nunca mezclarlo con las tarjetas uruguayas. Su indexación y fila en `experiments.json` se deciden en ese PR.
17. Usar `terminados` e `historia` para no resurrender beneficios vencidos y para distinguir una baja real de una simple renovación.

## 5. Arquitectura requerida

### 5.1 No modificar los snapshots Bankos

`bankossnapshots/latest` sigue siendo la caída de respaldo de Bankos. `kinguisnapshots/latest` es independiente. Ningún job escribe en el otro.

La app debe leer Kingui desde Mongo, nunca llamar a sus tres URLs por request. La lectura debe tener timestamp y estado propios: Bankos puede estar vivo y Kingui desactualizado, o viceversa.

### 5.2 Nueva proyección canónica, no un segundo `MarkersAndBrandsData`

Crear una proyección de dominio parecida a:

```ts
interface DiscountOffer {
  id: string; // native sourceId + nivel, o benefitKey si no hay id
  bankId: string; // ids actuales: bbva, brou, itau, …
  cardLabel: string; // etiqueta compacta, si existe
  productIds: string[]; // productos de ESTE nivel, no toda la oferta madre
  percentage: number | null; // porcentaje de ESTE nivel
  extra: string | null; // p. ej. 2x1
  text: string;
  kind: "credit" | "debit" | "unknown";
  days: string[] | null;
  startsAt: string | null;
  branchScope: string | null;
  endsAt: string | null;
  termsUrl: string | null;
  conditions: string[];
  history: unknown[];
  source: "bankos" | "kingui";
}

interface DiscountBrand {
  brandId: string; // Bankos id si existe; si no, kingui-<hash>
  name: string;
  categories: string[]; // taxonomía Bankos actual
  logoUrl: string | null;
  rating: number | null;
  reviewCount: number | null;
  priceLevel: number | null;
  offers: DiscountOffer[];
  locations: DiscountLocation[];
}
```

Es una guía de forma, no una orden para renombrar archivos existentes. Puede implementarse como campos opcionales aditivos si eso reduce el diff, pero **no se puede perder `source`, `cardLabel`, `productIds`, `conditions`, `termsUrl`, `startsAt`, `branchScope`, `endsAt`, `days`, `history`, `reviewCount` ni `firstSeenAt` en las proyecciones servidor**.

### 5.3 Punto de integración

El punto único actual es `app/server/utils/bankos.ts:getRawCatalog()`. Todas estas rutas convergen ahí:

- `/api/bankos/discounts`, `/brands`, `/analysis`, `/cerca`.
- `/api/bankos/marca/[slug]`, `/location/[id]`.
- `/api/stores/[slug]`.
- sitemap dinámico.
- tarea `bankos:alerts`.

Crear `getDiscountCatalog()` (o ampliar esa misma función) que lea Bankos + Kingui y devuelva un objeto nuevo cacheado. No mutar el objeto Bankos memoizado: `bankosCatalogIndex()` usa `WeakMap`.

### 5.4 Compatibilidad

- Mantener los campos de respuesta actuales.
- Añadir detalle estructurado de forma opcional; clientes viejos no deben romper.
- En una oferta duplicada, la proyección legacy conserva el texto Bankos. La proyección enriquecida conserva AMBAS ofertas con su fuente; nunca concatenar textos ni unir días/condiciones.
- Las ubicaciones Bankos conservan su `locationId`. Una ubicación nueva usa `kingui-…`, compatible con `BANKOS_LOCATION_ID_RE`.
- Deduplicar puntos antes de contar, mapear o generar páginas.
- Las marcas nuevas sólo entran al enriquecimiento editorial mediante un adaptador; no reciben automáticamente el contenido de otra marca.

### 5.5 Categorías

Bankos tiene 17 categorías. Tengui usa 48 etiquetas. Crear una tabla explícita y testeada hacia la taxonomía actual, por ejemplo:

- Gastronomía, Restaurantes, Bares, Cafés, Delivery → `Restaurantes` o `Cafeterías` según corresponda.
- Almacenes, Supermercados, Carnicerías → `Mercados`.
- Moda, Mujer, Calzado, Joyas → `Moda`.
- Deco, Hogar, Muebles, Construcción → `Hogar`.
- Deporte, Gimnasios, Tiendas de deporte → `Deporte`.
- Auto, Repuestos, Combustible → `Vehículos`.
- Viajes, Traslados, Agencias, Hoteles → `Viajes`.
- Ópticas y Salud relacionada → `Ópticas` cuando sea la categoría actual; resto → `Otros`.

La tabla completa debe quedar en código con una prueba de cobertura. Lo no mapeado va a `Otros`, nunca a una categoría inventada por similitud de texto.

### 5.6 Tarjetas y gamas

Los 16 IDs actuales representan emisor + crédito/débito. Tengui aporta 45 productos con `id`, `banco`, `nombre`, `red`, `nivel` y `tipo`; los niveles de cada oferta referencian esos IDs.

Fase inicial: guardar esos productos y sus IDs y mapearlos contra `BANKOS_CARD_PRODUCTS` de #884. La selección y persistencia actuales se conservan; los productos nativos enriquecen esa lista y quitan la necesidad de inferir niveles del texto cuando hay solape. Si se agregan variantes nuevas a la selección, hacerlo mediante este catálogo, preservando los IDs actuales para no romper tarjetas guardadas. `cardLabel` sigue siendo un dato compacto complementario, no un `bankId`.

**Cada nivel es una oferta propia.** Si `niveles` contiene varios `{ products, pct }`, la proyección canónica crea una `DiscountOffer` por nivel con esos productos y ese porcentaje. No se calcula un máximo sintético ni se reparte el porcentaje exterior a todas las tarjetas. Sin niveles se conserva la oferta exterior. Al ordenar/filtrar con tarjetas elegidas se usa el porcentaje del nivel aplicable; sin selección se puede mostrar el mejor nivel como resumen, siempre junto a “hasta” y al detalle por producto. Las alertas usan el porcentaje del nivel correspondiente.

## 6. Reglas de presentación

### 6.0 Decisiones de compatibilidad obligatorias

**Tipo crédito/débito.** Resolver en este orden:

1. `niveles.productos` → `productos.tipo` del catálogo de 45 productos.
2. Mención explícita “crédito” o “débito” en el titular/condiciones, sin inferencias por palabras como “tarjeta”.
3. Tipo Bankos cuando el par emisor+marca es el mismo y no hay contradicción.
4. Si queda `unknown`, incluir la oferta para crédito y débito como **elegibilidad no confirmada**, con acceso a condiciones. No mostrarla como si la tarjeta exacta estuviera confirmada y no excluirla de conteos: ocultarla borraría cobertura real.

**Filtro “Hoy”.** Los 3.455 beneficios nativos traen días. Para los pocos registros compactos con `days === null`, incluir el beneficio como día no confirmado, igual que la convención Bankos actual, pero sin afirmar “todos los días”. Un futuro filtro “sólo confirmados hoy” puede exigir días explícitos. `todayCount` usa esta misma regla para no divergir de la lista.

**Marcas sin coordenadas.** Deben aparecer en el hub, lista, emisor, rubro y búsqueda como resultado de marca con `locationId` sintético estable `kingui-brand-<nativeId o hash>`, `location: null` y sin pin. `/cerca` las excluye porque no hay distancia computable. No inventar centroides ni descartar la marca. Favoritos usa ese ID sintético; las páginas locales siguen las reglas de indexabilidad actuales.

**Alcance por sucursal/departamento.** Las 23 ofertas con `ofertas[].sucursal` conservan ese texto como `branchScope`. Restringir la oferta a sucursales cuyo departamento coincida usando las utilidades geográficas existentes, tanto en lista/mapa/cerca como en alertas. Si el alcance no se puede resolver con precisión, mostrarla sólo como resultado de marca con la aclaración textual y sin asignarla a ninguna sucursal; nunca aplicarla a todas las ramas ni a otros departamentos.

**Identidad para alertas.** Separar `benefitKey` (qué beneficio es) del fingerprint (si cambió):

- `benefitKey = bankId + brandId + productIds DEL NIVEL + percentage DEL NIVEL + extra`.
- Si no hay productos y el porcentaje es null, usar también el titular normalizado.
- Dos IDs nativos distintos con mismo porcentaje pero diferente titular NO se deduplican.
- Para Bankos↔Tengui, el par es el mismo si coincide ese `benefitKey` y los titulares son iguales o uno está ausente; si difieren y no hay productos, se conservan por separado.
- El fingerprint añade texto, condiciones, días, alta y fin para avisar cambios del mismo beneficio sin duplicar el par entre fuentes.
- El estado durable es un MAPA del conjunto activo `stableOfferId → fingerprint`, no una lista append-only. Un ID nuevo avisa; un fingerprint distinto avisa incluso A→B→A; un ID ausente queda inactivo sin aviso; una reaparición avisa como renovación. La migración siembra el mapa inicial en silencio.

Estas reglas tienen que vivir en una utilidad pura compartida por merge, filtros, conteos y alertas, con pruebas parametrizadas.

### 6.1 Lista, mapa y marca

- Logo cuando exista; placeholder actual si no.
- `4,7 ★ · 123 opiniones`; no mostrar rating sin volumen como si fuera equivalente a uno con 900 opiniones.
- Nivel de precio como `$$`, sólo si existe.
- Porcentaje y gama destacados; texto completo disponible.
- Vigencia `Hasta DD/MM`; badge a 7 días.
- Mantener “Mayor descuento” de #884; agregar rating bayesiano, más opiniones y nuevos. No cambiar distancia al usar “cerca mío”.
- El filtro “hoy” sigue usando días Bankos. Ausencia de días Tengui no prueba “todos los días” ni permite inventar una restricción.

### 6.2 Condiciones

Junto a cada beneficio:

- Viñetas de `conditions`.
- Enlace externo oficial `termsUrl`, si existe.
- Líneas con topes/cupos destacadas sin convertirlas en un número estructurado.
- Acción “Reportar un error”.

No elegir una condición Bankos y otra Tengui para formar una oferta sintética.

### 6.3 Ranking bayesiano

Usar exactamente:

```ts
score =
  rating == null ? -1 : (rating * reviewCount + 4.3 * 50) / (reviewCount + 50);
```

Para cadenas: rating ponderado por opiniones y opiniones sumadas. No mezclar el rating de una fuente con las opiniones de la otra.

## 7. Alertas y migración

Hoy el ledger es `(bankId, brandId)` y su primera corrida siembra sin avisar. Para aceptar cambios de oferta, migrar al mapa de ofertas activas `stableOfferId → fingerprint` descrito en 6.0, cuyo fingerprint incluye:

```text
bankId :: brandId :: productIds :: percentage :: hash(text + conditions + days + startsAt + endsAt)
```

Reglas:

1. La primera corrida con el mapa activo siembra TODO en silencio, incluidos los pares Bankos ya conocidos.
2. No añadir `source` al identificador de marca: duplicaría alertas cuando ambas fuentes describen lo mismo.
3. Si dos fuentes tienen el mismo beneficio, elegir para alerta el fingerprint más completo; si difieren, son beneficios distintos y se evalúan por separado.
4. `firstSeenAt` ayuda al badge, pero el mapa activo durable decide novedad, cambio, baja y reaparición, incluido A→B→A.
5. Departamentos: `alertDepartments: string[]` en la preferencia actual; vacío = todos. Resolver por dirección/coordenada usando los datos y utilidades geográficas ya existentes.
6. Preservar canales, tokens de baja, límite diario, agrupación por emisor y una sola ejecución cluster-wide.

## 8. Enriquecimiento y SEO

`currency-bankos-brands` hoy lee sólo `bankossnapshots/latest`.

- Adaptar su carga de candidatos para incluir marcas Kingui nuevas.
- Reusar `brandId` Bankos en solapes para no duplicar resúmenes.
- No consultar Gemini para una marca ya enriquecida.
- Mantener criterios de indexabilidad: ≥4 locales o ≥2 emisores, y contenido suficiente.
- Actualizar textos “Bankos” a “Bankos y Tengui” y explicar la proveniencia por beneficio.
- Todo cambio destinado a mover tráfico debe agregar su fila en `docs/seo/experiments.json` en el mismo commit y respetar las ventanas de medición.

## 9. Fases de entrega

### Fase A — base segura

1. Modelo app para `kinguisnapshots`.
2. Loader y merge canónico con provenance.
3. Mapeo de categorías, dedupe de marcas/locales y compatibilidad legacy.
4. Adaptador de candidatos editoriales.
5. Siembra silenciosa del nuevo ledger ANTES de publicar el merge.

### Fase B — datos en pantalla

1. Niveles nativos en la selección exacta existente, logos, rating+opiniones, precio y vigencia.
2. Condiciones y bases.
3. Rating bayesiano, más opiniones y nuevos; “Mayor descuento” ya existe.
4. Reportar error y copy multi-fuente.

### Fase C — alertas

1. Fingerprints y detección de cambios.
2. Departamentos.
3. Texto enriquecido de notificaciones.

No mezclar las tres fases en un PR grande si se puede entregar A y B con alertas sembradas.

## 10. Pruebas obligatorias

Backend/merge:

- Solape conserva Bankos `brandId`, `locationId`, favoritos y slug.
- Dos gamas del mismo banco permanecen separadas.
- Dos fuentes con condiciones distintas no se concatenan ni se pierden.
- Kingui caído → salida Bankos idéntica a la actual.
- Bankos caído → Kingui sigue disponible con estado de fuente.
- Coordenadas duplicadas no aumentan conteos ni sitemap.
- Toda categoría Tengui tiene destino explícito o `Otros`.
- `clubelpais` y `Club El País` comparten `elpais`; `scotia` y `Scotia AMEX`, `scotiabank`.
- Nombres parecidos pero distintos no se fusionan.
- Respuesta delgada no reemplaza snapshot.

UI/proyección:

- Porcentaje/gama/reviewCount/logo/vigencia/condiciones sobreviven a cada endpoint.
- Rating bayesiano: 4,8 con 12 opiniones pesa menos que 4,6 con 900.
- “Termina pronto” a 7 días y “nuevo” a 14, con bordes exactos.
- Filtros y orden por cada gama.
- Tablas apiladas a 360 y 740 px.
- Dark/light y mapa/lista sin regresiones.

Alertas:

- Primera migración no envía nada.
- Nuevo porcentaje, gama, condición o fin sí genera cambio.
- Un cambio A→B→A vuelve a generar aviso; una baja queda inactiva y una reaparición avisa como renovación.
- Dos niveles de producto con porcentajes distintos se evalúan y notifican por separado.
- `branchScope` restringe sucursales y departamentos; alcance no resuelto no se aplica a todas.
- El mismo beneficio en dos fuentes no duplica aviso.
- Departamento incluido/excluido.
- Baja, agrupación y límites existentes intactos.

Ejecutar antes del PR:

```bash
npm test
npx tsc -p tsconfig.production.json --noEmit
cd app && npm run test:unit && npm run lint
```

Para UI, E2E dirigido de `bankos*` y capturas a 360/740 px en claro y oscuro.

## 11. Criterios de aceptación

- Ninguna pérdida de marcas, beneficios o locales Bankos actuales.
- Cobertura nueva disponible en todas las rutas de la familia, no sólo en el hub.
- Cero favoritos/tarjetas/slugs huérfanos por cambio de ID.
- Cero explosión inicial de alertas.
- Condiciones y fuente visibles donde se toma la decisión de pago.
- Ninguna llamada en vivo a Tengui desde el navegador o Nitro.
- La caída de una fuente degrada a la otra sin borrar datos ni inventar estado completo.

## 12. Decisiones tomadas y límites

- Se elige merge servidor único y no un fork de páginas: evita divergencia entre mapa, análisis, fichas, sitemap y alertas.
- Se preservan ambas fuentes y no se elige un “texto ganador” para el modelo enriquecido.
- Precisión sobre recall en identidad: equivalencia tipográfica y nombre contenido con único candidato a ≤10 m; sin fuzzy matching automático ni coordenadas como única prueba.
- Sin app nativa, sin scraping por LLM, sin pagos, sin calculadora de ahorro y sin parsing numérico de topes en esta etapa.
- Los datos de rating, precio, logo y condiciones se usan sólo cuando están presentes; ausencia nunca se interpreta como cero, mal rating o “sin condiciones”.
