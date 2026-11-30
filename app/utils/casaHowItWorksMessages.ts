// Textos del bloque «Cómo cambiar en <casa>» (components/casa/HowItWorks.vue), en los tres idiomas
// escritos a mano. Mensajes locales del componente, como `casaOwnerCtaMessages`: el bloque sale en
// tres plantillas y no vale una versión nueva de los mensajes globales del sitio.
//
// Los pasos son DE LA CLASE de canal y no de una entidad: tienen que ser ciertos en las cuarenta
// casas de cambio, en los cinco bancos y en las dos fintech. Lo que es de una entidad concreta
// (comisiones, límites, cómo se carga saldo) no va acá: va en `casaProfile.ts`, con su fuente.
//
// OJO con «|»: vue-i18n lo lee como separador de plurales y corta la frase.

const es = {
  title: 'Cómo cambiar en {casa}',
  toHistory: 'Ir al histórico',
  kind: { casa: 'Casa de cambio', banco: 'Banco', fintech: 'Fintech' },
  lead: {
    casa: '{casa} es una casa de cambio: se opera con efectivo en el mostrador, sin abrir una cuenta ni ser cliente.',
    banco:
      '{casa} es un banco. Publica una cotización general de pizarra y, en algunos casos, otra para quien opera con cuenta desde sus canales digitales.',
    fintech:
      '{casa} no tiene mostrador de cambio: cotiza para sus propios usuarios y la operación se hace desde la app, con el saldo de tu cuenta.',
  },
  since: 'Desde {year}',
  bcu: 'Ficha en el BCU',
  website: 'Sitio oficial',
  pricesToday: 'El precio de hoy y cómo se toma',
  pricesLast: 'El último precio publicado y cómo se toma',
  asOf: 'Publicado el {date}.',
  noPrice:
    '{casa} no tiene hoy un precio publicado para esta moneda. Los pasos de abajo valen igual.',
  col: { channel: 'Canal', buy: 'Compra', sell: 'Venta', how: 'Cómo se toma' },
  channel: {
    counter: 'Mostrador',
    bankCounter: 'Pizarra',
    app: 'App',
    bankApp: 'eBROU',
    transfer: 'Transferencia',
  },
  how: {
    counter: 'Efectivo en sucursal. No hace falta cuenta.',
    bankCounter: 'Cotización general del banco, en sucursal.',
    app: 'Desde la app, con el saldo de tu cuenta. Sólo usuarios.',
    bankApp: 'Desde eBROU o la app del banco, entre tus cuentas. Sólo clientes.',
    transfer: 'Entre tus cuentas del banco, por la banca digital. Sólo clientes.',
  },
  meaningTitle: 'Qué significan compra y venta',
  meaning:
    'Los dos precios se leen desde el lado de {casa}: la venta es lo que pagás por cada {code} que comprás, y la compra es lo que te pagan por cada {code} que vendés.',
  example:
    'Con este precio, comprar {amount}\u00A0{code} te cuesta $\u00A0{cost} y vender {amount}\u00A0{code} te deja $\u00A0{proceeds}.',
  exampleChannel:
    'Con el precio de «{channel}», comprar {amount}\u00A0{code} te cuesta $\u00A0{cost} y vender {amount}\u00A0{code} te deja $\u00A0{proceeds}.',
  loss: 'Si comprás y vendés en el mismo momento perdés {pct}\u00A0%: esa diferencia entre las dos puntas es el margen de {casa}.',
  stepsTitle: 'Paso a paso',
  stepsFor: 'Paso a paso: {channel}',
  steps: {
    counter: {
      s1: 'Elegí la sucursal y mirá el horario antes de ir.',
      s2: 'Llevá cédula o pasaporte: te lo pueden pedir para registrar la operación.',
      s3: 'Pedí el precio en el mostrador antes de entregar la plata. La pizarra se mueve durante el día y el que vale es el del momento en que operás.',
      s4: 'Contá los billetes ahí mismo y pedí el comprobante.',
    },
    account: {
      s1: 'Tenés que ser cliente de {casa}, con una cuenta en pesos y otra en la moneda que vas a comprar o vender.',
      s2: 'Entrá a la banca web o a la app y buscá la compra y venta de moneda entre tus cuentas.',
      s3: 'Antes de confirmar, la pantalla te muestra el precio que se aplica. Ése es el que vale, no el de la pizarra de sucursal.',
      s4: 'La moneda queda acreditada en tu cuenta. Si la querés en billetes, preguntá antes cuánto cuesta el retiro.',
    },
    app: {
      s1: 'Necesitás una cuenta en {casa}: sin ser usuario no hay forma de tomar este precio.',
      s2: 'Cargá saldo en la moneda que vas a entregar.',
      s3: 'Desde la app, elegí comprar o vender. Te muestra el precio antes de confirmar.',
      s4: 'La moneda queda en tu cuenta. Gastarla, transferirla o retirarla en efectivo puede tener su propio costo.',
    },
  },
  alsoOnline:
    'Si sos cliente, mirá también el precio de «{channel}»: se toma sin ir a la sucursal.',
  costsTitle: 'Costos y límites',
  sourceLabel: 'Fuente',
  checked: 'Consultado el {date}.',
  reputationTitle: 'A favor y a tener en cuenta',
  pros: 'A favor',
  cons: 'A tener en cuenta',
  researched: 'Relevado con fuentes públicas el {date}.',
  links: {
    branches: 'Sucursales de {casa}',
    documents: 'Qué documentos llevar para cambiar',
    compare: 'Comparar este precio con el resto del mercado',
    sources: 'Fuentes y comparación con las demás casas',
  },
}

const en: typeof es = {
  title: 'How to exchange at {casa}',
  toHistory: 'Jump to the price history',
  kind: { casa: 'Exchange house', banco: 'Bank', fintech: 'Fintech' },
  lead: {
    casa: '{casa} is an exchange house: you trade cash over the counter, with no account and without being a customer.',
    banco:
      '{casa} is a bank. It publishes a general board rate and, in some cases, another one for customers who trade through its digital channels.',
    fintech:
      '{casa} has no exchange counter: it quotes for its own users and the trade happens in the app, with the balance in your account.',
  },
  since: 'Since {year}',
  bcu: 'Central Bank (BCU) record',
  website: 'Official site',
  pricesToday: "Today's rate and how to get it",
  pricesLast: 'The latest published rate and how to get it',
  asOf: 'Published on {date}.',
  noPrice:
    '{casa} has no published rate for this currency today. The steps below apply all the same.',
  col: { channel: 'Channel', buy: 'Buy', sell: 'Sell', how: 'How to get it' },
  channel: {
    counter: 'Counter',
    bankCounter: 'Board',
    app: 'App',
    bankApp: 'eBROU',
    transfer: 'Transfer',
  },
  how: {
    counter: 'Cash at a branch. No account needed.',
    bankCounter: "The bank's general rate, at a branch.",
    app: 'In the app, with your account balance. Users only.',
    bankApp: "Through eBROU or the bank's app, between your own accounts. Customers only.",
    transfer: 'Between your accounts at the bank, through online banking. Customers only.',
  },
  meaningTitle: 'What buy and sell mean',
  meaning:
    "Both prices are read from {casa}'s side: sell is what you pay for each {code} you buy, and buy is what you are paid for each {code} you sell.",
  example:
    'At this rate, buying {amount}\u00A0{code} costs you $\u00A0{cost} and selling {amount}\u00A0{code} gets you $\u00A0{proceeds}.',
  exampleChannel:
    'At the "{channel}" rate, buying {amount}\u00A0{code} costs you $\u00A0{cost} and selling {amount}\u00A0{code} gets you $\u00A0{proceeds}.',
  loss: "If you buy and sell at the same moment you lose {pct}\u00A0%: that gap between the two prices is {casa}'s margin.",
  stepsTitle: 'Step by step',
  stepsFor: 'Step by step: {channel}',
  steps: {
    counter: {
      s1: 'Pick a branch and check its opening hours before you go.',
      s2: 'Bring your ID card or passport: they may ask for it to record the transaction.',
      s3: 'Ask for the rate at the counter before handing over your money. The board moves during the day and the rate that counts is the one at the moment you trade.',
      s4: 'Count the notes on the spot and ask for the receipt.',
    },
    account: {
      s1: 'You need to be a {casa} customer, with one account in pesos and another in the currency you are buying or selling.',
      s2: 'Log in to online banking or the app and look for foreign currency exchange between your accounts.',
      s3: 'Before you confirm, the screen shows the rate that applies. That is the one that counts, not the branch board.',
      s4: 'The currency is credited to your account. If you want it in cash, ask first what the withdrawal costs.',
    },
    app: {
      s1: 'You need a {casa} account: there is no way to get this rate without being a user.',
      s2: 'Top up your balance in the currency you are handing over.',
      s3: 'In the app, choose buy or sell. It shows you the rate before you confirm.',
      s4: 'The currency stays in your account. Spending it, transferring it or withdrawing it in cash may each have its own cost.',
    },
  },
  alsoOnline:
    'If you are a customer, check the "{channel}" rate too: you can get it without going to a branch.',
  costsTitle: 'Costs and limits',
  sourceLabel: 'Source',
  checked: 'Checked on {date}.',
  reputationTitle: 'Pros and things to keep in mind',
  pros: 'Pros',
  cons: 'Keep in mind',
  researched: 'Researched from public sources on {date}.',
  links: {
    branches: '{casa} branches',
    documents: 'Which documents to bring to exchange money',
    compare: 'Compare this rate with the rest of the market',
    sources: 'Sources and comparison with the other houses',
  },
}

const pt: typeof es = {
  title: 'Como trocar na {casa}',
  toHistory: 'Ir para o histórico',
  kind: { casa: 'Casa de câmbio', banco: 'Banco', fintech: 'Fintech' },
  lead: {
    casa: '{casa} é uma casa de câmbio: a operação é em dinheiro no balcão, sem abrir conta nem ser cliente.',
    banco:
      '{casa} é um banco. Publica uma cotação geral de quadro e, em alguns casos, outra para quem opera com conta pelos canais digitais.',
    fintech:
      '{casa} não tem balcão de câmbio: cota para os próprios usuários e a operação é feita no app, com o saldo da sua conta.',
  },
  since: 'Desde {year}',
  bcu: 'Registro no BCU',
  website: 'Site oficial',
  pricesToday: 'O preço de hoje e como obtê-lo',
  pricesLast: 'O último preço publicado e como obtê-lo',
  asOf: 'Publicado em {date}.',
  noPrice:
    '{casa} não tem hoje um preço publicado para esta moeda. Os passos abaixo valem do mesmo jeito.',
  col: { channel: 'Canal', buy: 'Compra', sell: 'Venda', how: 'Como obter' },
  channel: {
    counter: 'Balcão',
    bankCounter: 'Quadro',
    app: 'App',
    bankApp: 'eBROU',
    transfer: 'Transferência',
  },
  how: {
    counter: 'Dinheiro na agência. Não precisa de conta.',
    bankCounter: 'Cotação geral do banco, na agência.',
    app: 'Pelo app, com o saldo da sua conta. Só usuários.',
    bankApp: 'Pelo eBROU ou pelo app do banco, entre as suas contas. Só clientes.',
    transfer: 'Entre as suas contas no banco, pelo internet banking. Só clientes.',
  },
  meaningTitle: 'O que significam compra e venda',
  meaning:
    'Os dois preços são lidos do lado da {casa}: a venda é o que você paga por cada {code} que compra, e a compra é o que pagam a você por cada {code} que vende.',
  example:
    'Com este preço, comprar {amount}\u00A0{code} custa $\u00A0{cost} e vender {amount}\u00A0{code} rende $\u00A0{proceeds}.',
  exampleChannel:
    'Com o preço de «{channel}», comprar {amount}\u00A0{code} custa $\u00A0{cost} e vender {amount}\u00A0{code} rende $\u00A0{proceeds}.',
  loss: 'Se você compra e vende no mesmo momento perde {pct}\u00A0%: essa diferença entre as duas pontas é a margem da {casa}.',
  stepsTitle: 'Passo a passo',
  stepsFor: 'Passo a passo: {channel}',
  steps: {
    counter: {
      s1: 'Escolha a agência e confira o horário antes de ir.',
      s2: 'Leve documento de identidade ou passaporte: podem pedir para registrar a operação.',
      s3: 'Peça o preço no balcão antes de entregar o dinheiro. O quadro muda durante o dia e o que vale é o do momento em que você opera.',
      s4: 'Conte as notas na hora e peça o comprovante.',
    },
    account: {
      s1: 'É preciso ser cliente da {casa}, com uma conta em pesos e outra na moeda que você vai comprar ou vender.',
      s2: 'Entre no internet banking ou no app e procure a compra e venda de moeda entre as suas contas.',
      s3: 'Antes de confirmar, a tela mostra o preço aplicado. É esse o que vale, não o do quadro da agência.',
      s4: 'A moeda fica creditada na sua conta. Se quiser em espécie, pergunte antes quanto custa o saque.',
    },
    app: {
      s1: 'Você precisa de uma conta na {casa}: sem ser usuário não há como obter este preço.',
      s2: 'Carregue saldo na moeda que você vai entregar.',
      s3: 'No app, escolha comprar ou vender. Ele mostra o preço antes de confirmar.',
      s4: 'A moeda fica na sua conta. Gastar, transferir ou sacar em espécie pode ter um custo próprio.',
    },
  },
  alsoOnline:
    'Se você é cliente, veja também o preço de «{channel}»: dá para obter sem ir à agência.',
  costsTitle: 'Custos e limites',
  sourceLabel: 'Fonte',
  checked: 'Consultado em {date}.',
  reputationTitle: 'A favor e pontos de atenção',
  pros: 'A favor',
  cons: 'Pontos de atenção',
  researched: 'Levantado com fontes públicas em {date}.',
  links: {
    branches: 'Agências da {casa}',
    documents: 'Que documentos levar para trocar',
    compare: 'Comparar este preço com o resto do mercado',
    sources: 'Fontes e comparação com as demais casas',
  },
}

export const casaHowItWorksMessages = { es, en, pt }
