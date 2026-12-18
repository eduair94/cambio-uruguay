# Computadoras usadas: especificaciones leídas de las fotos del aviso

Fecha: 2026-12-18. Pedido del dueño: «Si no hay datos disponibles a veces adjuntan imagen de spec de
donde puedes extraer la información».

## Qué pasa hoy

`/computadoras-usadas-uruguay` lee las piezas de cada aviso del **texto**: el título y, en Facebook,
la descripción de la ficha (`classes/computadoras/specs.ts`). Un aviso que no escribe nada queda sin
procesador, sin placa y sin índice de rendimiento: no aparece en los filtros y va al final del orden
«mejor a peor».

Medido el 18/12/2026 contra la API pública:

- 4.724 máquinas publicadas; **1.470 sin índice de rendimiento** (928 de Facebook, 542 de Mercado
  Libre); 1.007 no tienen NINGÚN dato leído.
- Muestra de 60 de las 928 de Facebook: 27 ya tenían sus fotos copiadas en `fbitemphotos`
  (`currency-fb-photos`, docs/app/FB_FOTOS.md); el resto todavía espera su turno en esa cola.
- De esas 27, **16 (59 %) muestran las especificaciones en una foto**: Windows «Acerca de», dxdiag,
  «Acerca de esta Mac», la etiqueta del equipo, la factura de la tienda, una captura de la página
  del modelo, o texto que el vendedor escribió sobre la imagen. Una descripción lo dice textual:
  «Las especificaciones están en la última imagen».
- Leídas con Claude Haiku 5.5: ~3.200 tokens de entrada por aviso, **~US$ 0,0006 por aviso**. Tres
  lecturas cotejadas a ojo contra la foto: exactas.

## Qué se hace

Una tercera fuente para el lector de especificaciones: **lo que se lee en las fotos**. El orden es
título → descripción → foto, por campo, y la foto sólo llena lo que el texto no dice.

### Enfoques considerados

1. **El modelo devuelve las piezas ya estructuradas y se publican.** Lo más corto. Se descarta: el
   directorio entero es «precisión sobre recall» con un lector propio que conoce el catálogo de
   procesadores y placas, y esto abriría una puerta por la que entra cualquier nombre que el modelo
   escriba.
2. **OCR clásico (tesseract) + el lector propio.** Sin costo por llamada, pero el VPS es CentOS 7 (ni
   `sharp` carga), las fotos son de pantallas tomadas con el celular, en ángulo y con reflejos, y un
   OCR no distingue la pantalla de sistema de un juego abierto ni la RAM de la memoria de video.
3. **El modelo transcribe, el lector propio decide, y cada número tiene que estar en lo
   transcripto.** Elegido. El modelo dice qué muestra cada foto, copia el renglón tal cual
   (`read`) y lo normaliza al estilo de un aviso (`value`: «Intel Core i5-10400»). `value` pasa por
   los mismos lectores que el título (`readCpu`, `readGpu`, `readRam`…), que deciden si eso es una
   pieza conocida, y un dato se acepta sólo si sus cifras figuran en `read`: «Core i5» en la etiqueta
   no puede volverse «i5-8350U».

### Las piezas

- **`currency-computadoras-photos`** (`sync_computadoras_photos.ts`, `31 * * * *`): job propio, como
  las demás fichas de detalle (`currency-motos-detail`, `currency-photo-facts`). Lee
  `computerlistings` + `computerfbdetails`, calcula con el lector de texto qué le falta a cada
  máquina de Facebook, toma sus fotos de `fbitemphotos` (las copias en `fotos.cambio-uruguay.com`,
  nunca Facebook), le muestra hasta 12 a Claude Haiku (la galería copiada entera: la captura suele
  ser la última) y guarda la lectura en la privada `computerphotospecs`. No abre Facebook ni Mercado
  Libre. Sólo entran los avisos cuya ficha ya se leyó: antes de eso no se sabe si la descripción
  trae lo que falta.
  - Cola: primero las máquinas sin procesador exacto ni placa dedicada (las que no tienen índice),
    después las que sólo tienen huecos (RAM, disco, pantalla), más nuevas primero. Un aviso se lee
    una vez por galería (`photoSig`); una falla espera 1/3/7 días y a la cuarta, 30.
  - Topes: 40 avisos y 8 minutos por corrida, `COMPUTADORAS_PHOTOS_MONTHLY_USD` (3) sumado de la
    propia colección. `COMPUTADORAS_PHOTOS_ENABLED=0` lo apaga. `--dry-run`, `--probe=N`.
  - **Corregido el mismo día**: el diseño decía «sin respaldo de Gemini, como
    `currency-photo-facts`». La primera corrida en producción encontró las tres claves de Claude
    agotadas por el mes (946 avisos en cola, cero leídos). Ahora, cuando ninguna clave de Claude
    contesta, lee Gemini hasta `COMPUTADORAS_PHOTOS_GEMINI_MAX` (10) avisos por corrida
    (`classes/computadoras/photos/ask.ts`). La sonda con Gemini sobre las mismas 27 galerías: 15
    avisos con datos y 13 con índice (Claude: 16 y 14), y tres huecos del filtro que se cerraron
    para los dos modelos (nombre de familia o serie escrito, espacio libre, tipo de disco).
- **La lectura** (`classes/computadoras/photos/`): `schema.ts` (pregunta fija y cacheada, esquema,
  normalización), `evidence.ts` (qué se acepta), `queue.ts`, `store.ts`.
  - Cada foto lleva su rótulo («Foto 0») en la pregunta: sin él el modelo contó seis fotos donde
    había cinco. Un dato atribuido a una foto que no existe se descarta.
  - El tipo de foto no habilita ni veta un dato: sólo lo ORDENA. Pantalla de sistema (4) > texto del
    vendedor (3) > etiqueta del equipo y caja/ficha/factura (2) > captura de web (1) > foto del
    equipo u otra (0). Si dos fotos dicen cosas distintas gana la de mayor rango (la pantalla de
    sistema es el equipo hoy; la etiqueta, el de fábrica); dos del mismo rango que se contradicen
    anulan el campo, y una de menor rango sólo precisa lo que la de arriba dejó a medias.
  - **La cuenta la hace el código, no el modelo.** En la sonda el modelo transcribió bien y sumó mal
    («232 GB» → «256», «16gb … (cantidad 2)» → 16). La RAM sale del renglón transcripto: el número
    tiene que redondear a una capacidad nominal («15,8 GB utilizable» → 16, «16384MB» → 16) y un
    juego de módulos se multiplica acá («2x16», «cantidad 2» → 32). Los discos, igual: la capacidad
    de la unidad, nunca la de una partición ni el espacio libre, llevada al tamaño comercial más
    cercano («932 GB HDD» → 1 TB, «232 GB» → 250).
  - Nunca nombres, nombre del dispositivo, series, identificadores, teléfonos ni correos: la
    pregunta lo prohíbe y el renglón transcripto queda en la colección privada, no se publica.
- **La fusión** (`readComputerSpecs`, `readListings`): `sync_computadoras.ts` carga las lecturas y las
  pasa al lector. Sólo máquinas (no piezas sueltas), sólo campos vacíos, con dos excepciones que ya
  rigen para la descripción: la foto completa un procesador del que el texto sólo dice la familia
  (misma familia) y nombra la placa dedicada cuando el texto sólo trae la integrada. Base nueva
  `"photo"`.
- **Lo publicado**: la fila lleva `photoRead: { fields, photo }` (qué campos salieron de una foto y
  cuál). La ficha lo dice en cada fila («Leído en una foto del aviso por una IA») y enlaza la
  foto. El dato entra a filtros, valuación e índice como cualquier otro.
- **Oportunidades**: una oportunidad cuya referencia depende de piezas leídas de una foto sale como
  «exploratoria», nunca «sólida».

### Lo que queda afuera (v1)

- **Mercado Libre**: del aviso usado sólo se tiene la portada (la ficha no se puede leer) y la
  portada casi nunca es la captura.
- **Piezas sueltas** («Placa de video» con la foto de la caja).
- Pedirle a `currency-fb-photos` que adelante las fotos de estos avisos: su cola ya lee todo el
  directorio; la cobertura crece sola.
- Un «¿Está mal?» por dato, como el de `photofacts`.

## Refactor que acompaña

`runPhotoFacts` (classes/photofacts/run.ts) ya es el bucle que hace falta (precarga de fotos,
topes de avisos, reloj y plata, corte por servicio caído). Se extrae a `classes/vision/run.ts`
genérico y `runPhotoFacts` queda como un envoltorio con la misma firma y los mismos tests.

## Cómo se verifica

- Tests de unidad: normalización, evidencia (los casos reales de la muestra), cola, fusión en
  `readComputerSpecs`, oportunidad, bucle genérico (los de photofacts sin cambios).
- `--probe` contra producción por túnel no hace falta: la sonda de diseño ya corrió sobre las copias
  públicas de las fotos. Sus 27 respuestas reales, pasadas por el filtro y la fusión: 16 avisos
  ganan algún dato y **14 pasan de no tener índice de rendimiento a tenerlo**; «Intel ICP 847» y
  «GEFORCE RTX» (sin modelo) se rechazan; donde el texto habla, manda el texto.
- En producción, después del primer par de corridas: cuántas lecturas, cuántas con datos, y las
  filas con `photoRead` en la API pública.
