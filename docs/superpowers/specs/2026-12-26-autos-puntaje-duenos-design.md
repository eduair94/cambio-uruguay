# Puntaje de dueños por modelo de auto

Pedido del dueño (26/12/2026): un puntaje basado en reseñas del modelo en la ficha, con filtro y orden en el
directorio. Eligió las dos vías: pedirle permiso a Opinautos y armar uno propio ahora.

## Fuentes

- **Opinautos** tiene el dato exacto (promedio y cantidad por modelo) y sus términos prohíben extraerlo y usarlo con
  fines comerciales. Sin permiso escrito no se lee. Si lo dan, su nota va al lado de la nuestra, nunca promediada.
- **Reddit**, por la API oficial: r/AutosUy, r/uruguay, r/ArAutos, r/carros y r/chile_autos. Medido el 26/12/2026 con
  un hilo por comunidad: 70 personas que hablan como dueñas de un Kwid, 43 de un Onix, 39 de un 208, 23 de un Yuan
  Pro, 10 de una Oroch, 7 de un Celerio.
- **Quien visita la ficha**: «¿Tenés este auto? Calificalo».

## Qué cuenta

- Sólo quien escribe que tiene o tuvo el auto, y opina de él. Una persona, un voto por modelo (la opinión más nueva).
- De cada opinión se guarda la nota (1 a 5), los temas que elogia o critica de una lista cerrada, el país y el hilo.
  Nunca el nombre, ni el texto: el texto se borra al clasificarlo y la persona queda como una huella irreversible.
- El modelo de IA lee y no redacta: ningún texto suyo se publica. El auto que nombra tiene que estar escrito en el
  comentario o en el título, y se resuelve contra el diccionario del directorio.

## El puntaje

Media de las notas acercada a la media general cuando hay pocas (`K = 8` opiniones imaginarias con la nota media).
Se publica con 8 personas o más, al menos 4 de un foro; con menos, «todavía sin puntaje», el auto no cumple el filtro y no entra al orden.
De los votos del sitio cuentan hasta 5 por modelo y por día: una automotora no puede fabricar una nota en una tarde.
Juntos pesan a lo sumo lo mismo que los foros, y sin foros no hay nota.

## Piezas

- `classes/carreviews/`: `harvest` (qué buscar y qué comentario puede ser de un dueño), `classify`, `score`, `store`,
  `refresh`. Job `currency-car-reviews`, dos veces por día: 900 pedidos a Reddit y 30 preguntas de 50 comentarios.
- Las preguntas van a la OMEN 15 con el plan del dueño (`askWork`). Sin ella, los comentarios esperan: no hay respaldo
  pago. Cada tanda se guarda antes de pedir la siguiente.
- APP DB: `carreviewthreads`, `carreviewcandidates`, `carreviewopinions`, `carreviewvotes`, `carreviewmetas` (privadas)
  y `carreviewreports` (pública, un documento por modelo). `currency-autos` copia `{ score, people }` a cada aviso.
- App: filtro «Puntaje de dueños» (varias opciones), orden «Mejor puntuados por sus dueños», línea en la tarjeta,
  bloque en la vista rápida, la ficha y la página de precios del modelo, fila en el comparador.

## Límites que se dicen en la página

Quien tuvo un problema escribe más que quien está conforme; las opiniones son de Uruguay, Argentina, Brasil y Chile;
la nota es del modelo, de todos sus años.
