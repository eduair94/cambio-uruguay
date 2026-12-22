// Catalogue of interactive calculators and tools; most live under `pages/herramientas/*`.
//
// PURE data + helpers (no Vue/Nuxt runtime) so the hub page, the per-tool pages,
// the sitemap route and tests can all share one source of truth for slugs,
// titles, descriptions and metadata without duplicating it.

/** A grouping shown on the tools hub. */
export type ToolCategory = 'divisas' | 'impuestos' | 'finanzas' | 'viajes'

/** A single tool/calculator; its canonical route is resolved by {@link toolPath}. */
export interface Tool {
  /** URL-safe identifier, unique across {@link tools} (matches the page filename). */
  slug: string
  /** Canonical app-relative route for tools outside `/herramientas/`. */
  to?: string
  /** Card + H1 title. */
  title: string
  /** Short meta-description / card subtitle. */
  description: string
  /** MDI icon name (e.g. `mdi-calculator`). */
  icon: string
  /** Category for grouping on the hub. */
  category: ToolCategory
  /** Comma-free keyword list used for the page `keywords` meta tag. */
  keywords: string[]
}

/** Human label per category, in display order. */
export const TOOL_CATEGORIES: Readonly<Record<ToolCategory, string>> = Object.freeze({
  divisas: 'Divisas y cambio',
  impuestos: 'Impuestos',
  finanzas: 'Finanzas personales',
  viajes: 'Viajes',
})

/** The full catalogue. Order here drives the hub listing within each category. */
export const tools: readonly Tool[] = [
  {
    slug: 'tickets-mutualistas-uruguay',
    to: '/tickets-mutualistas-uruguay',
    title: 'Tickets y órdenes de mutualistas',
    description:
      'Consultá precios base y máximos autorizados del MSP para cinco prestaciones, por institución y afiliación. Tarifarios de julio de 2026, sin IVA ni timbres.',
    icon: 'mdi-receipt-text-outline',
    category: 'finanzas',
    keywords: ['tickets mutualistas', 'órdenes mutualistas', 'tasas moderadoras', 'precios MSP'],
  },
  {
    slug: 'calculadora-impuestos-importacion',
    title: 'Calculadora de impuestos de importación en Uruguay',
    description:
      'Estimá cuánto vas a pagar de impuestos al importar o comprar online del exterior: régimen courier (franquicia anual de USD 800) y régimen general con IVA, arancel y tasa consular.',
    icon: 'mdi-package-variant-closed',
    category: 'impuestos',
    keywords: [
      'impuestos importación uruguay',
      'comprar en el exterior uruguay impuestos',
      'franquicia 800 dólares',
      'régimen courier uruguay',
      'impuesto compras online uruguay',
    ],
  },
  {
    slug: 'carrito-importacion',
    title: 'Carrito de importación: calculá el costo final de tus compras',
    description:
      'Armá un carrito con productos de Amazon, eBay o MercadoLibre (pegá el enlace o cargalos a mano) y mirá el costo final puesto en Uruguay: impuestos por categoría, franquicia, envío y total en pesos.',
    icon: 'mdi-cart-outline',
    category: 'impuestos',
    keywords: [
      'carrito de importación uruguay',
      'cuánto sale traer de amazon a uruguay',
      'calcular costo final compra exterior',
      'impuestos amazon ebay uruguay',
      'comprar afuera y traer a uruguay',
    ],
  },
  {
    slug: 'conversor-de-monedas',
    title: 'Conversor de monedas en Uruguay (en vivo)',
    description:
      'Convertí dólares, euros, reales y pesos argentinos a pesos uruguayos con la mejor cotización en vivo de más de 40 casas de cambio.',
    icon: 'mdi-cash-sync',
    category: 'divisas',
    keywords: [
      'conversor de monedas uruguay',
      'convertir dólares a pesos uruguayos',
      'cuánto es un dólar en uruguay',
      'conversor dólar peso uruguayo',
    ],
  },
  {
    slug: 'widget-dolar',
    title: 'Widget del dólar para tu web (gratis)',
    description:
      'Agregá gratis la cotización del dólar en Uruguay a tu sitio web o blog. Elegí el tema, copiá el código y listo: se actualiza solo cada 10 minutos.',
    icon: 'mdi-code-tags',
    category: 'divisas',
    keywords: [
      'widget dólar uruguay',
      'cotización dólar para mi web',
      'embeber cotización dólar',
      'iframe dólar uruguay',
      'widget cambio uruguay',
    ],
  },
  {
    slug: 'calculadora-spread',
    title: 'Calculadora de spread cambiario',
    description:
      'Calculá la brecha (spread) entre el precio de compra y de venta del dólar y entendé cuánto se queda la casa de cambio en cada operación.',
    icon: 'mdi-arrow-expand-horizontal',
    category: 'divisas',
    keywords: [
      'spread cambiario',
      'brecha compra venta dólar',
      'spread dólar uruguay',
      'diferencia compra venta',
    ],
  },
  {
    slug: 'calculadora-iva',
    title: 'Calculadora de IVA en Uruguay (22% y 10%)',
    description:
      'Sumá o descontá el IVA uruguayo (tasa básica 22% o mínima 10%) de cualquier importe. Ideal para presupuestos, facturas y precios con y sin impuesto.',
    icon: 'mdi-receipt-text-outline',
    category: 'impuestos',
    keywords: [
      'calculadora iva uruguay',
      'iva 22 uruguay',
      'sacar iva',
      'agregar iva',
      'iva 10 por ciento',
    ],
  },
  {
    slug: 'calculadora-sueldo-liquido',
    title: 'Calculadora de sueldo líquido en Uruguay (nominal a líquido)',
    description:
      'Cuánto cobrás realmente en mano: te descontamos aporte jubilatorio (15%), FONASA, FRL e IRPF con sus deducciones, y te mostramos el recibo línea por línea. También al revés: qué nominal necesitás para un líquido dado.',
    icon: 'mdi-cash-check',
    category: 'finanzas',
    keywords: [
      'calculadora sueldo liquido uruguay',
      'sueldo nominal a liquido',
      'cuanto cobro en mano',
      'de nominal a liquido uruguay',
      'cuanto me descuentan del sueldo',
      'aportes bps fonasa frl',
      'calculadora salario uruguay',
      'sueldo liquido bps',
      'me pagaron bien',
    ],
  },
  {
    slug: 'calculadora-irpf',
    title: 'Calculadora de IRPF en Uruguay (rentas del trabajo)',
    description:
      'Estimá el IRPF mensual sobre tu sueldo nominal en Uruguay según las franjas en BPC. Resultado de referencia con desglose por franja.',
    icon: 'mdi-account-cash-outline',
    category: 'impuestos',
    keywords: [
      'calculadora irpf uruguay',
      'irpf sueldo uruguay',
      'franjas irpf',
      'cuánto irpf pago',
    ],
  },
  {
    slug: 'calculadora-impuestos-inversiones',
    title: 'Calculadora de impuestos sobre inversiones (IRPF rentas de capital)',
    description:
      'Cuánto IRPF pagás por un plazo fijo, un dividendo, un alquiler, la venta de acciones o tu cuenta en un bróker del exterior — y cuál es tu rendimiento NETO después de impuestos.',
    icon: 'mdi-chart-box-outline',
    category: 'impuestos',
    keywords: [
      'impuesto a las ganancias uruguay',
      'irpf inversiones',
      'irpf rentas de capital',
      'impuestos plazo fijo uruguay',
      'impuestos broker exterior uruguay',
      'cuanto pago de irpf por invertir',
    ],
  },
  {
    slug: 'costo-real-de-invertir-afuera',
    title: 'Costo real de invertir afuera: cuánto te llega de vuelta',
    description:
      'Ponés dólares en un ETF del exterior y al tiempo los traés: el desglose completo de giros, corresponsales, comisiones del bróker, retención de EE.UU. e IRPF uruguayo — y el rendimiento efectivo contra el nominal.',
    icon: 'mdi-swap-vertical-circle-outline',
    category: 'impuestos',
    keywords: [
      'costo de invertir en el exterior desde uruguay',
      'cuánto me llega si traigo la plata del exterior',
      'comisiones broker exterior uruguay',
      'retención dividendos estados unidos uruguay',
      'estate tax uruguayo etf',
      'costo giro internacional uruguay',
      'rendimiento real spy uruguay',
    ],
  },
  {
    slug: 'costo-de-vida',
    title: 'Calculadora de costo de vida y presupuesto en Uruguay',
    description:
      'Descubrí cuánto necesitás para vivir solo, en pareja o compartiendo, alquilando en Montevideo o el interior. Ingresá tu sueldo y mirá un presupuesto realista, con un veredicto honesto de si te alcanza.',
    icon: 'mdi-home-search-outline',
    category: 'finanzas',
    keywords: [
      'costo de vida uruguay',
      'cuánto necesito para vivir solo',
      'presupuesto mensual uruguay',
      'vivir solo montevideo sueldo',
      'calculadora de gastos',
      'independizarse uruguay',
      'cuánto sale alquilar',
    ],
  },
  {
    slug: 'alquiler-ideal-uruguay',
    to: '/alquiler-ideal-uruguay',
    title: 'Planificador de alquiler para tu hogar',
    description:
      'Compará casas y apartamentos según el presupuesto del hogar y la cercanía a los lugares de trabajo o estudio de cada persona. Revisá gastos comunes, distancias y datos pendientes.',
    icon: 'mdi-home-account',
    category: 'finanzas',
    keywords: [
      'alquiler ideal uruguay',
      'planificar alquiler',
      'alquiler para mi hogar',
      'presupuesto familiar alquiler',
      'alquiler cerca del trabajo',
      'alquiler cerca del estudio',
      'pareja familia compartir alquiler',
      'teletrabajo vivienda',
    ],
  },
  {
    slug: 'barrios-alquileres-uruguay',
    to: '/barrios-alquileres-uruguay',
    title: 'Comparar zonas para alquilar',
    description:
      'Explorá precios de alquiler por barrio, servicios registrados y denuncias oficiales con su período y alcance. Elegí las zonas para tu búsqueda.',
    icon: 'mdi-map-search-outline',
    category: 'finanzas',
    keywords: [
      'precio alquiler por barrio',
      'comparar barrios',
      'mapa alquileres',
      'servicios por barrio',
    ],
  },
  {
    slug: 'calculadora-aguinaldo',
    // 2026-11-16: la calculadora pasó a dar también el líquido, que es lo que se pregunta en
    // diciembre ("cuánto me queda del aguinaldo"); el título y la descripción lo nombran.
    title: 'Calculadora de aguinaldo: nominal y líquido',
    description:
      'Calculá tu aguinaldo de diciembre (lo cobrado en el semestre dividido entre 12) y cuánto te queda en mano después de BPS, FONASA, FRL e IRPF.',
    icon: 'mdi-gift-outline',
    category: 'finanzas',
    keywords: ['calculadora aguinaldo uruguay', 'aguinaldo sac', 'cómo se calcula el aguinaldo'],
  },
  {
    slug: 'calculadora-licencia-y-salario-vacacional',
    // 2026-12-20: `/salario-vacacional-uruguay` tenía un simulador que arranca de los días, y nadie
    // contestaba la pregunta de antes («cómo se calcula la licencia», «cuántos días me tocan si
    // entré en julio») ni la del egreso. La cuenta vive en `utils/licenciaCalculadora.ts`, que para
    // el dinero reusa `utils/salarioVacacional.ts`. El `<title>` lo acorta la página (`seo-title`):
    // con la marca, este título pasa de 60.
    title: 'Calculadora de licencia y salario vacacional',
    description:
      'Cuántos días de licencia generaste (20, más uno cada cuatro años desde el quinto, o la parte del año) y tu salario vacacional líquido, con IRPF.',
    icon: 'mdi-beach',
    category: 'finanzas',
    keywords: [
      'calculadora salario vacacional',
      'calculadora licencia uruguay',
      'cómo calcular la licencia',
      'cómo se calcula el salario vacacional',
      'licencia no gozada',
    ],
  },
  {
    slug: 'calculadora-subsidio-por-enfermedad',
    // 2026-11-17: el sitio explicaba el régimen entero en la guía
    // `me-certifique-subsidio-por-enfermedad-uruguay` y no contestaba la pregunta que se escribe
    // ("me certificaron N días, cuánto cobro"), que es una cuenta de cuatro pasos: el 70 %, el
    // tope, los tres días sin cubrir y la doceava de aguinaldo. Las cifras viven en
    // `utils/sickLeaveBenefit.ts` con su fuente; la descripción las publica.
    title: 'Calculadora de subsidio por enfermedad',
    description:
      'Cuánto paga el BPS por los días certificados: el 70 % del promedio de 180 días, tope $ 67.754 (01/2026), desde el cuarto día, más aguinaldo.',
    icon: 'mdi-medical-bag',
    category: 'finanzas',
    keywords: [
      'subsidio por enfermedad bps',
      'cuanto paga el bps por certificado medico',
      'certificado medico cuanto cobro uruguay',
      'subsidio por enfermedad calculo',
      'tope subsidio por enfermedad',
    ],
  },
  {
    slug: 'calculadora-paneles-solares',
    // 2026-12-21: la cuenta vive en `utils/solarCalculator.ts` (tarifas de `householdBills.ts`) y los
    // datos con su fuente en `utils/solarAssumptions.ts`. Dice «no te conviene» cuando es así, que
    // con la tarifa Simple y poco consumo es lo normal.
    title: 'Calculadora de paneles solares',
    description:
      'Con tu factura de UTE o tus kWh: si te convienen paneles solares, cuántos, cuánto cuestan, cuánto ahorrás por mes y en cuántos años los recuperás.',
    icon: 'mdi-solar-power-variant-outline',
    category: 'finanzas',
    keywords: [
      'calculadora paneles solares uruguay',
      'conviene poner paneles solares uruguay',
      'cuantos paneles solares necesito',
      'cuanto se ahorra con paneles solares',
      'microgeneracion ute calculadora',
    ],
  },
  {
    slug: 'calculadora-plazo-fijo',
    // Título y descripción contestan lo que se busca ("simulador plazo fijo uruguay brou
    // dólares"): la página trae la pizarra de cada banco (utils/plazoFijoBancos.ts).
    title: 'Simulador de plazo fijo: BROU y bancos, en pesos y dólares',
    description:
      'Simulá tu plazo fijo con la tasa que publican BROU, Itaú, BBVA, Scotiabank y Heritage para tu monto y plazo, en pesos, dólares o UI, y su neto de IRPF.',
    icon: 'mdi-piggy-bank-outline',
    category: 'finanzas',
    keywords: [
      'simulador plazo fijo uruguay',
      'simulador plazo fijo brou dólares',
      'plazo fijo en dólares',
      'tasas plazo fijo bancos uruguay',
      'calculadora plazo fijo uruguay',
      'interés compuesto',
    ],
  },
  {
    slug: 'calculadora-prestamo',
    // Título y descripción contestan lo que se busca ("simulador de préstamos", "calcular
    // préstamo"): la página trae la cuota con cada prestamista (utils/loanSimulator.ts).
    title: 'Simulador de préstamos: tu cuota con cada prestamista',
    description:
      'Simulá tu préstamo en pesos: poné monto y cuotas y mirá la cuota y el total con la TEA que publica cada banco, financiera y cooperativa de Uruguay.',
    icon: 'mdi-bank-outline',
    category: 'finanzas',
    keywords: [
      'simulador de préstamos',
      'calculadora de préstamos',
      'calcular préstamo',
      'préstamos personales simulador',
      'cuota mensual préstamo',
      'sistema francés',
    ],
  },
  {
    slug: 'conversor-unidad-indexada',
    title: 'Conversor de Unidades Indexadas (UI) a pesos',
    description:
      'Convertí Unidades Indexadas (UI) a pesos uruguayos y viceversa. Útil para alquileres, créditos y contratos ajustados por inflación.',
    icon: 'mdi-swap-horizontal-bold',
    category: 'finanzas',
    keywords: [
      'unidad indexada uruguay',
      'convertir ui a pesos',
      'valor ui hoy',
      'ui a pesos uruguayos',
    ],
  },
  {
    slug: 'calculadora-inflacion',
    title: 'Calculadora de inflación y poder de compra',
    description:
      'Mirá cómo la inflación afecta tu dinero en el tiempo: cuánto valdrá un monto en el futuro y cuánto poder de compra pierde.',
    icon: 'mdi-trending-up',
    category: 'finanzas',
    keywords: [
      'calculadora inflación uruguay',
      'poder de compra',
      'inflación pesos uruguayos',
      'valor del dinero en el tiempo',
    ],
  },
  {
    slug: 'calculadora-presupuesto-viaje',
    title: 'Calculadora de presupuesto de viaje en dólares',
    description:
      'Planificá cuántos dólares llevar de viaje: sumá días, gasto diario y extras, y convertilo a pesos uruguayos con la cotización en vivo.',
    icon: 'mdi-airplane',
    category: 'viajes',
    keywords: [
      'presupuesto de viaje',
      'cuántos dólares llevar de viaje',
      'calculadora viaje uruguay',
      'gasto diario viaje',
    ],
  },
  {
    slug: 'calculadora-propinas',
    title: 'Calculadora de propinas y división de cuenta',
    description:
      'Calculá la propina y dividí la cuenta entre varias personas en segundos. Elegí el porcentaje y cuántos son.',
    icon: 'mdi-silverware-fork-knife',
    category: 'viajes',
    keywords: ['calculadora de propinas', 'dividir la cuenta', 'cuánto de propina', 'split bill'],
  },
] as const

/** Look up a tool by slug. */
export function getTool(slug: string): Tool | undefined {
  return tools.find(tool => tool.slug === slug)
}

/** Resolve canonical links consistently in cards, search and structured data. */
export function toolPath(tool: Pick<Tool, 'slug' | 'to'>): string {
  return tool.to || `/herramientas/${tool.slug}`
}

/** Slugs backed by `/herramientas/` pages only; standalone tools belong to siteNav. */
export function toolSlugs(): string[] {
  return tools.filter(tool => !tool.to).map(tool => tool.slug)
}

/** Tools grouped by category, in {@link TOOL_CATEGORIES} order. */
export function toolsByCategory(): Array<{ category: ToolCategory; label: string; items: Tool[] }> {
  return (Object.keys(TOOL_CATEGORIES) as ToolCategory[]).map(category => ({
    category,
    label: TOOL_CATEGORIES[category],
    items: tools.filter(tool => tool.category === category),
  }))
}
