// /buscar-con-ia: everything the page lists about connecting an AI assistant to the
// search MCP. The tool names mirror mcp/src/register/*.ts; tests/unit/aiSearch.test.ts
// checks this file against those sources so the page never lists a tool that does not exist.

export const MCP_ENDPOINT = 'https://mcp.cambio-uruguay.com/mcp'
export const SKILL_ZIP_PATH = '/descargas/buscador-uruguay-skill.zip'
export const SKILL_SOURCE_URL =
  'https://github.com/eduair94/cambio-uruguay/tree/main/mcp/skills/buscador-uruguay'

export interface AiToolset {
  id: 'alquileres' | 'autos' | 'computadoras' | 'productos' | 'sitio' | 'cambio' | 'ine'
  title: string
  icon: string
  url: string
  summary: string
  tools: ReadonlyArray<{ name: string; what: string }>
}

export const AI_TOOLSETS: readonly AiToolset[] = Object.freeze([
  {
    id: 'alquileres',
    title: 'Alquileres',
    icon: 'mdi-home-search-outline',
    url: `${MCP_ENDPOINT}/alquileres`,
    summary:
      'Unas 57.000 viviendas de cinco portales, rankeadas para tu hogar: presupuesto, ingresos, dónde trabaja o estudia cada uno, mascotas, garantía y barrio.',
    tools: [
      {
        name: 'rank_rentals_for_household',
        what: 'ranking personalizado por presupuesto y traslados',
      },
      {
        name: 'search_rentals',
        what: 'todos los filtros del directorio, con total mensual y gastos comunes',
      },
      { name: 'get_rental', what: 'ficha: precio en cada portal, mercado y barrio' },
      { name: 'rental_market_stats', what: 'cuánto cuesta alquilar por barrio y dormitorios' },
      { name: 'estimate_fair_rent', what: '¿me están cobrando caro?' },
      {
        name: 'compare_neighborhoods',
        what: 'precio, denuncias, cortes de agua y servicios por barrio',
      },
      { name: 'find_property_opportunities', what: 'avisos pedidos por debajo de comparables' },
      { name: 'geocode_uy_address', what: 'ubicar una dirección o esquina' },
    ],
  },
  {
    id: 'autos',
    title: 'Autos usados',
    icon: 'mdi-car-search-outline',
    url: `${MCP_ENDPOINT}/autos`,
    summary:
      'Unos 19.000 autos de diez fuentes, comparados contra autos iguales (modelo, año, versión, motor y caja), con los riesgos que declara el vendedor.',
    tools: [
      {
        name: 'search_used_cars',
        what: 'marca, modelo, año, km, precio, consumo, caja, carrocería…',
      },
      { name: 'find_car_opportunities', what: 'autos pedidos por debajo de su cohorte' },
      { name: 'get_car', what: 'un aviso contra su cohorte y la guía de precios' },
      { name: 'car_model_prices', what: 'cuánto vale un modelo por año y versión' },
      {
        name: 'car_declared_risks',
        what: 'deuda, choque o papeles declarados, con la frase del vendedor',
      },
      {
        name: 'car_market_report',
        what: 'qué se compra con cada presupuesto y cuánto se deprecia',
      },
    ],
  },
  {
    id: 'computadoras',
    title: 'Computadoras usadas',
    icon: 'mdi-laptop',
    url: `${MCP_ENDPOINT}/computadoras`,
    summary:
      'Unas 4.400 computadoras y piezas usadas de Facebook Marketplace y Mercado Libre, ordenadas según para qué la querés y comparadas contra sus piezas y máquinas iguales.',
    tools: [
      {
        name: 'recommend_used_computer',
        what: 'cuál comprar según el uso (servidor, programar, estudiar, jugar…) y el presupuesto',
      },
      {
        name: 'search_used_computers',
        what: 'procesador, RAM, disco, placa de video, precio, departamento…',
      },
      {
        name: 'find_computer_opportunities',
        what: 'las que piden bastante menos que su referencia',
      },
      { name: 'get_used_computer', what: '¿está cara? pieza por pieza y contra iguales' },
      { name: 'can_computer_run_game', what: '¿corre tal juego? contra sus requisitos' },
      { name: 'computer_part_prices', what: 'cuánto sale cada componente, nuevo y usado' },
    ],
  },
  {
    id: 'productos',
    title: 'Productos y precios',
    icon: 'mdi-tag-search-outline',
    url: `${MCP_ENDPOINT}/productos`,
    summary:
      'Celulares, sillas, 39 categorías para equipar la casa, monopatines y bicicletas eléctricas, tiendas online y precios oficiales de supermercado.',
    tools: [
      { name: 'search_products', what: 'precio más bajo, banda nuevo/usado y dónde comprar' },
      { name: 'plan_home_setup', what: 'cuánto sale equipar la casa, restando lo que ya tenés' },
      { name: 'check_online_store', what: 'señales de una tienda online (nunca un veredicto)' },
      { name: 'supermarket_prices', what: 'precios SIPC y súper más baratos por departamento' },
      { name: 'list_directories', what: 'todos los directorios del sitio' },
    ],
  },
  {
    id: 'sitio',
    title: 'Todo el sitio',
    icon: 'mdi-web',
    url: `${MCP_ENDPOINT}/sitio`,
    summary:
      'Las unas 3.300 páginas del sitio: guías de impuestos, aduana, tarjetas, bancos, préstamos, sueldo y alquiler, herramientas, glosario y fichas. Responde citando la página.',
    tools: [
      { name: 'search_site', what: 'a qué página ir y qué dice el sitio sobre un tema' },
      { name: 'read_page', what: 'el texto de una página, para citarla con precisión' },
      { name: 'site_sections', what: 'el menú: qué hay en el sitio y dónde' },
      {
        name: 'search_directory',
        what: 'motos, terrenos, repuestos, descuentos y los demás directorios',
      },
      {
        name: 'get_site_data',
        what: 'los datos de cada página: nafta, tasas, cuánto vale tu auto o tu casa, dónde vivir…',
      },
    ],
  },
  {
    id: 'cambio',
    title: 'Cotizaciones',
    icon: 'mdi-currency-usd',
    url: `${MCP_ENDPOINT}/cambio`,
    summary:
      'Las cotizaciones de todas las casas de cambio, la mejor para comprar o vender y la historia.',
    tools: [
      { name: 'get_rates', what: 'compra y venta en todas las casas' },
      { name: 'best_house', what: 'la mejor casa para comprar o vender' },
      { name: 'convert', what: 'convertir montos al mejor precio' },
      { name: 'list_houses', what: 'casas de cambio y dónde están' },
      { name: 'get_evolution', what: 'historia de una casa y moneda' },
      { name: 'get_news', what: 'noticias del dólar y la economía' },
      { name: 'daily_summary', what: 'resumen del mercado con IA' },
    ],
  },
  {
    id: 'ine',
    title: 'Estadísticas del INE',
    icon: 'mdi-chart-box-outline',
    url: `${MCP_ENDPOINT}/ine`,
    summary:
      'Las cifras oficiales del INE —IPC, salarios, desempleo, ingresos, pobreza, alquileres, UI y UR, población— leídas de sus planillas, en cinco pasos y con la fuente de cada dato. Código abierto.',
    tools: [
      { name: 'ine_select_operation', what: 'paso 1: la operación estadística (IPC, IMS, ECH…)' },
      { name: 'ine_select_multiple_tables', what: 'paso 2: la tabla, con período y variables' },
      {
        name: 'ine_select_multiple_table_groups',
        what: 'paso 3: lee la planilla oficial y sus variables',
      },
      { name: 'ine_select_multiple_values', what: 'paso 4: los valores de cada variable' },
      {
        name: 'ine_select_multiple_table_data',
        what: 'paso 5: los datos, con la planilla de origen',
      },
    ],
  },
])

/** The same server with the reader's own account (docs/api/OAUTH.md). It is not one of AI_TOOLSETS: those
 * are open, and this one asks the reader for access. */
export const AI_ACCOUNT = Object.freeze({
  url: `${MCP_ENDPOINT}/cuenta`,
  steps: [
    'En tu asistente, agregá un conector nuevo con la dirección de arriba.',
    'Tocá «Conectar». Se abre una página de este sitio: entrá con tu cuenta.',
    'Leé qué va a poder ver y tocá «Permitir». Si querés que sólo lea, desmarcá los cambios.',
  ],
  examples: [
    '¿Cómo vienen de precio las propiedades que sigo?',
    '¿Bajó alguno de los alquileres que guardé?',
    'Avisame cuando aparezca un 2 dormitorios en Pocitos hasta $ 35.000.',
    'Avisame cuando pueda comprar el dólar a 39 pesos.',
    '¿Qué descuentos tengo hoy con mis tarjetas?',
  ],
  tools: [
    { name: 'my_account', what: 'tus favoritos, tarjetas, lista y carrito' },
    { name: 'my_followed_properties', what: 'lo que seguís, contra lo que piden las parecidas' },
    { name: 'my_saved_listings', what: 'los avisos que guardaste, con el precio de hoy' },
    { name: 'my_alerts', what: 'todos tus avisos' },
    { name: 'follow_property', what: 'seguir una propiedad por su enlace' },
    { name: 'unfollow_property', what: 'dejar de seguirla' },
    { name: 'create_rate_alert', what: 'aviso cuando una moneda llega a tu precio' },
    { name: 'create_search_alert', what: 'aviso cuando aparece algo nuevo en una búsqueda' },
    { name: 'update_alert', what: 'pausar, encender o cambiar un aviso' },
    { name: 'delete_alert', what: 'borrar un aviso' },
    { name: 'set_favorite', what: 'agregar o sacar un favorito' },
    { name: 'set_my_cards', what: 'decir qué tarjetas tenés' },
  ],
})

/** How many tools the endpoint with everything serves. */
export const AI_TOOL_COUNT = AI_TOOLSETS.reduce((sum, set) => sum + set.tools.length, 0)

export interface AiConnector {
  id: string
  title: string
  icon: string
  steps: readonly string[]
  /** Text the person copies (a URL, a command or a config file). */
  snippet?: string
}

const JSON_CONFIG = JSON.stringify(
  { mcpServers: { 'cambio-uruguay': { url: MCP_ENDPOINT } } },
  null,
  2
)
const VSCODE_CONFIG = JSON.stringify(
  { servers: { 'cambio-uruguay': { type: 'http', url: MCP_ENDPOINT } } },
  null,
  2
)
const ANTIGRAVITY_CONFIG = JSON.stringify(
  { mcpServers: { 'cambio-uruguay': { serverUrl: MCP_ENDPOINT } } },
  null,
  2
)
const BRIDGE_CONFIG = JSON.stringify(
  {
    mcpServers: { 'cambio-uruguay': { command: 'npx', args: ['-y', 'mcp-remote', MCP_ENDPOINT] } },
  },
  null,
  2
)

export const AI_CONNECTORS: readonly AiConnector[] = Object.freeze([
  {
    id: 'claude',
    title: 'Claude (web, escritorio y celular)',
    icon: 'mdi-robot-happy-outline',
    steps: [
      'Abrí Configuración → Conectores.',
      'Elegí «Agregar conector personalizado» y pegá la dirección de abajo. No pide usuario ni clave.',
      'En un chat nuevo activá el conector desde el menú de herramientas y pedí lo que buscás.',
    ],
    snippet: MCP_ENDPOINT,
  },
  {
    id: 'chatgpt',
    title: 'ChatGPT',
    icon: 'mdi-chat-processing-outline',
    steps: [
      'En los planes que admiten conectores MCP: Configuración → Aplicaciones y conectores → Configuración avanzada → activá el modo desarrollador.',
      'Creá un conector nuevo con la dirección de abajo, sin autenticación.',
      'En el chat elegí el conector y pedí la búsqueda.',
    ],
    snippet: MCP_ENDPOINT,
  },
  {
    id: 'claude-code',
    title: 'Claude Code',
    icon: 'mdi-console',
    steps: ['Corré este comando una vez en la terminal:'],
    snippet: `claude mcp add --transport http cambio-uruguay ${MCP_ENDPOINT}`,
  },
  {
    id: 'cursor',
    title: 'Cursor, Windsurf y otros editores',
    icon: 'mdi-code-json',
    steps: ['Agregá el servidor en la configuración MCP (en Cursor: .cursor/mcp.json):'],
    snippet: JSON_CONFIG,
  },
  {
    id: 'vscode',
    title: 'VS Code (Copilot)',
    icon: 'mdi-microsoft-visual-studio-code',
    steps: ['Creá .vscode/mcp.json con:'],
    snippet: VSCODE_CONFIG,
  },
  {
    id: 'antigravity',
    title: 'Antigravity CLI (antes Gemini CLI)',
    icon: 'mdi-google',
    steps: [
      'Agregá el servidor en ~/.gemini/config/mcp_config.json (Antigravity usa serverUrl, no url):',
    ],
    snippet: ANTIGRAVITY_CONFIG,
  },
  {
    id: 'stdio',
    title: 'Clientes que sólo aceptan servidores locales',
    icon: 'mdi-laptop',
    steps: [
      'Usá el puente mcp-remote (necesita Node.js), por ejemplo en claude_desktop_config.json:',
    ],
    snippet: BRIDGE_CONFIG,
  },
])

export interface AiPromptExample {
  vertical: 'alquileres' | 'autos' | 'computadoras' | 'productos' | 'sitio' | 'ine'
  text: string
}

export const AI_PROMPT_EXAMPLES: readonly AiPromptExample[] = Object.freeze([
  {
    vertical: 'alquileres',
    text: 'Somos una pareja con un perro. Yo trabajo en el Centro tres días por semana y ella estudia en la Facultad de Ingeniería. Ganamos $ 110.000 entre los dos y queremos gastar como mucho $ 35.000 en vivienda con gastos comunes. Buscanos apartamentos de 1 o 2 dormitorios y explicame los mejores.',
  },
  {
    vertical: 'alquileres',
    text: '¿Está caro este alquiler? 2 dormitorios, 60 m², Pocitos, piden $ 38.000 más $ 6.000 de gastos comunes.',
  },
  {
    vertical: 'alquileres',
    text: 'Compará Cordón, Parque Rodó y La Blanqueada para alquilar: precio, seguridad, cortes de agua y comercios cerca.',
  },
  {
    vertical: 'alquileres',
    text: 'Tengo garantía de ANDA y un gato. Mostrame alquileres de dueño directo en Canelones que acepten mascotas.',
  },
  {
    vertical: 'autos',
    text: 'Quiero un auto usado automático hasta US$ 14.000, que gaste poco, para ciudad. Sin deuda ni choques declarados. ¿Qué me recomendás?',
  },
  {
    vertical: 'autos',
    text: '¿Cuánto vale un Volkswagen Gol 2015 con 120.000 km? ¿Y cuánto pierde por año?',
  },
  {
    vertical: 'productos',
    text: 'Me mudo a un apartamento vacío y ya tengo cama y heladera. ¿Cuánto me sale equipar lo mínimo, comprando usado cuando convenga?',
  },
  {
    vertical: 'productos',
    text: '¿Dónde está más barato un iPhone 13 de 128 GB? ¿Y es confiable la tienda?',
  },
  {
    vertical: 'productos',
    text: 'Busco un monopatín eléctrico nuevo de hasta $ 30.000. Compará los avisos por precio y marca, y dejame el enlace al buscador con esos filtros.',
  },
  {
    vertical: 'productos',
    text: 'Busco una bicicleta eléctrica usada. Mostrame los precios relevados y los enlaces a los avisos; si no hay opciones, decímelo.',
  },
  {
    vertical: 'computadoras',
    text: 'Quiero una compu usada para dejar prendida en casa como servidor, hasta US$ 400, con 16 GB de RAM o más. ¿Cuál me conviene y qué reviso antes de pagar?',
  },
  {
    vertical: 'computadoras',
    text: 'Tengo una notebook con 8 GB de RAM que anda lenta. ¿Me conviene ampliarla o comprar una usada por $ 15.000?',
  },
  {
    vertical: 'sitio',
    text: '¿Cuánto puedo traer por courier sin pagar impuestos, y qué pasa si me paso?',
  },
  {
    vertical: 'sitio',
    text: '¿Cómo se calcula el aguinaldo y cuándo se cobra?',
  },
  {
    vertical: 'sitio',
    text: '¿Dónde me conviene cambiar dólares hoy, y cuánto me cobra el banco por una transferencia al exterior?',
  },
  {
    vertical: 'ine',
    text: '¿Cuál fue el desempleo en Montevideo y en el Interior el último mes, según el INE? Comparalo con hace un año.',
  },
  {
    vertical: 'ine',
    text: '¿Cuánto subió el IPC en los últimos 12 meses y cuánto el salario real? Dame las cifras con la planilla oficial.',
  },
])
