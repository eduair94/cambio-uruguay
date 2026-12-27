# Cómo se escribe en el sitio

Regla del dueño (27/12/2026): quien lee tiene que entender en segundos. Primero algo que se mira o se
toca; el texto, sólo para lo que eso no puede decir. Vale para personas y agentes, en páginas, fichas,
popups, errores y preguntas frecuentes.

## 1. Antes de escribir un párrafo, buscá el componente

| Lo que ibas a contar                 | Va en                                                 |
| ------------------------------------ | ----------------------------------------------------- |
| Preguntas y respuestas               | `<FaqPanels :items>` o `<FaqSection :items>`, siempre |
| Dos a cuatro cifras                  | `<StatRow>`                                           |
| Un puntaje o una parte de un total   | una barra (`<PcBar>`, `VProgressLinear`)              |
| Varias opciones con los mismos datos | `<CompareTable>` o `<DataTableTools>`                 |
| Un trámite                           | `<StepList>`                                          |
| «Depende de cuánto, cuándo o quién»  | un campo o un selector que lo calcule                 |
| Cómo cambió algo en el tiempo        | un gráfico                                            |
| Un sí o un no                        | el ícono con la palabra                               |
| Lo que nadie puede pasar por alto    | `<KeyNote>`                                           |
| Lo que le sirve a uno de cada diez   | `<CollapsibleSection>`                                |

Si tres oraciones seguidas dicen datos del mismo tipo, es una lista o una tabla.

## 2. La oración

1. **La respuesta va primero.** «Sí, hasta US$ 800», y después la condición. Nunca «Para responder
   esto hay que tener en cuenta…».
2. **Una idea por oración, hasta 20 palabras.** Con dos «y» o un punto y coma, son dos oraciones.
3. **La palabra de la calle.** «Lo que te cobran», no «el cargo aplicable». Una sigla se explica la
   primera vez.
4. **Quién hace qué.** «El banco te devuelve la plata en 10 días», no «se procede al reintegro».
5. **La cifra, no el adjetivo.** «US$ 3», no «una comisión baja».
6. **Decilo una vez.** Lo que ya está en la tabla, el título o el gráfico no se repite abajo.
7. **Sin cómo se hizo la página.** El método va en su sección, plegado; no en cada respuesta.
8. **Un enlace o botón dice qué pasa al tocarlo.** «Calcular mi compra», no «Más información».

Prueba: borrá la primera oración. Si no se perdió nada, sobraba. Leelo en voz alta: donde te quedás
sin aire, cortá.

## 3. Preguntas frecuentes

- **Siempre colapsables y siempre con el mismo componente.** Se le pasa el JSON y lo dibuja:

  ```vue
  <FaqPanels :items="faqs" />
  ```

  Un ítem es `{ question, answer }` (o `{ q, a }`), con `short`, `link`, `source` o `sourceUrl` si
  hacen falta. `<FaqSection>` le suma título, anuncio y JSON-LD. No hay modo de texto corrido y no se
  arma otra lista a mano: `tests/unit/faqCollapsible.test.ts` lo impide.

- **La respuesta no pierde visibilidad en Google**: viaja entera en el HTML con el panel cerrado.
- **Ninguna línea pasa de 300 caracteres.** Más que eso son renglones: `\n` separa párrafos y `- `
  hace una lista; `- Comisión: US$ 1,50` pone «Comisión:» en negrita. El mismo test cuenta las largas
  y el número sólo baja.
- La pregunta, como la escribiría la gente en el buscador.
- Si la contesta una sección de la página, no va también acá.

Antes:

> Puesto 4 de 12, con 71 puntos sobre 100: tier B, buenas pero con algún costo que mirar. Su eje más
> fuerte es saldo en dólares (90) y el más flojo, reputación (40). El puntaje general no se escribe a
> mano: se calcula a partir de 5 ejes con peso fijo, comisión 30%, spread 25%, saldo 20%…

Después:

> Puesto 4 de 12, con 71 puntos sobre 100.
>
> - **Lo más fuerte:** saldo en dólares (90).
> - **Lo más flojo:** reputación (40).

## 4. Al terminar

1. Abrí la página en el teléfono: ¿la primera pantalla contesta la pregunta del título?
2. ¿Hay más de tres párrafos seguidos sin nada para mirar o tocar? Volvé a la sección 1.
3. Pasá el texto por la skill `impeccable` (`/impeccable clarify`), que revisa etiquetas, errores y
   estados vacíos con el mismo criterio.
4. Se traduce a 39 idiomas: frases enteras y cortas, un dato que no es número en su propio elemento.
