# Incubadoras e ideas suspendidas: diseño

Pedido (23/12/2026): evaluar el potencial de los proyectos suspendidos del CIE de la ORT (y de otras
incubadoras si los publican), explicar qué es la incubación y cómo se accede, y mostrar qué ideas se
podrían llevar adelante hoy con ayuda de una IA avanzada. Que se actualice solo y se sirva rápido.

## Qué se publica

- `/ideas-de-negocio-para-retomar-uruguay`: las ideas, con puntaje, camino y ficha.
- `/incubadoras-de-empresas-uruguay`: qué es incubar, a qué incubadora ir, cómo postular y qué fondos hay.

## Enfoques

1. **Artículo escrito a mano.** Barato, pero queda viejo con la primera alta del CIE.
2. **Job semanal + base + API (elegido).** El job lee la lista, evalúa sólo lo nuevo o cambiado y
   guarda; la página lee un documento por idea ya calculado. Un pedido nunca llama a la IA.
3. **Una página por proyecto.** Noventa páginas con cinco frases cada una: contenido delgado.

## Decisiones

- **La IA pone cinco notas de 0 a 3; el puntaje y el camino los calcula el código** (`rubric.ts`), así
  la cuenta se puede publicar, probar y cambiar sin volver a pagar.
- **Primera tanda revisada y versionada** (`reviewedEvaluations.json`): lo publicado el primer día fue leído
  antes. El job sólo le paga a la IA por fichas nuevas o con el texto cambiado, con tope por corrida y
  guardando cada respuesta al llegar.
- **«Suspendido» es la palabra del CIE.** No se dice que un proyecto fracasó ni por qué: el CIE no
  publica el motivo. No se nombran personas, no se copian los textos ni los logos, y se enlaza la ficha.
- **Un sitio propio que responde se avisa** (la idea puede tener dueño activo) y no se enlaza: un
  dominio vencido puede pasar a otras manos.
- **ANII es la segunda fuente.** Su buscador publica los proyectos que renunciaron al apoyo: entran
  sólo los que tienen resumen escrito (la mayoría dice «No disponible») y la página aclara que renunciar
  al apoyo no es cerrar. Ninguna otra incubadora uruguaya publica una lista así (revisadas Ithaka,
  Initium, Ingenio, Gepian, ThalesLab, Khem y UTEC el 23/12/2026).
- Sin cifras de mercado ni de costos generadas: una evaluación con montos o porcentajes se rechaza.
- Cannabis y apuestas quedan afuera (política de anuncios del sitio) y la página dice cuántas son.
