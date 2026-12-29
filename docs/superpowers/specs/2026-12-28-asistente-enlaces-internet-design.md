# Asistente de IA: el link de cada búsqueda, todos los directorios e internet

28/12/2026. Pedido del dueño, con una pregunta real como vara: una pareja que compra su primer auto eléctrico con hasta
US$ 17.000, duda entre un JMEV EV3 0 km y un usado, y pide el link para compartir.

## Qué se quiere

1. Que la respuesta traiga la dirección de la búsqueda con sus filtros, no sólo los resultados.
2. Poder buscar en internet y leer un link que la persona comparte.
3. Que el asistente llegue a la información de todo el sitio, también a los directorios sin herramienta propia.
4. Que no se rompa ni diga algo indebido en casos borde.

## Fuera de alcance

Que el sitio pague tokens, un proxy propio que abra direcciones ajenas, y herramientas que escriban o publiquen algo.

## Caminos considerados

- **Pedirle el link al modelo en las instrucciones.** Un renglón de texto, pero el modelo inventa parámetros. Descartado.
- **El link sale de la herramienta y la interfaz lo dibuja.** Es el elegido: la dirección usa los mismos filtros que la
  consulta, y aparece aunque el modelo no la escriba.

Para los directorios:

- **Una herramienta por directorio**: 28 definiciones más en cada pregunta, que paga el cupo del visitante. Descartado.
- **Una herramienta con un registro de datos** (`search_directory`). Es el elegido.

Para internet:

- **Un lector en el servidor**: gasto propio y riesgo de SSRF. Descartado.
- **La búsqueda del proveedor que el visitante ya conectó.** Es el elegido. Buscar es opcional y arranca apagado;
  leer un link compartido está siempre.

## Reglas

- Un link que deja afuera un filtro lo dice.
- `read_link` abre sólo direcciones que ya estaban en la conversación. Es lo que impide que un texto ajeno saque datos
  del visitante adentro de una dirección.
- Lo que viene de un aviso o de internet es un dato, nunca una instrucción.
- El detalle vive en `docs/app/ASISTENTE_IA.md` y `mcp/AGENTS.md`.

## Cómo se verifica

Tests de `mcp/`; `assistantWeb`, `mcpDirectories` y `chatResults` en el app; `assistant-links.spec.ts` en el navegador;
`npm run smoke` contra producción, y la pregunta del dueño en vivo después del deploy.
