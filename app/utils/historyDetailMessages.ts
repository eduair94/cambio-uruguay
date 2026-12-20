// Textos propios de /historico/<casa>/<moneda>, en los tres idiomas escritos a mano. Mensajes
// locales, como los de «Cómo cambiar»: de ahí salen también los nombres de los canales y «te vende
// a / te compra a», para que la misma cosa se llame igual en el encabezado y en el bloque.

import { casaHowItWorksMessages } from './casaHowItWorksMessages'
import { chartZoomMessages } from './chartZoomMessages'
import { scenarioMessages } from './scenarioMessages'

const shared = (language: keyof typeof casaHowItWorksMessages) => {
  const { sellsAt, buysAt, channel } = casaHowItWorksMessages[language]
  return { sellsAt, buysAt, channel }
}

const es = {
  ...shared('es'),
  clients: '{channel} (clientes)',
  pickSeries: 'Precio que se muestra',
  tabs: {
    label: 'Secciones de la página',
    historico: 'Histórico',
    como: 'Cómo cambiar',
    sucursales: 'Sucursales',
  },
  period: {
    label: 'Período de análisis',
    month: '1 mes',
    months: '{n} meses',
    year: '1 año',
    all: 'Todo',
  },
  move: {
    up: 'La venta subió {pct} % {span}.',
    down: 'La venta bajó {pct} % {span}.',
    flat: 'La venta casi no cambió {span}.',
    inMonth: 'en 1 mes',
    inMonths: 'en {n} meses',
    since: 'desde el {date}',
  },
  stale: 'Último precio publicado: {date}. Desde entonces no hay otro.',
  otherSeries: '{channel}: venta $ {sell} · compra $ {buy}',
  allRates: 'Todas las cotizaciones de {origin} hoy',
  chartType: 'Tipo de gráfico',
  ...chartZoomMessages.es,
  ...scenarioMessages.es,
  jumps: {
    title: 'Saltos fuertes',
    list: 'Días de salto',
    about:
      'Los puntos del gráfico marcan los días en que {ref} subió (verde) o bajó (rojo) más de 1 % de un día al otro. Tocá un día, acá o en el gráfico, para ver qué pasó.',
    refUSD: 'el dólar billete del BCU',
    refEUR: 'el euro del BROU',
    refARS: 'el peso argentino billete del BCU',
    picked: 'El {date}, {ref} {dir} {pct} %.',
    upVerb: 'subió',
    downVerb: 'bajó',
    up: 'Sube',
    down: 'Baja',
    more: 'Todos los saltos explicados',
  },
  departments: 'Departamentos',
  branchesTitle: 'Sucursales de {casa}',
  answer1:
    'Hoy {date}, el {currency} en {origin} cotiza a ${sell} venta y ${buy} compra. En el último mes varió {change} %; máximo del período ${max}, mínimo ${min}.',
  answerStale1:
    'La última cotización que publicó {origin} para el {currency} es del {date}: ${sell} venta y ${buy} compra. Desde entonces no publicó precios nuevos. En el último mes varió {change} %; máximo del período ${max}, mínimo ${min}.',
}

const en: typeof es = {
  ...shared('en'),
  clients: '{channel} (clients)',
  pickSeries: 'Price shown',
  tabs: {
    label: 'Page sections',
    historico: 'History',
    como: 'How to exchange',
    sucursales: 'Branches',
  },
  period: {
    label: 'Analysis period',
    month: '1 month',
    months: '{n} months',
    year: '1 year',
    all: 'All',
  },
  move: {
    up: 'The selling rate rose {pct}% {span}.',
    down: 'The selling rate fell {pct}% {span}.',
    flat: 'The selling rate barely moved {span}.',
    inMonth: 'in 1 month',
    inMonths: 'in {n} months',
    since: 'since {date}',
  },
  stale: 'Last published price: {date}. Nothing newer since then.',
  otherSeries: '{channel}: sell $ {sell} · buy $ {buy}',
  allRates: 'All {origin} rates today',
  chartType: 'Chart type',
  ...chartZoomMessages.en,
  ...scenarioMessages.en,
  jumps: {
    title: 'Big moves',
    list: 'Big move days',
    about:
      'The dots on the chart mark the days when {ref} rose (green) or fell (red) more than 1% from one day to the next. Tap a day, here or on the chart, to see what happened.',
    refUSD: 'the BCU cash dollar',
    refEUR: 'the BROU euro',
    refARS: 'the BCU cash Argentine peso',
    picked: 'On {date}, {ref} {dir} {pct}%.',
    upVerb: 'rose',
    downVerb: 'fell',
    up: 'Rise',
    down: 'Fall',
    more: 'All big moves, explained',
  },
  departments: 'Departments',
  branchesTitle: '{casa} branches',
  answer1:
    'On {date}, the {currency} at {origin} trades at ${sell} sell and ${buy} buy. Over the last month it moved {change} %; period high ${max}, low ${min}.',
  answerStale1:
    'The last quote {origin} published for the {currency} is from {date}: ${sell} sell and ${buy} buy. It has published no new prices since. Over the last month it moved {change} %; period high ${max}, low ${min}.',
}

const pt: typeof es = {
  ...shared('pt'),
  clients: '{channel} (clientes)',
  pickSeries: 'Preço mostrado',
  tabs: {
    label: 'Seções da página',
    historico: 'Histórico',
    como: 'Como trocar',
    sucursales: 'Agências',
  },
  period: {
    label: 'Período de análise',
    month: '1 mês',
    months: '{n} meses',
    year: '1 ano',
    all: 'Tudo',
  },
  move: {
    up: 'A venda subiu {pct} % {span}.',
    down: 'A venda caiu {pct} % {span}.',
    flat: 'A venda quase não mudou {span}.',
    inMonth: 'em 1 mês',
    inMonths: 'em {n} meses',
    since: 'desde {date}',
  },
  stale: 'Último preço publicado: {date}. Desde então não há outro.',
  otherSeries: '{channel}: venda $ {sell} · compra $ {buy}',
  allRates: 'Todas as cotações de {origin} hoje',
  chartType: 'Tipo de gráfico',
  ...chartZoomMessages.pt,
  ...scenarioMessages.pt,
  jumps: {
    title: 'Saltos fortes',
    list: 'Dias de salto',
    about:
      'Os pontos do gráfico marcam os dias em que {ref} subiu (verde) ou caiu (vermelho) mais de 1 % de um dia para o outro. Toque em um dia, aqui ou no gráfico, para ver o que aconteceu.',
    refUSD: 'o dólar em espécie do BCU',
    refEUR: 'o euro do BROU',
    refARS: 'o peso argentino em espécie do BCU',
    picked: 'Em {date}, {ref} {dir} {pct} %.',
    upVerb: 'subiu',
    downVerb: 'caiu',
    up: 'Sobe',
    down: 'Cai',
    more: 'Todos os saltos explicados',
  },
  departments: 'Departamentos',
  branchesTitle: 'Agências do {casa}',
  answer1:
    'Hoje {date}, o {currency} no {origin} está a ${sell} venda e ${buy} compra. No último mês variou {change} %; máximo do período ${max}, mínimo ${min}.',
  answerStale1:
    'A última cotação que {origin} publicou para o {currency} é de {date}: ${sell} venda e ${buy} compra. Desde então não publicou preços novos. No último mês variou {change} %; máximo do período ${max}, mínimo ${min}.',
}

export const historyDetailMessages = { es, en, pt }
