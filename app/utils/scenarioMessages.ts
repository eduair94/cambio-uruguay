// Textos de la proyección de escenarios (ScenarioPanel.vue), en los tres idiomas escritos a mano.
// Mensajes locales: una clave nueva en `i18n/locales/json` exige además los idiomas traducidos por
// máquina.
export const scenarioMessages = {
  es: {
    scenario: {
      toggle: 'Ver proyección a tres meses',
      loading: 'Calculando la proyección…',
      empty: 'Todavía no hay una proyección publicada.',
      error: 'No se pudo traer la proyección. Probá de nuevo en un rato.',
      what: 'La banda clara es donde terminó el precio 8 de cada 10 veces cuando el dólar se movió como en los últimos dos años; la oscura, 5 de cada 10. La línea punteada es el medio y los rombos, eventos con fecha que pueden moverlo.',
      calibration:
        'Medido contra lo que pasó: la banda clara contuvo el precio real el {week} de las veces a una semana, el {month} a un mes y el {quarter} a tres meses.',
      live: 'Las proyecciones ya vencidas acertaron con la banda clara el {coverage} de {n} veces a un mes.',
      noAdvice: 'Es un rango de lo posible, no un pronóstico ni una recomendación.',
      eventsTitle: 'Eventos que pueden moverlo',
      eventsAbout:
        'Los propone una IA que busca en la web, y entra sólo un evento con fecha y fuente. Lo que el mercado ya espera está en el precio: cada evento es una sorpresa posible. Destildá uno para ver el abanico sin él.',
      eventLine: '{date} · {probability} de probabilidad · si ocurre, {impact}',
      capped: 'La IA estimó {requested}; se acotó al mayor salto habitual del dólar.',
      noEvents: 'Hoy no hay eventos con fecha y fuente que muevan la proyección.',
      correctionsTitle: 'Cuando el precio se apartó',
      correctionsAbout:
        'Cada proyección se revisa a la semana, al mes y a los tres meses. Si el precio salió de la banda, esto es lo que se movió en el medio.',
      asOf: 'Proyección del {date}. Parte del último precio de esta pizarra; los movimientos se miden sobre el dólar billete del BCU al {asOf}.',
      correctionLine:
        'El {from} se esperaba que el dólar billete del BCU estuviera en {expected} el {to} (80 %: {low} a {high}); cotizó {actual}, {deviation} contra lo esperado.',
      movedBetween: 'En el medio se movieron:',
      jumpsBetween: 'Saltos fuertes en el medio:',
      outcome: {
        happened: 'ocurrió',
        'did-not': 'no ocurrió',
        postponed: 'se postergó',
        unknown: 'sin confirmar',
      },
      median: 'Proyección (medio)',
      low80: 'Banda 80 %: piso',
      high80: 'Banda 80 %: techo',
      low50: 'Banda 50 %: piso',
      high50: 'Banda 50 %: techo',
      events: 'Evento',
      legend: 'Proyección',
    },
  },
  en: {
    scenario: {
      toggle: 'Show three-month projection',
      loading: 'Computing the projection…',
      empty: 'No projection has been published yet.',
      error: 'Could not load the projection. Try again later.',
      what: 'The light band is where the price ended 8 times out of 10 when the dollar moved as it did over the last two years; the dark one, 5 out of 10. The dashed line is the middle and the diamonds are dated events that can move it.',
      calibration:
        'Measured against what happened: the light band held the actual price {week} of the time one week out, {month} one month out and {quarter} three months out.',
      live: 'Projections already due landed inside the light band {coverage} of {n} times one month out.',
      noAdvice: 'This is a range of what is possible, not a forecast or a recommendation.',
      eventsTitle: 'Events that can move it',
      eventsAbout:
        'An AI that searches the web proposes them, and an event only counts with a date and a source. What the market already expects is in the price: each event is a possible surprise. Untick one to see the fan without it.',
      eventLine: '{date} · {probability} likely · if it happens, {impact}',
      capped: 'The AI estimated {requested}; capped at the dollar’s usual largest move.',
      noEvents: 'There are no dated, sourced events moving the projection today.',
      correctionsTitle: 'When the price drifted away',
      correctionsAbout:
        'Every projection is checked one week, one month and three months later. If the price left the band, this is what moved in between.',
      asOf: 'Projection of {date}. It starts at this board’s last price; moves are measured on the BCU cash dollar as of {asOf}.',
      correctionLine:
        'On {from} the BCU cash dollar was expected at {expected} for {to} (80 %: {low} to {high}); it traded at {actual}, {deviation} against the expectation.',
      movedBetween: 'What moved in between:',
      jumpsBetween: 'Big moves in between:',
      outcome: {
        happened: 'happened',
        'did-not': 'did not happen',
        postponed: 'postponed',
        unknown: 'unconfirmed',
      },
      median: 'Projection (middle)',
      low80: '80 % band: floor',
      high80: '80 % band: ceiling',
      low50: '50 % band: floor',
      high50: '50 % band: ceiling',
      events: 'Event',
      legend: 'Projection',
    },
  },
  pt: {
    scenario: {
      toggle: 'Ver projeção de três meses',
      loading: 'Calculando a projeção…',
      empty: 'Ainda não há uma projeção publicada.',
      error: 'Não foi possível carregar a projeção. Tente de novo mais tarde.',
      what: 'A faixa clara é onde o preço terminou 8 de cada 10 vezes quando o dólar se moveu como nos últimos dois anos; a escura, 5 de cada 10. A linha tracejada é o meio e os losangos, eventos com data que podem movê-lo.',
      calibration:
        'Medido contra o que aconteceu: a faixa clara conteve o preço real em {week} das vezes a uma semana, {month} a um mês e {quarter} a três meses.',
      live: 'As projeções já vencidas ficaram dentro da faixa clara em {coverage} de {n} vezes a um mês.',
      noAdvice: 'É uma faixa do possível, não uma previsão nem uma recomendação.',
      eventsTitle: 'Eventos que podem movê-lo',
      eventsAbout:
        'Uma IA que busca na web os propõe, e só entra um evento com data e fonte. O que o mercado já espera está no preço: cada evento é uma surpresa possível. Desmarque um para ver o leque sem ele.',
      eventLine: '{date} · {probability} de probabilidade · se ocorrer, {impact}',
      capped: 'A IA estimou {requested}; limitado ao maior salto habitual do dólar.',
      noEvents: 'Hoje não há eventos com data e fonte que movam a projeção.',
      correctionsTitle: 'Quando o preço se afastou',
      correctionsAbout:
        'Cada projeção é revisada em uma semana, um mês e três meses. Se o preço saiu da faixa, isto é o que se moveu no meio.',
      asOf: 'Projeção de {date}. Parte do último preço desta casa; os movimentos são medidos sobre o dólar BCU em espécie em {asOf}.',
      correctionLine:
        'Em {from} esperava-se o dólar BCU em espécie em {expected} para {to} (80 %: {low} a {high}); cotou {actual}, {deviation} contra o esperado.',
      movedBetween: 'O que se moveu no meio:',
      jumpsBetween: 'Saltos fortes no meio:',
      outcome: {
        happened: 'ocorreu',
        'did-not': 'não ocorreu',
        postponed: 'adiado',
        unknown: 'sem confirmação',
      },
      median: 'Projeção (meio)',
      low80: 'Faixa 80 %: piso',
      high80: 'Faixa 80 %: teto',
      low50: 'Faixa 50 %: piso',
      high50: 'Faixa 50 %: teto',
      events: 'Evento',
      legend: 'Projeção',
    },
  },
}
