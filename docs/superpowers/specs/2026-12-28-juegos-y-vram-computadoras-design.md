# ¿Corre este juego? + la memoria de la placa (28/12/2026)

Pedido del dueño: poder ver, filtrar y preguntarle a la IA si una computadora del directorio corre un juego,
con los requisitos sacados de internet. En el mismo hilo: un aviso decía «RTX EVGA 2060 6gb» y la ficha no
mostraba los 6 GB. Van juntos porque muchos juegos exigen memoria de video.

## A. La memoria de la placa

Medido el 28/12/2026: de 1.587 máquinas con placa dedicada, 815 (51 %) no tenían memoria leída.

1. La marca entre la serie y el número («RTX EVGA 2060») ya no corta la lectura.
2. «Potencial de upgrade, ejemplo R7 5800X3D, RTX 3070» nombra piezas que la máquina NO tiene.
3. Si el aviso no dice la memoria y ese modelo se vendió con UNA sola, se completa con la de fábrica
   (`vramInferred: true`; la ficha dice «de fábrica en ese modelo»). Si se vendió con varias, no se elige una:
   `vramGb` sigue null y `vramFloorGb` lleva la menor, que sirve de piso para comparar con un juego.
   La identidad de pieza (`gpuSlug`) no cambia: el precio de una placa no sale de una deducción.

## B. Los juegos

- **Fuente**: la ficha pública de Steam (`appdetails`, sin clave) de los ~3.000 juegos más vendidos en Uruguay, y la página
  oficial de los que no están en Steam (Valorant, LoL, Fortnite…), cargados a mano con enlace y fecha.
- **Job** `currency-pc-games` → APP DB `pcgames`. Guarda cada ficha al leerla, relee a los 90 días, una falla
  no borra lo bueno. Guarda el texto de los requisitos y rehace los niveles en cada corrida: un lector mejor no
  vuelve a leer Steam.
- **Lector determinista** (`classes/pcgames/requirements.ts`): el procesador y la placa que nombra el juego
  pasan por los mismos `readCpu`/`readGpu` de los avisos y por el mismo índice de rendimiento, así juego y
  computadora se comparan en una sola escala. Entre alternativas («GTX 1070 / RX 5700») manda la más baja:
  cualquiera de las que nombra el juego tiene que cumplir. Un requisito sin modelo («2 GHz») se dice, no se inventa.
- **Veredicto** (`app/utils/pcGames.ts`, puro): corre con lo recomendado / con lo mínimo / no llega (y qué pieza)
  / falta un dato del aviso. Es una estimación según lo declarado; nunca promete cuadros por segundo.
- **Dónde**: la ficha (sección «¿Corre tu juego?»), el filtro «Juegos» del directorio (varios a la vez: tiene
  que correr todos; opción de exigir lo recomendado) y el MCP, que es lo que usa `/asistente-ia`.

## Enfoques

| Enfoque | Por qué sí / no |
|---|---|
| **Requisitos leídos por un job y comparados con nuestro índice** (elegido) | Filtra miles de avisos en una consulta, sin costo por pregunta y con la fuente a la vista |
| Que la IA conteste con lo que recuerda | No filtra, puede inventar requisitos y cuesta por pregunta |
| Buscar los requisitos cuando alguien pregunta | Una visita espera a Steam y el límite por IP lo pagan todos |

## Plan

1. VRAM: tests con el texto real, `gpu.ts` + `mentions.ts` + `specs.ts`, tipos espejo, ficha; medir antes y después.
2. `classes/pcgames/` (lector medido contra 55 fichas reales, fuente, guardado), modelo en los dos lados, job y registros.
3. `app/utils/pcGames.ts`, `/api/computadoras/juegos`, filtro en `computerMatch` (alertas, vendidos, comparables).
4. Ficha y filtro. 5. MCP. 6. Docs, revisión, PR, mirar en producción.
