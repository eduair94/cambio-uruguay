// Seis beneficios con la forma real de la página de Scotiabank (18/12/2026), recortados: las bases
// son las frases del banco tal cual, con sus paréntesis y sus faltas.
export const SCOTIABANK_HTML = `
<script>
  var _allBenefits = [];
  function pushBenefit(b) { _allBenefits.push(b); }
  pushBenefit({
  categoria: 'vestimenta',
  departamento: 'montevideo',
  dias: 'Todos los días',
  desde: '2025-06-05',
  hasta: '3200-02-28',
  titulo: 'Tokyo',
  orden: 1,
  descuentos: [
    { pct: '15% de ahorro', texto: 'con Tarjetas de Crédito y Débito.' }
  ],
  legal: 'Todos los días 15% de descuento con tarjetas de crédito y débito Scotiabank. El descuento se realiza en el momento de la compra en el establecimiento. Tope de descuento de $1.500 (pesos uruguayos mil quinientos) por compra. Promoción válida para tarjetas emitidas por Scotiabank Uruguay S.A.',
});
  pushBenefit({
  categoria: 'restaurantes',
  departamento: 'rocha',
  localidad: 'Punta del Diablo',
  dias: 'custom:Todos los días',
  desde: '2026-12-16',
  hasta: '2027-01-31',
  titulo: 'Napoleón',
  descuentos: [{pct:'25% de ahorro ',texto:'con tarjetas de Crédito Platinum, Infinite, Gold y Débito Premium.'},{pct:'15% de ahorro ',texto:'con tarjetas de Crédito y Débito.'}],
  legal: 'El descuento se realiza al momento de la compra. Tope de compra $10.000 (pesos uruguayos diez mil).<br>No acumulable con otras promociones.',
});
  pushBenefit({
  categoria: 'restaurantes',
  departamento: 'montevideo',
  dias: 'custom:Jueves y Domingos',
  desde: '2026-10-01',
  hasta: '2026-12-31',
  titulo: 'Lucciano\\'s',
  descuentos: [{ pct: '25% y 15% de ahorro ', texto: 'con tarjetas de crédito y débito.' }],
  legal: '',
});
  pushBenefit({
  categoria: 'restaurantes',
  departamento: 'montevideo',
  dias: 'Todos los días',
  desde: '2026-01-01',
  hasta: '2026-11-30',
  titulo: 'Ya Vencido',
  legal: 'Tope de compra $5.000.',
});
  pushBenefit({
  categoria: 'verano',
  departamento: 'maldonado',
  dias: 'Todos los días',
  desde: '2027-01-02',
  hasta: '2027-02-28',
  titulo: 'Todavía No Empezó',
  legal: 'Tope de compra $5.000.',
});
  pushBenefit({
  categoria: 'restaurantes',
  departamento: 'montevideo',
  dias: 'Todos los días',
  desde: '2026-03-01',
  hasta: '2027-03-31',
  titulo: 'Jacinto',
  legal: 'Todos los días se otorgará : 15% de descuento tarjetas de crédito clásicas. 25% de descuento tarjetas de crédito Visa Gold, Infinite y Platinum El descuento es otorgado en el momento de abonar la compra en el Establecimiento Tope de descuento por compra $ 1.500.',
});
</script>`;
