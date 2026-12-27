# Computadoras: servidor en casa, gasto de luz y eficiencia

**Pedido (27/12/2026).** En `/computadoras-usadas-uruguay`, filtrar y ordenar por lo que mejor sirve de
servidor, con lo que cuesta tenerla prendida 24 horas y cuánto rinde por watt.

**Para quién.** Quien compra una usada para dejarla prendida en su casa y hoy no sabe si una torre con Xeon a
US$ 200 le sale más cara de luz que una mini PC a US$ 330.

**Objetivos.** Un índice de servidor, watts y pesos por día en cada máquina con procesador identificado; un
filtro «sirve», un tope de gasto diario y cuatro órdenes. **No es objetivo** un benchmark, una página de
aterrizaje nueva ni medir equipos. **Sería un fracaso** publicar una estimación como si fuera una medición.

## Enfoques

1. **Estimar en el job por tipo de equipo, procesador, placa y discos (elegido).** Cubre 4 de cada 5
   máquinas, ordena en la base y no depende de nadie. Es una estimación: se rotula en cada lugar.
2. **Buscar una medición publicada de cada modelo.** Más exacto donde existe, pero Energy Star cubre equipos
   nuevos de marca, y 1.785 de 1.968 PCs de escritorio del directorio son armadas y no dicen marca. Quedó como
   calibración del reposo.
3. **Usar el TDP del procesador como consumo.** Una línea de código y mal: un servidor en casa pasa el día casi
   en reposo, donde manda la fuente y la mother; dos i5 iguales gastan 18 o 38 W según el gabinete.

Watts en el job y pesos en el sitio: la tarifa cambia una vez por año y un test la ata a `householdBills.ts`.

El detalle de reglas y pesos está en `docs/app/COMPUTADORAS.md`, «Servidor en casa y gasto de luz».
