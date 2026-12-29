# Computadoras usadas en Uruguay: guía para el agente

## Qué preguntar (en un solo mensaje, sólo lo que falte)

- Para qué es: servidor en casa, programar, oficina, estudiar, jugar, editar.
- Presupuesto, en pesos o en dólares.
- Notebook o de escritorio, y en qué departamento.
- Qué equipo tiene hoy: ampliar RAM o disco puede salir menos que comprar otro.

## Flujo recomendado

1. `recommend_used_computer(purpose, budgetUsd | budgetUyu)`: lista ordenada, con por qué y qué confirmar.
2. `get_used_computer` de las 2-3 finalistas: precio de cada pieza y mediana de máquinas iguales.
3. Si ya tiene equipo: `computer_part_prices("16 GB DDR4 SO-DIMM")` y `search_used_computers(kind="ram")`.
4. `search_used_computers` para un modelo o un filtro exacto; `find_computer_opportunities` para gangas.
5. «¿Corre tal juego?»: `can_computer_run_game(key, game)` sobre un aviso; para buscar las que lo corren,
   `search_used_computers(games=[…])`. Es una estimación con los requisitos publicados, no cuadros por segundo.

## Cómo leer los datos

- Todo sale de lo que declara el aviso. «i7» sin número abarca quince años de procesadores: pedí el modelo.
- El orden de la recomendación es una guía (gama y año del procesador, RAM, disco, placa, precio), no un benchmark.
- El directorio trae precios señuelo: una PC con placa nueva a US$ 70 es la seña o un error, no una ganga.
- SO-DIMM (notebook y mini PC) y DIMM (escritorio) no son intercambiables; la RAM «de servidor» (ECC registrada)
  no anda en una PC común.
- Los procesadores Intel terminados en F no tienen video: necesitan placa.
- Un kit o combo suele venir sin gabinete, fuente ni disco.

## Checklist antes de pagar

- Foto del Administrador de tareas con procesador, RAM y disco; después, verla prendida.
- 15 minutos con carga, estado de los discos con CrystalDiskInfo; en notebook, batería, bisagras y teclado.
- Que no tenga contraseña de BIOS ni cuenta bloqueada (en Mac, iCloud).
- Para un servidor: opción de BIOS para encender sola cuando vuelve la luz y ranuras de RAM libres.
- Pagar al retirarla, en un lugar público; nunca una seña sin verla.
